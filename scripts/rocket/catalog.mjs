// Minimal self-contained Rocket reference catalog. No installed IV database required.
// Reference source is independently obtained and validated by the publisher.
import {TYPES,validateNormalized} from './core.mjs';
const fail=m=>{throw Error(m)};
const exact=(x,keys)=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const pos=n=>Number.isSafeInteger(n)&&n>0;
const label=s=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=160&&!/[\x00-\x1f\x7f]/.test(s);
const id=s=>typeof s==='string'&&/^[a-z0-9][a-z0-9_\-]{0,159}$/.test(s);
const idsOf=data=>new Set(data.members.flatMap(m=>m.slots.flatMap(s=>s.options.map(o=>o.id))));
const by=(a,b)=>a<b?-1:a>b?1:0;
export function validateRocketCatalog(c,data,referenceVersion){
 if(!exact(c,['schema','version','simulated','data'])||c.schema!==1||!pos(c.version)||c.version!==referenceVersion||c.simulated!==false||!exact(c.data,['groups','cpms']))fail('Invalid Rocket reference catalog');
 const {groups,cpms}=c.data;
 if(!Array.isArray(cpms)||cpms.length!==25||cpms.some((v,i)=>!Number.isFinite(v)||v<=0||v>1||(i>0&&v<=cpms[i-1])))fail('Invalid Rocket CP multipliers');
 if(!Array.isArray(groups)||!groups.length||groups.length>4800)fail('Invalid Rocket reference groups');
 const seen=new Set(),dexes=new Set();
 for(const g of groups){
  if(!exact(g,['dex','name','forms'])||!pos(g.dex)||g.dex>10000||dexes.has(g.dex)||!label(g.name)||!Array.isArray(g.forms)||!g.forms.length||g.forms.length>100)fail('Invalid Rocket reference group');
  dexes.add(g.dex);
  for(const f of g.forms){
   if(!exact(f,['id','name','types','stats','shadow'])||!id(f.id)||seen.has(f.id)||!label(f.name)||!Array.isArray(f.types)||f.types.length<1||f.types.length>2||new Set(f.types).size!==f.types.length||f.types.some(t=>!TYPES.includes(t))||!Array.isArray(f.stats)||f.stats.length!==3||f.stats.some(n=>!pos(n)||n>10000)||typeof f.shadow!=='boolean')fail('Invalid Rocket reference form');
   seen.add(f.id);
  }
 }
 validateNormalized(data,c);
 const needed=idsOf(data);
 if(needed.size!==seen.size||[...needed].some(x=>!seen.has(x)))fail('Rocket catalog coverage mismatch');
 return c;
}
export function buildRocketCatalog(data,reference){
 validateNormalized(data,reference);
 const needed=idsOf(data);
 const groups=reference.data.groups.map(g=>({dex:g.dex,name:g.name,forms:g.forms.filter(f=>needed.has(f.id)).map(f=>({id:f.id,name:f.name,types:[...f.types],stats:[...f.stats],shadow:f.shadow})).sort((a,b)=>by(a.id,b.id))})).filter(g=>g.forms.length).sort((a,b)=>a.dex-b.dex);
 const c={schema:1,version:reference.version,simulated:false,data:{groups,cpms:reference.data.cpms.slice(0,25)}};
 return validateRocketCatalog(c,data,reference.version);
}
export function rocketFormMap(c){return new Map(c.data.groups.flatMap(group=>group.forms.map(form=>[form.id,{group,form}])));}
