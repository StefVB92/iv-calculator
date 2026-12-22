import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {makePlan,runChild,classify,collect,summarize} from './combined-source-review.mjs';
import {BASE_RAW} from '../xp-maintenance/contract.mjs';
import {compareReviewed,parsePinnedReview,REVIEW_SHA} from './xp-action-compare.mjs';

const paths=['iv.json','xp.json','iv-checkout'];
const fixturePaths=['iv.json','xp.json','gm.json','Pokemon.js','LICENSE','level.html'];
const plan=makePlan('live-pinned',paths);
const H='a'.repeat(64);
const guard={mode:'review-only',productionWrite:false,admittedEvidence:false};
const allIV={...guard,status:'hold',comparison:'matches-baseline',baselineRevision:4,transport:'pinned-git-checkout',
  sourceRightsVerified:false,cpmChangeVerified:false,releaseVerified:false,
  sourcePin:{repository:'https://github.com/pvpoke/pvpoke',commit:'175bbf4794ca925842c0f65d02f71ffd24e22a1d',gameMasterBlob:'44ac91a859bf300cbabef8d23b71058adca07ffb',cpmsBlob:'2935ecf78fece4e088c1717d730afd2d66145b3c',licenseBlob:'19295f2ae4280e78e4ac77cd70cbcb6089dd3f6e',baselineBlob:'5c99bbd3268ff623fd05a5d9dd5d81d9bafb6dab',baselineCommit:'1096d2273bc919d7d11f9025c1b4c2946e2b138d'},
  artifactSha256:{gameMaster:H,cpms:H,license:H},
  coverage:{groups:955,forms:1069,megaForms:64,matchingCpmCount:99,appCpmCount:99},
  delta:{additions:[],shadow:[],changes:[],removals:[],anomalies:[],cpmChanged:false},
  details:[],shadowDetails:[],cpmDifferences:[],requiredReleaseEvidence:[],requiresIndependentCpmEvidence:false};
const allLevels={...guard,status:'matches-baseline',source:'https://leekduck.com/references/trainer-levels/',attribution:'Data provided by Leek Duck',baselineBlob:'90da60bac30a2485ddefdf4a8e5d3c42cb576c40',matches:{levels:80,increments:80,tasks:40},differences:[],transport:'https',artifactSha256:H};
const allActions={...compareReviewed(BASE_RAW,parsePinnedReview(readFileSync(new URL('./xp-action-review.json',import.meta.url)))),reviewSha256:REVIEW_SHA};
const reports={'iv':allIV,'xp-levels':allLevels,'xp-actions':allActions};
const output=(report,code=0)=>({code,stdout:JSON.stringify(report)});
const good=s=>output(reports[s.key]);
const run=runner=>collect('live-pinned',paths,{runner});
const edit=(key,fn,code=0)=>{const s=plan.find(s=>s.key===key),r=structuredClone(reports[key]);fn(r);return classify(s,output(r,code));};
const changedIV=()=>({...allIV,comparison:'differences-detected',delta:{...allIV.delta,additions:['form:fixture_new']},details:[{id:'form:fixture_new',old:null,observed:{id:'fixture_new'}}],requiredReleaseEvidence:['form:fixture_new']});
const changedLevels=()=>({...allLevels,status:'hold',matches:{levels:79,increments:79,tasks:40},differences:[{level:80,field:'levels',old:203353000,observed:203353001},{level:80,field:'increments',old:16000000,observed:16000001}]});

