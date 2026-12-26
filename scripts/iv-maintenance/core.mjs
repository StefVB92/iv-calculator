// Isolated I19 B9 candidate. No production transport or credentials.
import {createHash,createCipheriv,createDecipheriv,randomBytes} from 'node:crypto';
import {validateManifest,validatePayload} from '../rocket/contract.mjs';
import {validateNormalized} from '../rocket/core.mjs';
import {validateEvolutionIntelligence} from '../i21-data/contract.mjs';
import {attachEvolution,evolutionContent,historicalIds} from '../i21-data/maintenance-projection.mjs';
import {buildDatabase,validateDatabase,raidCatchMappings} from '../update-pokemon-data.mjs';
export const LEGACY='pokemon-database-v1.json', STATE='control-state.enc.json', MANIFEST='manifest.json', STATUS='status.json';
export const sha256=b=>createHash('sha256').update(b).digest('hex');
export const gitBlob=b=>createHash('sha1').update('blob '+Buffer.byteLength(b)+'\0').update(b).digest('hex');
const require=(v,m)=>{if(!v)throw Error(m)};
const hex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const oid=s=>typeof s==='string'&&/^[a-f0-9]{40}$/.test(s);
const canonical=v=>JSON.stringify(v===null||typeof v!=='object'?v:Array.isArray(v)?v.map(x=>JSON.parse(canonical(x))):Object.fromEntries(Object.keys(v).sort().map(k=>[k,JSON.parse(canonical(v[k]))])));
const equal=(a,b)=>canonical(a)===canonical(b);
const forms=d=>new Map(d.data.groups.flatMap(g=>g.forms.map(f=>[f.id,{...f,dex:g.dex}])));
const megas=d=>new Map(d.megaForms.map(f=>[f.id,f]));
const sorted=(a,key)=>[...a].sort((x,y)=>String(key(x)).localeCompare(String(key(y))));
export function semantic(d){return canonical({...(d.data.evolutionIntelligence?{evolutionIntelligence:evolutionContent(d)}:{}),cpms:d.data.cpms,groups:sorted(d.data.groups,g=>g.dex).map(g=>({...g,forms:sorted(g.forms,f=>f.id).map(f=>({...f,types:[...f.types].sort()}))})),megaForms:sorted(d.megaForms,f=>f.id).map(f=>({...f,types:[...f.types].sort()})),rank1:Object.fromEntries(Object.entries(d.data.rank1).map(([cap,idx])=>[cap,Object.fromEntries(Object.entries(idx).map(([k,ids])=>[k,[...ids].sort()]))]))})}
export function validateStrict(d,base=d){validateDatabase(d,base);validateEvolutionIntelligence(d);require(d.simulated===false,'Simulated database');for(const cap of [500,1500,2500])for(const k of Object.keys(d.data.rank1[cap]))require(String(Number(k))===k,'Noncanonical rank key');return d}
// Independent rank-1 check: directly scan levels from the highest, not the generator's binary search or ranking sort.
export function independentRank1(stats,cpms,cap){let best=-Infinity,rows=[];for(let a=0;a<16;a++)for(let d=0;d<16;d++)for(let h=0;h<16;h++){const A=stats[0]+a,D=stats[1]+d,S=stats[2]+h,scale=A*Math.sqrt(D*S)/10;let i=98;for(;i>=0;i--)if(Math.max(10,Math.floor(scale*cpms[i]*cpms[i]))<=cap)break;if(i<0)continue;const m=cpms[i],p=A*D*m*m*Math.max(10,Math.floor(S*m));if(p>best){best=p}rows.push([a*256+d*16+h,p]);}return rows.filter(r=>best-r[1]<=1e-7).map(r=>r[0]).sort((a,b)=>a-b)}
function rankKeys(db,cap,id){return Object.entries(db.data.rank1[cap]).filter(([,ids])=>ids.includes(id)).map(([k])=>Number(k)).sort((a,b)=>a-b)}
export function diff(old,next){const prior=forms(old),newer=forms(next),prevMega=megas(old),nextMega=megas(next);let additions=[],shadow=[],changes=[],removals=[],anomalies=[];for(const [id,f] of newer){const p=prior.get(id);if(!p){additions.push('form:'+id);if(f.shadow)shadow.push('shadow:'+id);continue}if(f.dex!==p.dex||f.catchId!==p.catchId)anomalies.push('mapping:'+id);if(p.shadow&&!f.shadow)removals.push('shadow:'+id);if(!p.shadow&&f.shadow)shadow.push('shadow:'+id);if(!equal({...p,types:[...p.types].sort()},{...f,types:[...f.types].sort()}))changes.push('form:'+id);if(f.stats.some((s,i)=>Math.abs(s-p.stats[i])/p.stats[i]>STAT_REVIEW_THRESHOLD))anomalies.push('stats:'+id)}for(const id of prior.keys())if(!newer.has(id))removals.push('form:'+id);for(const [id,f] of nextMega){const p=prevMega.get(id);if(!p)additions.push('mega:'+id);else if(!equal({...p,types:[...p.types].sort()},{...f,types:[...f.types].sort()})){changes.push('mega:'+id);if(p.catchId!==f.catchId||p.dex!==f.dex||p.kind!==f.kind)anomalies.push('mapping:'+id)}}for(const id of prevMega.keys())if(!nextMega.has(id))removals.push('mega:'+id);return {additions,shadow,changes,removals,anomalies,cpmChanged:!equal(old.data.cpms,next.data.cpms)}}
export function verifyRanks(old,next){let checks=0;const p=forms(old);for(const [id,f] of forms(next)){const changed=!p.has(id)||!equal(p.get(id).stats,f.stats)||!equal(old.data.cpms,next.data.cpms);for(const cap of [500,1500,2500]){const expected=changed?independentRank1(f.stats,next.data.cpms,cap):rankKeys(old,cap,id);require(equal(expected,rankKeys(next,cap,id)),'Rank-1 mismatch: '+id+' '+cap);if(changed)checks++}}return checks}
export const MAX_SOURCE_AGE_MS=15*60*1000, RETRY_MS=30*60*1000, STAT_REVIEW_THRESHOLD=.25;
export function sourceFresh(checkedAt,now){return Number.isFinite(now)&&Number.isFinite(checkedAt)&&checkedAt<=now&&now-checkedAt<=MAX_SOURCE_AGE_MS}
const verifiedCandidates=new WeakMap();
// Shared exact-source and numeric projection. The preparation variant is
// deliberately not entered in verifiedCandidates: only the legacy release
// candidate can be handed to plan() until atomic availability persistence
// and publication authorization are implemented.
function projectCandidate(old,snapshot,policy,{announcedIds=[],availability=null}={}){
 validateStrict(old);
 const {commit,gm,cpms,gameMasterBlob,cpmsBlob,checkedAt}=snapshot;
 require(oid(commit)&&Buffer.isBuffer(gm)&&Buffer.isBuffer(cpms)&&gitBlob(gm)===gameMasterBlob&&gitBlob(cpms)===cpmsBlob,'Unverified upstream blobs');
 require(policy?.verifyPinnedSnapshot?.(snapshot)===true,'Unverified same-commit provenance');
 require(policy?.sourceRightsVerified===true,'Source rights unverified');
 const now=policy.now;
 require(sourceFresh(checkedAt,now),'Stale source retrieval');
 const parsed=JSON.parse(gm);
 require(typeof parsed.timestamp==='string'&&/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(parsed.timestamp)&&parsed.timestamp>=old.data.source.timestamp,'Source timestamp regressed or invalid');
 require(Array.isArray(parsed.pokemon)&&Array.isArray(parsed.shadowPokemon)&&parsed.shadowPokemon.every(x=>typeof x==='string'),'Invalid source coverage');
 const evolution=availability!==null&&!!snapshot.rankings;
 require(!old.data.evolutionIntelligence||evolution,'I21 source/availability missing; retain validated data');
 let next=buildDatabase(old,parsed,cpms.toString('utf8'),{gameMasterBlob,cpmsBlob,commit},{announcedIds:evolution?[...new Set([...announcedIds,...historicalIds])]:announcedIds});
 if(evolution)next=attachEvolution(old,next,snapshot,availability);
 if(semantic(old)!==semantic(next)&&evolution){next.version=old.version+1;next.data.source={...old.data.source,timestamp:parsed.timestamp,gameMasterBlob,cpmsBlob,commit};}
 const provenance={commit,gameMasterBlob,cpmsBlob,checkedAt:new Date(checkedAt).toISOString()};
 if(semantic(old)===semantic(next))return {status:'unchanged',database:old,delta:diff(old,old),rankChecks:0,provenance};
 validateStrict(next,old);
 const delta=diff(old,next);
 require(!delta.removals.length&&!delta.anomalies.length,'Removal or anomalous change requires review');
 return {status:'candidate',database:next,delta,provenance};
}
export function candidate(old,snapshot,policy){
 const result=projectCandidate(old,snapshot,policy);
 if(result.status==='unchanged')return {status:'unchanged',database:old};
 for(const id of [...result.delta.additions,...result.delta.shadow])require(policy.verifyRelease?.(id,snapshot)===true,'Unverified release: '+id);
 if(result.delta.cpmChanged)require(policy.verifyCpm?.(snapshot,result.database.data.cpms)===true,'Unverified CPM change');
 const rankChecks=verifyRanks(old,result.database);
 const verified={status:'candidate',database:result.database,delta:result.delta,rankChecks,provenance:result.provenance};
 verifiedCandidates.set(verified,{baseline:sha256(JSON.stringify(old)),digest:sha256(JSON.stringify(verified))});
 return verified;
}
export function previewPreparedIV(old,snapshot,policy,announcedIds,availability=null){
 const result=projectCandidate(old,snapshot,policy,{announcedIds,availability});
 if(result.delta.cpmChanged)require(policy.verifyCpm?.(snapshot,result.database.data.cpms)===true,'Unverified CPM change');
 return {...result,status:'review-only',contentChanged:result.status==='candidate',rankChecks:verifyRanks(old,result.database)};
}

