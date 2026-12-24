// Preserve all published static events. Deduplicate database events by semantic
// identity, including the original historical IDs, not matching display titles.
const historical={'iv-initial':'iv:1','iv-rev2':'iv:2','iv-2026-12-06':'iv:3','xp-initial':'xp:1','xp-rev2':'xp:2','xp-schema2-rev3':'xp:3','rocket-production-rev1':'rocket:1'};
const names={iv:'IV database',xp:'XP database',rocket:'Rocket database'};
const identity=e=>historical[e.id]??(e.category==='database'&&names[e.database]&&Number.isInteger(e.revision)?`${e.database}:${e.revision}`:null);
export function mergePublicTimeline(base,feed){
 if(!Array.isArray(base?.events)||feed?.schema!==1||!Array.isArray(feed.events))throw Error('Invalid timeline inputs');
 const events=base.events.slice(),ids=new Set(events.map(e=>e.id)),known=new Set(events.map(identity).filter(Boolean));
 for(const e of feed.events){
  if(!names[e.database]||!Number.isInteger(e.revision)||e.revision<1||e.id!==`db-${e.database}-rev-${e.revision}`||e.category!=='database'||e.title!==`${names[e.database]} — revision ${e.revision}`||e.version!==null||!(/^[a-f0-9]{40}$/.test(e.commit))||e.source!==`https://github.com/StefVB92/iv-calculator/commit/${e.commit}`||e.dateType!=='git-commit'||!Number.isFinite(Date.parse(e.date))||typeof e.description!=='string'||e.description.length<1||e.description.length>1000)throw Error('Invalid public timeline event');
  const key=identity(e);if(known.has(key)||ids.has(e.id))continue;
  // Copy only the agreed public fields. Report details never enter the feed/UI.
  const {id,category,title,version,date,dateType,source,commit,description,database,revision}=e;
  events.push({id,category,title,version,date,dateType,source,commit,description,database,revision});known.add(key);ids.add(id);
 }
 return {...base,events:events.sort((a,b)=>Date.parse(a.date)-Date.parse(b.date))};
}
