// Replay the 16 December 2026 private probe timestamps against the real policy.
// Model an immediate temporary failure at every eligible invocation.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {plan,migrate,verify,dailyDue} from './core.mjs';
const key=Buffer.alloc(32,23);
const times=['04:52:31.656','05:24:31.275','05:50:24.170','06:20:51.466'].map(t=>Date.parse('2026-12-16T'+t+'Z'));
let files=migrate(fs.readFileSync(process.argv[2],'utf8'),key,{activationApproved:true,now:times[0],expectedBlob:'5c99bbd3268ff623fd05a5d9dd5d81d9bafb6dab'});
function step(now,request,sourceResult){
 const p=plan({files,key,activationApproved:true,globalStop:false,now,request,sourceResult});
 files={...files,...p.files};return p;
}
step(times[0],{kind:'enable',enableApproved:true});
const observed=times.map(now=>{
 const p=step(now,{kind:'begin-daily'});
 if(p.status==='reserved')step(now,{kind:'daily',attemptId:p.record.daily.pending},{status:'temporary-failure'});
 return p.status;
});
assert.deepEqual(observed,['reserved','reserved','not-due','reserved']);
const state=verify(files,key).record;
assert.equal(state.daily.attempts,3);
assert.equal(state.daily.complete,false);
assert.equal(state.notices.length,0);
assert.equal(dailyDue(state,state.daily.nextAt-1),false);
assert.equal(dailyDue(state,state.daily.nextAt),true);
// Keep measured arrivals separate from synthetic fallback times.
const at=t=>Date.parse('2026-12-16T'+t+'Z');
const threeFailures=files;
const early=at('06:17:00'),late=at('07:17:00');
assert.equal(step(early,{kind:'begin-daily'}).status,'not-due');
const last=step(late,{kind:'begin-daily'});
assert.equal(last.status,'reserved');
const outcome=step(late,{kind:'daily',attemptId:last.record.daily.pending},{status:'temporary-failure'}).record;
assert.equal(outcome.daily.attempts,4);
assert.equal(outcome.daily.complete,true);
assert.deepEqual(outcome.notices.map(n=>n.kind),['source-failure']);
assert.equal(step(at('08:00:00'),{kind:'begin-daily'}).status,'not-due');
files=threeFailures;
const delayed=at('06:55:00'),approved=step(delayed,{kind:'begin-daily'});
assert.equal(approved.status,'reserved');
const success=step(delayed,{kind:'daily',attemptId:approved.record.daily.pending},{status:'unchanged'}).record;
assert.equal(success.daily.complete,true);
assert.equal(success.notices.length,0);
assert.equal(step(at('07:55:00'),{kind:'begin-daily'}).status,'not-due');
console.log(JSON.stringify({checks:16,observed,nextEligible:new Date(state.daily.nextAt),fallbacksSimulated:true,production:false}));
