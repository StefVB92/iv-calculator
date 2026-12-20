// Isolated C9: compatibility with Build 46's fixed schema. No live endpoints.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
export const assert=(v,m)=>{if(!v)throw Error(m)};
export const sha256=b=>createHash('sha256').update(b).digest('hex');
export const gitBlob=b=>createHash('sha1').update('blob '+Buffer.byteLength(b)+'\0').update(b).digest('hex');
export const canonical=v=>JSON.stringify(v===null||typeof v!=='object'?v:Array.isArray(v)?v.map(x=>JSON.parse(canonical(x))):Object.fromEntries(Object.keys(v).sort().map(k=>[k,JSON.parse(canonical(v[k]))])));
export const equal=(a,b)=>canonical(a)===canonical(b);
export const hex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
export const exact=(v,k)=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).sort().join(',')===k;
export const BASE_BLOB='90da60bac30a2485ddefdf4a8e5d3c42cb576c40', LEGACY1_BLOB='3fea233f2748559e6de61661df09db47e4a415f2';
export const BASE_RAW=readFileSync(new URL('./baseline-v2.json',import.meta.url),'utf8'), LEGACY1_RAW=readFileSync(new URL('./baseline-v1.json',import.meta.url),'utf8');
assert(gitBlob(BASE_RAW)===BASE_BLOB&&gitBlob(LEGACY1_RAW)===LEGACY1_BLOB,'Baseline fixture changed');
const base=JSON.parse(BASE_RAW);
export const baseline=()=>structuredClone(base);
export const actionKeys=Object.freeze(Object.keys(base.actions));
export const taskKeys=Object.freeze(Object.keys(base.tasks));
export const evidenceOK=e=>e&&exact(e,'note,source')&&typeof e.source==='string'&&/^https:\/\/(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/|$)/i.test(e.source)&&typeof e.note==='string'&&e.note.trim().length>=12&&e.note.length<=1000;
const int=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
export const actionValue=a=>({xp:a.xp,egg:a.egg,unconfirmed:a.unconfirmed});
export function validateValue(id,v){
 if(id==='levels')assert(Array.isArray(v)&&v.length===80&&v[0]===0&&v.every((n,i)=>int(n,0,10000000000)&&(i===0||n>v[i-1])),'Invalid cumulative thresholds');
 else if(id.startsWith('tasks:')&&taskKeys.includes(id.slice(6)))assert(Array.isArray(v)&&v.length===4&&v.every(t=>typeof t==='string'&&t.trim()&&t.length<=300)&&new Set(v).size===4,'Invalid tasks');
 else if(id.startsWith('action:')&&actionKeys.includes(id.slice(7)))assert(exact(v,'egg,unconfirmed,xp')&&int(v.xp,1,1000000000)&&typeof v.egg==='boolean'&&typeof v.unconfirmed==='boolean','Invalid reward');
 else throw Error('Unsupported XP identifier; client compatibility review required');
 return v;
}
export function values(d){return Object.fromEntries([['levels',d.levels],...taskKeys.map(k=>['tasks:'+k,d.tasks[k]]),...actionKeys.map(k=>['action:'+k,actionValue(d.actions[k])])])}
export const normalizedValue=(id,v)=>id.startsWith('tasks:')?[...v].sort():v;
export const sameValue=(id,a,b)=>equal(normalizedValue(id,a),normalizedValue(id,b));
export const semantic=d=>canonical(Object.fromEntries(Object.entries(values(d)).map(([id,v])=>[id,normalizedValue(id,v)])));
export function validateStrict(d,previous=base,now=Date.now()){
 assert(d&&d.schema===2&&int(d.version,3,Number.MAX_SAFE_INTEGER)&&typeof d.updatedAt==='string'&&Number.isFinite(Date.parse(d.updatedAt))&&Date.parse(d.updatedAt)<=now+86400000,'Invalid schema/revision/time');
 assert(Object.keys(d).every(k=>['schema','version','updatedAt','baseline','sources','levels','tasks','actions','levelEvidence','taskEvidence'].includes(k))&&d.baseline===base.baseline&&Array.isArray(d.sources)&&d.sources.length>0&&d.sources.every(s=>typeof s==='string'&&s.startsWith('https://')),'Invalid metadata');
 assert(exact(d.tasks,[...taskKeys].sort().join(','))&&exact(d.actions,[...actionKeys].sort().join(',')),'Incompatible fixed keys');
 for(const [id,v] of Object.entries(values(d)))validateValue(id,v);
 for(const p of [previous,base]){
  if(JSON.stringify(d.levels)!==JSON.stringify(p.levels))assert(evidenceOK(d.levelEvidence),'Missing threshold evidence');
  if(JSON.stringify(d.tasks)!==JSON.stringify(p.tasks))assert(evidenceOK(d.taskEvidence),'Missing task evidence');
  for(const k of actionKeys){
   const a=d.actions[k],b=p.actions[k];
   assert(Object.keys(a).every(x=>['xp','egg','unconfirmed','evidence'].includes(x)),'Unexpected reward field');
   if(a.xp!==b.xp||a.egg!==b.egg||(!a.unconfirmed&&(b.unconfirmed||base.actions[k].unconfirmed)))assert(evidenceOK(a.evidence),'Missing action evidence: '+k);
  }
 }
 return d;
}
export function setValue(d,id,v,e){
 validateValue(id,v);
 if(id==='levels'){d.levels=structuredClone(v);d.levelEvidence=e;}
 else if(id.startsWith('tasks:')){const k=id.slice(6),prior=d.tasks[k],added=v.filter(t=>!prior.includes(t)).sort();d.tasks[k]=prior.map(t=>v.includes(t)?t:added.shift());d.taskEvidence=e;}
 else d.actions[id.slice(7)]={...v,evidence:e};
 if(!d.sources.includes(e.source))d.sources.push(e.source);
}
// Exact old/new rows, no truncation; task slots intentionally treated atomically.
export function diff(old,next){
 const a=values(old),b=values(next),out=[];
 for(const id of Object.keys(a)){
  if(equal(a[id],b[id]))continue;
  if(id==='levels'){for(let i=0;i<80;i++){const oldIncrement=i?a[id][i]-a[id][i-1]:0,newIncrement=i?b[id][i]-b[id][i-1]:0;if(a[id][i]!==b[id][i]||oldIncrement!==newIncrement)out.push({id,level:i+1,old:{total:a[id][i],increment:oldIncrement},new:{total:b[id][i],increment:newIncrement}})}}
  else if(id.startsWith('tasks:')){for(let i=0;i<4;i++)if(a[id][i]!==b[id][i])out.push({id,level:Number(id.slice(6)),slot:i+1,old:a[id][i],new:b[id][i]});}
  else out.push({id,old:a[id],new:b[id]});
 }
 return out;
}

