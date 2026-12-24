// Activation entry for the future native workflow. The approved-source module
// is intentionally NOT present until D9.5 wires actual authorized intake.
import {maintenanceGitStore} from './git-store.mjs';
import {runMaintenanceCycle,dispatchTimeline} from './run-cycle.mjs';
export function stateKey(raw){if(typeof raw!=='string'||!/^[a-f0-9]{64}$/i.test(raw))throw Error('Missing database state key');return Buffer.from(raw,'hex');}
async function main(){
 const database=process.argv[2],kind=process.argv[3]||'daily';if(!['iv','xp'].includes(database)||!['daily','manual','pause','enable','stop'].includes(kind))throw Error('Invalid maintenance request');
 const readGate=()=>process.env.I19_ACTIVATED==='true';if(!readGate())return;
 const key=stateKey(process.env.I19_STATE_KEY),store=maintenanceGitStore(process.cwd(),database,key),request={kind,...(kind==='enable'?{enableApproved:true}:{})};
 let source={};if(['daily','manual'].includes(kind)){
  // Only trusted, reviewed local source adapter. No source fetch at module
  // initialization: the cycle reserves an eligible attempt before intake.
  const adapter=await import('./approved-source.mjs');source=await adapter.configuration(database);
 }
 const result=await runMaintenanceCycle(database,{store,key,request,now:Date.now(),activationApproved:true,...source},{readGate,notifyTimeline:db=>dispatchTimeline(db,process.env.GH_TOKEN)});
 console.log(JSON.stringify({database,status:result.status,published:result.published,timelinePending:result.timelinePending===true}));
}
if(process.argv[1]&&import.meta.url===new URL(`file://${process.argv[1]}`).href)main().catch(()=>{console.error('Database maintenance could not complete; inspect the private diagnostic or configured source.');process.exitCode=1;});
