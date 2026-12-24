import fs from 'node:fs';
export async function testDatabaseConcurrency(html){
 const begin=html.indexOf('// N24: compare and commit'),end=html.indexOf('async function dbCheck(',begin);
 const helper=html.slice(begin,end);
 const shared=new Map(),tails=new Map();let writes=0,failWrite=false,failLock=false,checks=0;
 const assert=(ok,msg)=>{if(!ok)throw Error(msg);checks++};
 const localStorage={getItem:k=>shared.get(k)??null,setItem:(k,v)=>{if(failWrite)throw Error('write failed');shared.set(k,v);writes++}};
 const navigator={locks:{request(key,fn){if(failLock)return Promise.reject(Error('lock failed'));const p=(tails.get(key)||Promise.resolve()).then(fn);tails.set(key,p.catch(()=>{}));return p}}};
 const choose=(current,candidate)=>{if(!candidate||!Number.isInteger(candidate.version)||typeof candidate.value!=='string')throw Error('invalid');if(candidate.version<current.version)throw Error('older');if(candidate.version===current.version){if(candidate.value!==current.value)throw Error('conflict');return current}return candidate};
 const make=(key,base,initial=base,persist=false)=>{let current=initial,open=false,allowed=true;const {databaseInstall,databaseStoredCurrent}=new Function('localStorage','navigator',helper+'\nreturn {databaseInstall,databaseStoredCurrent}')(localStorage,navigator);return {install:d=>databaseInstall(key,()=>current,base,choose,d=>current=d,()=>open,d,()=>allowed,persist),sync:()=>{if(!open)current=databaseStoredCurrent(key,current,base,choose)},current:()=>current,open:v=>open=v,allowed:v=>allowed=v}};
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
  "let dbCurrent=DB_BASE,dbMigrationReady=false,status='';const seedDatabaseNotice=()=>{},loadAvailability=async()=>{},dbAssistantOpen=()=>false,dbActivate=d=>dbCurrent=d,setDatabaseStatus=(id,msg)=>status=msg;\n"+helper+"\nreturn {prepare:dbPrepareStorage,state:()=>({ready:dbMigrationReady,current:dbCurrent,status})}")(localStorage,navigator,base,key,legacy,choose);
 failWrite=true;await makeMigration.prepare();failWrite=false;
 assert(!makeMigration.state().ready&&makeMigration.state().current.version===3&&!shared.has(key),'failed migration keeps valid legacy in memory only');
 assert(makeMigration.state().status.includes('migration not saved'),'failed migration status');
 shared.set(legacy,JSON.stringify(old));await makeMigration.prepare();
 assert(makeMigration.state().ready&&JSON.parse(shared.get(key)).version===3,'migration retry preserves last working revision');
 assert(JSON.parse(shared.get(legacy)).version===2,'retry never writes legacy key');
 shared.set(key,'{');const beforeCorrupt=writes;await databaseMigrate(key,legacy,base,choose);
 assert(shared.get(key)==='{'&&writes===beforeCorrupt,'existing invalid protected record never triggers legacy remigration');
 // N24.1: failed first migration, lower durable migration by the second tab.
 const rev4={version:4,value:'four'},rev5={version:5,value:'five'};
 for(const fault of ['write','lock']){
  shared.delete(key);shared.set(legacy,JSON.stringify(rev4));
  const tabA=new Function('localStorage','navigator','DB_BASE','DB_CACHE_KEY','DB_LEGACY_CACHE_KEY','chooseDatabase',
   "let dbCurrent=DB_BASE,dbMigrationReady=false,status='';const seedDatabaseNotice=()=>{},loadAvailability=async()=>{},dbAssistantOpen=()=>false,dbActivate=d=>dbCurrent=d,setDatabaseStatus=(id,msg)=>status=msg;\n"+helper+"\nreturn {prepare:dbPrepareStorage,state:()=>({ready:dbMigrationReady,current:dbCurrent,status})}")(localStorage,navigator,base,key,legacy,choose);
  if(fault==='write')failWrite=true;else failLock=true;
  await tabA.prepare();failWrite=false;failLock=false;
  assert(tabA.state().current.version===4&&!tabA.state().ready&&!shared.has(key),'first failure keeps revision 4');
  shared.set(legacy,JSON.stringify(old));await databaseMigrate(key,legacy,base,choose);
  await tabA.prepare();assert(tabA.state().ready&&tabA.state().current.version===4&&JSON.parse(shared.get(key)).version===2,'second tab migrated lower revision');
  const repair=make(key,base,tabA.state().current,true);
  failWrite=true;await rejects(repair.install(rev4),'write failed');failWrite=false;
  assert(JSON.parse(shared.get(key)).version===2&&repair.current().version===4,'second failure cannot claim repair');
  assert(await repair.install(rev4)==='updated'&&JSON.parse(shared.get(key)).version===4,'identical offer persists revision 4');
  assert(await repair.install(rev4)==='unchanged','durable identical offer unchanged');
  assert(JSON.parse(shared.get(legacy)).version===2,'no legacy write or reimport');
  shared.set(key,JSON.stringify(old));await rejects(repair.install(old),'older');
  assert(JSON.parse(shared.get(key)).version===4,'lower valid offer cannot prevent repair of newer memory');
  shared.set(key,JSON.stringify(old));const before=writes;
  await rejects(repair.install({...rev4,value:'different'}),'conflict');assert(writes===before,'memory conflict no write');
  await rejects(repair.install({...old,value:'different'}),'conflict');assert(writes===before,'stored conflict no write');
  assert(await repair.install(rev5)==='updated'&&JSON.parse(shared.get(key)).version===5,'higher offer saved');
  const stale=make(key,base,rev4,true);await rejects(stale.install(rev4),'older');
  assert(stale.current().version===5&&JSON.parse(shared.get(key)).version===5,'higher durable revision retained');
  shared.set(key,JSON.stringify({...rev4,value:'conflicting stored revision'}));const conflicting=make(key,base,rev4,true);
  await rejects(conflicting.install(rev5),'conflict');assert(JSON.parse(shared.get(key)).value==='conflicting stored revision','equal stored/memory conflict no write');
 }
 // N24.2: actual startup and combined-check code with a controlled pending IV lock.
 const start=html.slice(html.indexOf('function startInitialIVPreparation(){'),html.indexOf('const initialIVPreparation='));
 const combined=html.slice(html.indexOf('let combinedDbBusy=false;'),html.indexOf("$('dbCheck').onclick="));
 const checkSource=html.slice(html.indexOf('async function dbCheck('),html.indexOf('// Shared database entry point'));
 for(const failure of [false,true]){
  let release,requests=0,xpCalls=0,ivCalls=0;const data=new Map([[legacy,JSON.stringify(newer)]]);
  const gate=new Promise(r=>release=r);
  const storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>{if(failure)throw Error('quota');data.set(k,v)}};
  const nav={onLine:true,locks:{request:async(k,fn)=>{requests++;await gate;return fn()}}};
  const nodes=new Map();const $=id=>{if(!nodes.has(id)){const label={textContent:id};nodes.set(id,{disabled:false,textContent:'',querySelector:()=>label})}return nodes.get(id)};
  const rt=new Function('localStorage','navigator','DB_BASE','DB_CACHE_KEY','DB_LEGACY_CACHE_KEY','chooseDatabase','$','fetch','xpDatabaseCheck',
   "let dbCurrent=DB_BASE,dbMigrationReady=false,dbBusy=false,dbIdle=Promise.resolve(),dbLastCheck=0,dbPreferenceGeneration=0,xpLastCheck=0,xpPreferenceGeneration=0,rocketPreferenceGeneration=0,rocketLastCheck=0;const DB_URL='iv',settings={autoIvUpdates:false,autoXpUpdates:false,autoRocketUpdates:false};const databaseEnabled=k=>settings[k]===true;const rocketDatabaseCheck=async()=>{},rocketSync=async()=>{};const databaseStatusTimers=new Map(),statuses={};const seedDatabaseNotice=()=>{},loadAvailability=async()=>{},dbAssistantOpen=()=>false,dbActivate=d=>dbCurrent=d,setDatabaseStatus=(id,msg)=>statuses[id]=msg,dbRender=()=>{},refreshPvPMatches=()=>{};const AbortController=class{signal={};abort(){}};const setTimeout=()=>1,clearTimeout=()=>{};\n"+helper+checkSource+combined+start+"\nreturn {start:startInitialIVPreparation,check:checkDatabases,preference:onDatabasePreference,auto:v=>settings.autoIvUpdates=v,state:()=>({current:dbCurrent,ready:dbMigrationReady,statuses})}")(storage,nav,base,key,legacy,choose,$,async()=>{ivCalls++;return {ok:true,json:async()=>newer}},async manual=>{if(manual)xpCalls++});
  const first=rt.start();
  assert($('pvpSearch').disabled&&$('raidSearch').disabled&&$('pvpMatchLink').disabled,'IV entry controls visibly deferred');
  assert($('pvpSearch').querySelector('small').textContent==='Loading IV database…'&&!$('levelOpen').disabled,'Level Up not disabled');
  const check=rt.check(true);assert(xpCalls===1&&requests===1&&ivCalls===0,'XP starts independently; only one migration lock');
  rt.auto(true);rt.preference();assert(xpCalls===1,'preference change during check is safe');
  release();await first;await check;
  assert(!$('pvpSearch').disabled&&!$('raidSearch').disabled&&!$('pvpMatchLink').disabled,'IV controls enabled on settlement');
  assert($('pvpSearch').querySelector('small').textContent==='pvpSearch','assistant label restored');
  assert(rt.state().current.version===3,'valid working revision retained after startup');
  assert(failure?!rt.state().ready&&ivCalls===0&&rt.state().statuses.dbStatus.includes('not applied'):rt.state().ready&&ivCalls===1,'failure stays visible; success checks IV');
 }
 const init=html.indexOf('const initialIVPreparation=startInitialIVPreparation();');
 assert(init>html.indexOf("$('levelOpen').onclick=")&&init>html.indexOf('let xpCurrent=XP_BASE'),'Level Up and XP initialized before startup yield');
 assert(html.indexOf('await initialIVPreparation;')>html.indexOf('appReady=true;')&&!html.includes('await dbPrepareStorage();\ndbRender();'),'full synchronous initialization before migration wait');
 return checks;
}
if(process.argv[1]?.endsWith('test-database-concurrency.mjs'))console.log(await testDatabaseConcurrency(fs.readFileSync('index.html','utf8')));