// Quarantine every rejected changed semantic cell, including members of level/task groups.
// A later unrelated change must not smuggle a rejected value back into a combined array.
export function quarantineKeys(id,before,after){
 if(id.startsWith('tasks:'))return after.filter(v=>!before.includes(v)).map(v=>sha256(canonical({id,value:v})));
 if(Array.isArray(after))return after.flatMap((v,i)=>equal(v,before[i])?[]:[sha256(canonical({id,slot:i,value:v}))]);
 return equal(before,after)?[]:[sha256(canonical({id,value:after}))];
}
export function coherentRewardTotals(d){
 const x=k=>d.actions[k].xp;
 const reg=x('Regular catch'),curve=x('Curveball catch')-reg,first=x('First-throw catch / GO Plus catch')-reg;
 if(curve<0||first<0||x('First-throw curveball catch')!==reg+curve+first)return false;
 for(const k of ['Nice','Great','Excellent']){
  const a=x(k+' catch');if(a<reg||x(k+' curveball catch')!==a+curve||x('First-throw '+k+' curveball catch')!==a+curve+first)return false;
 }
 return x('New Pokédex entry through evolution (total)')===x('Evolve a Pokémon')+x('New Pokédex entry (bonus)')&&x('New PokéStop (base + bonus)')>=x('Spin a PokéStop')&&x('Spin with 6+ items (base + bonus)')>=x('Spin a PokéStop');
}
