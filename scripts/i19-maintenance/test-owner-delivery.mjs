import {test} from 'node:test';
import assert from 'node:assert/strict';
import {githubOwnerDelivery} from './owner-delivery.mjs';
import {sha256} from '../iv-maintenance/core.mjs';
const base='https://api.github.com/repos/StefVB92/iv-calculator-schedule-test',commit='a'.repeat(40);
function mock(){
 const state={private:true,issues:[],files:new Map(),posts:0,puts:0,losePost:false,hideReport:false};
 const json=(data,status=200)=>new Response(JSON.stringify(data),{status});
 async function request(url,opts){
  assert.ok(url.startsWith(base),url);const path=url.slice(base.length),method=opts.method;
  if(path==='')return json({id:1498391812,full_name:'StefVB92/iv-calculator-schedule-test',private:state.private,default_branch:'main'});
  if(path.startsWith('/issues?')){const page=Number(new URL(url).searchParams.get('page'));return json(state.issues.slice((page-1)*100,page*100));}
  if(path.startsWith('/contents/')){const file=path.split('?')[0];if(method==='PUT'){state.puts++;state.files.set(file,Buffer.from(JSON.parse(opts.body).content,'base64').toString());return json({},201);}const found=state.files.get(file);return found&&!state.hideReport?new Response(found):json({},404);}
  if(path==='/issues'&&method==='POST'){state.posts++;const issue={...JSON.parse(opts.body),number:state.issues.length+1,state:'open'};state.issues.push(issue);if(state.losePost)throw Error('Synthetic lost POST response');return json(issue,201);}
  if(/^\/issues\/\d+$/.test(path))return json(state.issues.find(i=>i.number===Number(path.split('/').at(-1))));
  throw Error('Unexpected mocked route');
 }
 return {state,request};
}
const reportRaw=JSON.stringify({database:'xp',kind:'content',rows:[{privateEvidence:'synthetic only',large:'x'.repeat(70000)}]});
const publication={eventId:'xp:published:4',kind:'published',title:'XP revision 4 published',message:'Verified revision recorded.',report:{raw:reportRaw,sha256:sha256(reportRaw)}};
const warning={eventId:'iv:incomplete:2026-12-24',kind:'incomplete',title:'IV check not confirmed',message:'Expected check did not complete.'};
const make=m=>githubOwnerDelivery({token:'synthetic-not-a-credential',request:m.request});
test('private report is durable, complete and linked before notice; closed issue reconciles on restart',async()=>{
 const m=mock(),r=await make(m).deliver(publication,commit);assert.equal(r.status,'created');assert.equal(m.state.posts,1);assert.equal(m.state.puts,1);const file=[...m.state.files.values()][0],saved=JSON.parse(file);assert.equal(saved.sourceCommit,commit);assert.equal(sha256(JSON.stringify(saved.report)),publication.report.sha256);assert.ok(saved.report.rows[0].large.length>65536);assert.ok(m.state.issues[0].body.includes('i19-reports/xp/published-4.json'));assert.ok(!m.state.issues[0].body.includes('privateEvidence'));m.state.issues[0].state='closed';assert.equal((await make(m).deliver(publication,'b'.repeat(40))).status,'existing');assert.equal(m.state.posts,1);assert.equal(m.state.puts,1);
});
test('lost response reconciled without second issue or another report',async()=>{
 const m=mock();m.state.losePost=true;await assert.rejects(make(m).deliver(publication,commit));assert.equal(m.state.posts,1);m.state.losePost=false;assert.equal((await make(m).deliver(publication,commit)).status,'existing');assert.equal(m.state.posts,1);assert.equal(m.state.puts,1);
});
test('public or otherwise wrong destination refused before any write',async()=>{
 const m=mock();m.state.private=false;await assert.rejects(make(m).deliver(publication,commit),/private repository/);assert.equal(m.state.posts,0);assert.equal(m.state.puts,0);
});
test('unverified private report readback prevents notice; next poll can finish',async()=>{
 const m=mock();m.state.hideReport=true;await assert.rejects(make(m).deliver(publication,commit),/readback/);assert.equal(m.state.posts,0);m.state.hideReport=false;assert.equal((await make(m).deliver(publication,commit)).status,'created');assert.equal(m.state.puts,1);assert.equal(m.state.posts,1);
});
test('monitor warning has no report and deduplicates across pages',async()=>{
 const m=mock();for(let i=0;i<101;i++)m.state.issues.push({number:i+1,body:'unrelated',state:'closed'});await make(m).deliver(warning,commit);assert.equal(m.state.posts,1);assert.equal(m.state.puts,0);assert.equal((await make(m).deliver(warning,commit)).status,'existing');assert.equal(m.state.posts,1);
});
