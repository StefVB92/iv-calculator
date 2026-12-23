// Child process for the isolated real-process exit test. Synthetic keys only.
import {readFileSync,writeFileSync,openSync,closeSync,fsyncSync,mkdirSync,rmSync,mkdtempSync} from 'node:fs';
import {execFileSync} from 'node:child_process';import {join} from 'node:path';import {tmpdir} from 'node:os';
import {isolatedRocketFixture} from './package-rocket-fixture.mjs';
import {createLocalPackageAuthority} from './package-authority.mjs';import {rev5ReviewFixture,formFingerprint} from '../i19-source/announced-availability.mjs';
import {verifyPausedPackage} from '../i19-source/rev5-paused-package.mjs';
import {sha256,gitBlob,semantic} from '../iv-maintenance/core.mjs';import {pinnedSource} from '../iv-maintenance/pinned-source.mjs';import {buildDatabase} from '../update-pokemon-data.mjs';
import * as XP from '../xp-maintenance/core.mjs';import {values} from '../xp-maintenance/contract.mjs';import {conditions} from '../xp-maintenance/evidence.mjs';
const [mode,receiptPath]=process.argv.slice(2);
if(!['xp-before','xp-after','iv-after','gate-before','gate-after','xp-repair-before','xp-repair-after','xp-semantic-before','xp-semantic-after','iv-semantic-after'].includes(mode)||!receiptPath)throw Error('Missing isolated crash mode');
const paths=process.env.IV_MIGRATION_PATHS?JSON.parse(process.env.IV_MIGRATION_PATHS):['iv-baseline.json','rev5-review/iv-rev5.json','rev5-review/old-gm.json','rev5-review/new-gm.json','rev5-review/old-pokemon.js','rev5-review/new-pokemon.js','rev5-review/LICENSE'];
const bytes=paths.map(p=>readFileSync(p)),[old,live,,newGM,,newCPM,license]=bytes,t=Date.parse(mode==='iv-semantic-after'?'2026-12-23T10:30:00.000Z':'2026-12-23T09:00:00.000Z'),clock=()=>t,time=new Date(t).toISOString(),enc=o=>Buffer.from(JSON.stringify(o));
const keys={iv:Buffer.alloc(32,81),xp:Buffer.alloc(32,82),anchor:Buffer.alloc(32,83)};
const registryBytes=enc(rev5ReviewFixture(old,live)),a=createLocalPackageAuthority({ivBootstrap:{bytes,registryBytes,trustedSha256:sha256(registryBytes)},keys,clock,isolated:true,exposeTestInternals:true,rocketAuthority:isolatedRocketFixture().rocketAuthority});
const {owner,credentials:c,testPaths:tp}=a;let sourceDir=null;
const state=db=>a.read(owner,db),change=(kind,more={})=>a.changeGate(owner,a.snapshot().commit,{kind,...more}),trust=(db,extra)=>change('trust',{db,epoch:1,...extra});
function stopNow(db,prior,extra={}){
 const checkpoint=a.checkpoint(owner),observation={checkpoint,db,prior,oldWriter:c[db]??c.xp,oldGate:a.testPaths.gateRef,oldWitness:extra.oldWitness,value:extra.value};
 // A separately held test-operator checkpoint is persisted BEFORE child exits.
 const fd=openSync(receiptPath,'wx',0o600);try{writeFileSync(fd,JSON.stringify(observation));fsyncSync(fd);}finally{closeSync(fd);}
 if(sourceDir)rmSync(sourceDir,{recursive:true,force:true});
 process.exit(77);
}
try{
 if(mode.startsWith('gate-')){
  trust('xp',{registrySha256:'1'.repeat(64)});const prior=a.snapshot().commit;
  const hook=()=>stopNow('gate',prior);a.changeGate(owner,prior,{kind:'open'},mode==='gate-before'?{afterIntentTest:hook}:{afterCommitTest:hook});
 }else if(mode.startsWith('xp')){
  const id='action:5-star Max Battle',v=XP.verify(state('xp').files,keys.xp),value={...values(v.database)[id],xp:values(v.database)[id].xp+50,unconfirmed:false};
  const rb=enc({schema:1,synthetic:true,checkedAt:time,observations:[{id,value,conditions:conditions(id),source:'https://pokemongo.com/news/i19-synthetic-crash-test',lineage:'synthetic-crash',note:'Synthetic crash recovery test only.',rights:'reviewed',effectiveAt:time,reviewedAt:time}]});
  trust('xp',{registrySha256:sha256(rb)});trust('iv',{registrySha256:'2'.repeat(64)});change('open');change('permit',{db:'xp'});
  const g=a.snapshot().commit,en=a.prepare(owner,'xp',state('xp').head,g,{kind:'enable'});a.finish(owner,en.ticket);
  const old=state('xp'),prior={head:old.head,floor:old.floor,revision:old.descriptor.revision,receipt:old.descriptor.receipt,sequence:old.descriptor.sequence},oldWitness=readFileSync(join(tp.anchorDir,'xp.json'),'utf8');
  const p=a.prepare(c.xp,'xp',old.head,g,{kind:'manual',registryBytes:rb}),hook=()=>stopNow('xp',prior,{oldWitness,value});
  if(mode.startsWith('xp-repair-')){
   a.finish(c.xp,p.ticket);change('revoke',{db:'xp'});const latest=state('xp'),repairPrior={head:latest.head,floor:latest.floor,revision:latest.descriptor.revision,receipt:latest.descriptor.receipt,sequence:latest.descriptor.sequence};
   const env={...process.env,GIT_AUTHOR_NAME:'Synthetic fault fixture',GIT_AUTHOR_EMAIL:'local@example.invalid',GIT_COMMITTER_NAME:'Synthetic fault fixture',GIT_COMMITTER_EMAIL:'local@example.invalid'},g=(args,input)=>execFileSync('git',['-C',tp.repo,...args],{encoding:'utf8',input,env,stdio:['pipe','pipe','pipe']}).trim();
   const blob=g(['hash-object','-w','--stdin'],'{}'),tree=g(['mktree'],`100644 blob ${blob}\tbroken.json\n`),bad=g(['commit-tree',tree,'-p',latest.head,'-m','Synthetic broken package']);g(['update-ref',tp.dataRef('xp'),bad,latest.head]);
   const preview=a.repairPreview(owner,'xp'),approval={approved:true,preparedAt:preview.preparedAt,previewHash:preview.previewHash},repairHook=()=>stopNow('xp',repairPrior,{oldWitness,value});
   a.repairExact(owner,'xp',approval,mode==='xp-repair-before'?{afterIntentTest:repairHook}:{afterCommitTest:repairHook});
   }else if(mode.startsWith('xp-semantic-')){
   a.finish(c.xp,p.ticket);change('revoke',{db:'xp'});const latest=state('xp'),semPrior={head:latest.head,floor:latest.floor,revision:latest.descriptor.revision,receipt:latest.descriptor.receipt,sequence:latest.descriptor.sequence},preview=a.semanticPreview(owner,'xp',{revision:3}),approval={approved:true,revision:3,preparedAt:preview.preparedAt,previewHash:preview.previewHash},semanticHook=()=>stopNow('xp',semPrior,{value});
   a.publishSemantic(owner,'xp',approval,mode==='xp-semantic-before'?{afterIntentTest:semanticHook}:{afterCommitTest:semanticHook});
  }else a.finish(c.xp,p.ticket,mode==='xp-before'?{afterIntentTest:hook}:{afterCommitTest:hook});
 }else{
  const v=verifyPausedPackage(state('iv').files,keys.iv,{now:t}),g=JSON.parse(newGM);g.timestamp='2026-12-23 01:55:00';g.pokemon.find(p=>p.speciesId==='bulbasaur').baseStats.atk++;
  sourceDir=mkdtempSync(join(tmpdir(),'i19-crash-source-'));const git=(...args)=>execFileSync('git',['-C',sourceDir,...args],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
  git('init','-q');git('config','user.name','I19 Test');git('config','user.email','i19@example.invalid');mkdirSync(join(sourceDir,'src/data'),{recursive:true});mkdirSync(join(sourceDir,'src/js/pokemon'),{recursive:true});writeFileSync(join(sourceDir,'src/data/gamemaster.min.json'),enc(g));writeFileSync(join(sourceDir,'src/js/pokemon/Pokemon.js'),newCPM);writeFileSync(join(sourceDir,'LICENSE'),license);git('add','.');git('commit','-qm','Synthetic source');
  const s=pinnedSource(sourceDir,git('rev-parse','HEAD'),t),binding={commit:s.commit,gameMasterBlob:s.gameMasterBlob,cpmsBlob:s.cpmsBlob},records=structuredClone(v.metadata.entries),oldDb=JSON.parse(v.raw);
  const projected=buildDatabase(oldDb,JSON.parse(s.gm),s.cpms.toString(),binding,{announcedIds:records.filter(r=>r.status==='announced').map(r=>r.id)}),raw=semantic(projected)===semantic(oldDb)?Buffer.from(v.raw):enc(projected);
  for(const r of records)r.dataHash=formFingerprint(raw,r.id);
  const rb=enc({schema:1,priorBlob:gitBlob(v.raw),candidateBlob:gitBlob(raw),region:'BE',source:binding,records}),eb=enc({schema:1,primary:{repository:'https://github.com/pvpoke/pvpoke.git',rights:'reviewed',reviewedAt:time},releases:[],cpms:[]});
  trust('iv',{registrySha256:sha256(rb),evidenceSha256:sha256(eb)});change('open');change('permit',{db:'iv'});
  const old=state('iv'),prior={head:old.head,floor:old.floor,revision:old.descriptor.revision,receipt:old.descriptor.receipt,sequence:old.descriptor.sequence};
  const p=a.prepare(c.iv,'iv',old.head,a.snapshot().commit,{kind:'auto-content',reviewArgs:{snapshot:s,registryBytes:rb,evidenceBytes:eb}});
  if(mode==='iv-semantic-after'){
   a.finish(c.iv,p.ticket);change('revoke',{db:'iv'});const latest=state('iv'),semPrior={head:latest.head,floor:latest.floor,revision:latest.descriptor.revision,receipt:latest.descriptor.receipt,sequence:latest.descriptor.sequence},preview=a.semanticPreview(owner,'iv',{revision:5}),approval={approved:true,revision:5,preparedAt:preview.preparedAt,previewHash:preview.previewHash};
   a.publishSemantic(owner,'iv',approval,{afterCommitTest:()=>stopNow('iv',semPrior)});
  }else a.finish(c.iv,p.ticket,{afterCommitTest:()=>stopNow('iv',prior)});
 }
 throw Error('Crash hook did not execute');
}catch(e){a.close();if(sourceDir)rmSync(sourceDir,{recursive:true,force:true});throw e;}
