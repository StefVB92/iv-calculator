// Inactive synthetic federation writer probe policy. No actual token or network.
// A separately read-back exact configuration is required prior to staging.
const require=(ok,label)=>{if(!ok)throw Error(label);};
const id=s=>typeof s==='string'&&/^[1-9][0-9]{0,15}$/.test(s)&&Number.isSafeInteger(Number(s));
const sha=s=>typeof s==='string'&&/^[a-f0-9]{40}$/.test(s)&&!/^0+$/.test(s);
const exact=(v,k)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).sort().join(',')===k.split(',').sort().join(',');
export const branches=['main','iv-package','xp-package','iv-receipts','xp-receipts'];
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const sorted=v=>[...v].sort();
const integrity=['creation','deletion','non_fast_forward'];
export function context(e){
 const db=e.WRITER_DB,repo=e.GITHUB_REPOSITORY;
 require(['iv','xp'].includes(db)&&repo==='StefVB-Automation/publication-pilot'&&e.GITHUB_SERVER_URL==='https://github.com'&&e.GITHUB_API_URL==='https://api.github.com','Unexpected synthetic repository');
 require(['PILOT_REPOSITORY_ID','PILOT_OWNER_ID','PILOT_ACTOR_ID','PILOT_APP_ID','PILOT_INSTALLATION_ID'].every(k=>id(e[k]))&&e.GITHUB_REPOSITORY_ID===e.PILOT_REPOSITORY_ID&&e.GITHUB_REPOSITORY_OWNER_ID===e.PILOT_OWNER_ID&&e.GITHUB_ACTOR_ID===e.PILOT_ACTOR_ID&&e.GITHUB_ACTOR===e.GITHUB_TRIGGERING_ACTOR,'Unexpected pilot identity');
 require(e.GITHUB_WORKFLOW_REF===`${repo}/.github/workflows/writer-${db}.yml@refs/heads/main`&&e.GITHUB_EVENT_NAME==='workflow_dispatch'&&e.GITHUB_REF==='refs/heads/main'&&e.GITHUB_RUN_ATTEMPT==='1'&&sha(e.GITHUB_SHA)&&id(e.GITHUB_RUN_ID),'Unexpected pilot workflow');
 const refs=JSON.parse(e.EXPECTED_HEADS??'null'),rules=JSON.parse(e.EXPECTED_RULES??'null');
 require(exact(refs,branches.join(','))&&branches.every(k=>sha(refs[k]))&&refs.main===e.GITHUB_SHA,'Invalid expected refs');
 require(exact(rules,'integrity,tag,stop,protected,iv,xp,ivReceipt,xpReceipt')&&Object.values(rules).every(n=>Number.isSafeInteger(n)&&n>0)&&new Set(Object.values(rules)).size===8,'Invalid expected rule identity');
 return {db,repo,refs,rules,branch:`${db}-package`};
}
export function scope(p,level='write'){return p&&p.contents===level&&Object.entries(p).every(([k,v])=>['contents','metadata'].includes(k)&&v===(k==='contents'?level:'read'));}
export function verifyInventory(rows,refs){require(Array.isArray(rows)&&rows.length===branches.length&&new Set(rows.map(x=>x.ref)).size===branches.length&&rows.every(x=>x.object?.type==='commit'&&branches.some(b=>x.ref==='refs/heads/'+b&&x.object.sha===refs[b])),'Unexpected ref inventory');}
export function verifyRules(inventory,applied,ctx){
 const r=ctx.rules;
 require(Array.isArray(inventory)&&inventory.length===8&&new Set(inventory.map(x=>x.id)).size===8&&inventory.every(x=>Object.values(r).includes(x.id)&&(x.id===r.stop?['active','disabled'].includes(x.enforcement):x.enforcement==='active')),'Unexpected rule inventory');
 const closed=inventory.find(x=>x.id===r.stop).enforcement==='active';let coherent=true;
 for(const b of branches){
  const actual={};require(Array.isArray(applied[b]),'Missing applied rules');for(const rule of applied[b]){(actual[rule.ruleset_id]??=[]).push(rule.type);}
  const expected={[r.integrity]:integrity};
  if(b==='main')expected[r.protected]=['update'];
  else if(b==='iv-package')expected[r.iv]=['update'];
  else if(b==='xp-package')expected[r.xp]=['update'];
  else if(b==='iv-receipts')expected[r.ivReceipt]=['update'];
  else expected[r.xpReceipt]=['update'];
  // Stop covers both packages and both acceptance refs, never main.
  const stop=actual[r.stop];if(b!=='main'){if(stop!==undefined)require(equal(sorted(stop),sorted(['update'])),'Unexpected stop rules');if((stop!==undefined)!==closed)coherent=false;delete actual[r.stop];}
  require(equal(Object.keys(actual).sort(),Object.keys(expected).sort())&&Object.keys(expected).every(k=>equal(sorted(actual[k]),sorted(expected[k]))),'Unexpected applied rules');
 }
 return coherent?closed:null;
}
export function explicitDenial(r){return [409,422].includes(r.status)&&/repository rule violations found|cannot update this protected ref|gh013/i.test(JSON.stringify(r.json));}
