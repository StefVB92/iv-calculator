import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {BASE_RAW, BASE_BLOB, actionKeys, sha256} from '../xp-maintenance/contract.mjs';
import {compareReviewed, parsePinnedReview, REVIEW_SHA} from './xp-action-compare.mjs';

const path=new URL('./xp-action-review.json',import.meta.url);
const bytes=readFileSync(path);
const fixture=()=>parsePinnedReview(bytes);
const report=()=>compareReviewed(BASE_RAW,fixture());
const row=(x,name)=>x.rows.find(r=>r.action===name);
const observed=(x,name)=>row(x,name).observations[0];
const withEdit=edit=>{const x=fixture();edit(x);return compareReviewed(BASE_RAW,x);};
const rejects=(edit,pattern)=>assert.throws(()=>withEdit(edit),pattern);
const conditions={scope:'all-applicable-modes',luckyEggApplied:false,eventBonus:false,ticketBonus:false,optionalDoubling:false,permanent:true};

test('pinned review and exact baseline',()=>{
 assert.equal(sha256(bytes),REVIEW_SHA);assert.equal(report().baselineBlob,BASE_BLOB);assert.equal(report().baselineRevision,3);
});
test('all fixed action keys exactly once',()=>assert.deepEqual(report().rows.map(r=>r.action),actionKeys));
test('reproduces manual 58/9/6 amount comparison',()=>assert.deepEqual(report().amountComparison,{multipleAmountMatches:58,insufficient:9,conflictOrAmbiguity:6}));
test('no admissible rows, no candidate, no writer',()=>{
 const r=report();assert.equal(r.status,'hold');assert.equal(r.heldActions,73);assert.equal(r.productionWrite,false);assert.equal(r.admittedEvidence,false);assert.equal(r.completeConditionObservations,0);assert.ok(r.rows.every(x=>x.admission==='hold'));assert.ok(!('database' in r)&&!('candidate' in r));
});
test('all seven provisional flags preserved',()=>{
 const r=report();assert.equal(r.provisionalRetained,7);
 assert.deepEqual(r.rows.filter(x=>x.provisionalUnchanged).map(x=>x.action),Object.entries(JSON.parse(BASE_RAW).actions).filter(([,a])=>a.unconfirmed).map(([k])=>k));
});
test('exact six distinct conflicts and seven source-specific rows',()=>{
 const r=report();assert.equal(r.discrepancies.length,7);assert.deepEqual([...new Set(r.discrepancies.map(x=>x.action))],['New PokéStop (base + bonus)','Spin with 6+ items (base + bonus)','2-star Max Battle','5-star Max Battle','6-star Max Battle (Gigantamax)','7-day Route streak (bonus)']);
});
test('new stop exact 300 versus 250',()=>assert.deepEqual(report().discrepancies.filter(x=>x.action==='New PokéStop (base + bonus)').map(x=>[x.old,x.observed]),[[300,250]]));
test('six items ambiguous 100 is not misinterpreted as a total',()=>{
 const d=report().discrepancies.find(x=>x.action==='Spin with 6+ items (base + bonus)');assert.equal(d.field,'unit');assert.equal(d.oldXP,200);assert.equal(d.observedXP,100);assert.equal(d.meaning,'not-normalized');
});
test('route replacement and bonus remain distinct despite equal number',()=>{
 const d=report().discrepancies.find(x=>x.action==='7-day Route streak (bonus)');assert.equal(d.observed,'replacement-total');assert.equal(d.old,'bonus-component');assert.equal(d.oldXP,d.observedXP);
});
test('max mode unknown, never normalizes local bonus',()=>{
 const r=row(report(),'2-star Max Battle');assert.deepEqual(r.observations.map(o=>o.amount),[7500,6000,6000]);assert.ok(r.observations.every(o=>!o.conditionComplete&&o.unknown.includes('scope')));
});
test('historical raid and spin values separate from discrepancies',()=>{
 const r=report();assert.equal(r.historicalDifferences.length,4);assert.deepEqual(r.historicalDifferences.map(x=>[x.old,x.historical]),[[3500,3000],[5000,4000],[1500,500],[6000,2000]]);
});
test('derived catch total calculated from explicit components',()=>{
 const r=row(report(),'First-throw Excellent curveball catch');assert.equal(r.observations[0].amount,1170);assert.deepEqual(r.observations[0].components,[100,50,1000,20]);
});
test('new dex evolution combined amount derives 1000+1000',()=>assert.equal(row(report(),'New Pokédex entry through evolution (total)').observations[0].amount,2000));
test('amount matching does not imply Lucky Egg eligibility',()=>assert.deepEqual(row(report(),'Daily Adventure Egg (1 km)').eggEvidence,[]));
test('gift explicitly no Lucky Egg and baseline false',()=>{
 const r=row(report(),'Send a Gift');assert.equal(r.baseline.egg,false);assert.deepEqual(r.eggEvidence,[{source:'G',observed:false,conditionComplete:false}]);
});
test('Super Mega observation note without fabricated structured source',()=>{
 const r=row(report(),'Super Mega raid');assert.deepEqual(r.observations,[]);assert.equal(r.review,'insufficient');assert.equal(r.baseline.xp,15000);
});
test('GO Plus scope not silently generalized',()=>{
 const r=row(report(),'First-throw catch / GO Plus catch');assert.equal(r.observations[0].context.scope,'manual-first-throw-and-go-plus');assert.equal(r.observations[1].context.scope,'manual-first-throw');assert.ok(r.observations.every(o=>!o.conditionComplete));
});
test('exact new numeric discrepancy with old value, source and context',()=>{
 const r=withEdit(d=>{const o=observed(d,'Regular catch');o.amount=105;o.context={...conditions};});
 const d=r.discrepancies.find(x=>x.action==='Regular catch');assert.equal(d.old,100);assert.equal(d.observed,105);assert.equal(d.conditionComplete,true);assert.equal(r.admittedEvidence,false);
});
test('single matching source cannot be upgraded to multiple',()=>{
 const r=withEdit(d=>{row(d,'Regular catch').observations.pop()});assert.equal(row(r,'Regular catch').review,'insufficient');
});
test('distinct pages from same organization not counted as independent amount matches',()=>{
 const r=withEdit(d=>{d.sources.S.organization=d.sources.B.organization});assert.equal(row(r,'Regular catch').review,'insufficient');
});
test('all complete conditions still HOLD; no admission',()=>{
 const r=withEdit(d=>row(d,'Regular catch').observations.forEach(o=>o.context={...conditions}));assert.equal(row(r,'Regular catch').completeConditionObservations,2);assert.equal(row(r,'Regular catch').admission,'hold');assert.equal(r.admittedEvidence,false);
});
for(const k of ['luckyEggApplied','eventBonus','ticketBonus','optionalDoubling','permanent','scope']) {
 test('exclude incompatible '+k,()=>{
  const r=withEdit(d=>{const o=observed(d,'Regular catch');o.amount=500;o.context={...conditions,[k]:k==='permanent'?false:k==='scope'?'remote-only':true}});
  const a=row(r,'Regular catch');assert.equal(a.excludedNonstandardObservations,1);assert.equal(a.review,'insufficient');assert.ok(!r.discrepancies.some(x=>x.action===a.action));assert.equal(a.observations[0].comparableAmount,false);
 });
}
test('unknown flags not assumed false and not condition-complete',()=>assert.equal(row(report(),'Regular catch').completeConditionObservations,0));
test('explicit egg disagreement reported separately',()=>{
 const r=withEdit(d=>observed(d,'Regular catch').eggEligibility=false);assert.deepEqual(r.discrepancies.filter(x=>x.action==='Regular catch').map(x=>[x.field,x.old,x.observed]),[['egg',true,false]]);
});
test('missing observation is held',()=>{
 const r=withEdit(d=>row(d,'Regular catch').observations=[]);assert.equal(row(r,'Regular catch').review,'insufficient');assert.equal(r.heldActions,73);
});
test('reordered input rows normalize to fixed key order',()=>assert.deepEqual(withEdit(d=>d.rows.reverse()),report()));
test('missing action fails closed',()=>rejects(d=>d.rows.pop(),/coverage/));
test('extra action fails closed',()=>rejects(d=>d.rows.push(structuredClone(d.rows[0])),/coverage/));
test('duplicate action fails closed',()=>rejects(d=>d.rows[1]=structuredClone(d.rows[0]),/duplicate/));
test('unknown action fails closed',()=>rejects(d=>d.rows[0].action='Unreviewed action',/Unknown/));
test('duplicate observation source fails closed',()=>rejects(d=>d.rows[0].observations.push(structuredClone(d.rows[0].observations[0])),/duplicate/));
test('unregistered observation source fails closed',()=>rejects(d=>observed(d,'Regular catch').source='OTHER',/Invalid/));
test('insecure source URL rejected',()=>rejects(d=>d.sources.B.url='http://example.org/page',/URL/));
test('duplicate source URL rejected',()=>rejects(d=>d.sources.S.url=d.sources.B.url,/duplicate/));
test('credential-bearing URL rejected',()=>rejects(d=>d.sources.B.url='https://user:pass@example.org/a',/URL/));
test('bad review checkpoint fails closed',()=>rejects(d=>d.reviewDate='2026-12-23',/checkpoint/));
test('bad binding fails closed',()=>rejects(d=>d.baselineBlob='0'.repeat(40),/binding/));
test('wrong baseline bytes fail closed',()=>assert.throws(()=>compareReviewed(BASE_RAW+'\n',fixture()),/digest mismatch/));
test('changed reviewed artifact bytes fail closed',()=>assert.throws(()=>parsePinnedReview(Buffer.concat([bytes,Buffer.from(' ')])),/Unpinned/));
test('oversized reviewed bytes fail closed',()=>assert.throws(()=>parsePinnedReview(Buffer.alloc(250001)),/Unpinned/));
test('missing condition fails closed',()=>rejects(d=>delete observed(d,'Regular catch').context.eventBonus,/condition fields/));
test('invalid condition type fails closed',()=>rejects(d=>observed(d,'Regular catch').context.eventBonus='false',/condition fields/));
test('unknown unit rejected',()=>rejects(d=>observed(d,'Regular catch').unit='some XP',/Invalid/));
test('unknown observation state rejected',()=>rejects(d=>observed(d,'Regular catch').state='trusted',/Invalid/));
test('injected trust or writer fields rejected',()=>rejects(d=>observed(d,'Regular catch').rights='verified',/Invalid/));
test('invalid amount rejected',()=>rejects(d=>observed(d,'Regular catch').amount=-1,/amount/));
test('fractional amount rejected',()=>rejects(d=>observed(d,'Regular catch').amount=1.5,/amount/));
test('ambiguous amount plus components rejected',()=>rejects(d=>observed(d,'Regular catch').components=[100,50],/Invalid/));
test('component overflow rejected',()=>rejects(d=>observed(d,'Curveball catch').components=[1e9,1e9],/derived/));
test('component sum cannot be a bonus',()=>rejects(d=>observed(d,'Curveball catch').unit='bonus-component',/Component sum/));
test('invalid egg eligibility type rejected',()=>rejects(d=>observed(d,'Regular catch').eggEligibility='yes',/Invalid/));
test('no input mutation during comparison',()=>{
 const d=fixture(),before=JSON.stringify(d);compareReviewed(BASE_RAW,d);assert.equal(JSON.stringify(d),before);
});
test('CLI valid diagnostic exits 0 but holds',()=>{
 const r=spawnSync(process.execPath,[new URL('./xp-action-compare.mjs',import.meta.url).pathname],{encoding:'utf8'});assert.equal(r.status,0);assert.equal(JSON.parse(r.stdout).status,'hold');
});
test('CLI unreadable baseline exits 2 and holds',()=>{
 const r=spawnSync(process.execPath,[new URL('./xp-action-compare.mjs',import.meta.url).pathname,'/nonexistent-xp-baseline'],{encoding:'utf8'});assert.equal(r.status,2);const v=JSON.parse(r.stdout);assert.equal(v.status,'hold');assert.equal(v.admittedEvidence,false);
});
