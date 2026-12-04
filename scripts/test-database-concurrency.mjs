import fs from 'node:fs';
export async function testDatabaseConcurrency(html){
 const begin=html.indexOf('// N24: compare and commit'),end=html.indexOf('async function dbCheck(',begin);
 const helper=html.slice(begin,end);
 const shared=new Map(),tails=new Map();let writes=0,failWrite=false,failLock=false,checks=0;
 const assert=(ok,msg)=>{if(!ok)throw Error(msg);checks++};
 const localStorage={getItem:k=>shared.get(k)??null,setItem:(k,v)=>{if(failWrite)throw Error('write failed');shared.set(k,v);writes++}};
 const navigator={locks:{request(key,fn){if(failLock)return Promise.reject(Error('lock failed'));const p=(tails.get(key)||Promise.resolve()).then(fn);tails.set(key,p.catch(()=>{}));return p}}};
 const choose=(current,candidate)=>{if(!candidate||!Number.isInteger(candidate.version)||typeof candidate.value!=='string')throw Error('invalid');if(candidate.version<current.version)throw Error('older');if(candidate.version===current.version){if(candidate.value!==current.value)throw Error('conflict');return current}return candidate};
 const make=(key,base)=>{let current=base,open=false,allowed=true;const {databaseInstall,databaseStoredCurrent}=new Function('localStorage','navigator',helper+'\nreturn {databaseInstall,databaseStoredCurrent}')(localStorage,navigator);return {install:d=>databaseInstall(key,()=>current,base,choose,d=>current=d,()=>open,d,()=>allowed),sync:()=>{if(!open)current=databaseStoredCurrent(key,current,base,choose)},current:()=>current,open:v=>open=v,allowed:v=>allowed=v}};
 const rejects=async(p,m)=>{let err;try{await p}catch(e){err=e}assert(err&&err.message.includes(m),m)};
 for(const key of ['iv','xp']){
  const base={version:1,value:'base'},older={version:2,value:'old'},newer={version:3,value:'new'},next={version:4,value:'next'};
  const a=make(key,base),b=make(key,base);
  await a.install(newer);await rejects(b.install(older),'older');assert(b.current().version===3,'stale tab adopts latest');assert(JSON.parse(shared.get(key)).version===3,'no downgrade');
  const before=writes;await rejects(b.install({...newer,value:'different'}),'conflict');assert(writes===before,'same revision not overwritten');
  b.open(true);await a.install(next);b.sync();assert(b.current().version===3,'open assistant preserved');assert(await b.install(next)==='deferred','deferred');b.open(false);b.sync();assert(b.current().version===4,'close sync');
  failWrite=true;await rejects(b.install({version:5,value:'five'}),'write failed');failWrite=false;assert(b.current().version===4,'failed write retains active');
  failLock=true;await rejects(b.install({version:5,value:'five'}),'lock failed');failLock=false;assert(JSON.parse(shared.get(key)).version===4,'failed lock retains cache');
  b.allowed(false);assert(await b.install({version:5,value:'five'})==='cancelled','preference change');b.allowed(true);
  await Promise.allSettled([a.install({version:6,value:'six'}),b.install({version:5,value:'five'})]);assert(JSON.parse(shared.get(key)).version===6,'concurrent newest wins');
 }

 // N24: migration is atomic under the same lock as installation. No legacy writes/deletes.
 const {databaseMigrate}=new Function('localStorage','navigator',helper+'\nreturn {databaseMigrate}')(localStorage,navigator);
 const base={version:1,value:'base'},old={version:2,value:'old'},newer={version:3,value:'new'};
 const legacy='legacy',key='protected';
 shared.set(legacy,JSON.stringify(old));
 await Promise.all([databaseMigrate(key,legacy,base,choose),databaseMigrate(key,legacy,base,choose)]);
 assert(JSON.parse(shared.get(key)).version===2,'legacy migrated once');
 assert(JSON.parse(shared.get(legacy)).version===2,'legacy retained');
 const a=make(key,base),b=make(key,base);await a.install(newer);
 shared.set(legacy,JSON.stringify(base));await databaseMigrate(key,legacy,base,choose);
 b.sync();assert(b.current().version===3&&JSON.parse(shared.get(key)).version===3,'old writer isolated');
 assert(JSON.parse(shared.get(legacy)).version===1,'old writer not modified');
 shared.delete(key);shared.delete(legacy);await databaseMigrate(key,legacy,base,choose);
 shared.set(legacy,JSON.stringify(newer));await databaseMigrate(key,legacy,base,choose);
 assert(JSON.parse(shared.get(key)).version===1,'first fresh start also seals migration');
 shared.delete(key);shared.set(legacy,'{');assert(await databaseMigrate(key,legacy,base,choose),'invalid legacy reported');
 assert(JSON.parse(shared.get(key)).version===1&&shared.get(legacy)==='{','invalid legacy retained, baseline protected');
 shared.delete(key);shared.set(legacy,JSON.stringify(old));failWrite=true;
 await rejects(databaseMigrate(key,legacy,base,choose),'write failed');failWrite=false;
 assert(!shared.has(key)&&JSON.parse(shared.get(legacy)).version===2,'quota failure retains old data');
 failLock=true;await rejects(databaseMigrate(key,legacy,base,choose),'lock failed');failLock=false;
 assert(!shared.has(key),'lock denial no migration');
 const lockApi=navigator.locks;navigator.locks=null;await rejects(databaseMigrate(key,legacy,base,choose),'Safe database storage unavailable');navigator.locks=lockApi;
 assert(!shared.has(key),'absent lock no migration');
 await databaseMigrate(key,legacy,base,choose,newer);
 assert(JSON.parse(shared.get(key)).version===3,'retry keeps newer in-memory revision');
 shared.delete(key);shared.set(legacy,JSON.stringify({...base,value:'conflicting'}));
 assert(await databaseMigrate(key,legacy,base,choose),'same revision conflict rejected');
 assert(JSON.parse(shared.get(key)).value==='base','conflict does not replace baseline');

 // Exercise the real startup/retry wrapper, not just the storage helper.
 shared.delete(key);shared.set(legacy,JSON.stringify(newer));
 const makeMigration=new Function('localStorage','navigator','DB_BASE','DB_CACHE_KEY','DB_LEGACY_CACHE_KEY','chooseDatabase',
  "let dbCurrent=DB_BASE,dbMigrationReady=false,status='';const dbAssistantOpen=()=>false,dbActivate=d=>dbCurrent=d,setDatabaseStatus=(id,msg)=>status=msg;\n"+helper+"\nreturn {prepare:dbPrepareStorage,state:()=>({ready:dbMigrationReady,current:dbCurrent,status})}")(localStorage,navigator,base,key,legacy,choose);
 failWrite=true;await makeMigration.prepare();failWrite=false;
 assert(!makeMigration.state().ready&&makeMigration.state().current.version===3&&!shared.has(key),'failed migration keeps valid legacy in memory only');
 assert(makeMigration.state().status.includes('migration not saved'),'failed migration status');
 shared.set(legacy,JSON.stringify(old));await makeMigration.prepare();
 assert(makeMigration.state().ready&&JSON.parse(shared.get(key)).version===3,'migration retry preserves last working revision');
 assert(JSON.parse(shared.get(legacy)).version===2,'retry never writes legacy key');
 shared.set(key,'{');const beforeCorrupt=writes;await databaseMigrate(key,legacy,base,choose);
 assert(shared.get(key)==='{'&&writes===beforeCorrupt,'existing invalid protected record never triggers legacy remigration');
 return checks;
}
if(process.argv[1]?.endsWith('test-database-concurrency.mjs'))console.log(await testDatabaseConcurrency(fs.readFileSync('index.html','utf8')));
