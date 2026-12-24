// One-time, explicitly dispatched migration of the already-reviewed Rev5.
// The old writer must have been replaced before enabling this workflow.
import {execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {LEGACY,MANIFEST,gitBlob,sha256} from '../iv-maintenance/core.mjs';
import {PIN} from '../i19-source/rev5-reconciliation.mjs';
import {rev5ReviewedRegistry} from '../i19-source/announced-availability.mjs';
import {preparePausedRev5,verifyPausedPackage} from '../i19-source/rev5-paused-package.mjs';

export function readHistoricalInputs(app){
 const git=(cwd,args)=>execFileSync('git',['-C',cwd,...args],{timeout:90000,maxBuffer:40_000_000,stdio:['ignore','pipe','pipe']});
 const show=(cwd,commit,path)=>git(cwd,['show',commit+':'+path]);
 const dir=mkdtempSync(join(tmpdir(),'i19-reviewed-source-'));
 try{
  git(dir,['init','-q']);
  for(const commit of [PIN.oldSource,PIN.newSource]){
   git(dir,['fetch','--depth=1','--no-tags','https://github.com/pvpoke/pvpoke.git',commit]);
   if(git(dir,['rev-parse','FETCH_HEAD']).toString().trim()!==commit)throw Error('Historical source unavailable');
  }
  return [show(app,PIN.oldDB,LEGACY),show(app,PIN.newDB,LEGACY),
   show(dir,PIN.oldSource,'src/data/gamemaster.min.json'),show(dir,PIN.newSource,'src/data/gamemaster.min.json'),
   show(dir,PIN.oldSource,'src/js/pokemon/Pokemon.js'),show(dir,PIN.newSource,'src/js/pokemon/Pokemon.js'),
   show(dir,PIN.newSource,'LICENSE')];
 }finally{rmSync(dir,{recursive:true,force:true});}
}

export function migrateRev5({store,key,readGate,readBytes,clock=Date.now}){
 if(readGate()!==true)throw Error('Migration not activated');
 console.log('Migration: reading existing database branch');
 const head=store.head(),before=store.read(head);
 console.log('Migration: existing database read');
 if(before[MANIFEST]){
  const current=verifyPausedPackage(before,key,{now:clock()});
  return {status:'already-migrated',revision:current.manifest.version};
 }
 if(head!==PIN.newDB||gitBlob(Buffer.from(before[LEGACY]??''))!==PIN.newDBBlob)throw Error('Legacy head differs from reviewed Rev5; review required');
 console.log('Migration: retrieving exact historical source bytes');
 const bytes=readBytes();console.log('Migration: historical source bytes retrieved');
 const registryBytes=Buffer.from(JSON.stringify(rev5ReviewedRegistry(bytes[0],bytes[1])));
 const plan=preparePausedRev5({bytes,registryBytes,trustedSha256:sha256(registryBytes),key,clock,isolated:true});
 const next=verifyPausedPackage(plan,key,{now:clock()});
 console.log('Migration: prepared package verified');
 if(next.raw!==before[LEGACY]||next.record.enabled||next.record.stopped)throw Error('Migration must preserve paused Rev5');
 console.log('Migration: committing paused package');
 const commit=store.commit(head,plan,{activationApproved:true,gate:()=>readGate()===true});
 return {status:'migrated-paused',revision:5,commit};
}
