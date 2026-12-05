import fs from 'node:fs';
// Targeted v1.9.1 History tests using the actual candidate source and isolated storage mocks.
const legacyReader="function readUserState(){\n const raw=localStorage.getItem(USER_STATE_KEY);\n if(raw===null)throw Error('Missing user data');\n const d=JSON.parse(raw);\n if(!d||d.schema!==2||!Number.isSafeInteger(d.epoch)||d.epoch<0||!Number.isSafeInteger(d.resetId)||d.resetId<0||!Array.isArray(d.history)||d.history.length>100||typeof d.gap!=='boolean'||d.history.some(e=>!e||typeof e.id!=='string'||typeof e.value!=='string'||!Number.isFinite(e.time)||!Number.isSafeInteger(e.count)||e.count<1)||!(d.settings===null||typeof d.settings==='object'&&!Array.isArray(d.settings)))throw Error('Invalid user data');\n return d;\n}\n";
async function testHistoryAlteration(html){
 const block=(a,b)=>{const i=html.indexOf(a),j=html.indexOf(b,i);if(i<0||j<0)throw Error('Missing '+a);return html.slice(i,j)};
 let checks=0;const check=(x,m)=>{if(!x)throw Error(m);checks++};
 const rejects=(fn,m)=>{let rejected=false;try{fn()}catch{rejected=true}check(rejected,m)};
 const storageCode=block('const USER_STATE_KEY=','document.addEventListener(\'keydown\'');
 const settingsCode=block('function cleanFeatureChoices(','let settingsBaseline=');
 const backupCode=block('function validateBackup(','function backupFilename(');
 const AsyncFunction=Object.getPrototypeOf(async function(){}).constructor;
 const key='iv-calculator-user-data-v2';
 const legacyKeys=['iv-calculator-settings','iv-calculator-history','iv-calculator-history-gap'];
 const map=new Map(),tails=new Map();
 let failWrite=false,failLock=false,writes=0,ids=0;
 const storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>{if(failWrite)throw Error('quota');map.set(k,v);writes++},removeItem:k=>map.delete(k)};
 const nav={locks:{request:(k,f)=>{if(failLock)return Promise.reject(Error('lock failed'));const p=(tails.get(k)||Promise.resolve()).then(f);tails.set(k,p.catch(()=>{}));return p}}};
 const doc={getElementById:()=>null};
 const mockGlobal={crypto:{randomUUID:()=>String(++ids)}};
 const init=new AsyncFunction('localStorage','navigator','globalThis','document','setNotice',
 'const HISTORY_PREVIEW=false,HISTORY_PREVIEW_SCENARIO="unit";'+storageCode+settingsCode+';const circles=Array.from("⓪①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮");'+backupCode+
 ';function refreshSharedState(){try{sharedState=readUserState()}catch{}};return {historyCapacity,historyRemovalIds,changeHistoryCapacity,validateUserState,migrateUserState,appendUserHistory,replaceUserState,resetUserState,validateBackup,normalizeUserSettings,editUserState,readUserState,state:()=>sharedState,writable:()=>storageWritable,lock:USER_LOCK,key:USER_STATE_KEY}');
 const start=()=>init(storage,nav,mockGlobal,doc,()=>{});
 const initial=()=>({schema:3,epoch:2,resetId:0,settings:{keepHistory:true,historyCapacity:100,autoUpdates:false},history:[],gap:false,lastRelease:"1.9.0",tour:{index:1},announcements:{a:1}});
 map.set(key,JSON.stringify(initial()));const api=await start();
 const fill=(d,n)=>{for(let i=0;i<n;i++)api.appendUserHistory(d,i%2?"98⑮⑭⑮":"100⑮⑮⑮",i,true);return d};
 for(const n of [20,50,100,150]){
   const d=initial();d.settings.historyCapacity=n;fill(d,n+7);check(d.history.length===n,'capacity '+n);check(d.history[0].time===n+6&&d.history.at(-1).time===7,'order '+n);const id=d.history[0].id;api.appendUserHistory(d,d.history[0].value,999,true);check(d.history.length===n&&d.history[0].id===id&&d.history[0].count===2,'group '+n);api.appendUserHistory(d,d.history[0].value,1000,false);api.appendUserHistory(d,d.history[0].value,1001,true);check(d.history.length===n&&d.history[0].id!==id&&d.history[0].count===1,'disabled gap '+n);check(api.validateUserState(d)===d,'validation '+n);
 }
 const old=fill(initial(),100);old.schema=2;delete old.settings.historyCapacity;map.set(key,JSON.stringify(old));
 const oldRead=new Function('localStorage','USER_STATE_KEY',legacyReader+';return readUserState')(storage,key);
 check(oldRead().schema===2,'baseline reads old record');
 failWrite=true;const failedMigration=await start();check(!failedMigration.writable()&&failedMigration.state().history.length===100&&JSON.stringify(old)===map.get(key),'failed migration retains original');failWrite=false;
 failLock=true;const failedLockMigration=await start();check(!failedLockMigration.writable()&&JSON.stringify(old)===map.get(key),'lock failure retains old record');failLock=false;
 const migrated=await start();const m=migrated.readUserState();check(m.schema===3&&m.settings.historyCapacity===100&&migrated.writable(),'migration');check(JSON.stringify(old.history)===JSON.stringify(m.history)&&JSON.stringify(old.tour)===JSON.stringify(m.tour)&&JSON.stringify(old.announcements)===JSON.stringify(m.announcements)&&old.epoch===m.epoch,'preserve all state');
 check(migrated.lock==='iv-calculator-user-data-v2-write'&&migrated.key===key,'same production lock and key');
 const beforeOld=map.get(key);rejects(()=>{const d=oldRead();storage.setItem(key,JSON.stringify(d))},'baseline read rejects schema 3');check(beforeOld===map.get(key),'older write leaves bytes intact');
 check(await migrated.editUserState(d=>migrated.changeHistoryCapacity(d,150,[],100)),'increase commit');check(migrated.readUserState().history.length===100&&migrated.readUserState().settings.historyCapacity===150,'increase preserves data');
 const peer=await start();await Promise.all([migrated.editUserState(d=>migrated.appendUserHistory(d,"96⑭⑮⑭",102,true)),peer.editUserState(d=>peer.appendUserHistory(d,"100⑮⑮⑮",103,true))]);check(peer.readUserState().history.length===102,'concurrent writes retained');
 const stale=migrated.historyRemovalIds(peer.readUserState(),20);await peer.editUserState(d=>peer.appendUserHistory(d,"98⑮⑭⑮",104,true));const before=map.get(key);check(!await migrated.editUserState(d=>migrated.changeHistoryCapacity(d,20,stale,150))&&before===map.get(key),'stale consent refused');
 const approved=migrated.historyRemovalIds(peer.readUserState(),50),retained=JSON.stringify(peer.readUserState().history.slice(0,50));
 check(!await migrated.editUserState(d=>migrated.changeHistoryCapacity(d,50,[],150))&&before===map.get(key),'unconfirmed trim refused');
 failWrite=true;check(!await migrated.editUserState(d=>migrated.changeHistoryCapacity(d,50,approved,150))&&before===map.get(key),'quota trim atomic');failWrite=false;
 failLock=true;check(!await migrated.editUserState(d=>migrated.changeHistoryCapacity(d,50,approved,150))&&before===map.get(key),'lock trim atomic');failLock=false;
 check(await migrated.editUserState(d=>migrated.changeHistoryCapacity(d,50,approved,150)),'confirmed trim commit');
 check(migrated.readUserState().settings.historyCapacity===50&&JSON.stringify(migrated.readUserState().history)===retained,'confirmed trim exact');
 check(await migrated.editUserState(d=>{d.settings.keepHistory=false}),'disable keep commit');check(migrated.readUserState().history.length===50&&migrated.readUserState().settings.historyCapacity===50,'hidden preserved');
 check(!await migrated.editUserState(d=>migrated.changeHistoryCapacity(d,100,[],50)),'capacity while disabled refused');
 const backup=(schema,capacity,count)=>({app:"IV Calculator by StefVB",schema,settings:{autoReset:false,resetReturn:false,keepHistory:false,autoUpdates:false,...(capacity===null?{}:{historyCapacity:capacity})},history:Array.from({length:count},(_,i)=>({value:"100⑮⑮⑮",time:i,count:1})),historyGap:true});
 check(api.validateBackup(backup(1,null,100)).settings.historyCapacity===100,'legacy backup');
 const b=api.validateBackup(backup(2,150,150));check(b.history.length===150&&b.settings.historyCapacity===150&&b.settings.keepHistory===false&&b.historyGap,'new backup hidden history');
 check(await migrated.editUserState(d=>migrated.replaceUserState(d,b),{ownReplacement:true}),'import commit');const imported=migrated.readUserState();check(imported.history.length===150&&imported.settings.historyCapacity===150&&imported.epoch===3&&imported.gap,'restore');
 const newBytes=map.get(key);check(!await peer.editUserState(d=>{d.history=[]})&&newBytes===map.get(key),'stale pre-import write refused');
 for(const bad of [backup(1,null,101),backup(2,50,51),backup(2,21,0),backup(2,null,0),backup(3,150,0)])rejects(()=>api.validateBackup(bad),'bad backup rejected');
 check(await migrated.editUserState(d=>migrated.resetUserState(d),{ownReplacement:true}),'reset commit');const reset=migrated.readUserState();check(!reset.history.length&&reset.settings===null&&api.historyCapacity(reset.settings?.historyCapacity)===100&&reset.resetId===1,'reset');
 check((html.match(/id="history"/g)||[]).length===1&&!html.includes('id="backHistory"'),'navigation');check(html.includes('user-select:none')&&html.includes('user-select:text'),'selection CSS');
 check(html.includes('schema:2,exportedAt:')&&html.includes("historyEntries.length+' / '+settings.historyCapacity"),'export and capacity label');
 check(html.includes('HISTORY_PREVIEW=true')&&html.includes('history-alteration-test-v10-')&&html.includes("!HISTORY_PREVIEW&&'serviceWorker' in navigator")&&html.includes('Report submission is disabled in this test build.'),'preview isolation');
 return checks;
}
console.log(await testHistoryAlteration(fs.readFileSync(new URL('../index.html',import.meta.url),'utf8'))+' targeted checks passed');
