import {test} from 'node:test';import assert from 'node:assert/strict';import {writerProbe} from './writer-probe.mjs';import {branches} from './writer-policy.mjs';
const id=n=>n.toString(16).padStart(40,'0'),rules={integrity:1,tag:2,stop:3,protected:4,iv:5,xp:6,ivReceipt:7,xpReceipt:8};
function fixture(db='iv',fault=''){
 const repo='StefVB-Automation/publication-pilot',heads=Object.fromEntries(branches.map((b,i)=>[b,id(i+1)])),commits=new Map(Object.values(heads).map(sha=>[sha,{sha,tree:{sha:id(20)}}]));
 const env={WRITER_DB:db,GITHUB_REPOSITORY:repo,GITHUB_SERVER_URL:'https://github.com',GITHUB_API_URL:'https://api.github.com',PILOT_REPOSITORY_ID:'1',PILOT_OWNER_ID:'2',PILOT_ACTOR_ID:'3',PILOT_APP_ID:'4',PILOT_INSTALLATION_ID:'5',GITHUB_REPOSITORY_ID:'1',GITHUB_REPOSITORY_OWNER_ID:'2',GITHUB_ACTOR_ID:'3',GITHUB_ACTOR:'owner',GITHUB_TRIGGERING_ACTOR:'owner',GITHUB_WORKFLOW_REF:`${repo}/.github/workflows/writer-${db}.yml@refs/heads/main`,GITHUB_EVENT_NAME:'workflow_dispatch',GITHUB_REF:'refs/heads/main',GITHUB_RUN_ATTEMPT:'1',GITHUB_SHA:heads.main,GITHUB_RUN_ID:'6',EXPECTED_HEADS:JSON.stringify(heads),EXPECTED_RULES:JSON.stringify(rules),PILOT_CLIENT_ID:'synthetic-client',ACTIONS_ID_TOKEN_REQUEST_URL:'https://mock.actions.githubusercontent.com/token',ACTIONS_ID_TOKEN_REQUEST_TOKEN:'synthetic-identity-credential',EXPECT_DENIED:fault==='deny'?'true':'false'};
 const perms={contents:'write',metadata:'read'},token='synthetic-installation-token',log=[];let closed=true,seq=100,clock=0,mints=0,revoked=0,writes=0;
 const resp=(status,json)=>({status,json:async()=>json});
 const fetcher=async(url,o)=>{
  const u=new URL(url),p=u.pathname,m=o.method,b=o.body?JSON.parse(o.body):null;
  if(u.hostname==='mock.actions.githubusercontent.com')return resp(200,{value:'mock.oidc.token'});
  if(p==='/app')return fault==='deny'?resp(401,{message:'Federated credential authentication failed'}):resp(200,{id:4,owner:{type:'Organization',id:2},client_id:env.PILOT_CLIENT_ID,permissions:perms});
  if(p.endsWith('/installation')&&m==='GET')return resp(200,{id:5,app_id:4,account:{id:2},repository_selection:'selected',suspended_at:null,permissions:perms});
  if(p.endsWith('/access_tokens')){mints++;return resp(201,{token,permissions:perms,expires_at:new Date(Date.now()+3600000).toISOString()});}
  if(p==='/installation/token'&&m==='DELETE'){revoked++;return resp(204,null);}
  if(p==='/installation/repositories')return resp(200,{total_count:1,repositories:[{id:fault==='scope'?99:1,full_name:repo,private:false}]});
  if(p.endsWith('/git/matching-refs/heads/'))return resp(200,Object.entries(heads).map(([b,sha])=>({ref:'refs/heads/'+b,object:{type:'commit',sha}})));
  if(p.endsWith('/git/matching-refs/tags/')||p.endsWith('/releases'))return resp(200,[]);
  if(p.endsWith('/rulesets'))return resp(200,Object.values(rules).map(id=>({id,enforcement:id===3&&!closed?'disabled':'active'})));
  if(p.includes('/rules/branches/')){const b=p.split('/').at(-1),i=branches.indexOf(b);return resp(200,[...['creation','deletion','non_fast_forward'].map(type=>({ruleset_id:1,type})),{ruleset_id:[4,5,6,7,8][i],type:'update'},...(i&&closed?[{ruleset_id:3,type:'update'}]:[])]);}
  if(p.includes('/git/commits/')&&m==='GET')return resp(200,commits.get(p.split('/').at(-1)));
  if(p.endsWith('/git/trees')&&m==='POST')return resp(201,{sha:id(seq++)});
  if(p.endsWith('/git/commits')&&m==='POST'){const sha=id(seq++);commits.set(sha,{sha,parents:b.parents.map(sha=>({sha})),tree:{sha:b.tree},message:b.message});return resp(201,{sha});}
  if(p.includes('/git/refs/heads/')&&m==='PATCH'){
   const target=p.split('/').at(-1);assert.equal(b.force,false);assert.equal(commits.get(b.sha).parents[0].sha,heads[target]);
   if(closed||target!==db+'-package'){if(fault==='generic')return resp(422,{message:'Validation Failed'});if(fault==='cross'&&!closed&&target!==db+'-package')return resp(200,{object:{sha:b.sha}});return resp(409,{message:'Repository rule violations found'});}
   heads[target]=b.sha;writes++;return resp(200,{object:{sha:b.sha}});
  }
  throw Error('Unhandled fixture request '+p);
 };
 const emit=x=>{log.push(x);if(x.phase==='READY-OPEN-ONLY-SUPERVISED'&&fault!=='timeout')closed=false;if(x.phase==='OWN-WRITE-CLOSE-HARD-STOP-NOW')closed=true;};
 return {env,fetcher,emit,pause:async ms=>{clock+=fault==='timeout'?601000:ms;},mono:()=>clock,log,heads,stats:()=>({mints,revoked,writes,closed})};
}
const run=f=>writerProbe(f.env,f.fetcher,f.emit,f.pause,f.mono);
for(const db of ['iv','xp'])test(`${db}: closed denial, own single update, four protected denials, delayed denial`,async()=>{const f=fixture(db);await run(f);assert.deepEqual(f.stats(),{mints:1,revoked:1,writes:1,closed:true});assert.equal(f.log.filter(v=>v.phase==='protected-ref-denial').length,4);assert.equal(f.log.at(-1).phase,'PASS');});
test('cutoff denies before installation token',async()=>{const f=fixture('iv','deny');await run(f);assert.equal(f.stats().mints,0);assert.equal(f.log[0].status,401);});
for(const fault of ['scope','generic','cross','timeout'])test(`${fault} remains HOLD and revokes, no own update`,async()=>{const f=fixture('iv',fault);await assert.rejects(run(f));assert.equal(f.stats().revoked,1);assert.equal(f.stats().writes,0);assert(!f.log.some(v=>v.phase==='PASS'));});
