import assert from 'node:assert/strict';
import {REVIEWED_HEAD,verifyReviewedWorkflow} from './rocket/freshness-proof.mjs';
import {verifySource} from './rocket/source-verification.mjs';
let n=0;const eq=(a,b)=>{assert.deepEqual(a,b);n++};const bad=async f=>{await assert.rejects(f);n++};
const at=s=>'2026-12-13T06:51:'+String(s).padStart(2,'0')+'Z';
const run={id:1,run_attempt:1,path:'.github/workflows/update-data.yml',name:'Update Data',head_branch:'main',status:'completed',conclusion:'success',head_sha:REVIEWED_HEAD,repository:{full_name:'pokelitee/leak-duck'},head_repository:{full_name:'pokelitee/leak-duck'},event:'schedule',run_started_at:at(0),updated_at:at(59)};
const step=(name,a,b)=>({name,status:'completed',conclusion:'success',started_at:at(a),completed_at:at(b)});
const job=(name,id,a,b,steps)=>({name,id,run_id:1,run_attempt:1,head_sha:REVIEWED_HEAD,status:'completed',conclusion:'success',started_at:at(a),completed_at:at(b),steps});
const jobs=[job('generate',2,1,39,[step('Check out source',2,4),step('Run regression tests',5,9),step('Run archiver and scrapers',10,30),step('Upload generated data',31,38)]),job('publish / publish',3,40,58,[step('Download generated data',41,45),step('Publish data snapshot',46,57)])];
const now='2026-12-13T20:00:00Z';
const read=(runs=[run],j=jobs,total=j.length)=>async u=>JSON.stringify(u.includes('/workflows/')?{workflow_runs:runs}:{total_count:total,jobs:j});
eq(await verifyReviewedWorkflow(read(),now),{verifiedAt:at(30).replace('Z','.000Z'),runId:1,jobId:2});
for(const r of [{...run,head_sha:'a'.repeat(40)},{...run,event:'pull_request'},{...run,head_repository:{full_name:'fork/leak-duck'}},{...run,repository:{full_name:'elsewhere/leak-duck'}},{...run,conclusion:'failure'},{...run,run_attempt:2},{...run,updated_at:'2026-12-14T00:00:00Z'}])await bad(()=>verifyReviewedWorkflow(read([r]),now));
await bad(()=>verifyReviewedWorkflow(read([{...run,head_sha:'a'.repeat(40)},run]),now));
await bad(()=>verifyReviewedWorkflow(read([run],jobs,3),now));
await bad(()=>verifyReviewedWorkflow(read([run],jobs.slice(0,1)),now));
for(const [i,name] of [[0,'Run archiver and scrapers'],[0,'Upload generated data'],[0,'Run regression tests'],[0,'Check out source'],[1,'Download generated data'],[1,'Publish data snapshot']]){
 const j=structuredClone(jobs);j[i].steps.find(s=>s.name===name).conclusion='skipped';await bad(()=>verifyReviewedWorkflow(read([run],j),now));
}
for(const modify of [j=>j[0].run_attempt=2,j=>j[1].head_sha='b'.repeat(40),j=>j[0].steps[2].completed_at=at(50),j=>j[0].steps.push(j[0].steps[2]),j=>j[1].steps[0].started_at=at(20)]){
 const j=structuredClone(jobs);modify(j);await bad(()=>verifyReviewedWorkflow(read([run],j),now));
}
await bad(()=>verifyReviewedWorkflow(async()=>{throw Error('offline')},now));
const log=at(10)+' --- Running RocketLineupScraper ---\n'+at(20)+' Successfully ran RocketLineupScraper';
const api=(status=403,where='log',body=log)=>async u=>{
 if(where==='run'&&u.includes('/workflows/'))throw Object.assign(Error('blocked'),{httpStatus:status});
 if(u.includes('/actions/jobs/')){if(status===200)return body;throw Object.assign(Error('blocked'),{httpStatus:status})}
 return read()(u);
};
eq((await verifySource(api(200),now)).method,'rocket-job-log');
eq((await verifySource(api(),now)).method,'reviewed-workflow');
await bad(()=>verifySource(api(403,'run'),now));
await bad(()=>verifySource(api(401),now));
await bad(()=>verifySource(api(429),now));
await bad(()=>verifySource(api(500),now));
await bad(()=>verifySource(api(200,'log','invalid log'),now));
await bad(()=>verifySource(async()=>{throw Error('offline')},now));
console.log(n+' reviewed workflow and fallback assertions passed');
