import {test} from 'node:test';
import assert from 'node:assert/strict';
import {getPublic,gitRef,parseGitRef,probeMetadata,receiptFresh,MAX_AGE} from './source-freshness.mjs';
import {attachFreshness,collectFresh} from './fresh-source-checkpoint.mjs';
const NOW=Date.parse('2026-12-22T21:30:00Z'),clock=()=>NOW,date=new Date(NOW).toISOString();
const API='https://api.github.com/repos/pvpoke/pvpoke',REF='/git/ref/heads/master';
const PIN='175bbf4794ca925842c0f65d02f71ffd24e22a1d',NEW='1'.repeat(40),TREE='299ea5400c1daa03f3bd9c0f89acea1a037f12cd',H='a'.repeat(64);
const targets={'src/data/gamemaster.min.json':'44ac91a859bf300cbabef8d23b71058adca07ffb','src/js/pokemon/Pokemon.js':'2935ecf78fece4e088c1717d730afd2d66145b3c','LICENSE':'19295f2ae4280e78e4ac77cd70cbcb6089dd3f6e'};
const receipt=path=>({path,checkedAt:date,responseDate:new Date(NOW).toUTCString(),ageSeconds:null,sha256:H});
const ref=head=>({ref:'refs/heads/master',url:API+'/git/refs/heads/master',object:{type:'commit',sha:head,url:API+'/git/commits/'+head}});
const repo=()=>({id:165881200,owner:{id:46719444,login:'pvpoke'},full_name:'pvpoke/pvpoke',default_branch:'master',private:false,archived:false,disabled:false,html_url:'https://github.com/pvpoke/pvpoke',license:{spdx_id:'MIT'}});
function fixture({head=PIN,change=()=>{},gitHead=head,gitTime=date,final=head,sourceClock=clock}={}){
 const requested=[];let refReads=0;
 const get=async path=>{
   requested.push(path);
   let v;
   if(path==='')v=repo();
   else if(path===REF)v=ref(++refReads===1?head:final);
   else if(path==='/git/commits/'+head)v={sha:head,url:API+path,tree:{sha:TREE,url:API+'/git/trees/'+TREE},verification:{verified:false}};
   else if(path==='/git/trees/'+TREE+'?recursive=1')v={sha:TREE,url:API+'/git/trees/'+TREE,truncated:false,tree:Object.entries(targets).map(([path,sha])=>({path,sha,mode:'100644',type:'blob',size:100,url:API+'/git/blobs/'+sha}))};
   else if(path==='/compare/'+PIN+'...'+head+'?per_page=1')v={status:'ahead',base_commit:{sha:PIN},merge_base_commit:{sha:PIN},ahead_by:1,behind_by:0};
   else throw Error('Unexpected mocked path');
   const r={value:v,receipt:receipt(path)};change(path,r);return r;
 };
 return {options:{get,readGit:async()=>({head:gitHead,checkedAt:gitTime}),clock:sourceClock},requested};
}
async function probe(opts){const f=fixture(opts);return probeMetadata(f.options);}
const treePath='/git/trees/'+TREE+'?recursive=1';
const changePath=(path,fn)=>(p,r)=>{if(path===p)fn(r.value,r.receipt)};
const checkErr=async(opts,pattern)=>{const r=await probe(opts);assert.equal(r.metadataComplete,false);assert.equal(r.state,'source-error');assert.equal(r.productionWrite,false);assert.match(r.reason,pattern);};
test('unchanged current head, two transport checks, five bounded metadata requests',async()=>{
 const f=fixture(),r=await probeMetadata(f.options);assert.equal(r.state,'same-reviewed-bytes');assert.equal(r.metadataComplete,true);assert.equal(r.continuity,'same-commit');assert.equal(r.githubSignatureVerified,false);assert.equal(r.independentLineageVerified,false);assert.equal(r.admittedEvidence,false);assert.equal(r.automaticRepin,false);assert.deepEqual(f.requested,['',REF,'/git/commits/'+PIN,treePath,REF]);assert.deepEqual(r.differences,[]);
});
test('new forward head with same reviewed bytes does not create fictitious data change',async()=>{
 const r=await probe({head:NEW});assert.equal(r.state,'same-reviewed-bytes');assert.equal(r.continuity,'forward');assert.notEqual(r.observedHead,r.reviewedHead);assert.equal(r.receipts.length,6);
});
test('new relevant blob exact old/new identity, no retrieval or repin',async()=>{
 const f=fixture({head:NEW,change:changePath(treePath,t=>{t.tree[0].sha='2'.repeat(40);t.tree[0].url=API+'/git/blobs/'+t.tree[0].sha;})});const r=await probeMetadata(f.options);
 assert.equal(r.state,'new-source-content-review');assert.deepEqual(r.differences,[{path:Object.keys(targets)[0],old:Object.values(targets)[0],observed:'2'.repeat(40),size:100}]);assert.ok(f.requested.every(p=>!p.includes('/git/blobs/')));assert.equal(r.automaticRepin,false);
});
test('new license blob separately held',async()=>{
 const r=await probe({head:NEW,change:changePath(treePath,t=>{const e=t.tree[2];e.sha='2'.repeat(40);e.url=API+'/git/blobs/'+e.sha;})});assert.equal(r.state,'new-source-content-review');assert.equal(r.differences[0].path,'LICENSE');
});
test('repository identity mismatch',()=>checkErr({change:changePath('',r=>r.id++)},/identity/));
test('owner identity mismatch',()=>checkErr({change:changePath('',r=>r.owner.id++)},/identity/));
test('license metadata change',()=>checkErr({change:changePath('',r=>r.license.spdx_id='OTHER')},/license/));
test('wrong branch cannot substitute',()=>checkErr({change:changePath(REF,r=>r.ref='refs/heads/other')},/reference/));
test('malformed head SHA',()=>checkErr({change:changePath(REF,r=>r.object.sha='bad')},/reference/));
test('wrong commit SHA rejects source',()=>checkErr({change:changePath('/git/commits/'+PIN,r=>r.sha=NEW)},/commit/));
test('unexpected tree SHA rejects source',()=>checkErr({change:changePath(treePath,r=>r.sha=NEW)},/tree/));
test('truncated tree rejected',()=>checkErr({change:changePath(treePath,r=>r.truncated=true)},/truncated/));
test('missing relevant path rejected',()=>checkErr({change:changePath(treePath,r=>r.tree.pop())},/Missing or duplicate/));
test('duplicate relevant path rejected',()=>checkErr({change:changePath(treePath,r=>r.tree.push(r.tree[0]))},/duplicate/));
test('symlink or submodule cannot replace relevant blob',()=>checkErr({change:changePath(treePath,r=>r.tree[0].mode='120000')},/tree object/));
test('bad tree blob URL rejected',()=>checkErr({change:changePath(treePath,r=>r.tree[0].url='https://example.invalid/x')},/tree object/));
test('oversized relevant blob rejected',()=>checkErr({change:changePath(treePath,r=>r.tree[0].size=4_000_001)},/tree object/));
test('divergent new head cannot become current match',()=>checkErr({head:NEW,change:changePath('/compare/'+PIN+'...'+NEW+'?per_page=1',r=>r.status='diverged')},/continuity/));
test('rollback cannot become current match',()=>checkErr({head:NEW,change:changePath('/compare/'+PIN+'...'+NEW+'?per_page=1',r=>{r.status='behind';r.behind_by=1})},/continuity/));
test('API and Git head disagreement fails closed',()=>checkErr({gitHead:NEW},/disagreement/));
test('reference race between before/after API reads',()=>checkErr({final:NEW},/changed during/));
test('Git stale observation rejected',()=>checkErr({gitTime:new Date(NOW-1).toISOString()},/disagreement/));
test('stale HTTP response date',()=>checkErr({change:changePath(REF,(_,r)=>r.responseDate=new Date(NOW-121000).toUTCString())},/receipt/));
test('old Age header rejected',()=>checkErr({change:changePath('',(_,r)=>r.ageSeconds=121)},/receipt/));
test('receipt expiration and future time',()=>{
 const r=receipt('');assert.equal(receiptFresh(r,NOW+MAX_AGE+1),false);assert.equal(receiptFresh(r,NOW-1),false);assert.equal(receiptFresh({...r,sha256:'bad'},NOW),false);assert.equal(receiptFresh(r,NOW),true);
});
test('Git exact reference parser',()=>{
 assert.equal(parseGitRef(PIN+'\trefs/heads/master\n'),PIN);
 for(const s of [PIN+'\trefs/heads/other\n',PIN+'\trefs/heads/master\n'+PIN+'\trefs/heads/master\n',''])assert.throws(()=>parseGitRef(s),/ambiguous/);
});
test('Git transport fixed public URL, no prompts, credentials or shell',async()=>{
 const r=await gitRef({clock,runner:async(cmd,args,opts)=>{
  assert.equal(cmd,'git');assert.ok(args.includes('https://github.com/pvpoke/pvpoke.git'));assert.ok(args.includes('credential.helper='));assert.equal(opts.env.GIT_TERMINAL_PROMPT,'0');assert.ok(!Object.hasOwn(opts.env,'GITHUB_TOKEN'));assert.equal(opts.shell,false);return {stdout:PIN+'\trefs/heads/master\n'};
 }});assert.equal(r.head,PIN);
});
test('Git failure sanitized',()=>assert.rejects(()=>gitRef({clock,runner:async()=>{throw Error('opaque stderr')}}),/Git HTTPS reference read failed/));
function response({body='{}',status=200,url=API,headers={},redirected=false}={}){
 const r=new Response(body,{status,headers:{'content-type':'application/json','date':new Date(NOW).toUTCString(),...headers}});Object.defineProperty(r,'url',{value:url});Object.defineProperty(r,'redirected',{value:redirected});return r;
}
test('public API fixed GET and no credentials',async()=>{
 const r=await getPublic('',{clock,transport:async(url,opts)=>{assert.equal(url,API);assert.equal(opts.method,'GET');assert.equal(opts.redirect,'error');assert.equal(opts.headers['Cache-Control'],'no-cache, max-age=0');assert.ok(!Object.hasOwn(opts.headers,'Authorization'));return response();}});
 assert.deepEqual(r.value,{});assert.equal(r.receipt.sha256.length,64);
});
test('unexpected endpoint rejected before network',async()=>{
 await assert.rejects(()=>getPublic('/git/blobs/'+PIN,{clock,transport:async()=>{throw Error('not called')}}),/endpoint/);
});
test('HTTP error and redirect rejected',async()=>{
 for(const r of [response({status:403}),response({url:API+'/other'}),response({redirected:true})])await assert.rejects(()=>getPublic('',{clock,transport:async()=>r}),/response/);
});
test('invalid content type rejected',()=>assert.rejects(()=>getPublic('',{clock,transport:async()=>response({headers:{'content-type':'text/html'}})}),/content type/));
test('oversized content length and body rejected',async()=>{
 await assert.rejects(()=>getPublic('',{clock,transport:async()=>response({headers:{'content-length':'4000001'}})}),/too large/);
 await assert.rejects(()=>getPublic('',{clock,transport:async()=>response({body:'x'.repeat(4_000_001)})}),/too large/);
});
test('invalid JSON not accepted',()=>assert.rejects(()=>getPublic('',{clock,transport:async()=>response({body:'not json'})})));
const combined=()=>({schema:1,mode:'review-only',transport:'live-pinned',status:'hold',productionWrite:false,admittedEvidence:false,executionComplete:true,
 databases:{iv:{comparisonState:'matches-baseline',admission:'hold'},xp:{comparisonState:'review-required',admission:'hold'}},
 checks:[{key:'iv',comparisonComplete:true,state:'matches-baseline',report:{sourcePin:{commit:PIN,gameMasterBlob:Object.values(targets)[0],cpmsBlob:Object.values(targets)[1],licenseBlob:Object.values(targets)[2]}}},{key:'xp-levels',state:'matches-baseline'},{key:'xp-actions',state:'review-required'}]});