const aad=Buffer.from('iv-calculator/iv-state/v1');
function keyCheck(key){require(Buffer.isBuffer(key)&&key.length===32,'IV state key unavailable')}
export function seal(s,key){keyCheck(key);const iv=randomBytes(12),c=createCipheriv('aes-256-gcm',key,iv);c.setAAD(aad);const data=Buffer.concat([c.update(JSON.stringify(s)),c.final()]);return JSON.stringify({schema:1,iv:iv.toString('base64'),tag:c.getAuthTag().toString('base64'),data:data.toString('base64')})}
function stateCheck(s){require(s?.schema===1&&typeof s.enabled==='boolean'&&typeof s.stopped==='boolean'&&!(s.stopped&&s.enabled)&&Number.isSafeInteger(s.revision)&&s.revision>=4&&hex(s.hash)&&Array.isArray(s.notices)&&Array.isArray(s.quarantine)&&s.quarantine.every(hex)&&Number.isInteger(s.genuineChanges)&&s.genuineChanges>=0&&s.genuineChanges<=Number.MAX_SAFE_INTEGER,'Invalid state');require(s.notices.every(n=>typeof n.id==='string'&&['source-failure','blocked','published','review','recovery'].includes(n.kind)&&typeof n.ack==='boolean')&&new Set(s.notices.map(n=>n.id)).size===s.notices.length,'Invalid notices');if(s.daily!==null)require(/^\d{4}-\d{2}-\d{2}$/.test(s.daily.day)&&Number.isInteger(s.daily.attempts)&&s.daily.attempts>=1&&s.daily.attempts<=4&&typeof s.daily.complete==='boolean'&&Number.isFinite(s.daily.nextAt),'Invalid retry state');if(s.daily?.pending!==undefined)require(typeof s.daily.pending==='string'&&/^[a-f0-9]{32}$/.test(s.daily.pending)&&!s.daily.complete,'Invalid pending attempt');if(Object.hasOwn(s,'manual'))require(s.manual&&Object.keys(s.manual).sort().join(',')==='episode,failures'&&Number.isInteger(s.manual.failures)&&s.manual.failures>=0&&s.manual.failures<=4&&(s.manual.failures===0?s.manual.episode===null:typeof s.manual.episode==='string'&&/^[a-f0-9]{32}$/.test(s.manual.episode)),'Invalid manual failure state');return s}
export function open(raw,key){keyCheck(key);const e=JSON.parse(raw);require(e.schema===1&&Object.keys(e).sort().join(',')==='data,iv,schema,tag','Invalid state envelope');const iv=Buffer.from(e.iv,'base64'),tag=Buffer.from(e.tag,'base64');require(iv.length===12&&tag.length===16,'Invalid encryption metadata');const d=createDecipheriv('aes-256-gcm',key,iv);d.setAAD(aad);d.setAuthTag(tag);return stateCheck(JSON.parse(Buffer.concat([d.update(Buffer.from(e.data,'base64')),d.final()]))) }
// Only stable, sanitized notice fields are public; routine check timing stays encrypted.
export function publicStatus(s){return JSON.stringify({schema:1,database:'iv',revision:s.revision,notices:s.notices.map(n=>({id:n.id,kind:n.kind,ack:n.ack}))})}
const name=(rev,hash)=>`revisions/${rev}-${hash}.json`;
function packageFor(raw,kind,now,provenance,recoveredFrom=null){const d=validateStrict(JSON.parse(raw)),hash=sha256(raw);return {schema:1,version:d.version,file:name(d.version,hash),sha256:hash,kind,publishedAt:kind==='migration'?null:new Date(now).toISOString(),provenance,recoveredFrom}}
export function verify(files,key){const m=JSON.parse(files[MANIFEST]),raw=files[LEGACY],s=open(files[STATE],key);require(m.schema===1&&m.version===s.revision&&m.sha256===s.hash&&m.file===name(m.version,m.sha256)&&files[m.file]===raw&&sha256(raw)===m.sha256,'Manifest, state or legacy mismatch');require(['migration','content','recovery'].includes(m.kind)&&validateStrict(JSON.parse(raw)).version===m.version,'Invalid package');require(files[STATUS]===publicStatus(s),'Status and control state mismatch');require(m.provenance&&typeof m.provenance==='object'&&(m.kind==='migration'?m.version===4&&m.publishedAt===null&&m.recoveredFrom===null:Number.isFinite(Date.parse(m.publishedAt))&&(m.kind==='recovery'?Number.isSafeInteger(m.recoveredFrom)&&m.recoveredFrom<m.version:m.recoveredFrom===null)),'Invalid manifest provenance');return {manifest:m,record:s,database:JSON.parse(raw),raw}}
export function migrate(raw,key,{expectedBlob,now,activationApproved=false}){require(activationApproved===true,'Migration not authorized');require(gitBlob(raw)===expectedBlob,'Baseline blob mismatch');const d=validateStrict(JSON.parse(raw));require(d.version===4,'Expected Revision 4');const m=packageFor(raw,'migration',now,{legacyBlob:expectedBlob});const s={schema:1,enabled:false,stopped:false,revision:4,hash:m.sha256,notices:[],quarantine:[],genuineChanges:0,daily:null,manual:{failures:0,episode:null}};return {[LEGACY]:raw,[m.file]:raw,[MANIFEST]:JSON.stringify(m),[STATE]:seal(s,key),[STATUS]:publicStatus(s)}}
export function localClock(now){const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Brussels',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(now)).map(x=>[x.type,x.value]));return {day:`${p.year}-${p.month}-${p.day}`,minute:Number(p.hour)*60+Number(p.minute)}}
export function dailyDue(s,now){const {day,minute}=localClock(now);if(minute<317)return false;return s.daily?.day!==day||!s.daily.complete&&(s.daily.attempts<4||!!s.daily.pending)&&now>=s.daily.nextAt}
function notice(s,id,kind){if(!s.notices.some(n=>n.id===id))s.notices.push({id,kind,ack:false})}
// Inputs come from the trusted reader, never from operator-supplied request fields.
// Also reused read-only by the isolated schema-2 adapter after its own package verification.
export function recoveryTarget(files, revision, current, rocket) {
 const {database:old,manifest:m}=current;
 require(Number.isSafeInteger(revision)&&revision>0&&revision<m.version,'Recovery not authorized');
 const paths=Object.keys(files).filter(p=>p.startsWith('revisions/'+revision+'-'));
 require(paths.length===1,'Historical revision unavailable or ambiguous');
 const path=paths[0],raw=files[path],hash=sha256(raw),prior=JSON.parse(raw);
 require(path===name(revision,hash)&&prior.version===revision,'Historical integrity mismatch');
 const database=validateStrict({...prior,version:m.version+1},old);
 const rankChecks=verifyRanks(old,database);
 const delta=diff(old,database);
 const before=forms(old),after=forms(database);
 const removed=(a,b)=>[...a.keys()].filter(id=>!b.has(id)).sort();
 function raidIndex(db){
  const targets=raidCatchMappings(db.data.groups),result=new Map();
  function add(id,dex,target){
   require(!result.has(id),'Duplicate Raid form: '+id);
   result.set(id,{dex,target});
  }
  for(const [id,f] of forms(db)){
   add(id,f.dex,targets.get(id)??id);
   if(f.shadow)add(id+'__raid_shadow',f.dex,id+'__raid_shadow');
  }
  for(const f of db.megaForms)add(f.id,f.dex,f.catchId);
  return result;
 }
 const raids=raidIndex(old),restored=raidIndex(database);
 for(const [id,entry] of raids)if(restored.has(id))
  require(equal(entry,restored.get(id))&&before.has(id)===after.has(id),'Incompatible Raid mapping: '+id);
 require(typeof rocket?.payload==='string','Missing Rocket snapshot');
 const rm=validateManifest(rocket.manifest,database);
 require(sha256(rocket.payload)===rm.sha256&&Buffer.byteLength(rocket.payload)===rm.size,'Rocket integrity mismatch');
 const payload=validatePayload(rm,rocket.payload,database);
 // A standalone schema-2 catalog must not hide missing IV references.
 validateNormalized(payload.data,database);
 const report={
  current:{revision:m.version,sha256:m.sha256},historical:{revision,sha256:hash},
  proposed:{revision:database.version,sha256:sha256(JSON.stringify(database))},
  rocket:{revision:rm.version,sha256:rm.sha256,manifestHash:sha256(canonical(rm))},
  delta,rankChecks,possiblyUnavailableFavorites:{pvp:removed(before,after),raid:removed(raids,restored)}
 };
 const approval={revision,historicalHash:hash,previewHash:sha256(canonical(report))};
 return {database,path,preview:{...report,approval}};
}
export function previewRecovery({files,key,revision,rocket}){
 return recoveryTarget(files,revision,verify(files,key),rocket).preview;
}
export function plan({files,key,request,rocket,now,activationApproved=false,globalStop=true,sourceResult}){require(activationApproved===true,'System not activated');const {record:s,manifest:m,database:old}=verify(files,key);const next=structuredClone(s),writes={};const {kind}=request;let status=kind,published=false;
 if(kind==='status')return {status,files:writes,record:s};
 if(kind==='pause')next.enabled=false;
 else if(kind==='stop'){next.enabled=false;next.stopped=true}
 else if(kind==='enable'){require(!globalStop&&request.enableApproved===true,'Enable not authorized');next.enabled=true;next.stopped=false}
 else if(kind==='ack'){const n=next.notices.find(n=>n.id===request.id);require(n,'Unknown notice');n.ack=true}
 else if(kind==='event')return {status:'event-disabled',files:writes,record:s};
 else if(kind==='begin-daily'){
  require(!globalStop&&!s.stopped,'Publication stopped');
  if(!s.enabled)return {status:'paused',files:writes,record:s};
  if(!dailyDue(s,now))return {status:'not-due',files:writes,record:s};
  const day=localClock(now).day;
  if(s.daily?.pending&&s.daily.attempts===4){notice(next,'failure:'+s.daily.day,'source-failure');if(s.daily.day===day){next.daily={day,attempts:4,complete:true,nextAt:s.daily.nextAt};status='attempts-exhausted'}}
  if(status!=='attempts-exhausted'){const attempts=s.daily?.day===day?s.daily.attempts+1:1;require(attempts<=4,'Retry budget exhausted');next.daily={day,attempts,complete:false,nextAt:now+RETRY_MS,pending:randomBytes(16).toString('hex')};status='reserved'}
 }
 else if(['manual','daily','recover'].includes(kind)){
  require(!globalStop&&!s.stopped,'Publication stopped');
  if(kind!=='recover'&&!s.enabled)return {status:'paused',files:writes,record:s};
  if(kind==='daily')require(s.daily?.pending&&request.attemptId===s.daily.pending&&now<s.daily.nextAt&&localClock(now).day===s.daily.day,'Unreserved, expired or superseded daily attempt');
  let db,provenance,recoveredFrom=null;
  if(kind==='recover'){
   require(request.recoveryApproved===true,'Recovery not authorized');
   const target=recoveryTarget(files,request.revision,{database:old,manifest:m},rocket);
   require(request.approval&&equal(request.approval,target.preview.approval),'Missing or stale recovery approval');
   next.quarantine.push(sha256(semantic(old)));
   db=target.database;
   provenance={historicalFile:target.path,supersedes:m.file,previewHash:target.preview.approval.previewHash,rocket:target.preview.rocket};
   recoveredFrom=request.revision;
  }
  else{require(sourceResult&&['unchanged','candidate','temporary-failure','blocked'].includes(sourceResult.status),'Missing source result');status=sourceResult.status;if(kind==='daily'){const {day,attempts}=s.daily;next.daily={day,attempts,complete:status!=='temporary-failure'||attempts===4,nextAt:Math.max(s.daily.nextAt,now+RETRY_MS)};if(status==='temporary-failure'&&attempts===4)notice(next,'failure:'+day,'source-failure')}
   if(kind==='manual'){
    const prior=s.manual??{failures:0,episode:null};
    if(status==='temporary-failure'){const failures=Math.min(4,prior.failures+1),episode=prior.episode??randomBytes(16).toString('hex');next.manual={failures,episode};if(failures===4)notice(next,'manual-failure:'+episode,'source-failure')}
    else if(status==='unchanged'||status==='candidate'){if(prior.failures>0)next.manual={failures:0,episode:null}}
   }
   if(status==='blocked') {require(hex(sourceResult.eventHash),'Invalid conflict identity');notice(next,'blocked:'+sourceResult.eventHash,'blocked')}
   if(status==='candidate'){const proof=verifiedCandidates.get(sourceResult);require(proof?.baseline===sha256(JSON.stringify(old))&&proof.digest===sha256(JSON.stringify(sourceResult)),'Candidate validation missing or stale');db=sourceResult.database;provenance=sourceResult.provenance;require(sourceFresh(Date.parse(provenance.checkedAt),now),'Stale source at publication');require(db.version===old.version+1&&semantic(db)!==semantic(old),'Not a new semantic revision');validateStrict(db,old);require(!next.quarantine.includes(sha256(semantic(db))),'Candidate quarantined');next.genuineChanges++;}}
  if(db){const raw=JSON.stringify(db),manifest=packageFor(raw,kind==='recover'?'recovery':'content',now,provenance,recoveredFrom);require(!Object.hasOwn(files,manifest.file),'Immutable revision already exists');next.revision=db.version;next.hash=manifest.sha256;writes[LEGACY]=raw;writes[manifest.file]=raw;writes[MANIFEST]=JSON.stringify(manifest);notice(next,'published:'+db.version,kind==='recover'?'recovery':'published');if(kind!=='recover'&&next.genuineChanges<=3)notice(next,'review:'+db.version,'review');status='published';published=true;}
 }else throw Error('Unsupported request');
 if(!equal(s,next)){writes[STATE]=seal(next,key);if(publicStatus(s)!==publicStatus(next))writes[STATUS]=publicStatus(next)}return {status,files:writes,record:next,published};
}
export function timelineEvent(manifest){if(manifest.kind==='migration')return null;require(['content','recovery'].includes(manifest.kind)&&Number.isSafeInteger(manifest.version)&&hex(manifest.sha256)&&Number.isFinite(Date.parse(manifest.publishedAt)),'Invalid timeline metadata');return {id:'iv-revision-'+manifest.version,database:'iv',revision:manifest.version,kind:manifest.kind,at:manifest.publishedAt,sha256:manifest.sha256,recoveredFrom:manifest.recoveredFrom,provenance:manifest.provenance}}
