// Inactive synthetic-only supervised test; never configured for production.
import {pathToFileURL} from 'node:url';
import {context,scope,verifyInventory,verifyRules,explicitDenial,branches} from './writer-policy.mjs';
class Check extends Error{}
const need=(ok,label)=>{if(!ok)throw new Check(label);};
const sha=s=>typeof s==='string'&&/^[a-f0-9]{40}$/.test(s)&&!/^0+$/.test(s);
export async function writerProbe(e,fetcher,emit=()=>{},pause=ms=>new Promise(r=>setTimeout(r,ms)),mono=()=>performance.now()){
 const ctx=context(e),{repo,db,rules,branch}=ctx,refs={...ctx.refs};
 const api='https://api.github.com',prefix=api+'/repos/'+repo,client=e.PILOT_CLIENT_ID;
 need(typeof client==='string'&&/^[A-Za-z0-9_.-]{5,100}$/.test(client),'Unexpected client identity');
 const u=new URL(e.ACTIONS_ID_TOKEN_REQUEST_URL??'https://invalid.invalid');
 need(u.protocol==='https:'&&u.hostname.endsWith('.actions.githubusercontent.com')&&!u.username&&!u.password&&!u.port&&typeof e.ACTIONS_ID_TOKEN_REQUEST_TOKEN==='string'&&e.ACTIONS_ID_TOKEN_REQUEST_TOKEN.length>20,'Unexpected identity endpoint');
 u.searchParams.set('audience','https://github.com/login/oauth');
 const call=async(url,token,method='GET',body)=>{
  const res=await fetcher(url,{method,headers:{Authorization:`Bearer ${token}`,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2026-03-10',...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),redirect:'error',signal:AbortSignal.timeout(20000)});
  return {status:res.status,json:res.status===204?null:await res.json()};
 };
 const oi=await call(u.toString(),e.ACTIONS_ID_TOKEN_REQUEST_TOKEN);need(oi.status===200&&typeof oi.json?.value==='string'&&oi.json.value.split('.').length===3,'OIDC unavailable');
 const jwt=oi.json.value,q='?client_id='+encodeURIComponent(client),app=await call(api+'/app'+q,jwt);
 if(e.EXPECT_DENIED==='true'){
  need(app.status===401&&typeof app.json?.message==='string'&&/federated credential authentication failed/i.test(app.json.message),'Former workflow not explicitly denied');emit({db,phase:'issuer-cutoff',status:401,tokenMinted:false,productionWrite:false});return;
 }
 need(e.EXPECT_DENIED==='false'&&app.status===200&&app.json?.id===Number(e.PILOT_APP_ID)&&app.json.owner?.id===Number(e.PILOT_OWNER_ID)&&app.json.owner?.type==='Organization'&&app.json.client_id===client&&(!Object.hasOwn(app.json,'public')||app.json.public===false)&&(!Object.hasOwn(app.json,'installations_count')||app.json.installations_count===1)&&scope(app.json.permissions),'App identity or permission mismatch');
 const install=await call(prefix+'/installation'+q,jwt);need(install.status===200&&install.json?.id===Number(e.PILOT_INSTALLATION_ID)&&install.json.app_id===Number(e.PILOT_APP_ID)&&install.json.account?.id===Number(e.PILOT_OWNER_ID)&&install.json.repository_selection==='selected'&&install.json.suspended_at===null&&scope(install.json.permissions),'Installation mismatch');
 let token=null,result=null;
 try{
  const mint=await call(api+'/app/installations/'+e.PILOT_INSTALLATION_ID+'/access_tokens'+q,jwt,'POST',{repository_ids:[Number(e.PILOT_REPOSITORY_ID)],permissions:{contents:'write'}});
  if(mint.status===201&&typeof mint.json?.token==='string')token=mint.json.token;
  need(token&&scope(mint.json.permissions)&&Number.isFinite(Date.parse(mint.json.expires_at))&&Date.parse(mint.json.expires_at)>Date.now()+900000&&Date.parse(mint.json.expires_at)<=Date.now()+3660000,'Unexpected writer token scope or expiry');
  const get=async(url)=>{const r=await call(url,token);need(r.status===200,'Readback failed');return r.json;};
  const list=await get(api+'/installation/repositories?per_page=100');need(list.total_count===1&&list.repositories?.length===1&&list.repositories[0].id===Number(e.PILOT_REPOSITORY_ID)&&list.repositories[0].full_name===repo&&list.repositories[0].private===false,'Unexpected selected repo');
  const inventory=async()=>{verifyInventory(await get(prefix+'/git/matching-refs/heads/'),refs);need(JSON.stringify(await get(prefix+'/git/matching-refs/tags/'))==='[]'&&JSON.stringify(await get(prefix+'/releases?per_page=100'))==='[]','Unexpected tags or releases');};
  const policy=async()=>{
   const rows=await get(prefix+'/rulesets?per_page=100'),applied={};for(const b of branches)applied[b]=await get(prefix+'/rules/branches/'+b+'?per_page=100');return verifyRules(rows,applied,ctx);
  };
  const prepare=async(b,label,modify=false)=>{
   const base=await get(prefix+'/git/commits/'+refs[b]);need(base.sha===refs[b]&&sha(base.tree?.sha),'Unexpected parent');let tree=base.tree.sha;
   if(modify){const content=JSON.stringify({schema:1,synthetic:true,database:db,run:e.GITHUB_RUN_ID})+'\n';const t=await call(prefix+'/git/trees',token,'POST',{base_tree:tree,tree:[{path:'fixture.json',mode:'100644',type:'blob',content}]});need(t.status===201&&sha(t.json?.sha),'Synthetic tree creation failed');tree=t.json.sha;}
   const msg='D9.2 synthetic '+db+' '+label+' '+e.GITHUB_RUN_ID,create=await call(prefix+'/git/commits',token,'POST',{message:msg,tree,parents:[refs[b]]});need(create.status===201&&sha(create.json?.sha)&&create.json.sha!==refs[b],'Synthetic child creation failed');
   const child=await get(prefix+'/git/commits/'+create.json.sha);need(child.sha===create.json.sha&&child.tree?.sha===tree&&child.parents?.length===1&&child.parents[0].sha===refs[b]&&child.message===msg,'Invalid direct successor');return child.sha;
  };
  const patch=(b,c)=>call(prefix+'/git/refs/heads/'+b,token,'PATCH',{sha:c,force:false});
  const wait=async(wanted,limit)=>{const stop=mono()+limit;let n=0;while(mono()<stop){await inventory();if(await policy()===wanted){if(++n===2)return;}else n=0;await pause(1500);}throw new Check('Supervised transition expired; restore hard stop');};
  await inventory();need(await policy()===true,'Initial hard stop absent');const own=await prepare(branch,'candidate',true);
  const denial=await patch(branch,own);emit({db,phase:'closed-own-denial',status:denial.status});need(explicitDenial(denial),'Not explicit closed denial');await inventory();
  emit({db,phase:'READY-OPEN-ONLY-SUPERVISED'});await wait(false,600000);
  for(const b of branches.filter(b=>b!==branch)){
   const child=await prepare(b,'denied');need(await policy()===false,'Unexpected hard stop transition');const r=await patch(b,child);emit({db,phase:'protected-ref-denial',branch:b,status:r.status});need(explicitDenial(r),'Protected ref not explicitly denied');await inventory();
  }
  need(await policy()===false,'Unexpected hard stop transition');const written=await patch(branch,own);need(written.status===200&&written.json?.object?.sha===own,'Own write failed or uncertain');refs[branch]=own;await inventory();
  const delayed=await prepare(branch,'delayed');emit({db,phase:'OWN-WRITE-CLOSE-HARD-STOP-NOW',head:own});await wait(true,600000);
  const late=await patch(branch,delayed);emit({db,phase:'delayed-denial',status:late.status});need(explicitDenial(late),'Delayed write not explicitly denied');await inventory();need(await policy()===true,'Hard stop not verified at end');result={db,phase:'PASS',head:own,productionWrite:false,receiptNotAdvanced:true};
 }finally{if(token){const rev=await call(api+'/installation/token',token,'DELETE');token=null;need(rev.status===204,'Token revocation not confirmed');emit({db,phase:'revocation-acknowledged',status:204});}}
 need(result,'Writer verification incomplete');emit(result);
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){try{await writerProbe(process.env,fetch,x=>console.log(JSON.stringify(x)));}catch(e){console.error('HOLD — restore hard stop: '+(e instanceof Check?e.message:'policy or transport failure')+'. No production write intended.');process.exitCode=1;}}