test('fresh metadata and exact compared bytes form complete current read-only diagnostic',async()=>{
 const r=attachFreshness(await probe(),combined(),NOW);assert.equal(r.executionComplete,true);assert.equal(r.currentIV.state,'matches-baseline');assert.equal(r.currentIV.admission,'hold');assert.equal(r.currentXP.state,'review-required');assert.equal(r.currentXP.actionFreshness,'pinned-manual-review-not-live');
});
test('new blobs mark old matching comparison historical, XP preserved',async()=>{
 const m=await probe({head:NEW,change:changePath(treePath,t=>{t.tree[0].sha='2'.repeat(40);t.tree[0].url=API+'/git/blobs/'+t.tree[0].sha})});
 const r=attachFreshness(m,combined(),NOW);assert.equal(r.currentIV.state,'source-refresh-required');assert.equal(r.executionComplete,false);assert.equal(r.currentXP.state,'review-required');assert.equal(r.combined.checks[0].state,'matches-baseline');
});
test('expired metadata cannot make previous comparison current',async()=>{
 const r=attachFreshness(await probe(),combined(),NOW+MAX_AGE+1);assert.equal(r.currentIV.state,'source-error');assert.equal(r.executionComplete,false);
});
test('mismatched compared blob rejected',async()=>{
 const c=combined();c.checks[0].report.sourcePin.gameMasterBlob=NEW;assert.equal(attachFreshness(await probe(),c,NOW).currentIV.state,'source-error');
});
test('metadata error does not suppress XP',async()=>{
 const r=await collectFresh(['a','b','c'],{clock,probe:async()=>{throw Error()},compare:async()=>combined()});assert.equal(r.currentIV.state,'source-error');assert.equal(r.currentXP.state,'review-required');assert.equal(r.productionWrite,false);
});
test('combined adapter failure does not suppress metadata observation',async()=>{
 const r=await collectFresh(['a','b','c'],{clock,probe:async()=>probe(),compare:async()=>{throw Error()}});assert.equal(r.metadata.state,'same-reviewed-bytes');assert.equal(r.currentIV.state,'source-error');assert.equal(r.currentXP.state,'incomplete');
});

test('same reviewed commit cannot claim different tree identity',()=>checkErr({change:changePath('/git/commits/'+PIN,r=>{r.tree.sha=NEW;r.tree.url=API+'/git/trees/'+NEW})},/tree identity changed/));
test('same reviewed commit cannot claim different blob identity',()=>checkErr({change:changePath(treePath,t=>{t.tree[0].sha=NEW;t.tree[0].url=API+'/git/blobs/'+NEW})},/blob identity changed/));
