// C5: actual I19 Git transport against a temporary LOCAL bare repository,
// simulated notifications only. No configured remote, production key or network.
// Usage: node scripts/i21-data/test-final-validation.mjs SNAPSHOT_DIR [sourceRoot]
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname,resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
import {readFixture} from './fixture-inputs.mjs';
import {FORMATS} from './source-projection.mjs';
import {pinnedSource} from '../iv-maintenance/pinned-source.mjs';
import {LEGACY,MANIFEST,STATUS,sha256,gitBlob} from '../iv-maintenance/core.mjs';
import {rev5ReviewedRegistry} from '../i19-source/announced-availability.mjs';
import {preparePausedRev5,verifyPausedPackage,AVAILABILITY} from '../i19-source/rev5-paused-package.mjs';
import {encodeFile} from '../i19-maintenance/private-files.mjs';
import {maintenanceGitStore} from '../i19-maintenance/git-store.mjs';
import {ivReviewArgs} from '../i19-maintenance/approved-source.mjs';
import {runMaintenanceCycle,SourceUnavailable} from '../i19-maintenance/run-cycle.mjs';
import {runOwnerCheck} from '../i19-maintenance/owner-check.mjs';

const [fixtureDir,sourceRoot='.']=process.argv.slice(2),dir=resolve(fixtureDir),root=resolve(sourceRoot);
const fx=readFixture(dir),read=n=>readFileSync(join(dir,n)),now=Date.parse('2026-12-26T11:00:00Z'),clock=()=>now,key=Buffer.alloc(32,71);
const tmp=mkdtempSync(join(tmpdir(),'i21-c5-local-')),origin=join(tmp,'origin.git'),app=join(tmp,'app'),upstream=join(tmp,'source');
const git=(cwd,...args)=>execFileSync('git',['-C',cwd,...args],{stdio:['ignore','pipe','pipe']}).toString().trim();
const put=(cwd,path,bytes)=>{mkdirSync(dirname(join(cwd,path)),{recursive:true});writeFileSync(join(cwd,path),bytes)};
const commit=cwd=>{git(cwd,'add','.');git(cwd,'-c','user.name=Local fixture','-c','user.email=fixture@example.invalid','commit','--allow-empty','-qm','Isolated fixture');return git(cwd,'rev-parse','HEAD')};
const pin=()=>pinnedSource(upstream,commit(upstream),now,{evolution:true});
const gmPath='src/data/gamemaster.min.json',cpmPath='src/js/pokemon/Pokemon.js';
let checks=0;const check=fn=>{fn();checks++};
const head=ref=>git(tmp,'--git-dir='+origin,'rev-parse','refs/heads/'+ref);
try{
 mkdirSync(app);mkdirSync(upstream);git(tmp,'init','--bare','-q',origin);git(app,'init','-q');git(upstream,'init','-q');
 // Historical migration is fixture setup, not an additional migration test.
 const old=read('old-db.json'),registryBytes=Buffer.from(JSON.stringify(rev5ReviewedRegistry(old,fx.databaseBytes)));
 const migration=preparePausedRev5({bytes:[old,fx.databaseBytes,read('old-gm.json'),read('rev5-gm.json'),read('old-Pokemon.js'),read('Pokemon.js'),fx.licenseBytes],registryBytes,trustedSha256:sha256(registryBytes),key,clock,isolated:true});
 for(const [p,raw] of Object.entries(migration))put(app,p,encodeFile('iv',p,raw,key));
 const base=commit(app);
 git(app,'remote','add','origin',origin);
 for(const ref of ['pokemon-data','main','xp-data','rocket-data','timeline-db-data'])git(app,'push','-q','origin',base+':refs/heads/'+ref);
 check(()=>assert.equal(git(app,'remote','get-url','origin'),origin));
 const otherRefs=['main','xp-data','rocket-data','timeline-db-data'];
 const store=maintenanceGitStore(app,'iv',key,{clock});
 const publish=[];
 let reads=0;
 const run=(snapshot,kind='manual',extra={})=>runMaintenanceCycle('iv',{store,key,request:{kind,enableApproved:true},now,clock,activationApproved:true,
  readReviewArgs:inputs=>{reads++;return ivReviewArgs({...inputs,snapshot,clock})},...extra},
  {readGate:()=>true,notifyTimeline:async db=>{publish.push(db)}});
 put(upstream,gmPath,fx.gameMasterBytes);put(upstream,cpmPath,read('Pokemon.js'));put(upstream,'LICENSE',fx.licenseBytes);
 for(const [cap,path] of Object.entries(FORMATS))put(upstream,path,fx.rankingBytes[cap]);
 const firstPin=pin();
 let r=await run(firstPin,'enable');
 check(()=>assert.equal(r.status,'enable'));
 r=await run(firstPin,'daily');
 check(()=>assert.equal(r.published,true));
 const firstHead=head('pokemon-data'),first=store.read(firstHead),db6=JSON.parse(first[LEGACY]);
 check(()=>assert.equal(db6.version,6));
 check(()=>assert.equal(verifyPausedPackage(first,key,{now}).record.daily.complete,true));
 check(()=>assert.equal(git(tmp,'--git-dir='+origin,'show',firstHead+':'+LEGACY),first[LEGACY]));
 check(()=>assert.equal(JSON.parse(first[AVAILABILITY]).databaseBlob,gitBlob(first[LEGACY])));
 const previousReads=reads;
 r=await run(firstPin,'daily');
 check(()=>assert.equal(r.status,'not-due'));
 check(()=>assert.equal(reads,previousReads));
 check(()=>assert.equal(head('pokemon-data'),firstHead));
 // Real local Git publication of ranking-only data.
 const ranks=JSON.parse(fx.rankingBytes[500]),idx=ranks.findIndex((x,i)=>i>0&&i<ranks.length-1&&x.score>ranks[i+1].score&&ranks[i-1].score>=x.score);
 assert(idx>0);
 const oldScore=ranks[idx].score;ranks[idx].score=(ranks[idx].score+ranks[idx+1].score)/2;
 put(upstream,FORMATS[500],JSON.stringify(ranks));
 r=await run(pin());
 check(()=>assert.equal(r.published,true));
 const secondHead=head('pokemon-data'),second=store.read(secondHead),db7=JSON.parse(second[LEGACY]);
 check(()=>assert.equal(db7.version,7));
 check(()=>assert.deepEqual(db7.data.groups,db6.data.groups));
 check(()=>assert.deepEqual(db7.data.evolutionIntelligence.edges,db6.data.evolutionIntelligence.edges));
 // Synthetic graph-only fixture, NOT a factual Pokémon evolution. No fixture
 // changes or generated data leave the temporary repositories.
 const gm=JSON.parse(fx.gameMasterBytes),from=gm.pokemon.find(p=>p.speciesId==='unown'),to=gm.pokemon.find(p=>p.speciesId==='spinda');
 from.family={id:'fixture-only',evolutions:[to.speciesId]};to.family={id:'fixture-only',parent:from.speciesId};
 put(upstream,gmPath,JSON.stringify(gm));
 const graphPin=pin();r=await run(graphPin);
 check(()=>assert.equal(r.published,true));
 const thirdHead=head('pokemon-data'),third=store.read(thirdHead),db8=JSON.parse(third[LEGACY]);
 check(()=>assert.equal(db8.version,8));
 check(()=>assert.deepEqual(db8.data.groups,db7.data.groups));
 check(()=>assert.deepEqual(db8.data.rank1,db7.data.rank1));
 check(()=>assert.deepEqual(db8.data.evolutionIntelligence.ranking,db7.data.evolutionIntelligence.ranking));
 check(()=>assert.equal(db8.data.evolutionIntelligence.edges.length,db7.data.evolutionIntelligence.edges.length+1));
 check(()=>assert(db8.data.evolutionIntelligence.edges.some(e=>e.from==='unown'&&e.to==='spinda')));
 check(()=>assert.equal(db8.data.source.commit,db8.data.evolutionIntelligence.source.commit));
 check(()=>assert.equal(JSON.parse(third[AVAILABILITY]).databaseBlob,gitBlob(third[LEGACY])));
 // Real private owner-check logic, with an in-memory capture of delivery.
 const received=new Map();
 const result=await runOwnerCheck({database:'iv',store,key,now,due:true,deadlineMinute:600,
  delivery:{async deliver(event,commit){received.set(event.eventId,{event,commit});return {status:'fixture-captured'}}}});
 check(()=>assert.deepEqual(result.map(e=>e.eventId),['iv:published:6','iv:published:7','iv:published:8']));
 const report=id=>{const e=received.get('iv:published:'+id).event;assert.equal(sha256(e.report.raw),e.report.sha256);return JSON.parse(e.report.raw)};
 const report7=report(7),report8=report(8);
 check(()=>assert.equal(report7.inloop,true));
 check(()=>assert.deepEqual(report7.report.evolution.rankings['500'],[{id:ranks[idx].speciesId,before:{id:ranks[idx].speciesId,rank:idx+1,score:oldScore},after:{id:ranks[idx].speciesId,rank:idx+1,score:ranks[idx].score}}]));
 check(()=>assert.deepEqual(report8.report.evolution.edges,[{id:'unown>spinda',before:null,after:{from:'unown',to:'spinda'}}]));
 check(()=>assert.equal(received.get('iv:published:8').commit,thirdHead));
 const publicManifest=JSON.parse(git(tmp,'--git-dir='+origin,'show',thirdHead+':'+MANIFEST));
 const publicStatus=JSON.parse(git(tmp,'--git-dir='+origin,'show',thirdHead+':'+STATUS));
 check(()=>assert.equal(publicManifest.version,8));
 check(()=>assert(!Object.hasOwn(publicManifest,'contentHistory')&&typeof publicManifest.private.data==='string'));
 check(()=>assert(!Object.hasOwn(publicStatus,'notices')&&typeof publicStatus.private.data==='string'));
 // Old production app's real cache functions accept the transported payload
 // and restore it from storage, including the unknown optional extension.
 const html=readFileSync(join(root,'index.html'),'utf8');
 const slice=(a,b)=>{const x=html.indexOf(a),y=html.indexOf(b,x+a.length);assert(x>=0&&y>x);return html.slice(x,y)};
 const core=slice('const RAID_CATCH_EXCEPTIONS=','function raidCatchForm(')+slice('const DB_TYPES=','const DB_BASE=');
 const runtime=new Function('initial',core+slice('// N24: compare and commit','async function databaseInstall(')+`
  let current=initial,raw=JSON.stringify(initial);
  const localStorage={getItem:()=>raw,setItem:(key,value)=>{raw=value}};
  return {install:candidate=>databaseInstallProtected('cache',current,initial,chooseDatabase,d=>{current=d},candidate),restore:()=>databaseStoredSnapshot('cache',initial,chooseDatabase)};
 `)(JSON.parse(fx.databaseBytes));
 for(const db of [db6,db7,db8])check(()=>assert.equal(runtime.install(db),'updated'));
 check(()=>assert.deepEqual(runtime.restore(),db8));
 const availabilityFor=new Function(slice('async function availabilityFor(','async function loadAvailability(')+'return availabilityFor;')();
 check(()=>assert.equal(JSON.parse(third[AVAILABILITY]).version,8));
 const status=await availabilityFor(db8,third[AVAILABILITY]);check(()=>assert.equal(status.get('mega:froslass_mega'),'announced'));
 // Failed source attempt may change run state, never the public content.
 r=await run(graphPin,'manual',{readReviewArgs:()=>{throw new SourceUnavailable('Fixture unavailable')}});
 check(()=>assert.equal(r.published,false));check(()=>assert.equal(r.status,'temporary-failure'));
 const afterFailure=store.read();
 check(()=>assert.equal(afterFailure[LEGACY],third[LEGACY]));
 check(()=>assert.equal(afterFailure[AVAILABILITY],third[AVAILABILITY]));
 check(()=>assert.deepEqual(publish,['iv','iv','iv']));
 check(()=>assert(otherRefs.every(ref=>head(ref)===base)));
 // Exercise the real Timeline scanner and append-only feed on the local refs.
 git(app,'fetch','-q','origin');
 const py=String.raw`
import importlib.util, json, sys
from pathlib import Path
def module(name, path):
    spec=importlib.util.spec_from_file_location(name,path)
    result=importlib.util.module_from_spec(spec)
    spec.loader.exec_module(result)
    return result
scan=module("scan",sys.argv[1])
feed=module("feed",sys.argv[2])
fixtures=Path(sys.argv[3])
base=sys.argv[4]
checks=0
def check(value):
    global checks
    assert value
    checks+=1
# Exact previous data and public event: no retroactive feed changes.
previous=json.loads((fixtures/"live-timeline-feed.json").read_text())
def fixture_reader(which,path):
    if path!="pokemon-database-v1.json": raise FileNotFoundError(path)
    return (fixtures/which).read_bytes()
_,old,_=scan.load("iv","old-db.json",fixture_reader)
_,new,_=scan.load("iv","db.json",fixture_reader)
check(scan.summarize("iv",old,new)==next(e["description"] for e in previous["events"] if e["id"]=="db-iv-rev-5"))
check("evolutionIntelligence" not in old and "evolutionIntelligence" not in new)
spec=scan.SPECS["iv"]
scan.SPECS["iv"]=(spec[0],base,5,*spec[3:])
events=scan.scan("iv")
check([e["revision"] for e in events]==[6,7,8])
check("Evolution Intelligence data added." in events[0]["description"])
check("PvP rankings updated." in events[1]["description"])
check("Evolution and form data updated." in events[2]["description"])
check("PvP rankings updated." not in events[2]["description"])
merged=feed.merge(previous,{"schema":1,"events":events,"errors":{}})
check(len(merged["events"])==len(previous["events"])+3)
check(all(e in merged["events"] for e in previous["events"]))
check(feed.merge(merged,{"schema":1,"events":events,"errors":{}})==merged)
# Source-only provenance is excluded; a metadata-only commit cannot create an event.
raw=scan.read(sys.argv[5],"pokemon-database-v1.json")
doc=json.loads(raw)
doc["data"]["evolutionIntelligence"]["source"]["commit"]="0"*40
def modified_reader(commit,path):
    if path!="pokemon-database-v1.json": raise FileNotFoundError(path)
    return json.dumps(doc).encode()
_,original,_=scan.load("iv",sys.argv[5])
_,changed,_=scan.load("iv","metadata-only",modified_reader)
check(original==changed)
check(all("private" not in e and "report" not in e for e in events))
print(json.dumps({"checks":checks,"events":[e["description"] for e in events]}))
`;
 const timeline=JSON.parse(execFileSync('python3',['-c',py,join(root,'scripts/timeline-db-scan.py'),join(root,'scripts/timeline-db-feed.py'),dir,base,thirdHead],{cwd:app,encoding:'utf8',env:{...process.env,PYTHONDONTWRITEBYTECODE:'1'}}));
 checks+=timeline.checks;
 console.log(JSON.stringify({checks,revision:8,isolatedGitRevisions:[6,7,8],capturedOwnerReports:received.size,timelineEvents:timeline.events,productionWrites:0},null,2));
}finally{rmSync(tmp,{recursive:true,force:true});}
