/* IV Calculator: offline PvP ranking engine. Source data attribution in pvp-data.json. */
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