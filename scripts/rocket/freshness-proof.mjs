// E2 candidate: public workflow evidence when anonymous job logs are forbidden.
// Fail closed when the exact reviewed upstream source commit changes.
const API='https://api.github.com/repos/pokelitee/leak-duck';
export const REVIEWED_HEAD='b8362117f5cddb03aef2e9d27436577c7098a664';
const fail=()=>{throw Error('Reviewed Rocket workflow proof unavailable')};
const id=x=>Number.isSafeInteger(x)&&x>0;
const time=x=>typeof x==='string'&&Number.isFinite(Date.parse(x));
const stamp=x=>Date.parse(x);
function step(job,name){
 const rows=job.steps?.filter(s=>s.name===name);
 if(rows?.length!==1||rows[0].status!=='completed'||rows[0].conclusion!=='success'||!time(rows[0].started_at)||!time(rows[0].completed_at)||stamp(rows[0].started_at)>stamp(rows[0].completed_at))fail();
 return rows[0];
}
function within(s,j){
 return time(j.started_at)&&time(j.completed_at)&&stamp(j.started_at)<=stamp(s.started_at)&&stamp(s.completed_at)<=stamp(j.completed_at);
}
export async function verifyReviewedWorkflow(read,now){
 if(!time(now))fail();
 const runs=JSON.parse(await read(API+'/actions/workflows/update-data.yml/runs?branch=main&status=completed&per_page=10',1_000_000)).workflow_runs;
 if(!Array.isArray(runs))fail();
 // Never fall back to an older reviewed commit if a newer successful run uses unreviewed code.
 const r=runs.find(x=>x.path==='.github/workflows/update-data.yml'&&x.name==='Update Data'&&x.head_branch==='main'&&x.status==='completed'&&x.conclusion==='success');
 if(!r||!id(r.id)||!id(r.run_attempt)||r.head_sha!==REVIEWED_HEAD||
 r.repository?.full_name!=='pokelitee/leak-duck'||r.head_repository?.full_name!=='pokelitee/leak-duck'||
 !['schedule','workflow_dispatch'].includes(r.event)||!time(r.run_started_at)||!time(r.updated_at)||
 stamp(r.run_started_at)>stamp(r.updated_at)||stamp(r.updated_at)>stamp(now))fail();
 const rows=JSON.parse(await read(API+'/actions/runs/'+r.id+'/attempts/'+r.run_attempt+'/jobs?per_page=100',1_000_000));
 if(rows.total_count!==2||!Array.isArray(rows.jobs)||rows.jobs.length!==2)fail();
 const job=name=>{
  const j=rows.jobs.find(j=>j.name===name);
  if(!j||!id(j.id)||j.run_id!==r.id||j.run_attempt!==r.run_attempt||j.head_sha!==r.head_sha||j.status!=='completed'||j.conclusion!=='success'||
   !time(j.started_at)||!time(j.completed_at)||stamp(j.started_at)<stamp(r.run_started_at)||stamp(j.completed_at)>stamp(r.updated_at))fail();
  return j;
 };
 const g=job('generate'),p=job('publish / publish');
 const checkout=step(g,'Check out source'),tests=step(g,'Run regression tests'),scrape=step(g,'Run archiver and scrapers'),upload=step(g,'Upload generated data');
 const download=step(p,'Download generated data'),publish=step(p,'Publish data snapshot');
 if(![checkout,tests,scrape,upload].every(s=>within(s,g))||![download,publish].every(s=>within(s,p))||
 stamp(checkout.completed_at)>stamp(tests.started_at)||stamp(tests.completed_at)>stamp(scrape.started_at)||stamp(scrape.completed_at)>stamp(upload.started_at)||
 stamp(upload.completed_at)>stamp(download.started_at)||stamp(download.completed_at)>stamp(publish.started_at))fail();
 // The reviewed source enables Rocket, performs a real HTTP fetch and throws on scraper failure.
 // The successful step completion is the verification time, not the exact scrape timestamp.
 return {verifiedAt:new Date(scrape.completed_at).toISOString(),runId:r.id,jobId:g.id};
}
