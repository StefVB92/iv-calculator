import {readFixture} from './fixture-inputs.mjs';
import assert from 'node:assert/strict';
import {projectSource} from './source-projection.mjs';
// Reproduce C1 from the exact read-only snapshots, obtained from the two
// pinned Git trees. No live branch write, secrets or workflow needed.
const inputs=readFixture(process.argv[2]);
const result=projectSource(inputs);
let checks=0;
function check(fn){fn();checks++}
for(const [cap,count] of [[500,528],[1500,1157],[2500,853],[10000,410]]){
 const rows=JSON.parse(inputs.rankingBytes[cap]);
 check(()=>assert.equal(result.ranking[cap].length,count));
 check(()=>assert.deepEqual(result.ranking[cap],rows.map((r,i)=>({id:r.speciesId,rank:i+1,score:r.score}))));
}
check(()=>assert.equal(result.ranking[500][0].id,'wynaut'));
check(()=>assert.equal(result.ranking[1500][0].id,'melmetal'));
check(()=>assert.equal(result.ranking[2500][0].id,'tinkaton'));
check(()=>assert.equal(result.ranking[10000][0].id,'palkia_origin'));
const edges=result.review.consistent;
for(const [from,to] of [['bulbasaur','ivysaur'],['bulbasaur_shadow','ivysaur_shadow'],['meowth_galarian','perrserker'],['rockruff','lycanroc_midday'],['rockruff','lycanroc_midnight']]){
 check(()=>assert(edges.some(e=>e.from===from&&e.to===to)));
}
check(()=>assert(!edges.some(e=>e.from==='sliggoo_hisuian'&&e.to==='goodra')));
check(()=>assert(result.review.exceptions.some(e=>e.from==='rockruff'&&e.to==='lycranroc_dusk')));
check(()=>assert(result.review.exceptions.some(e=>e.from==='tandemaus'&&e.to==='maushold'&&e.issues.includes('duplicate'))));
check(()=>assert.throws(()=>projectSource({...inputs,rankingBytes:{...inputs.rankingBytes,500:inputs.rankingBytes[1500]}}),/Unverified/));
check(()=>assert.throws(()=>projectSource({...inputs,gameMasterBytes:Buffer.from('{}')}),/Unverified/));
check(()=>assert.throws(()=>projectSource({...inputs,availabilityBytes:Buffer.from('{}')}),/Unverified/));
check(()=>assert(result.review.exceptions.some(e=>e.from==='goomy'&&e.to==='sliggoo_hisuian'&&e.issues.includes('reverse-only-parent'))));
check(()=>assert(!edges.some(e=>e.from==='rattata_alolan'&&e.to==='raticate')));
check(()=>assert.equal(JSON.parse(inputs.databaseBytes).version,5));
console.log(JSON.stringify({checks,rankings:Object.fromEntries(Object.entries(result.ranking).map(([cap,rows])=>[cap,{count:rows.length,shadow:rows.filter(r=>r.id.endsWith('_shadow')).length}])),sourceConsistentEdges:edges.length,exceptions:result.review.exceptions},null,2));
