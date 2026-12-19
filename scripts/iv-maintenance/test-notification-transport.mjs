import assert from 'node:assert/strict';
import {createSandboxTransport} from './notification-transport.mjs';
import {planNotices} from './notification-plan.mjs';
import {evaluateWatch} from './watchdog.mjs';
const repo='StefVB92/iv-calculator-schedule-test',token='test-not-a-real-token';
const [published,blocked,failed]=planNotices({schema:1,database:'iv',revision:5,notices:[
 {id:'published:5',kind:'published',ack:false},{id:'review:5',kind:'review',ack:false},
 {id:'blocked:'+'a'.repeat(64),kind:'blocked',ack:false},{id:'failure:2026-12-19',kind:'source-failure',ack:false}]});
const missing=evaluateWatch({projection:null,currentHead:null,gate:'unknown',now:Date.parse('2026-12-19T09:00:00Z')}).notice;
let checks=0;const eq=(a,b)=>{assert.deepEqual(a,b);checks++};
const rejects=async(f,p)=>{await assert.rejects(f,p);checks++};
function fixture(){
 const issues=[],ledgerMap=new Map(),requests=[];
 let options={};
 const ledger={async read(id){return ledgerMap.get(id)??null},async reserve(id){if(ledgerMap.has(id))return false;ledgerMap.set(id,{state:'pending'});return true},async confirm(id,number){if(options.confirmFail)throw Error('lost ledger');ledgerMap.set(id,{state:'confirmed',number})}};
 const fetchImpl=async(url,o)=>{
  requests.push({url,method:o.method});assert.equal(o.redirect,'error');assert.equal(o.headers.Authorization,'Bearer '+token);
  const u=new URL(url);assert.equal(u.origin,'https://api.github.com');assert.ok(u.pathname.startsWith('/repos/'+repo));
  const path=u.pathname.slice(('/repos/'+repo).length),res=(status,x)=>({status,json:async()=>structuredClone(x)});
  if(path==='')return res(200,{id:1498391812,full_name:repo,private:true,visibility:'private',archived:false,...options.repo});
  if(path==='/issues'&&o.method==='GET'){
   if(options.listError)return res(403,{});
   assert.equal(u.searchParams.get('state'),'all');
   let page=Number(u.searchParams.get('page'));return res(200,options.hide?[]:issues.slice((page-1)*100,page*100));
  }
  if(path==='/issues'&&o.method==='POST'){
   if(options.noCreate)return res(500,{});
   const body=JSON.parse(o.body),issue={...body,number:issues.length+1,user:{id:41898282,login:'github-actions[bot]'},state:'open',assignees:body.assignees.map(login=>({login}))};
   issues.push(issue);
   if(options.lostResponse)throw Error('lost response');
   return res(201,issue);
  }
  if(path.startsWith('/issues/'))return options.readbackError?res(503,{}):res(200,issues.find(i=>i.number===Number(path.split('/').pop())));
  throw Error('unexpected path');
 };
 return {issues,ledgerMap,requests,ledger,options,transport:()=>createSandboxTransport({token,fetchImpl,ledger}),posts:()=>requests.filter(r=>r.method==='POST').length};
}
let f=fixture(),t=f.transport();
eq(await t.deliver(published),{state:'created',number:1});
eq(f.issues[0].title,'[TEST] IV revision 5 published');
eq(f.issues[0].body.includes('@StefVB92 Synthetic/test IV notice.'),true);
eq(f.issues[0].body.includes('Retrospective'),true);
eq(f.ledgerMap.get(published.eventId),{state:'confirmed',number:1});
eq(await f.transport().deliver(published),{state:'reconciled',number:1});
f.issues[0].state='closed';
eq(await t.deliver(published),{state:'reconciled',number:1});eq(f.posts(),1);
eq((await t.deliver(blocked)).state,'created');eq((await t.deliver(failed)).state,'created');eq((await t.deliver(missing)).state,'created');eq(f.posts(),4);
await rejects(()=>t.deliver({...published,message:'secret data'}),/Unapproved/);
await rejects(()=>t.deliver({...published,eventId:'xp:published:5'}),/Only IV/);
await rejects(()=>t.deliver({...published,eventId:'iv:failure:2026-02-31',kind:'source-failure'}),/Invalid notice/);
eq(f.posts(),4);
f=fixture();f.options.repo={private:false,visibility:'public'};await rejects(()=>f.transport().deliver(published),/destination/);eq(f.posts(),0);
f=fixture();f.options.repo={id:1};await rejects(()=>f.transport().deliver(published),/destination/);eq(f.posts(),0);
f=fixture();f.options.listError=true;await rejects(()=>f.transport().deliver(published),/403/);eq(f.posts(),0);
f=fixture();f.options.lostResponse=true;eq((await f.transport().deliver(published)).state,'uncertain');eq(f.posts(),1);eq(f.ledgerMap.get(published.eventId).state,'pending');
f.options.hide=true;eq((await f.transport().deliver(published)).state,'uncertain');eq(f.posts(),1);
f.options.hide=false;eq((await f.transport().deliver(published)).state,'reconciled');eq(f.posts(),1);
f=fixture();f.options.noCreate=true;eq((await f.transport().deliver(published)).state,'uncertain');eq(f.issues.length,0);f.options.noCreate=false;eq((await f.transport().deliver(published)).state,'uncertain');eq(f.posts(),1);
f=fixture();f.options.readbackError=true;eq((await f.transport().deliver(published)).state,'uncertain');f.options.readbackError=false;eq((await f.transport().deliver(published)).state,'reconciled');eq(f.posts(),1);
f=fixture();f.options.confirmFail=true;eq((await f.transport().deliver(published)).state,'uncertain');f.options.confirmFail=false;eq((await f.transport().deliver(published)).state,'reconciled');eq(f.posts(),1);
f=fixture();const results=await Promise.all([f.transport().deliver(published),f.transport().deliver(published)]);eq(results.filter(x=>x.state==='created').length,1);eq(f.posts(),1);
f=fixture();await f.transport().deliver(published);f.issues[0].user.id=123;await rejects(()=>f.transport().deliver(published),/identity/);eq(f.posts(),1);
f=fixture();await f.transport().deliver(published);f.issues.push({...f.issues[0],number:2});await rejects(()=>f.transport().deliver(published),/Duplicate/);eq(f.posts(),1);
f=fixture();await f.transport().deliver(published);f.issues[0].number=2;await rejects(()=>f.transport().deliver(published),/ledger conflict/);eq(f.posts(),1);
f=fixture();await f.transport().deliver(published);f.issues[0].body='edited marker removed';eq((await f.transport().deliver(published)).state,'uncertain');eq(f.posts(),1);
f=fixture();for(let i=0;i<100;i++)f.issues.push({number:i+1,body:'unrelated',state:'closed'});
eq((await f.transport().deliver(published)).number,101);
eq((await f.transport().deliver(published)).state,'reconciled');eq(f.posts(),1);
console.log(JSON.stringify({checks,production:false,network:false}));
