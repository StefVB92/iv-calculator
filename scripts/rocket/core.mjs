// Rocket DB phase A: pure, replaceable source adapter and revision planner.
// No network, writes, app state, or automatic publishing in this module.
export const SCHEMA=1;
export const TYPES='normal fire water electric grass ice fighting poison ground flying psychic bug rock ghost dragon dark steel fairy'.split(' ');
const BOSSES=['Giovanni','Arlo','Cliff','Sierra'];
const fail=msg=>{throw Error(msg)};
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const exact=(x,fields)=>object(x)&&Object.keys(x).length===fields.length&&fields.every(k=>Object.hasOwn(x,k));
const key=s=>s.normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase();
const by=(a,b)=>a<b?-1:a>b?1:0;
const sorted=a=>[...a].sort(by);
export function formIndex(db){
 if(db?.schema!==1||!Number.isSafeInteger(db.version)||db.version<1||db.simulated!==false||!Array.isArray(db.data?.groups))fail('Unsupported IV database');
 const ids=new Map(),names=new Map();
 function add(name,f){const k=key(name);if(!names.has(k))names.set(k,new Set());names.get(k).add(f.id)}
 for(const g of db.data.groups){
  if(!Number.isSafeInteger(g.dex)||g.dex<1||typeof g.name!=='string'||!Array.isArray(g.forms)||!g.forms.length)fail('Invalid IV group');
  for(const f of g.forms){
   if(typeof f.id!=='string'||!f.id||ids.has(f.id)||typeof f.name!=='string'||typeof f.shadow!=='boolean'||!Array.isArray(f.types)||f.types.length<1||f.types.length>2||f.types.some(t=>!TYPES.includes(t)))fail('Invalid IV form');
   ids.set(f.id,{id:f.id,dex:g.dex,shadow:f.shadow});add(f.name,f);
   const region=f.name.match(/^(.+) \((Alolan|Galarian|Hisuian|Paldean)\)$/);
   if(region)add(region[2]+' '+region[1],f);
   // Plain name is accepted only if it denotes a unique explicit base/standard form.
   if(f.name===g.name+' (Standard)'||f.name===g.name+' (Normal)')add(g.name,f);
  }
 }
 return {ids,names};
}
function member(label){
 if(BOSSES.includes(label))return {id:label.toLowerCase(),kind:label==='Giovanni'?'giovanni':'leader',gender:null,type:null};
 const m=label.match(/^([A-Za-z]+)-type (Male|Female) Grunt$/);
 if(m&&TYPES.includes(m[1].toLowerCase()))return {id:'grunt-'+m[1].toLowerCase()+'-'+m[2].toLowerCase(),kind:'grunt',gender:m[2].toLowerCase(),type:m[1].toLowerCase()};
 const s=label.match(/^(Decoy )?(Male|Female) Grunt$/);
 if(s)return {id:'grunt-'+(s[1]?'decoy':'mixed')+'-'+s[2].toLowerCase(),kind:s[1]?'decoy':'grunt',gender:s[2].toLowerCase(),type:null};
 fail('Unrecognized member label');
}
export function normalizeLeakDuck(raw,iv){
 if(!object(raw))fail('Expected member object');
 const entries=Object.entries(raw);
 if(entries.length<22||entries.length>80||BOSSES.some(n=>!Object.hasOwn(raw,n)))fail('Incomplete member coverage');
 const index=formIndex(iv),members=[],seen=new Set(),covered=new Set();
 for(const [label,rows] of entries){
  const m=member(label);
  if(seen.has(m.id))fail('Duplicate member');seen.add(m.id);if(m.type)covered.add(m.type);
  if(!Array.isArray(rows)||rows.length!==3||rows.some(x=>!Number.isInteger(x?.slot))||sorted(rows.map(x=>x?.slot)).join(',')!=='1,2,3')fail('Invalid slots: '+m.id);
  const slots=rows.map(row=>{
   if(typeof row.is_encounter!=='boolean'||!Array.isArray(row.pokemons)||row.pokemons.length<1||row.pokemons.length>20)fail('Invalid slot: '+m.id);
   const seenIds=new Set(),options=row.pokemons.map(p=>{
    if(!object(p)||typeof p.name!=='string'||!p.name.trim()||typeof p.shiny_available!=='boolean')fail('Invalid Pokémon record');
    const matches=index.names.get(key(p.name));if(!matches||matches.size!==1)fail('Unresolved Pokémon form: '+p.name);
    const id=[...matches][0];if(seenIds.has(id))fail('Duplicate Pokémon form in slot');seenIds.add(id);
    // IV shadow availability is independently checked; never manufacture an encounter.
    if(row.is_encounter&&!index.ids.get(id).shadow)fail('Encounter not shadow-enabled in IV DB: '+id);
    return {id,shiny:row.is_encounter&&p.shiny_available?true:null};
   }).sort((a,b)=>by(a.id,b.id));
   return {slot:row.slot,encounter:row.is_encounter,options};
  }).sort((a,b)=>a.slot-b.slot);
  if(!slots.some(x=>x.encounter))fail('No encounter slot: '+m.id);
  members.push({...m,slots});
 }
 if(TYPES.some(t=>!covered.has(t)))fail('Missing grunt type coverage');
 return validateNormalized({schema:SCHEMA,members:members.sort((a,b)=>by(a.id,b.id))},iv);
}
export function validateNormalized(data,iv){
 if(!exact(data,['schema','members'])||data.schema!==SCHEMA||!Array.isArray(data.members))fail('Unsupported Rocket schema');
 const index=formIndex(iv),seen=new Set(),types=new Set();
 if(data.members.length<22||data.members.length>80)fail('Incomplete members');
 for(const m of data.members){
  if(!exact(m,['id','kind','gender','type','slots'])||typeof m.id!=='string'||seen.has(m.id))fail('Invalid member id');seen.add(m.id);
  if(['giovanni','arlo','cliff','sierra'].includes(m.id)){
   if(m.kind!==(m.id==='giovanni'?'giovanni':'leader')||m.gender!==null||m.type!==null)fail('Invalid boss');
  }else{
   if(!['male','female'].includes(m.gender)||!['grunt','decoy'].includes(m.kind))fail('Invalid grunt');
   if(m.type!==null){if(!TYPES.includes(m.type)||m.kind!=='grunt')fail('Invalid grunt type');types.add(m.type)}
   const expected='grunt-'+(m.type??(m.kind==='decoy'?'decoy':'mixed'))+'-'+m.gender;
   if(m.id!==expected)fail('Invalid grunt id');
  }
  if(!Array.isArray(m.slots)||m.slots.length!==3||m.slots.some((x,i)=>x?.slot!==i+1)||!m.slots.some(x=>x.encounter===true))fail('Invalid normalized slots');
  for(const s of m.slots){
   if(!exact(s,['slot','encounter','options'])||typeof s.encounter!=='boolean'||!Array.isArray(s.options)||!s.options.length||s.options.length>20)fail('Invalid normalized slot');
   const used=new Set();
   for(const p of s.options){
    const f=index.ids.get(p?.id);
    if(!exact(p,['id','shiny'])||!f||used.has(p.id)||![true,null].includes(p.shiny)||(!s.encounter&&p.shiny!==null)||(s.encounter&&!f.shadow))fail('Invalid normalized option');
    used.add(p.id);
   }
  }
 }
 if(BOSSES.some(n=>!seen.has(n.toLowerCase()))||TYPES.some(t=>!types.has(t)))fail('Missing coverage');
 return data;
}
export function canonical(data){
 return JSON.stringify({schema:data.schema,members:[...data.members].sort((a,b)=>by(a.id,b.id)).map(m=>({id:m.id,kind:m.kind,gender:m.gender,type:m.type,slots:[...m.slots].sort((a,b)=>a.slot-b.slot).map(s=>({slot:s.slot,encounter:s.encounter,options:[...s.options].sort((a,b)=>by(a.id,b.id)).map(p=>({id:p.id,shiny:p.shiny}))}))}))});
}
export function plan(current,next,control,iv){
 if(!object(control)||typeof control.enabled!=='boolean'||!Number.isSafeInteger(control.reviewedChanges)||control.reviewedChanges<0||control.reviewedChanges>3)fail('Invalid control');
 validateNormalized(next,iv);
 if(current!==null){if(!Number.isSafeInteger(current.revision)||current.revision<1)fail('Invalid revision');validateNormalized(current.data,iv)}
 if(!control.enabled)return {action:'paused'};
 if(current&&canonical(current.data)===canonical(next))return {action:'unchanged'};
 // Baseline is not one of the first three actual changes; no auto release from this planner.
 if(current&&current.revision===Number.MAX_SAFE_INTEGER)fail('Revision overflow');
 return {action:current===null?'baseline-review':control.reviewedChanges<3?'change-review':'candidate',revision:current===null?1:current.revision+1,data:next};
}
