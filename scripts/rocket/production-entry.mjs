// Production entry point is inert until explicit activation and approved main workflow.
import fs from 'node:fs';
import {remoteStore} from './remote-store.mjs';
import {runOnce} from './production-cycle.mjs';
import {liveEffects} from './live-effects.mjs';
const env=process.env,repo='StefVB92/iv-calculator';
try{
 if(env.ROCKET_ACTIVATED!=='true'||env.GITHUB_ACTIONS!=='true'||env.GITHUB_REPOSITORY!==repo||env.GITHUB_REF!=='refs/heads/main'||!['schedule','workflow_dispatch'].includes(env.GITHUB_EVENT_NAME))throw Error('Production gate closed');
 const secret=env.ROCKET_STATE_KEY??'';
 if(!/^[a-f0-9]{64}$/.test(secret))throw Error('Missing durable state key');
 const key=Buffer.from(secret,'hex');
 const request={kind:env.GITHUB_EVENT_NAME==='schedule'?'daily':env.ROCKET_REQUEST};
 if(!['initialize','daily','manual','status','enable','pause','approve','recover','ack'].includes(request.kind))throw Error('Invalid operation');
 if(request.kind==='approve'||request.kind==='recover'){
  if(!/^[1-9]\d*$/.test(env.ROCKET_REVISION??''))throw Error('Invalid revision');
  request.revision=Number(env.ROCKET_REVISION);
 }
 if(request.kind==='approve'){if(!/^[a-f0-9]{64}$/.test(env.ROCKET_HASH??''))throw Error('Invalid approval hash');request.sourceHash=env.ROCKET_HASH}
 if(request.kind==='recover')request.recoveryApproved=env.ROCKET_RECOVERY_APPROVED==='true';
 if(request.kind==='ack')request.id=env.ROCKET_NOTICE_ID;
 const iv=JSON.parse(fs.readFileSync('scripts/rocket/reference-seed.json','utf8'));
 const store=remoteStore({dir:process.cwd(),remote:'https://github.com/'+repo,ref:'refs/heads/rocket-data',iv,key});
 const manifest=JSON.parse(fs.readFileSync('scripts/rocket/independent-baseline/manifest.json','utf8'));
 const payload=fs.readFileSync('scripts/rocket/independent-baseline/'+manifest.file,'utf8');
 const baseline=JSON.parse(fs.readFileSync('rocket-data-preview.json','utf8'));
 const report=await runOnce({store,iv,key,request,effects:liveEffects(),activationApproved:true,independent:true,managedReference:true,approvedBaseline:{manifest,payload,baseline}});
 const output=JSON.stringify(report);console.log(output);
 if(env.GITHUB_STEP_SUMMARY)fs.appendFileSync(env.GITHUB_STEP_SUMMARY,'## Rocket database control\n\n```json\n'+output+'\n```\n');
 // GitHub failed-run notification is an opt-in account setting; no delivery assumed.
 if(report.newNotices.some(n=>n.kind==='review'||n.kind==='source-failure'))process.exitCode=2;
}catch{console.error('Rocket operation blocked or failed. Inspect workflow configuration and latest state.');process.exitCode=1}
