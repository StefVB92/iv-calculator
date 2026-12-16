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
console.log(JSON.stringify({checks:6,observed,nextEligible:new Date(state.daily.nextAt),production:false}));
