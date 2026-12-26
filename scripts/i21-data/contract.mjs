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

export function validateEvolutionIntelligence(db,availability=null){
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
