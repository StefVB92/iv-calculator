import fs from 'node:fs';
import crypto from 'node:crypto';
/* Raid boss -> encounter form. Keep this list aligned with the database generator. */
const RAID_CATCH_EXCEPTIONS=new Map([
 ['kyurem_black','kyurem'],['kyurem_white','kyurem'],
 ['necrozma_dawn_wings','necrozma'],['necrozma_dusk_mane','necrozma'],
 ['zacian_crowned_sword','zacian_hero'],['zamazenta_crowned_shield','zamazenta_hero']
]);
function raidCatchMappings(groups){
 const ids=new Map(groups.flatMap(g=>g.forms.map(f=>[f.id,g.dex]))),mappings=new Map();
 for(const [id,target] of RAID_CATCH_EXCEPTIONS){if(!ids.has(id)||ids.get(target)!==ids.get(id))throw Error('Missing raid catch form: '+id)}
 for(const g of groups)for(const f of g.forms){
  const expected=RAID_CATCH_EXCEPTIONS.get(f.id);
  if(Object.hasOwn(f,'catchId')&&(typeof f.catchId!=='string'||(expected&&f.catchId!==expected)))throw Error('Invalid raid catch mapping: '+f.id);
  const target=f.catchId??expected;
  if(target!==undefined){if(target===f.id||!target||ids.get(target)!==g.dex)throw Error('Invalid raid catch target: '+f.id);mappings.set(f.id,target)}
 }
 for(const [id,target] of mappings)if(mappings.has(target))throw Error('Chained raid catch mapping: '+id);
 return mappings;
}
const DB_TYPES=new Set('normal fire water electric grass ice fighting poison ground flying psychic bug rock ghost dragon dark steel fairy'.split(' '));
function validateDatabase(db,baseline){
 if(!db||db.schema!==1||!Number.isSafeInteger(db.version)||db.version<1||typeof db.simulated!=='boolean')throw Error('Unsupported database format');
 const d=db.data;if(!d||!d.source||typeof d.source.timestamp!=='string'||!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(d.source.timestamp)||typeof d.source.license!=='string'||!d.source.license.includes('MIT License'))throw Error('Invalid source information');
 if(!Array.isArray(d.cpms)||d.cpms.length!==99||d.cpms.some((v,i)=>!Number.isFinite(v)||v<=0||v>=1||(i>0&&v<=d.cpms[i-1])))throw Error('Invalid CP multipliers');
 if(!Array.isArray(d.groups)||d.groups.length<baseline.data.groups.length*.95)throw Error('Incomplete Pokémon database');
 const ids=new Map(),dexes=new Set();function types(t){return Array.isArray(t)&&t.length>=1&&t.length<=2&&new Set(t).size===t.length&&t.every(x=>DB_TYPES.has(x))}
 for(const g of d.groups){if(!Number.isInteger(g.dex)||g.dex<1||dexes.has(g.dex)||typeof g.name!=='string'||!g.name.trim()||!Array.isArray(g.forms)||!g.forms.length)throw Error('Invalid Pokémon group');dexes.add(g.dex);for(const f of g.forms){if(typeof f.id!=='string'||!f.id||ids.has(f.id)||typeof f.name!=='string'||!f.name.trim()||!Array.isArray(f.stats)||f.stats.length!==3||!f.stats.every(v=>Number.isInteger(v)&&v>0&&v<=1000)||!types(f.types)||typeof f.shadow!=='boolean')throw Error('Invalid Pokémon form');ids.set(f.id,g.dex)}}
 if(ids.size<baseline.data.groups.reduce((n,g)=>n+g.forms.length,0)*.95)throw Error('Incomplete form data');
 raidCatchMappings(d.groups);
 for(const cap of [500,1500,2500]){const index=d.rank1?.[cap];if(!index||typeof index!=='object'||Array.isArray(index))throw Error('Missing PvP index');const covered=new Set();for(const [k,list] of Object.entries(index)){if(!/^\d+$/.test(k)||Number(k)>4095||!Array.isArray(list)||!list.length||new Set(list).size!==list.length||list.some(id=>!ids.has(id)))throw Error('Invalid PvP index');list.forEach(id=>covered.add(id))}if(covered.size!==ids.size)throw Error('Incomplete PvP index')}
 if(!Array.isArray(db.megaForms)||db.megaForms.length<baseline.megaForms.length*.95)throw Error('Incomplete Mega database');const extra=new Set();for(const f of db.megaForms){if(typeof f.id!=='string'||!f.id||ids.has(f.id)||extra.has(f.id)||typeof f.name!=='string'||!f.name.trim()||!['mega','primal'].includes(f.kind)||ids.get(f.catchId)!==f.dex||!types(f.types))throw Error('Invalid Mega form');extra.add(f.id)}
 return db;
}
function chooseDatabase(current,candidate,baseline){validateDatabase(candidate,baseline);return candidate.version>current.version?candidate:current}
(function(root){
'use strict';
const EPS=1e-7;
function rank(stats,cpms,cap=Infinity){
 if(!Array.isArray(stats)||stats.length!==3||!stats.every(v=>Number.isFinite(v)&&v>0)||cpms.length!==99)throw Error('Invalid Pokémon data');
 const rows=[];
 for(let a=0;a<16;a++)for(let d=0;d<16;d++)for(let h=0;h<16;h++){
  const A=stats[0]+a,D=stats[1]+d,S=stats[2]+h,f=A*Math.sqrt(D*S)/10;
  let lo=0,hi=98;
  while(lo<hi){const mid=(lo+hi+1)>>1;if(Math.max(10,Math.floor(f*cpms[mid]**2))<=cap)lo=mid;else hi=mid-1}
  const m=cpms[lo],cp=Math.max(10,Math.floor(f*m*m));if(cp>cap)continue;
  rows.push({ivs:[a,d,h],id:a*256+d*16+h,level:1+lo/2,cp,product:A*D*m*m*Math.max(10,Math.floor(S*m))});
 }
 rows.sort((a,b)=>b.product-a.product||b.cp-a.cp||b.id-a.id);
 let anchor=0,position=1;
 for(let i=0;i<rows.length;i++){if(i===0||Math.abs(rows[i].product-anchor)>EPS){anchor=rows[i].product;position=i+1}rows[i].rank=position;rows[i].percent=100*rows[i].product/rows[0].product}
 return rows;
}
function matches(data,ivs){const id=ivs[0]*256+ivs[1]*16+ivs[2];return [500,1500,2500].map(cap=>({cap,ids:data.rank1[cap][id]||[]}))}
root.IVPvP=Object.freeze({rank,matches});
})(globalThis);


