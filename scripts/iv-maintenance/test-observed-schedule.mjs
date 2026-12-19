import assert from 'node:assert/strict';
import fs from 'node:fs';
import {plan,migrate,verify} from './core.mjs';
// Private probe observations (UTC), 17–19 December. No production transport.
const days={
 '2026-12-17':['04:54:38.655','05:26:36.131','05:51:29.034','06:23:41.608','07:15:29.997','08:11:25.150'],
 '2026-12-18':['04:54:45.505','05:24:36.980','05:50:23.905','06:18:11.287','07:19:42.276','08:15:23.792'],
 '2026-12-19':['04:49:02.643','05:15:42.617','05:44:10.442','06:12:31.341','07:02:41.181','07:54:38.547']
};
const key=Buffer.alloc(32,23), legacy=fs.readFileSync(process.argv[2],'utf8');
const timestamps=d=>days[d].map(t=>Date.parse(d+'T'+t+'Z'));
const initial=migrate(legacy,key,{activationApproved:true,now:timestamps('2026-12-17')[0],expectedBlob:'5c99bbd3268ff623fd05a5d9dd5d81d9bafb6dab'});
let checks=0,files;
const eq=(a,b)=>{assert.deepEqual(a,b);checks++};
function step(now,request,sourceResult){
 const p=plan({files,key,activationApproved:true,globalStop:false,now,request,sourceResult});
 files={...files,...p.files};return p;
}
function start(at){files={...initial};step(at,{kind:'enable',enableApproved:true})}
function attempt(now,outcome='temporary-failure'){
 const p=step(now,{kind:'begin-daily'});
 if(p.status==='reserved'&&outcome!==null)step(now,{kind:'daily',attemptId:p.record.daily.pending},{status:outcome});
 return p.status;
}
const expected={
 '2026-12-17':['reserved','reserved','not-due','reserved','reserved','not-due'],
 '2026-12-18':['reserved','not-due','reserved','not-due','reserved','reserved'],
 '2026-12-19':['reserved','not-due','reserved','not-due','reserved','reserved']
};
for(const day of Object.keys(days)){
 const ts=timestamps(day);start(ts[0]);
 eq(ts.map(t=>attempt(t)),expected[day]);
 let rec=verify(files,key);eq(rec.record.daily.attempts,4);eq(rec.record.daily.complete,true);
 eq(rec.record.notices.map(n=>n.kind),['source-failure']);eq(rec.manifest.version,4);
 eq(attempt(ts.at(-1)+3600000),'not-due');
 start(ts[0]);eq(attempt(ts[0],'unchanged'),'reserved');
 eq(ts.slice(1).map(t=>attempt(t)),Array(5).fill('not-due'));
 rec=verify(files,key);eq(rec.record.daily.attempts,1);eq(rec.record.notices.length,0);eq(rec.manifest.version,4);
}
const ts=timestamps('2026-12-19');
// A missed early trigger must not prevent a later first attempt.
start(ts[0]);eq(attempt(ts[2],'unchanged'),'reserved');eq(verify(files,key).record.daily.attempts,1);
// Sparse delivery cannot invent retries. A following day starts a fresh budget.
start(ts[0]);eq(attempt(ts[0]),'reserved');eq(attempt(ts[5]),'reserved');
eq(verify(files,key).record.daily.attempts,2);eq(verify(files,key).record.notices.length,0);
const next=Date.parse('2026-12-20T05:00:00Z');eq(attempt(next,'unchanged'),'reserved');
eq(verify(files,key).record.daily.attempts,1);eq(verify(files,key).record.daily.day,'2026-12-20');
// An interrupted fourth reservation is closed and notified at the next eligible trigger.
start(ts[0]);eq(attempt(ts[0]),'reserved');eq(attempt(ts[2]),'reserved');eq(attempt(ts[4]),'reserved');
eq(attempt(ts[5],null),'reserved');eq(verify(files,key).record.daily.attempts,4);
eq(attempt(ts[5]+3600000),'attempts-exhausted');eq(verify(files,key).record.daily.complete,true);
eq(verify(files,key).record.notices.map(n=>n.kind),['source-failure']);
eq(attempt(ts[5]+7200000),'not-due');eq(verify(files,key).manifest.version,4);
console.log(JSON.stringify({checks,days:3,observedTriggers:18,syntheticOutcomes:true,production:false}));
