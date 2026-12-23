// Inactive read-only pilot template. Never run from a personal/production repo.
import {pathToFileURL} from 'node:url';
class PilotCheckError extends Error {}
const require=(ok,label)=>{if(!ok)throw new PilotCheckError(label);};
// Only fixed internal labels and numeric HTTP statuses may reach diagnostics.
export function safeFailure(error){return error instanceof PilotCheckError?error.message:'unexpected transport or runtime failure';}
const safeStatus=status=>Number.isInteger(status)&&status>=100&&status<=599?status:null;
const integer=x=>Number.isSafeInteger(x)&&x>0;
const id=s=>typeof s==='string'&&/^[1-9][0-9]{0,15}$/.test(s)&&integer(Number(s));
const scope=p=>p&&p.contents==='read'&&Object.entries(p).every(([k,v])=>['contents','metadata'].includes(k)&&v==='read');
const oid=s=>typeof s==='string'&&/^[a-f0-9]{40}$/.test(s);
export async function pilot(env,fetcher,report=()=>{},diagnose=()=>{}){
 const e=env,repo=e.PILOT_REPOSITORY,client=e.PILOT_CLIENT_ID,mode=e.PILOT_MODE;
 require(['allow','deny'].includes(mode)&&['true','false'].includes(e.PILOT_EXPECT_DENIED),'pilot mode invalid');const expectDenied=mode==='deny'||e.PILOT_EXPECT_DENIED==='true';
 require(typeof repo==='string'&&/^[a-zA-Z0-9-]+\/federation-pilot$/.test(repo)&&!/^StefVB92\//i.test(repo),'pilot repository invalid');
 require(['PILOT_REPOSITORY_ID','PILOT_OWNER_ID','PILOT_ACTOR_ID','PILOT_APP_ID','PILOT_INSTALLATION_ID'].every(k=>id(e[k]))&&typeof client==='string'&&/^[A-Za-z0-9_.-]{5,100}$/.test(client),'pilot identity invalid');
 require(e.GITHUB_REPOSITORY===repo&&e.GITHUB_REPOSITORY_ID===e.PILOT_REPOSITORY_ID&&e.GITHUB_REPOSITORY_OWNER_ID===e.PILOT_OWNER_ID&&e.GITHUB_ACTOR_ID===e.PILOT_ACTOR_ID&&e.GITHUB_ACTOR===e.GITHUB_TRIGGERING_ACTOR&&e.GITHUB_REF==='refs/heads/main'&&e.GITHUB_EVENT_NAME==='workflow_dispatch'&&e.GITHUB_RUN_ATTEMPT==='1'&&oid(e.GITHUB_SHA)&&e.GITHUB_SERVER_URL==='https://github.com'&&e.GITHUB_API_URL==='https://api.github.com','pilot execution context rejected');
 require(e.GITHUB_WORKFLOW_REF===`${repo}/.github/workflows/federation-${mode}.yml@refs/heads/main`,'unexpected workflow path');
 const api='https://api.github.com',url=new URL(e.ACTIONS_ID_TOKEN_REQUEST_URL??'https://invalid.invalid');
 require(url.protocol==='https:'&&url.hostname.endsWith('.actions.githubusercontent.com')&&!url.username&&!url.password&&!url.port&&typeof e.ACTIONS_ID_TOKEN_REQUEST_TOKEN==='string'&&e.ACTIONS_ID_TOKEN_REQUEST_TOKEN.length>20,'unexpected identity issuer request');
 url.searchParams.set('audience','https://github.com/login/oauth');
 const request=async (u,token,method='GET',body)=>{
  const res=await fetcher(u,{method,headers:{Authorization:`Bearer ${token}`,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2026-03-10',...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),redirect:'error',signal:AbortSignal.timeout(20000)});
  return {status:res.status,json:res.status===204?null:await res.json()};
 };
 const oi=await request(url.toString(),e.ACTIONS_ID_TOKEN_REQUEST_TOKEN);diagnose({phase:'oidc',status:safeStatus(oi.status)});require(oi.status===200&&typeof oi.json?.value==='string'&&oi.json.value.split('.').length===3,'OIDC token unavailable');const jwt=oi.json.value;
 const query='?client_id='+encodeURIComponent(client),app=await request(api+'/app'+query,jwt);diagnose({phase:'app-self',status:safeStatus(app.status)});
 if(expectDenied){
  require(app.status===401&&typeof app.json?.message==='string'&&/federated credential authentication failed/i.test(app.json.message),'untrusted workflow was not explicitly denied');report({mode,expectedDenial:true,appSelfRead:401,tokenMinted:false,productionWrite:false});return;
 }
 const owner=repo.split('/')[0],appId=Number(e.PILOT_APP_ID),installationId=Number(e.PILOT_INSTALLATION_ID),repoId=Number(e.PILOT_REPOSITORY_ID),ownerId=Number(e.PILOT_OWNER_ID);
 require(app.status===200,'App self authentication rejected');
 require(app.json?.id===appId,'App ID mismatch');
 require(app.json.owner?.id===ownerId&&app.json.owner?.type==='Organization','App owner mismatch');
 require(app.json.client_id===client,'App client ID mismatch');
 // GitHub's documented GET /app response can omit public. Only a private,
 // organization-owned App can federate; the owner configuration is read back
 // separately before this probe. An explicitly present non-false value fails.
 const visibilityFieldPresent=Object.hasOwn(app.json,'public');
 require(!visibilityFieldPresent||app.json.public===false,'App visibility mismatch');
 require(!Object.hasOwn(app.json,'installations_count')||app.json.installations_count===1,'unexpected App installation count');
 require(scope(app.json.permissions),'unexpected App or App permissions');
 const inst=await request(api+'/repos/'+repo+'/installation'+query,jwt);diagnose({phase:'installation',status:safeStatus(inst.status)});require(inst.status===200,'App installation read rejected');require(inst.json?.id===installationId&&inst.json.app_id===appId,'App installation identity mismatch');require(inst.json.account?.id===ownerId,'App installation owner mismatch');require(inst.json.repository_selection==='selected'&&inst.json.suspended_at===null,'App installation selection or suspension mismatch');require(scope(inst.json.permissions),'unexpected App installation or permissions');
 let token=null,result=null;
 try {
  const mint=await request(api+`/app/installations/${installationId}/access_tokens`+query,jwt,'POST',{repository_ids:[repoId],permissions:{contents:'read'}});
  if(mint.status===201&&typeof mint.json?.token==='string')token=mint.json.token;
  diagnose({phase:'mint',status:safeStatus(mint.status)});
  require(token&&scope(mint.json.permissions)&&Number.isFinite(Date.parse(mint.json.expires_at))&&Date.parse(mint.json.expires_at)>Date.now()&&Date.parse(mint.json.expires_at)<=Date.now()+3660000,'read-only scoped installation token not issued');
  const list=await request(api+'/installation/repositories?per_page=100',token);diagnose({phase:'repo-list',status:safeStatus(list.status)});require(list.status===200&&list.json.total_count===1&&list.json.repositories?.length===1&&list.json.repositories[0].id===repoId&&list.json.repositories[0].full_name===repo&&list.json.repositories[0].private===false,'unexpected installation repo scope');
  const ref=await request(api+'/repos/'+repo+'/git/ref/heads/main',token);diagnose({phase:'read-main',status:safeStatus(ref.status)});require(ref.status===200&&ref.json.ref==='refs/heads/main'&&ref.json.object?.sha===e.GITHUB_SHA,'pilot main ref changed or unavailable');
  result={mode,appSelfRead:200,installationRead:200,tokenMinted:true,contentsReadOnly:true,selectedRepoCount:1,exactMain:true,appVisibilityField:visibilityFieldPresent?'private':'omitted',productionWrite:false};
 }finally{if(token){const rev=await request(api+'/installation/token',token,'DELETE');token=null;diagnose({phase:'revoke',status:safeStatus(rev.status)});require(rev.status===204,'pilot token revocation not confirmed');}}
 require(result,'pilot verification incomplete');report({...result,tokenRevoked:true});
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 // Deliberately never print thrown fetch errors, URLs, response bodies, or tokens.
 try{await pilot(process.env,fetch,x=>console.log(JSON.stringify(x)),x=>console.log(JSON.stringify(x)));}catch(error){console.error('Federation pilot HOLD: '+safeFailure(error)+'. No production write attempted.');process.exitCode=1;}
}