function buildDatabase(old,gm,pokemonJS,source,{announcedIds=[]}={}){
 validateDatabase(old,old);if(old.simulated)throw Error('Simulated database cannot be published');
 if(!Array.isArray(gm.pokemon)||!Array.isArray(gm.shadowPokemon)||typeof gm.timestamp!=='string')throw Error('Invalid upstream data');
 // Preparation projection only. Callers must validate the exact independently
 // reviewed identity/data before considering any candidate. Default remains
 // released-only; the legacy CLI never enables this option.
 if(!Array.isArray(announcedIds)||announcedIds.length>10000||new Set(announcedIds).size!==announcedIds.length||announcedIds.some(id=>typeof id!=='string'||!/^(form|mega):[a-z0-9_]+$/.test(id)))throw Error('Invalid announced identities');
 const announced=new Set(announcedIds);
 const identity=p=>(p.tags?.includes('mega')?'mega:':'form:')+p.speciesId;
 const included=p=>p.released===true||(p.released===false&&announced.has(identity(p)));

 if(gm.timestamp<old.data.source.timestamp)throw Error('Upstream timestamp went backwards');
 const cpms=JSON.parse(pokemonJS.match(/var cpms\s*=\s*(\[[\s\S]*?\]);/)?.[1]||'null')?.slice(0,99);
 if(!cpms||cpms.length!==99)throw Error('Missing CPMs');
 const previous=new Map(old.data.groups.flatMap(g=>g.forms.map(f=>[f.id,f]))),groups=new Map(),shadow=new Set(gm.shadowPokemon);
 const cosmeticPikachu=new Set(['pikachu_5th_anniversary','pikachu_flying','pikachu_horizons','pikachu_kariyushi','pikachu_libre','pikachu_pop_star','pikachu_rock_star','pikachu_shaymin']);
 for(const p of gm.pokemon){if(!included(p)||p.tags?.includes('mega')||p.tags?.includes('shadow')||cosmeticPikachu.has(p.speciesId))continue;
 const f={id:p.speciesId,name:p.speciesName,stats:[p.baseStats.atk,p.baseStats.def,p.baseStats.hp],types:p.types.filter(t=>t!=='none'),shadow:shadow.has(p.speciesId)};
 const catchId=RAID_CATCH_EXCEPTIONS.get(f.id)??previous.get(f.id)?.catchId;if(catchId!==undefined)f.catchId=catchId;
 if(!groups.has(p.dex))groups.set(p.dex,{dex:p.dex,name:old.data.groups.find(g=>g.dex===p.dex)?.name||p.speciesName.split(' (')[0],forms:[]});groups.get(p.dex).forms.push(f)}
 const list=[...groups.values()].sort((a,b)=>a.dex-b.dex);for(const g of list){const prev=old.data.groups.find(x=>x.dex===g.dex);const order=new Map((prev?.forms||[]).map((f,i)=>[f.id,i]));g.forms.sort((a,b)=>(order.get(a.id)??1e6)-(order.get(b.id)??1e6)||a.name.localeCompare(b.name))}
 raidCatchMappings(list);
 const ids=new Map(list.flatMap(g=>g.forms.map(f=>[f.id,g])));for(const id of previous.keys())if(!ids.has(id))throw Error('Existing form disappeared: '+id);
 const megaForms=[];for(const p of gm.pokemon.filter(p=>included(p)&&p.tags?.includes('mega'))){const catchId=p.speciesId.replace(/_(mega(?:_[xyz])?|primal)$/,'');const group=ids.get(catchId),suffix=p.speciesName.match(/\((Mega(?: [XYZ])?|Primal)\)$/)?.[1];if(!group||group.dex!==p.dex||!suffix)throw Error('Unsupported Mega/Primal catch mapping: '+p.speciesId);megaForms.push({id:p.speciesId,name:suffix==='Primal'?'Primal '+group.name:'Mega '+group.name+(suffix.length>4?suffix.slice(4):''),types:p.types.filter(t=>t!=='none'),catchId,dex:p.dex,kind:suffix==='Primal'?'primal':'mega'})}
 for(const id of announced){const matching=gm.pokemon.filter(p=>identity(p)===id);if(matching.length!==1||typeof matching[0].released!=='boolean'||matching[0].tags?.includes('shadow')||!(id.startsWith('mega:')?megaForms.some(f=>'mega:'+f.id===id):ids.has(id.slice(5))))throw Error('Announced identity absent or unsupported: '+id);}
 const byId=new Map(megaForms.map(f=>[f.id,f]));for(const f of old.megaForms)if(!byId.has(f.id))throw Error('Existing Mega disappeared: '+f.id);
 const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);if(equal(list,old.data.groups)&&equal(cpms,old.data.cpms)&&equal(megaForms,old.megaForms))return old;
 const all=list.flatMap(g=>g.forms);const sameCpms=equal(cpms,old.data.cpms),rank1={500:{},1500:{},2500:{}};
 for(const cap of [500,1500,2500]){const cached=new Map();for(const [key,ids] of Object.entries(old.data.rank1[cap]))for(const id of ids){if(!cached.has(id))cached.set(id,[]);cached.get(id).push(Number(key))}
 for(const f of all){const prior=previous.get(f.id);const keys=sameCpms&&prior&&equal(prior.stats,f.stats)&&cached.has(f.id)?cached.get(f.id):IVPvP.rank(f.stats,cpms,cap).filter(row=>row.rank===1).map(row=>row.id);for(const key of keys)(rank1[cap][key]??=[]).push(f.id)}}
 const next={schema:1,version:old.version+1,simulated:false,data:{source:{...old.data.source,timestamp:gm.timestamp,...source},cpms,groups:list,rank1},megaForms};return validateDatabase(next,old)
}

export {buildDatabase,validateDatabase,raidCatchMappings};
import {pathToFileURL} from 'node:url';
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
const [dbPath,gmPath,cpmsPath]=process.argv.slice(2);if(!dbPath||!gmPath||!cpmsPath)throw Error('Usage: node update-pokemon-data.mjs DATABASE GAME_MASTER POKEMON_JS');
const gmText=fs.readFileSync(gmPath),cpmsText=fs.readFileSync(cpmsPath);const blob=b=>crypto.createHash('sha1').update('blob '+b.length+String.fromCharCode(0)).update(b).digest('hex');
const old=JSON.parse(fs.readFileSync(dbPath,'utf8'));if(old.data.evolutionIntelligence)throw Error('Use I19 maintenance for I21 databases');const next=buildDatabase(old,JSON.parse(gmText.toString('utf8')),cpmsText.toString('utf8'),{gameMasterBlob:blob(gmText),cpmsBlob:blob(cpmsText)});if(next===old){console.log('No relevant database changes');}else{fs.writeFileSync(dbPath+'.tmp',JSON.stringify(next));fs.renameSync(dbPath+'.tmp',dbPath);console.log('Validated database revision '+next.version);}

}
