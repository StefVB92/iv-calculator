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
 if(d.evolutionIntelligence!==undefined)IVPvP.validateEvolutionIntelligence(db);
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
// I21 optional extension of the existing schema-1 IV payload.
// Pure validation, no database, browser storage, network or publication I/O.
const need=(ok,msg)=>{if(!ok)throw Error(msg)};
const object=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
const exact=(x,keys)=>object(x)&&Object.keys(x).sort().join(',')===keys.split(',').sort().join(',');
const oid=x=>typeof x==='string'&&/^[a-f0-9]{40}$/.test(x);
const idOK=x=>typeof x==='string'&&/^[a-z0-9_]+$/.test(x);
const https=x=>typeof x==='string'&&/^https:\/\/[^\s]+$/.test(x);
const caps=['500','1500','2500','10000'];
const kinds=new Set(['highest-iv','gender','random-or-special','time','buddy-and-day','buddy-and-night','lure','buddy','rain-or-lure','pattern-fixed','device-orientation','coins','item','trade-optional']);
const shadow=id=>id.endsWith('_shadow');
const baseId=id=>shadow(id)?id.slice(0,-7):id;
const edgeKey=(from,to)=>from+'>'+to;

function validateEvolutionIntelligence(db,availability=null){
 const ext=db?.data?.evolutionIntelligence;
 if(ext===undefined)return null; // older cached IV database remains readable
 need(exact(ext,'schema,source,identities,variants,reviewedReleases,ranking,edges')&&ext.schema===1,'Unsupported Evolution Intelligence data');
 const s=ext.source;
 need(exact(s,'repository,commit,gameMaster,license,rankings,timestamp')&&s.repository==='https://github.com/pvpoke/pvpoke'&&oid(s.commit)&&oid(s.gameMaster)&&oid(s.license)&&exact(s.rankings,caps.join(','))&&caps.every(c=>oid(s.rankings[c]))&&/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(s.timestamp),'Invalid I21 source provenance');
 const base=new Map(db.data.groups.flatMap(g=>g.forms.map(f=>[f.id,f])));
 const announced=new Set((availability?.entries??[]).filter(r=>r.status==='announced').map(r=>r.id));
 const canonical=id=>idOK(id)&&base.has(baseId(id))&&!announced.has('form:'+baseId(id))&&(!shadow(id)||base.get(baseId(id)).shadow===true);
 need(Array.isArray(ext.identities)&&ext.identities.length>0&&new Set(ext.identities).size===ext.identities.length&&ext.identities.every(idOK),'Invalid I21 identity list');
 const available=new Set(ext.identities),aliases=new Map();
 need(Array.isArray(ext.variants),'Invalid I21 variants');
 for(const v of ext.variants){
  need(exact(v,'id,ivId,name,rankSource,evidence')&&idOK(v.id)&&!shadow(v.id)&&!base.has(v.id)&&!aliases.has(v.id)&&available.has(v.id)&&canonical(v.ivId)&&!shadow(v.ivId)&&available.has(v.ivId)&&typeof v.name==='string'&&v.name.trim()&&https(v.evidence)&&(v.rankSource===null||v.rankSource===v.ivId),'Invalid I21 variant');
  aliases.set(v.id,v);
 }
 need(ext.identities.every(id=>canonical(id)||aliases.has(id)),'Unlinked I21 identity');
 need(Array.isArray(ext.reviewedReleases),'Invalid I21 reviewed releases');
 const reviewed=new Set();
 for(const r of ext.reviewedReleases){
   need(exact(r,'id,evidence')&&canonical(r.id)&&!shadow(r.id)&&available.has(r.id)&&!reviewed.has(r.id)&&Array.isArray(r.evidence)&&r.evidence.length>=2&&new Set(r.evidence).size===r.evidence.length&&r.evidence.every(https),'Invalid reviewed form release');
   reviewed.add(r.id);
 }
 need(exact(ext.ranking,caps.join(',')),'Missing I21 format');
 for(const cap of caps){
   const rows=ext.ranking[cap],seen=new Set();
   need(Array.isArray(rows)&&rows.length>0,'Missing I21 ranking '+cap);
   rows.forEach((r,i)=>{
     need(exact(r,'id,rank,score')&&canonical(r.id)&&available.has(r.id)&&!seen.has(r.id)&&r.rank===i+1&&Number.isFinite(r.score)&&r.score>=0&&r.score<=100&&(i===0||rows[i-1].score>=r.score),'Invalid I21 ranking '+cap);
     seen.add(r.id);
   });
 }
 need(Array.isArray(ext.edges),'Invalid evolution graph');
 const edges=new Set(),next=new Map();
 for(const e of ext.edges){
  need(object(e)&&Object.keys(e).every(k=>['from','to','condition','evidence'].includes(k))&&available.has(e.from)&&available.has(e.to)&&e.from!==e.to&&shadow(e.from)===shadow(e.to)&&!edges.has(edgeKey(e.from,e.to))&&(!Object.hasOwn(e,'evidence')||https(e.evidence)),'Invalid evolution edge');
  if(Object.hasOwn(e,'condition')){
    const c=e.condition;
    need(object(c)&&Object.keys(c).every(k=>['kind','value','additional','evidence'].includes(k))&&kinds.has(c.kind)&&https(c.evidence)&&(!Object.hasOwn(c,'value')||typeof c.value==='string')&&(!Object.hasOwn(c,'additional')||c.additional==='item'),'Invalid evolution condition');
    if(c.kind==='highest-iv')need(['attack','defense','hp'].includes(c.value),'Invalid IV condition');
    if(c.kind==='gender')need(['male','female'].includes(c.value),'Invalid gender condition');
  }
  edges.add(edgeKey(e.from,e.to));(next.get(e.from)??(next.set(e.from,[]),next.get(e.from))).push(e.to);
 }
 const done=new Set(),active=new Set();
 function visit(id){if(done.has(id))return;need(!active.has(id),'Evolution cycle');active.add(id);for(const to of next.get(id)??[])visit(to);active.delete(id);done.add(id)}
 for(const id of available)visit(id);
 return ext;
}

