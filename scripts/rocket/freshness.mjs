// Independent upstream freshness evidence; no line-up content or writes.
const API='https://api.github.com/repos/pokelitee/leak-duck';
const fail=()=>{throw Error('Rocket source verification unavailable')};
const id=x=>Number.isSafeInteger(x)&&x>0;
const time=x=>typeof x==='string'&&Number.isFinite(Date.parse(x));
export function parseRocketSuccess(log,run){
 if(typeof log!=='string'||!time(run.run_started_at)||!time(run.updated_at))fail();
 const rows=log.split(/\r?\n/),start=Date.parse(run.run_started_at),end=Date.parse(run.updated_at);
 let began=null,success=null;
 for(const row of rows){
  const m=row.match(/^(\S+) (--- Running RocketLineupScraper ---|Successfully ran RocketLineupScraper)$/);
  if(!m||!time(m[1]))continue;
  const t=Date.parse(m[1]);if(t<start||t>end)continue;
  if(m[2].startsWith('---')){began=t;success=null}
  else if(began!==null&&t>=began)success=t;
 }
 if(success===null)fail();
 return new Date(success).toISOString();
}
export async function verifyUpstream(read,now){
 const runs=JSON.parse(await read(API+'/actions/workflows/update-data.yml/runs?branch=main&status=completed&per_page=10',1_000_000)).workflow_runs;
 if(!Array.isArray(runs)||!time(now))fail();
 // Never infer success from a manifest timestamp or an unrelated workflow.
 const run=runs.find(x=>x.path==='.github/workflows/update-data.yml'&&x.name==='Update Data'&&x.head_branch==='main'&&x.status==='completed'&&x.conclusion==='success');
 if(!run||!id(run.id)||!id(run.run_attempt)||!time(run.updated_at)||Date.parse(run.updated_at)>Date.parse(now)+300000)fail();
 const jobs=JSON.parse(await read(API+'/actions/runs/'+run.id+'/attempts/'+run.run_attempt+'/jobs?per_page=100',1_000_000)).jobs;
 if(!Array.isArray(jobs))fail();
 const gen=jobs.find(j=>j.name==='generate'&&j.run_id===run.id&&j.status==='completed'&&j.conclusion==='success'&&id(j.id)&&j.steps?.some(s=>s.name==='Run archiver and scrapers'&&s.status==='completed'&&s.conclusion==='success'));
 const pub=jobs.find(j=>j.name==='publish / publish'&&j.run_id===run.id&&j.status==='completed'&&j.conclusion==='success');
 if(!gen||!pub)fail();
 const log=await read(API+'/actions/jobs/'+gen.id+'/logs',8_000_000);
 return {verifiedAt:parseRocketSuccess(log,run),runId:run.id,jobId:gen.id};
}
export function validateEvidence(e){
 if(!e||!time(e.verifiedAt)||!id(e.runId)||!id(e.jobId)||(e.method!==undefined&&!['rocket-job-log','reviewed-workflow'].includes(e.method)))fail();
 return e;
}
export function usableEvidence(e,changedAt,now){
 validateEvidence(e);if(!time(changedAt)||!time(now))return false;
 const t=Date.parse(e.verifiedAt),n=Date.parse(now);
 return t<=n&&t>=Date.parse(changedAt)&&n-t<=7*86400000;
}
