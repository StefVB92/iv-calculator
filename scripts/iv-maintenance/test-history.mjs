import {testApproval,fixtureRocket} from './test-recovery-fixture.mjs';
// Reconstruct exact published bytes from Rev4 and GitHub-confirmed reverse diffs.
// This is an offline test fixture, never a production migration writer.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {gitBlob,sha256,validateStrict,migrate,verify,plan,semantic,LEGACY,MANIFEST,timelineEvent} from './core.mjs';
const refs=[null,
 ['ce04f11eb4966bf135b8c3c9eb450ffcde018a62','077483772d7c9a4cdacb60bbae30d6c66a46df29','2026-11-24 16:56:51','a3c436908774a3b0e26f2dbc0f430fe1e4b4fd5c'],
 ['526e9d642e862cf842bbdf7b03f1dd6485f86443','3af274029753575790b244faebf58447b80c660b','2026-12-02 00:20:53','cda920b03f8f60b7c84eb09a85fd2c3c656b07ef'],
 ['702e5af4e5e60c9855b7ad494defdd3b1dcc853d','f58591765116c64f18ea06459b0eec1a575e62ff','2026-12-03 14:55:11','f068ceddf5d8d8a274ee4ff308fdfa5ebc54c212'],
 ['1096d2273bc919d7d11f9025c1b4c2946e2b138d','5c99bbd3268ff623fd05a5d9dd5d81d9bafb6dab']];
const raw=fs.readFileSync(process.argv[2],'utf8'),revisions={4:raw};let db=JSON.parse(raw),checks=0;
const eq=(a,b)=>{assert.deepEqual(a,b);checks++};const ok=a=>{assert.ok(a);checks++};
eq(gitBlob(raw),refs[4][1]);
function removeRank(id){for(const index of Object.values(db.data.rank1))for(const k of Object.keys(index)){index[k]=index[k].filter(x=>x!==id);if(!index[k].length)delete index[k]}}
for(let v=3;v>=1;v--){db=structuredClone(db);db.version=v;db.data.source.timestamp=refs[v][2];db.data.source.gameMasterBlob=refs[v][3];
 if(v===3){const g=db.data.groups.find(g=>g.dex===317);g.forms=g.forms.filter(f=>f.id!=='swalotm');removeRank('swalotm')}
 if(v===2)for(const g of db.data.groups)for(const f of g.forms)if(['kyurem_black','kyurem_white','necrozma_dawn_wings','necrozma_dusk_mane','zacian_crowned_sword','zamazenta_crowned_shield'].includes(f.id))delete f.catchId;
 if(v===1){db.data.groups=db.data.groups.filter(g=>g.dex!==771);removeRank('pyukumuku');db.megaForms=db.megaForms.filter(f=>f.id!=='clefable_mega')}
 const bytes=JSON.stringify(db);eq(gitBlob(bytes),refs[v][1]);eq(db.version,v);ok(validateStrict(db));revisions[v]=bytes;
}
const now=Date.parse('2026-12-15T12:00:00Z'),key=Buffer.alloc(32,23),files=migrate(raw,key,{expectedBlob:refs[4][1],now,activationApproved:true});
for(let v=1;v<4;v++){const bytes=revisions[v];files[`revisions/${v}-${sha256(bytes)}.json`]=bytes;}
eq(verify(files,key).raw,raw);eq(timelineEvent(verify(files,key).manifest),null);
// Recover each historical payload independently as Rev5, preserving exact original archive.
for(let v=1;v<4;v++){const p=plan({files,key,request:testApproval(files,key,v),rocket:fixtureRocket,now,activationApproved:true,globalStop:false});const after={...files,...p.files},result=verify(after,key);eq(result.manifest.version,5);eq(result.manifest.recoveredFrom,v);eq(semantic(result.database),semantic(JSON.parse(revisions[v])));eq(result.record.genuineChanges,0);eq(after[`revisions/${v}-${sha256(revisions[v])}.json`],revisions[v]);eq(timelineEvent(result.manifest).kind,'recovery');}
const dir=process.argv[3];if(dir){fs.mkdirSync(dir,{recursive:true});for(let v=1;v<=4;v++)fs.writeFileSync(path.join(dir,`rev${v}.json`),revisions[v]);}
console.log(JSON.stringify({checks,revisions:Object.keys(revisions).map(v=>({revision:+v,commit:refs[v][0],gitBlob:gitBlob(revisions[v]),sha256:sha256(revisions[v]),bytes:Buffer.byteLength(revisions[v])}))},null,2));
