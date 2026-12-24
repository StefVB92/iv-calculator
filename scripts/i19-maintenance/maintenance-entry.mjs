// Activation entry for the future native workflow. IV numeric intake is wired;
// XP publication stays held until its independent evidence is admitted.
import {maintenanceGitStore} from './git-store.mjs';
import {runMaintenanceCycle,dispatchTimeline} from './run-cycle.mjs';
export function stateKey(raw){if(typeof raw!=='string'||!/^[a-f0-9]{64}$/i.test(raw))throw Error('Missing database state key');return Buffer.from(raw,'hex');}
async function main(){
 const database=process.argv[2],kind=process.argv[3]||'daily';if(!['iv','xp'].includes(database)||!['daily','manual','pause','enable','stop','migrate'].includes(kind))throw Error('Invalid maintenance request');
 const readGate=()=>process.env.I19_ACTIVATED==='true';if(!readGate())return;
 console.log('Maintenance: validating configured state key format');
 const key=stateKey(process.env.I19_STATE_KEY);console.log('Maintenance: key format valid');
 const store=maintenanceGitStore(process.cwd(),database,key),request={kind,...(kind==='enable'?{enableApproved:true}:{})};
 if(kind==='migrate'){
  if(database!=='iv')throw Error('XP migration held');
  const {migrateRev5,readHistoricalInputs}=await import('./migration-entry.mjs');
  console.log('Maintenance: migration module loaded');
  const result=migrateRev5({store,key,readGate,readBytes:()=>readHistoricalInputs(process.cwd())});
  console.log(JSON.stringify({database,...result}));return;
 }
 let source={};if(['daily','manual'].includes(kind)){
  // Only trusted, reviewed local source adapter. No source fetch at module
  // initialization: the cycle reserves an eligible attempt before intake.
  const adapter=await import('./approved-source.mjs');source=await adapter.configuration(database);
 }
 const result=await runMaintenanceCycle(database,{store,key,request,now:Date.now(),activationApproved:true,...source},{readGate,notifyTimeline:db=>dispatchTimeline(db,process.env.GH_TOKEN)});
 console.log(JSON.stringify({database,status:result.status,published:result.published,timelinePending:result.timelinePending===true}));
}
if(process.argv[1]&&import.meta.url===new URL(`file://${process.argv[1]}`).href)main().catch(error=>{const safe=new Set(['Missing database state key','Legacy head differs from reviewed Rev5; review required','Migration must preserve paused Rev5','Historical source unavailable','Missing target branch','Missing private maintenance envelope','Disabled or stale maintenance run','Paused or concurrent update','Database advanced after push; inspect latest','Invalid database file mode']);const reason=safe.has(error?.message)?error.message:Number.isInteger(error?.status)?'Git subprocess failed (exit '+error.status+')':'See last maintenance stage';console.error('Database maintenance could not complete: '+reason);process.exitCode=1;});
