// D9.1 read-only reconciliation of already-published Rev5.
// Historical snapshots are fixed. This program never grants source/release
// admission, mutates a trust registry, produces a package, or writes refs.
import {readFileSync,statSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {buildDatabase} from '../update-pokemon-data.mjs';
import {candidate,diff,gitBlob,migrate,semantic,sha256,validateStrict,verifyRanks} from '../iv-maintenance/core.mjs';
import {comparePinnedBytes} from './iv-source-compare.mjs';
export const PIN=Object.freeze({
 oldDB:'1096d2273bc919d7d11f9025c1b4c2946e2b138d',oldDBBlob:'5c99bbd3268ff623fd05a5d9dd5d81d9bafb6dab',
 newDB:'1bef0c169c935f18c9e1327cba71aaf469fba66b',newDBBlob:'a9408b636ecf8f1f400f075d7642dc6eaad29b0f',
 oldSource:'175bbf4794ca925842c0f65d02f71ffd24e22a1d',oldGM:'44ac91a859bf300cbabef8d23b71058adca07ffb',oldCPM:'2935ecf78fece4e088c1717d730afd2d66145b3c',
 newSource:'0af1aa7832c1ac5b26343037ade2a4fbe7194fbb',newGM:'ffbe6d05da386f6af5d3ec14e02e0eb7c5aaf448',newCPM:'4c9b3a2b2e343d6736591be06d199b832f92c45c',
 license:'19295f2ae4280e78e4ac77cd70cbcb6089dd3f6e',
 officialAnnouncement:'https://pokemongo.com/news/froslass-super-mega-raid-day-2027?hl=en',
 announcedDateLocal:'2027-01-09T14:00:00+01:00',
 reviewedAsOf:'2026-12-23',
 ownerPracticalObservation:'Owner confirmed IV Calculator live Revision 5 displays Mega Froslass; not an observation of Pokémon GO availability.'
});
const need=(v,m)=>{if(!v)throw Error(m)};
const flags=()=>({mode:'review-only',status:'hold',productionWrite:false,admittedEvidence:false,releaseVerified:false,cpmChangeVerified:false,sourceRightsVerified:false,automaticRepin:false,migrationAuthorized:false});
const parse=b=>JSON.parse(b.toString('utf8'));
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const keyset=o=>Object.keys(o??{}).sort();
const canonical=x=>Array.isArray(x)?x.map(canonical):x!==null&&typeof x==='object'?Object.fromEntries(keyset(x).map(k=>[k,canonical(x[k])])):x;
const equal=(a,b)=>same(canonical(a),canonical(b));
const count=db=>({groups:db.data.groups.length,forms:db.data.groups.reduce((n,g)=>n+g.forms.length,0),megaForms:db.megaForms.length,cpms:db.data.cpms.length});
const bounded=b=>Buffer.isBuffer(b)&&b.length>0&&b.length<=4_000_000;
const pinned=(b,sha,label)=>need(bounded(b)&&gitBlob(b)===sha,'Pinned '+label+' bytes mismatch');
function sourceRows(gm){
 need(Array.isArray(gm.pokemon)&&gm.pokemon.length>0&&gm.pokemon.length<=10000,'Invalid source population');
 const m=new Map();for(const p of gm.pokemon){need(typeof p?.speciesId==='string'&&/^[a-z0-9_]+$/.test(p.speciesId)&&!m.has(p.speciesId),'Invalid or duplicate source ID');m.set(p.speciesId,p);}return m;
}
function cpmArray(js){
 const matches=[...js.matchAll(/var cpms\s*=\s*(\[[\s\S]*?\]);/g)];
 need(matches.length===1,'Ambiguous or missing CPM array');const a=JSON.parse(matches[0][1]);
 need(Array.isArray(a)&&a.length>=99&&a.length<=200&&a.every((x,i)=>Number.isFinite(x)&&x>0&&x<1&&(i===0||x>a[i-1])),'Invalid CPM array');return a;
}
// A mere announcement never becomes actual evidence when a clock passes it.
// If the date passes, an independent actual-release review is still required.
export function releaseReview(now=Date.now()){
 need(Number.isFinite(now),'Invalid review clock');
 return {id:'mega:froslass_mega',source:PIN.officialAnnouncement,announcedDateLocal:PIN.announcedDateLocal,
  sourceStatus:'announced',upstreamReleasedFlag:true,ownerAppVisible:true,
  disposition:now<Date.parse(PIN.announcedDateLocal)?'announced-not-yet-effective':'actual-release-review-required',
  actualReleaseVerified:false,admittedEvidence:false};
}
export function inspectRawSources(oldGM,newGM,oldJS,newJS){
 const p=sourceRows(oldGM),q=sourceRows(newGM),a=cpmArray(oldJS),b=cpmArray(newJS);
 const added=[...q.keys()].filter(k=>!p.has(k)).sort(),removed=[...p.keys()].filter(k=>!q.has(k)).sort();
 const changed=[...p.keys()].filter(k=>q.has(k)&&!equal(p.get(k),q.get(k))).sort().map(id=>({id,fields:[...new Set([...keyset(p.get(id)),...keyset(q.get(id))])].filter(k=>!equal(p.get(id)[k],q.get(id)[k])).sort()}));
 const cpmDifferences=Array.from({length:Math.max(a.length,b.length)},(_,i)=>a[i]===b[i]?null:{level:1+i/2,old:a[i]??null,observed:b[i]??null}).filter(Boolean);
 need(Array.isArray(oldGM.shadowPokemon)&&Array.isArray(newGM.shadowPokemon),'Invalid Shadow source');
 return {sourceRows:[p.size,q.size],added,removed,changed,shadowChanged:!same(oldGM.shadowPokemon,newGM.shadowPokemon),
  changedTopLevel:[...new Set([...keyset(oldGM),...keyset(newGM)])].filter(k=>!equal(oldGM[k],newGM[k])).sort(),sourceCPMCounts:[a.length,b.length],cpmDifferences,appCPMDifferences:cpmDifferences.filter(x=>x.level<=50),upstreamMega:q.get('froslass_mega')??null};
}
export function reconcile(bytes,{now=Date.now()}={}){
 need(Array.isArray(bytes)&&bytes.length===7,'Expected seven exact input byte objects');
 const [oldRaw,newRaw,oldGM,newGM,oldCPM,newCPM,license]=bytes;
 for(const [b,h,l] of [[oldRaw,PIN.oldDBBlob,'Rev4'],[newRaw,PIN.newDBBlob,'Rev5'],[oldGM,PIN.oldGM,'old GM'],[newGM,PIN.newGM,'new GM'],[oldCPM,PIN.oldCPM,'old CPM'],[newCPM,PIN.newCPM,'new CPM'],[license,PIN.license,'license']])pinned(b,h,l);
 need(license.toString('utf8').includes('MIT License'),'Missing pinned license');
 const old=validateStrict(parse(oldRaw)),live=validateStrict(parse(newRaw),old);
 need(old.version===4&&live.version===5,'Unexpected baseline revision');
 const oldReview=comparePinnedBytes(oldRaw,oldGM,oldCPM,license);
 need(oldReview.comparison==='matches-baseline','Previously reviewed snapshot not reproduced');
 const raw=inspectRawSources(parse(oldGM),parse(newGM),oldCPM.toString('utf8'),newCPM.toString('utf8'));
 const actual=diff(old,live),expected={additions:['mega:froslass_mega'],shadow:[],changes:[],removals:[],anomalies:[],cpmChanged:false};
 need(equal(actual,expected),'Unexpected production IV semantic delta');
 need(raw.added.length===1&&raw.added[0]==='froslass_mega'&&!raw.removed.length&&!raw.shadowChanged&&raw.cpmDifferences.length===0&&raw.upstreamMega?.released===true,'Unexpected upstream change');
 need(live.data.source.gameMasterBlob===PIN.newGM&&live.data.source.cpmsBlob===PIN.newCPM&&live.data.source.timestamp===parse(newGM).timestamp,'Live source provenance mismatch');
 const regenerated=buildDatabase(old,parse(newGM),newCPM.toString('utf8'),{gameMasterBlob:PIN.newGM,cpmsBlob:PIN.newCPM});
 need(gitBlob(Buffer.from(JSON.stringify(regenerated)))===PIN.newDBBlob,'Legacy generator output not byte-exact');
 const projection=buildDatabase(live,parse(newGM),newCPM.toString('utf8'),{});
 need(semantic(projection)===semantic(live),'Current source projection does not match Rev5');
 const rankChecks=verifyRanks(old,live);
 need(rankChecks===0,'Unexpected changed ordinary rank inputs');
 const f=live.megaForms.find(f=>f.id==='froslass_mega'),ordinary=live.data.groups.find(g=>g.dex===478)?.forms.find(f=>f.id==='froslass');
 need(equal(f,{id:'froslass_mega',name:'Mega Froslass',types:['ice','ghost'],catchId:'froslass',dex:478,kind:'mega'})&&ordinary?.id==='froslass','Invalid Mega Froslass mapping');

 // Deliberately hypothetical policy and test-only key: demonstrate the B9
 // gate behavior, not an actual trusted registry or an authorization.
 const snapshot={commit:PIN.newSource,gm:newGM,cpms:newCPM,gameMasterBlob:PIN.newGM,cpmsBlob:PIN.newCPM,checkedAt:now};
 const releaseCalls=[];
 const syntheticPolicy={verifyPinnedSnapshot:s=>s===snapshot,sourceRightsVerified:true,now,verifyRelease:id=>{releaseCalls.push(id);return false;},verifyCpm:()=>false};
 let rejection=null;
 try{candidate(old,snapshot,syntheticPolicy);}catch(e){rejection=e.message;}
 need(rejection==='Unverified release: mega:froslass_mega'&&same(releaseCalls,['mega:froslass_mega']),'Existing release gate did not block announced addition');
 releaseCalls.length=0;
 const acceptedBaselineBlindSpot=candidate(live,snapshot,syntheticPolicy);
 need(acceptedBaselineBlindSpot.status==='unchanged'&&releaseCalls.length===0,'Expected existing-baseline blind spot not reproduced');
 let migrationRejection=null;
 try{migrate(newRaw,Buffer.alloc(32),{expectedBlob:PIN.newDBBlob,now,activationApproved:true});}catch(e){migrationRejection=e.message;}
 need(migrationRejection==='Expected Revision 4','Revision 5 migration constraint unexpectedly changed');

 return {...flags(),pins:PIN,coverage:{before:count(old),after:count(live)},delta:actual,rawSourceDelta:{...raw,upstreamMega:{id:raw.upstreamMega.speciesId,released:raw.upstreamMega.released,types:raw.upstreamMega.types}},
  legacyReproduction:'byte-exact',rankChecks,existingRankIndexPreserved:true,projectionMatchesRev5:true,
  observation:PIN.ownerPracticalObservation,release:releaseReview(now),mega:f,
  baselineReview:{status:'hold-inherited-unadmitted-form',oldBaselineHistorical:true,liveRev5Retained:true,syntheticOldBaselineCandidate:rejection,syntheticRev5Candidate:acceptedBaselineBlindSpot.status,releaseGateCalledOnRev5Repeat:false,syntheticMigrationRejection:migrationRejection,
   requiresExplicitInheritedContentReview:true,requiresCurrentTrustAndSourceEvidence:true,requiresRebaselineAndMigrationValidation:true},
  bytesSha256:bytes.map(sha256)};
}
function read(p){const s=statSync(p);need(s.isFile()&&s.size>0&&s.size<=4_000_000,'Invalid input file');return readFileSync(p);}
function main(){try{const paths=process.argv.slice(2);need(paths.length===7,'Expected seven input files');console.log(JSON.stringify(reconcile(paths.map(read))));return 0;}catch(e){console.log(JSON.stringify({...flags(),reason:String(e.message).slice(0,200)}));return 2;}}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)process.exitCode=main();
