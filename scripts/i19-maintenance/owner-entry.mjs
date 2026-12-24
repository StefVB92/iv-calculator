import {maintenanceGitStore} from './git-store.mjs';
import {githubOwnerDelivery} from './owner-delivery.mjs';
import {runOwnerCheck} from './owner-check.mjs';
import {stateKey} from './maintenance-entry.mjs';
import {due,PLANNING} from './schedule-policy.mjs';
// Executed in the existing private repo; public app checkout is read-only.
const dir=process.argv[2];if(!dir)throw Error('Missing public repository checkout');
const delivery=githubOwnerDelivery({token:process.env.GH_TOKEN});
for(const database of ['iv','xp']){
 const enabled=process.env[`I19_${database.toUpperCase()}_MONITOR`]==='true';if(!enabled)continue;
 try{const key=stateKey(process.env[`${database.toUpperCase()}_STATE_KEY`]),store=maintenanceGitStore(dir,database,key);const now=Date.now();const results=await runOwnerCheck({database,store,key,delivery,now,due:due(database,now),deadlineMinute:PLANNING[database].deadline});console.log(JSON.stringify({database,results}));if(results.some(r=>r.status==='pending'))process.exitCode=1;}catch{console.error(`${database.toUpperCase()} owner check unavailable`);process.exitCode=1;}
}