test('three fixed adapter plans with independent branch paths',()=>{
 assert.deepEqual(plan.map(p=>p.key),['iv','xp-levels','xp-actions']);assert.ok(plan[0].args.includes('--git'));assert.ok(plan[1].args.includes('--live'));assert.ok(plan[2].args[0].endsWith('xp-action-compare.mjs'));assert.equal(plan[1].files[0],plan[2].files[0]);assert.notEqual(plan[0].files[0],plan[1].files[0]);
});
test('fixture mode has no live request and no checkout',()=>{
 const p=makePlan('fixture',fixturePaths);assert.ok(p[0].args.includes('--files'));assert.ok(p[1].args.includes('--html'));assert.ok(!p[1].args.includes('--live'));assert.deepEqual(p[0].dirs,[]);
});
test('unknown mode and wrong paths rejected',()=>{
 assert.throws(()=>makePlan('automatic',paths));assert.throws(()=>makePlan('fixture',paths));assert.throws(()=>makePlan('live-pinned',['',...paths.slice(1)]));
});
test('healthy diagnostic still holds both DBs and keeps action discrepancy rows',async()=>{
 const r=await run(good);assert.equal(r.executionComplete,true);assert.equal(r.status,'hold');assert.equal(r.productionWrite,false);assert.equal(r.admittedEvidence,false);assert.deepEqual(r.databases.iv,{comparisonState:'matches-baseline',admission:'hold',checks:['iv']});assert.equal(r.databases.xp.comparisonState,'review-required');assert.deepEqual(r.checks.map(c=>c.state),['matches-baseline','matches-baseline','review-required']);assert.equal(r.checks[2].report.discrepancies.length,7);
});
test('each adapter launched exactly once even when first rejects',async()=>{
 const seen=[];const r=await run(s=>{seen.push(s.key);if(s.key==='iv')throw Error('failure');return good(s);});assert.deepEqual(seen,['iv','xp-levels','xp-actions']);assert.equal(r.databases.iv.comparisonState,'incomplete');assert.equal(r.databases.xp.comparisonState,'review-required');
});
test('parallel independent work is started before delayed IV completes',async()=>{
 let release;let seen=[];const pending=run(s=>{seen.push(s.key);return s.key==='iv'?new Promise(r=>release=()=>r(good(s))):good(s);});assert.deepEqual(seen,['iv','xp-levels','xp-actions']);release();assert.equal((await pending).executionComplete,true);
});
test('XP acquisition failure leaves IV match and action review intact',async()=>{
 const r=await run(s=>s.key==='xp-levels'?{problem:'timeout'}:good(s));assert.equal(r.executionComplete,false);assert.equal(r.databases.iv.comparisonState,'matches-baseline');assert.equal(r.databases.xp.comparisonState,'incomplete');assert.equal(r.checks[2].state,'review-required');
});
test('shared XP baseline unavailable does not stop IV',async()=>{
 const r=await run(s=>s.key==='iv'?good(s):{problem:'input-unavailable'});assert.equal(r.checks[0].state,'matches-baseline');assert.equal(r.checks[1].state,'source-error');assert.equal(r.checks[2].state,'source-error');
});
test('XP action failure does not alter level result',async()=>{
 const r=await run(s=>s.key==='xp-actions'?{problem:'output-limit'}:good(s));assert.equal(r.checks[1].state,'matches-baseline');assert.equal(r.databases.xp.comparisonState,'incomplete');
});
test('IV difference with exit 2 is complete and not a transport failure',async()=>{
 const r=await run(s=>s.key==='iv'?output(changedIV(),2):good(s));assert.equal(r.executionComplete,true);assert.equal(r.databases.iv.comparisonState,'review-required');assert.equal(r.checks[0].report.details[0].id,'form:fixture_new');assert.equal(r.databases.xp.comparisonState,'review-required');
});
test('XP level difference with exit 2 is complete and preserved',async()=>{
 const r=await run(s=>s.key==='xp-levels'?output(changedLevels(),2):good(s));assert.equal(r.executionComplete,true);assert.equal(r.checks[1].state,'review-required');assert.equal(r.checks[1].report.differences[0].observed,203353001);
});
test('valid adapter input error is not an unchanged result',()=>{
 const r=classify(plan[0],output({...guard,status:'hold',comparison:'input-hold',reason:'invalid source'},2));assert.equal(r.state,'source-error');assert.equal(r.kind,'adapter-error');
});
test('Leek Duck error without admission field still fails closed',()=>{
 const r=classify(plan[1],output({mode:'review-only',productionWrite:false,status:'hold',reason:'HTTPError'},2));assert.equal(r.state,'source-error');
});
test('invalid JSON and combined multiple reports rejected',()=>{
 for(const stdout of ['bad','{}{}','null','[{}]',''])assert.equal(classify(plan[0],{code:0,stdout}).state,'source-error');
});
test('timeout result remains a source error',()=>assert.equal(classify(plan[0],{problem:'timeout'}).reason,'timeout'));
test('missing runner output rejected',()=>assert.equal(classify(plan[0],null).state,'source-error'));
test('nonzero exit with supposed match rejected',()=>assert.equal(classify(plan[0],output(allIV,2)).state,'source-error'));
test('difference with successful exit inconsistent for IV',()=>assert.equal(classify(plan[0],output(changedIV(),0)).state,'source-error'));
test('unsafe productionWrite and admittedEvidence rejected',()=>{
 for(const id of Object.keys(reports)){assert.equal(edit(id,r=>r.productionWrite=true).state,'source-error');assert.equal(edit(id,r=>r.admittedEvidence=true).state,'source-error');}
});
test('candidate payload never passed through',()=>assert.equal(edit('iv',r=>r.database={}).state,'source-error'));
test('wrong IV source or baseline SHA rejected',()=>{
 assert.equal(edit('iv',r=>r.sourcePin.commit='0'.repeat(40)).state,'source-error');assert.equal(edit('iv',r=>r.sourcePin.baselineBlob='0'.repeat(40)).state,'source-error');
});
test('wrong IV transport rejected',()=>assert.equal(edit('iv',r=>r.transport='pinned-bytes').state,'source-error'));
test('unsafe IV rights or release assertion rejected',()=>{
 assert.equal(edit('iv',r=>r.sourceRightsVerified=true).state,'source-error');assert.equal(edit('iv',r=>r.releaseVerified=true).state,'source-error');
});
test('incomplete IV coverage cannot report match',()=>assert.equal(edit('iv',r=>r.coverage.forms=1068).state,'source-error'));
test('IV contradictory CPM and release details rejected',()=>{
 assert.equal(edit('iv',r=>r.delta.cpmChanged=true).state,'source-error');assert.equal(edit('iv',r=>r.requiredReleaseEvidence=['form:wrong']).state,'source-error');
});
test('wrong XP level URL or attribution rejected',()=>{
 assert.equal(edit('xp-levels',r=>r.source='https://example.invalid/').state,'source-error');assert.equal(edit('xp-levels',r=>r.attribution='').state,'source-error');
});
test('incomplete XP level counts cannot claim match',()=>assert.equal(edit('xp-levels',r=>r.matches.tasks=39).state,'source-error'));
test('XP level inconsistent exit code rejected',()=>assert.equal(classify(plan[1],output(changedLevels(),0)).state,'source-error'));
test('XP action wrong review SHA or incomplete row count rejected',()=>{
 assert.equal(edit('xp-actions',r=>r.reviewSha256=H).state,'source-error');assert.equal(edit('xp-actions',r=>r.rows.pop()).state,'source-error');
});
test('XP action altered baseline value rejected',()=>assert.equal(edit('xp-actions',r=>r.rows[0].baseline.xp++).state,'source-error'));
test('XP action changed key rejected',()=>assert.equal(edit('xp-actions',r=>r.rows[0].action='Other').state,'source-error'));
test('XP action provisional flag cannot be cleared',()=>assert.equal(edit('xp-actions',r=>r.rows.find(x=>x.provisionalUnchanged).provisionalUnchanged=false).state,'source-error'));
test('XP action false coverage counts rejected',()=>assert.equal(edit('xp-actions',r=>{r.amountComparison.multipleAmountMatches++;r.amountComparison.insufficient--}).state,'source-error'));
test('XP action individual admission cannot be granted',()=>assert.equal(edit('xp-actions',r=>r.rows[0].admission='approved').state,'source-error'));
test('XP action must never emit a non-HOLD state',()=>assert.equal(edit('xp-actions',r=>r.status='matches-baseline').state,'source-error'));
test('summarize preserves exact source discrepancies, removes only full action rows',async()=>{
 const r=await run(good),s=summarize(r);assert.ok(!Object.hasOwn(s.checks[2].report,'rows'));assert.deepEqual(s.checks[2].report.discrepancies,r.checks[2].report.discrepancies);assert.equal(r.checks[2].report.rows.length,73);assert.deepEqual(s.checks[1],r.checks[1]);
});
test('fixture actual mode marked and transports distinct',async()=>{
 const r=await collect('fixture',fixturePaths,{runner:s=>output({...reports[s.key],transport:s.transport})});assert.equal(r.transport,'fixture');assert.equal(r.executionComplete,true);
});
const processSpec=(body,timeout=3000)=>({files:[],dirs:[],command:process.execPath,args:['-e',body],timeout});
test('real child bounded JSON output',async()=>assert.deepEqual(await runChild(processSpec('console.log("{}")')),{code:0,stdout:'{}\n'}));
test('real child stderr not forwarded',async()=>assert.deepEqual(await runChild(processSpec('console.error("sensitive details");console.log("{}")')),{code:0,stdout:'{}\n'}));
test('real child nonstandard exit retained',async()=>assert.equal((await runChild(processSpec('process.exit(5)'))).code,5));
test('real child timeout',async()=>assert.deepEqual(await runChild(processSpec('setTimeout(()=>{},10000)',50)),{problem:'timeout'}));
test('real child stdout cap',async()=>assert.deepEqual(await runChild(processSpec('process.stdout.write("x".repeat(600000))')),{problem:'output-limit'}));
test('real child stderr cap',async()=>assert.deepEqual(await runChild(processSpec('process.stderr.write("x".repeat(40000))')),{problem:'stderr-limit'}));
test('real child bad UTF-8 rejected',async()=>assert.deepEqual(await runChild(processSpec('process.stdout.write(Buffer.from([255]))')),{problem:'invalid-encoding'}));
test('missing file rejected before launching child',async()=>{
 const spec={...processSpec('console.log("{}")'),files:['/nonexistent-i19-combined-fixture']};let launched=false;const r=await runChild(spec,{launcher:()=>{launched=true;throw Error()}});assert.equal(launched,false);assert.deepEqual(r,{problem:'input-unavailable'});
});
test('launcher failure reported without stack',async()=>assert.deepEqual(await runChild(processSpec(''),{launcher:()=>{throw Error('test')}}),{problem:'spawn-error'}));
test('secret-like environment variables not inherited',async()=>{
 const prev=process.env.I19_TEST_SECRET;process.env.I19_TEST_SECRET='fixture-value';try{const r=await runChild(processSpec('console.log(Object.hasOwn(process.env,"I19_TEST_SECRET"))'));assert.equal(r.stdout,'false\n');}finally{if(prev===undefined)delete process.env.I19_TEST_SECRET;else process.env.I19_TEST_SECRET=prev;}
});
test('CLI argument error fails closed',()=>{
 const r=spawnSync(process.execPath,[fileURLToPath(new URL('./combined-source-review.mjs',import.meta.url))],{encoding:'utf8'});assert.equal(r.status,2);const v=JSON.parse(r.stdout);assert.equal(v.status,'hold');assert.equal(v.executionComplete,false);assert.equal(v.productionWrite,false);
});
