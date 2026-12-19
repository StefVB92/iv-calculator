import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createSandboxLedger} from './notification-ledger.mjs';
import {createSandboxTransport} from './notification-transport.mjs';
import {planNotices} from './notification-plan.mjs';
const repo='StefVB92/iv-calculator-schedule-test',branch='notification-ledger-test',token='fake-token';
const hash=(a,b)=>createHash(a).update(b).digest('hex');
const event=planNotices({schema:1,database:'iv',revision:5,notices:[{id:'published:5',kind:'published',ack:false}]})[0];
const id=event.eventId,other='iv:failure:2026-12-19',file=id=>'notice-ledger/'+hash('sha256',id)+'.json';
const h0='0'.repeat(39)+'1';let checks=0;
const eq=(a,b)=>{assert.deepEqual(a,b);checks++};
const rej=async(f,p)=>{await assert.rejects(f,p);checks++};
function fixture(){
 let head=h0,seq=1,commits=new Map([[h0,new Map()]]);const requests=[],issues=[],opts={};
 const response=(status,data)=>({status,json:async()=>structuredClone(data)});
 async function fetchImpl(url,o){
  const u=new URL(url);assert.equal(u.origin,'https://api.github.com');assert.equal(o.redirect,'error');assert.equal(o.headers.Authorization,'Bearer '+token);
  requests.push({url,method:o.method,body:o.body});
  if(u.pathname==='/graphql'){
   assert.equal(o.method,'POST');
   const {query,variables:{input}}=JSON.parse(o.body);
   assert.ok(query.includes('createCommitOnBranch'));
   assert.deepEqual(input.branch,{repositoryNameWithOwner:repo,branchName:branch});
   assert.deepEqual(Object.keys(input.fileChanges),['additions']);
   assert.equal(input.fileChanges.additions.length,1);
   const p=input.fileChanges.additions[0].path;assert.match(p,/^notice-ledger\/[a-f0-9]{64}\.json$/);
   const raw=Buffer.from(input.fileChanges.additions[0].contents,'base64').toString('utf8');
   if(opts.mutationDenied)return response(200,{errors:[{message:'no access'}]});
   if(input.expectedHeadOid!==head)return response(200,{errors:[{message:'stale head'}]});
   const copy=new Map(commits.get(head));copy.set(p,raw);head=(++seq).toString(16).padStart(40,'0');commits.set(head,copy);
   if(opts.lostMutation)throw Error('response lost');
   return response(200,{data:{createCommitOnBranch:{commit:{oid:head},ref:{name:branch}}}});
  }
  assert.ok(u.pathname.startsWith('/repos/'+repo));
  const p=u.pathname.slice(('/repos/'+repo).length);
  if(p==='')return response(200,{id:1498391812,full_name:repo,private:true,visibility:'private',archived:false,...opts.repo});
  if(p==='/git/ref/heads/'+branch)return opts.noRef?response(404,{}):response(200,{ref:'refs/heads/'+branch,object:{type:'commit',sha:head}});
  if(p.startsWith('/contents/')){
   assert.equal(o.method,'GET');if(opts.readDenied)return response(403,{});
   const path=p.slice('/contents/'.length),tree=commits.get(u.searchParams.get('ref'));assert.ok(tree);
   const raw=tree.get(path);if(raw===undefined)return response(404,{});
   const bytes=Buffer.from(raw);
   return response(200,{type:'file',path,encoding:'base64',content:bytes.toString('base64'),size:bytes.length,sha:opts.badBlob?'a'.repeat(40):hash('sha1',Buffer.concat([Buffer.from('blob '+bytes.length+'\0'),bytes]))});
  }
  if(p==='/issues'&&o.method==='GET')return response(200,opts.hideIssue?[]:issues);
  if(p==='/issues'&&o.method==='POST'){
   const data=JSON.parse(o.body),issue={...data,assignees:data.assignees.map(login=>({login})),number:issues.length+1,user:{login:'github-actions[bot]',id:41898282},state:'open'};
   issues.push(issue);if(opts.lostIssue)throw Error('issue response lost');return response(201,issue);
  }
  if(/^\/issues\/\d+$/.test(p)&&o.method==='GET')return response(200,issues[Number(p.split('/').pop())-1]);
  throw Error('unexpected request');
 }
 const ledger=(approved=true)=>createSandboxLedger({token,fetchImpl,writeApproved:approved});
 return {opts,requests,issues,ledger,transport:()=>createSandboxTransport({token,fetchImpl,ledger:ledger()}),record:i=>commits.get(head).get(file(i)),inject:(i,v)=>{const copy=new Map(commits.get(head));copy.set(file(i),v);head=(++seq).toString(16).padStart(40,'0');commits.set(head,copy)},mutations:()=>requests.filter(r=>r.url.endsWith('/graphql')).length,posts:()=>requests.filter(r=>r.method==='POST'&&r.url.endsWith('/issues')).length};
}
let f=fixture(),l=f.ledger();
eq(await l.read(id),null);eq(await l.reserve(id),true);
eq(await f.ledger().read(id),{state:'pending'});
eq(await f.ledger().reserve(id),false);eq(f.mutations(),1);
eq(Object.keys(JSON.parse(f.record(id))).sort(),['claim','eventId','schema','state']);
eq(f.record(id).includes(token),false);
await l.confirm(id,17);eq(await f.ledger().read(id),{state:'confirmed',number:17});
await f.ledger().confirm(id,17);eq(f.mutations(),2);
await rej(()=>l.confirm(id,18),/conflict/);eq(await l.reserve(id),false);eq(f.mutations(),2);
await l.confirm(other,42);eq(await l.read(other),{state:'confirmed',number:42});
eq(await l.read(id),{state:'confirmed',number:17});eq(f.mutations(),3);
await rej(()=>l.read('iv:../../secret'),/Invalid ledger event ID/);
await rej(()=>l.read('xp:published:5'),/Invalid ledger event ID/);
await rej(()=>l.read('iv:failure:2026-02-31'),/Invalid ledger event ID/);
await rej(()=>l.confirm(id,0),/Invalid issue/);eq(f.mutations(),3);
f=fixture();await rej(()=>f.ledger(false).reserve(id),/not approved/);eq(f.mutations(),0);
f=fixture();f.opts.repo={visibility:'public',private:false};await rej(()=>f.ledger().reserve(id),/destination/);eq(f.mutations(),0);
f=fixture();f.opts.repo={id:1};await rej(()=>f.ledger().reserve(id),/destination/);eq(f.mutations(),0);
f=fixture();f.opts.noRef=true;await rej(()=>f.ledger().reserve(id),/404/);eq(f.mutations(),0);
f=fixture();f.opts.readDenied=true;await rej(()=>f.ledger().reserve(id),/403/);eq(f.mutations(),0);
f=fixture();f.opts.mutationDenied=true;await rej(()=>f.ledger().reserve(id),/rejected/);eq(await f.ledger().read(id),null);
f=fixture();f.opts.lostMutation=true;eq(await f.ledger().reserve(id),false);eq(await f.ledger().read(id),{state:'pending'});eq(f.mutations(),1);
f.opts.lostMutation=false;eq(await f.ledger().reserve(id),false);eq(f.mutations(),1);
f=fixture();await f.ledger().reserve(id);f.opts.lostMutation=true;await f.ledger().confirm(id,9);eq(await f.ledger().read(id),{state:'confirmed',number:9});
f=fixture();await f.ledger().reserve(id);f.opts.badBlob=true;await rej(()=>f.ledger().read(id),/blob mismatch/);eq(f.mutations(),1);
f=fixture();f.inject(id,JSON.stringify({schema:1,eventId:other,state:'confirmed',number:1}));await rej(()=>f.ledger().reserve(id),/Invalid ledger record/);eq(f.mutations(),0);
f=fixture();f.inject(id,JSON.stringify({schema:1,eventId:id,state:'pending',claim:'a'.repeat(32),secret:'bad'}));await rej(()=>f.ledger().read(id),/Invalid ledger record/);
f=fixture();const claims=await Promise.all([f.ledger().reserve(id),f.ledger().reserve(id)]);eq(claims.filter(Boolean).length,1);eq(await f.ledger().read(id),{state:'pending'});
f=fixture();await f.ledger().reserve(id);const confirmations=await Promise.all([f.ledger().confirm(id,10),f.ledger().confirm(id,10)]);eq(confirmations.length,2);eq(await f.ledger().read(id),{state:'confirmed',number:10});
f=fixture();await f.ledger().reserve(id);const conflict=await Promise.allSettled([f.ledger().confirm(id,10),f.ledger().confirm(id,11)]);eq(conflict.filter(x=>x.status==='fulfilled').length,1);eq(conflict.filter(x=>x.status==='rejected').length,1);
// End-to-end adapter integration with mock GitHub and durable simulated branch.
f=fixture();const results=await Promise.all([f.transport().deliver(event),f.transport().deliver(event)]);eq(results.filter(x=>x.state==='created').length,1);eq(f.posts(),1);
eq(await f.ledger().read(id),{state:'confirmed',number:1});eq((await f.transport().deliver(event)).state,'reconciled');eq(f.posts(),1);
f=fixture();f.opts.lostIssue=true;eq((await f.transport().deliver(event)).state,'uncertain');eq(await f.ledger().read(id),{state:'pending'});
f.opts.hideIssue=true;eq((await f.transport().deliver(event)).state,'uncertain');eq(f.posts(),1);
f.opts.hideIssue=false;eq((await f.transport().deliver(event)).state,'reconciled');eq(await f.ledger().read(id),{state:'confirmed',number:1});eq(f.posts(),1);
f=fixture();f.opts.lostMutation=true;eq((await f.transport().deliver(event)).state,'uncertain');eq(f.posts(),0);eq(await f.ledger().read(id),{state:'pending'});
f.opts.lostMutation=false;eq((await f.transport().deliver(event)).state,'uncertain');eq(f.posts(),0);
console.log(JSON.stringify({checks,production:false,network:false}));