// I21: read-only model over the validated IV revision. Reuse rank() for all IV results.
const optimizeDefaults=Object.freeze({list:'soft',check:'soft',score:75,cp:95});
function optimizeOptions(raw={}){
 const mode=v=>['off','soft','hard','extra-hard'].includes(v)?v:'soft';
 const threshold=(v,fallback)=>Number.isInteger(v)&&v>=0&&v<=100?v:fallback;
 return {list:mode(raw?.list),check:mode(raw?.check),score:threshold(raw?.score,75),cp:threshold(raw?.cp,95)};
}
function optimizeResult(row,performance,cap,options){
 const score=performance?.score??null,pvpRank=performance?.rank??null;
 const cpUtilization=cap===Infinity?null:row.cp/cap*100;
 const scoreEnough=score!==null&&score>=options.score,cpEnough=cpUtilization!==null&&cpUtilization>=options.cp;
 return {score,pvpRank,cpUtilization,scoreWarning:score===null||!scoreEnough,rankWarning:pvpRank===null,
  relevant:scoreEnough||cpEnough,excluded:!(scoreEnough||(score===null&&cpEnough)),extraExcluded:!scoreEnough||pvpRank===null};
}
function validIVs(ivs){return Array.isArray(ivs)&&ivs.length===3&&ivs.every(x=>Number.isInteger(x)&&x>=0&&x<=15)}
function evolutionModel(data,availability=new Map()){
 const ext=data.evolutionIntelligence,base=new Map(data.groups.flatMap(g=>g.forms.map(f=>[f.id,{group:g,form:f}]))),identities=new Map(),stageDex=new Map();
 const announced=id=>availability.get('form:'+id)==='announced';
 const alias=new Map((ext?.variants??[]).map(v=>[v.id,v]));
 for(const id of ext?.identities??base.keys()){
  const variant=alias.get(id),shadow=!variant&&id.endsWith('_shadow')&&!base.has(id),ivId=variant?.ivId??(shadow?id.slice(0,-7):id),entry=base.get(ivId);
  if(!entry||(shadow&&!entry.form.shadow))continue;
  stageDex.set(id,entry.group.dex);if(announced(ivId))continue;
  const form=variant?{...entry.form,id,name:variant.name}:shadow?{...entry.form,id,name:'Shadow '+entry.form.name,kind:'shadow'}:entry.form;
  identities.set(id,{id,ivId,group:entry.group,form,rankSource:variant?variant.rankSource:id});
 }
 const next=new Map(),parents=new Map();
 for(const edge of ext?.edges??[]){
  const from=stageDex.get(edge.from),to=stageDex.get(edge.to);if(from===undefined||to===undefined)continue;
  // Absolute stage remains species-wide even if availability filters a route.
  // This never authorizes traversal through an unavailable or different form.
  if(from!==to){if(!parents.has(to))parents.set(to,new Set());parents.get(to).add(from)}
  if(!identities.has(edge.from)||!identities.has(edge.to))continue;
  if(!next.has(edge.from))next.set(edge.from,[]);next.get(edge.from).push(edge);
 }
 const depths=new Map(),active=new Set();
 function stage(dex){
  if(depths.has(dex))return depths.get(dex);
  if(active.has(dex))throw Error('Invalid evolution family cycle');active.add(dex);
  // Reviewed C2 event-only routes remain excluded from traversal. Their released
  // terminal species are still Stage 1 (Kleavor / Wyrdeer).
  const value=Math.max(dex===899||dex===900?1:0,...Array.from(parents.get(dex)??[],p=>stage(p)+1));
  active.delete(dex);depths.set(dex,value);return value;
 }
 const rankings=new Map(Object.entries(ext?.ranking??{}).map(([cap,rows])=>[cap,new Map(rows.map(r=>[r.id,r]))]));
 function performance(id,cap){const f=identities.get(id);return f?.rankSource?rankings.get(cap===Infinity?'10000':String(cap))?.get(f.rankSource)??null:null}
 function eligible(id,cap){
  const f=identities.get(id);if(!f)return false;
  if(cap!==500||!ext)return true;
  // PvPoke Little Cup (C1): unevolved evolvable Pokémon, with named exclusions.
  // A missing ranking alone is not a reason to exclude a verified eligible form.
  if(performance(id,cap))return true;
  return ![213,235,808].includes(f.group.dex)&&stage(f.group.dex)===0&&(next.get(id)?.length??0)>0;
 }
 function reachable(id,ivs=null){
  if(ivs!==null&&!validIVs(ivs))throw Error('Invalid IV combination');
  if(!identities.has(id))return [];
  const found=new Map();
  function walk(current,conditions,path){
   if(path.has(current))throw Error('Invalid evolution cycle');
   const entry=identities.get(current);if(!entry)return;
   if(!found.has(current))found.set(current,{...entry,stage:ext?stage(entry.group.dex):null,paths:[]});
   found.get(current).paths.push(conditions);
   const npath=new Set(path).add(current);
   for(const e of next.get(current)??[]){
    const condition=e.condition;
    if(ivs&&condition?.kind==='highest-iv'&&ivs[['attack','defense','hp'].indexOf(condition.value)]!==Math.max(...ivs))continue;
    walk(e.to,condition?[...conditions,condition]:conditions,npath);
   }
  }
  walk(id,[],new Set());return [...found.values()];
 }
 function compare(id,league,{tab='list',ivs=null,settings={},unoptimized=false}={}){
  if(!['list','check'].includes(tab)||tab==='check'&&!validIVs(ivs))throw Error('Invalid evolution comparison');
  const cap=league==='master'||league===Infinity?Infinity:Number(league);
  if(![500,1500,2500,Infinity].includes(cap))throw Error('Unsupported league');
  const options=optimizeOptions(settings),mode=options[tab],cache=new Map(),all=[];
  const source=reachable(id,tab==='check'?ivs:null);
  for(const entry of mode==='off'?source.slice(0,1):source){
   if(!eligible(entry.id,cap))continue;
   if(!cache.has(entry.ivId))cache.set(entry.ivId,rank(entry.form.stats,data.cpms,cap));
   const rows=cache.get(entry.ivId),row=tab==='check'?rows.find(r=>r.id===ivs[0]*256+ivs[1]*16+ivs[2]):rows[0];
   if(!row)continue;
   all.push({...entry,row,rows,...optimizeResult(row,performance(entry.id,cap),cap,options)});
  }
  if(mode!=='off')all.sort((a,b)=>Number(b.relevant)-Number(a.relevant)||(b.score??-1)-(a.score??-1)||b.row.percent-a.row.percent||(b.cpUtilization??0)-(a.cpUtilization??0)||a.form.name.localeCompare(b.form.name,'en')||a.id.localeCompare(b.id,'en'));
  const visible=mode==='extra-hard'?all.filter(x=>!x.extraExcluded):mode==='hard'?all.filter(x=>!x.excluded):all;
  const hardFallback=mode==='extra-hard'&&!visible.length?all.filter(x=>!x.excluded):[];
  const fallbackMode=visible.length||!all.length?null:mode==='extra-hard'&&hardFallback.length?'hard':mode==='extra-hard'||mode==='hard'?'soft':null;
  const canShowUnoptimized=fallbackMode!==null;
  return {mode,stages:canShowUnoptimized&&unoptimized?(fallbackMode==='hard'?hardFallback:all):visible,canShowUnoptimized,fallbackMode,totalEligible:all.length};
 }
 return {identities,performance,eligible,reachable,compare,hasExtension:!!ext};
}
root.IVPvP=Object.freeze({rank,matches,validateEvolutionIntelligence,optimizeDefaults,optimizeOptions,optimizeResult,evolutionModel});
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
