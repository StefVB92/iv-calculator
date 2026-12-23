// Isolated continuation of D9.2: local server-side planning, atomic gate,
// target and receipt-floor CAS. Never connects to GitHub or activates writers.
import {spawnSync} from 'node:child_process';
import {mkdtempSync,mkdirSync,rmSync,readFileSync,writeFileSync,renameSync,openSync,closeSync,fsyncSync,realpathSync,lstatSync,constants} from 'node:fs';
import {createHash,createHmac,randomBytes,timingSafeEqual} from 'node:crypto';
import {join,dirname,basename,resolve} from 'node:path';import {tmpdir} from 'node:os';
import * as iv from '../i19-source/rev5-paused-package.mjs';
import * as xp from '../xp-maintenance/core.mjs';
import {LEGACY as IV_LEGACY} from '../iv-maintenance/core.mjs';
import {BASE_RAW,LEGACY1_RAW} from '../xp-maintenance/contract.mjs';
import {candidate,reviewedPolicy,sourceFresh} from '../xp-maintenance/evidence.mjs';
import {openIntake} from '../i19-source/registry.mjs';
const databases=['iv','xp'],zero='0'.repeat(40),gateRef='refs/heads/isolated-package-gate';
const dataRef=db=>'refs/heads/isolated-package-'+db,floorRef=db=>'refs/heads/isolated-package-floor-'+db;
const need=(v,m)=>{if(!v)throw Error(m)},hex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s),oid=s=>typeof s==='string'&&/^[a-f0-9]{40}$/.test(s);
const hash=v=>createHash('sha256').update(v).digest('hex'),json=JSON.stringify,eq=(a,b)=>json(a)===json(b);
const keyOK=k=>Buffer.isBuffer(k)&&k.length===32;
const exact=(v,k)=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).sort().join(',')===k.split(',').sort().join(',');
const pairOK=v=>exact(v,'head,floor')&&oid(v.head)&&oid(v.floor);
const names=['gate',...databases];
function lockRoot(root){
 const fd=openSync(join(root,'authority.lock'),constants.O_CREAT|constants.O_RDWR|constants.O_NOFOLLOW,0o600);
 try{const r=spawnSync('flock',['-n','3'],{stdio:['ignore','pipe','pipe',fd],timeout:5000});need(r.status===0,'Isolated authority already running or lock unavailable');return fd;}catch(e){closeSync(fd);throw e;}
}
function safeRestartRoot(root){
 need(typeof root==='string'&&resolve(root)===root&&dirname(root)===realpathSync(tmpdir())&&/^i19-package-authority-[a-zA-Z0-9]+$/.test(basename(root))&&realpathSync(root)===root&&lstatSync(root).isDirectory(),'Invalid isolated restart root');
 for(const name of ['objects','external-witness']){const p=join(root,name);need(realpathSync(p)===p&&lstatSync(p).isDirectory(),'Invalid isolated restart directory');}
 return root;
}
const packageReceipt=files=>hash(json(Object.keys(files).sort().map(p=>[p,hash(files[p])])));
const trustFields=['registrySha256','evidenceSha256','intakeRegistrySha256','intakeEvidenceSha256','approvalSha256'];
const emptyTrust=()=>({epoch:0,...Object.fromEntries(trustFields.map(k=>[k,null]))});
const safePath=p=>/^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*(?:\.enc)?\.json$/.test(p);
const env={...process.env,GIT_AUTHOR_NAME:'I19 isolated authority',GIT_AUTHOR_EMAIL:'local@example.invalid',GIT_COMMITTER_NAME:'I19 isolated authority',GIT_COMMITTER_EMAIL:'local@example.invalid',GIT_TERMINAL_PROMPT:'0',GIT_NO_REPLACE_OBJECTS:'1'};
function durableReplace(dir,name,bytes){
 const temp=join(dir,name+'.'+randomBytes(8).toString('hex')+'.tmp'),fd=openSync(temp,'wx',0o600);
 try{writeFileSync(fd,bytes);fsyncSync(fd);}finally{closeSync(fd);}
 renameSync(temp,join(dir,name));const d=openSync(dir,'r');try{fsyncSync(d);}finally{closeSync(d);}
}
export function createLocalPackageAuthority({ivBootstrap,keys,clock=Date.now,isolated=false,exposeTestInternals=false,restart=null,rocketAuthority=null}){
 need(isolated===true&&['iv','xp','anchor'].every(k=>keyOK(keys?.[k]))&&new Set(['iv','xp','anchor'].map(k=>keys[k].toString('hex'))).size===3,'Distinct isolated database/anchor keys required');
 if(rocketAuthority!==null)need(exact(rocketAuthority,'readSnapshot,readTrust')&&typeof rocketAuthority.readSnapshot==='function'&&typeof rocketAuthority.readTrust==='function','Independent Rocket authority readers required');
 const rocketReaders=rocketAuthority?{...rocketAuthority}:null;
 if(restart!==null){need(exact(restart,'root,witnessPins')&&exact(restart.witnessPins,'gate,iv,xp')&&names.every(n=>hex(restart.witnessPins[n])),'Independent trusted restart witness pins required');restart=structuredClone(restart);}
 const active=Object.fromEntries(['iv','xp','anchor'].map(k=>[k,Buffer.from(keys[k])])),root=restart?safeRestartRoot(restart.root):mkdtempSync(join(realpathSync(tmpdir()),'i19-package-authority-')),repo=join(root,'objects'),anchorDir=join(root,'external-witness');
 if(!restart){mkdirSync(repo,{mode:0o700});mkdirSync(anchorDir,{mode:0o700});}
 const lockFd=lockRoot(root);let closed=false,startupHold=!!restart;const startupBlocked=new Set(),roles=new Map(),tickets=new WeakMap(),pins={...(restart?.witnessPins??{})};
 function git(args,input,extra={}){need(!closed,'Local authority closed');const r=spawnSync('git',['-C',repo,...args],{input,encoding:'utf8',timeout:30000,maxBuffer:40_000_000,env:{...env,...extra}});need(r.status===0,'Local atomic Git operation rejected: '+args[0]);return r.stdout;}
 const head=r=>git(['rev-parse','--verify',r]).trim();
 function validateDb(db){need(databases.includes(db),'Unmanaged database');return db;}
 function files(h){need(oid(h),'Invalid object identity');return Object.fromEntries(git(['ls-tree','-rz','--full-tree',h]).split('\0').filter(Boolean).map(row=>{const m=row.match(/^100644 blob ([0-9a-f]{40})\t([^\n]+)$/);need(m&&safePath(m[2]),'Unsafe data tree');return [m[2],git(['cat-file','blob',m[1]])];}));}
 function commit(parent,contents){const tmp=mkdtempSync(join(tmpdir(),'i19-authority-index-')),e={GIT_INDEX_FILE:join(tmp,'index')};try{
  git(['read-tree','--empty'],undefined,e);
  for(const [p,v] of Object.entries(contents)){need(safePath(p)&&typeof v==='string','Invalid transaction file');const b=git(['hash-object','-w','--stdin'],v,e).trim();git(['update-index','--add','--cacheinfo',`100644,${b},${p}`],undefined,e);}
  const tree=git(['write-tree'],undefined,e).trim();return git(['commit-tree',tree,...(parent?['-p',parent]:[]),'-m','I19 isolated package transaction'],undefined,e).trim();
 }finally{rmSync(tmp,{recursive:true,force:true});}}
 function issue(role){const secret=randomBytes(32).toString('hex');roles.set(secret,role);return secret;}
 function role(secret){need(roles.has(secret),'Unauthenticated actor');return roles.get(secret);}
 const ownerOnly=s=>need(role(s)==='operator','Operator required');
 const seal=v=>createHmac('sha256',active.anchor).update(json(v)).digest('hex');
 function setAnchor(name,value){need(names.includes(name)&&!startupBlocked.has(name),'Witness held at startup');const bytes=json({value,mac:seal(value)});durableReplace(anchorDir,name+'.json',bytes);pins[name]=hash(bytes);}
 function anchorBytes(name){need(names.includes(name)&&!startupBlocked.has(name),'Witness held at startup');const p=join(anchorDir,name+'.json');need(lstatSync(p).isFile()&&realpathSync(p)===p,'Unsafe witness path');return readFileSync(p);}
 function anchor(name){const bytes=anchorBytes(name),a=JSON.parse(bytes);need(hex(a.mac)&&timingSafeEqual(Buffer.from(a.mac,'hex'),Buffer.from(seal(a.value),'hex'))&&a.value.name===name&&['settled','pending'].includes(a.value.status)&&Array.isArray(a.value.adjudications??[]),'Invalid external authenticated witness');need(hash(bytes)===pins[name],'Invalid external authenticated witness: trusted pin/floor mismatch');return a.value;}
 function settled(name){const a=anchor(name);need(a.status==='settled','Uncertain pending transaction: held closed');return a.current;}
 function direct(parent,next){need(git(['rev-list','--parents','-n','1',next]).trim()===next+' '+parent,'Not exact direct successor');}
 function verified(db,pack){return db==='iv'?iv.verifyPausedPackage(pack,active.iv,{now:clock()}):xp.verify(pack,active.xp);}
 function receipt(db,pack,v){return db==='iv'?v.receipt:packageReceipt(pack);}
 function floorValue(db,h,pack,v,sequence,trustEpoch,g){return {schema:1,database:db,sequence,head:h,receipt:receipt(db,pack,v),revision:v.manifest.version,availabilityRevision:db==='iv'?v.availabilityRevision:null,trustEpoch,gate:g};}
 function rawPair(db){return {head:head(dataRef(db)),floor:head(floorRef(db))};}
 function loadPair(db,pair){validateDb(db);need(pairOK(pair),'Invalid receipt pair');const pack=files(pair.head),v=verified(db,pack),floorFiles=files(pair.floor),f=JSON.parse(floorFiles['floor.json']);
  need(exact(floorFiles,'floor.json')&&exact(f,'schema,database,sequence,head,receipt,revision,availabilityRevision,trustEpoch,gate')&&f.schema===1&&f.database===db&&Number.isSafeInteger(f.sequence)&&f.sequence>=0&&f.head===pair.head&&f.receipt===receipt(db,pack,v)&&f.revision===v.manifest.version&&f.availabilityRevision===(db==='iv'?v.availabilityRevision:null)&&Number.isSafeInteger(f.trustEpoch)&&f.trustEpoch>=0&&oid(f.gate),'Database floor does not bind exact authenticated package');
  return {...pair,pack,v,descriptor:f};}
 function current(db){validateDb(db);const pair=rawPair(db);need(eq(pair,settled(db)),'External current receipt floor mismatch');return loadPair(db,pair);}
 function gateFor(h){const data=files(h),g=JSON.parse(data['gate.json']);need(exact(data,'gate.json')&&exact(g,'schema,sequence,mode,permitted,trust')&&g.schema===1&&Number.isSafeInteger(g.sequence)&&g.sequence>=0&&['closed','open'].includes(g.mode)&&exact(g.permitted,'iv,xp')&&exact(g.trust,'iv,xp')&&databases.every(d=>typeof g.permitted[d]==='boolean'&&exact(g.trust[d],['epoch',...trustFields].join(','))&&Number.isSafeInteger(g.trust[d].epoch)&&g.trust[d].epoch>=0&&trustFields.every(k=>g.trust[d][k]===null||hex(g.trust[d][k])))&&(g.mode==='open'||databases.every(d=>!g.permitted[d])),'Invalid authority gate');return g;}
 function snapshot(){const h=head(gateRef);need(settled('gate')===h,'External gate floor mismatch');return {commit:h,gate:gateFor(h),startupHold};}
 function auth(secret,db,g,kind){need(!startupHold,'Startup authority held closed');const actor=role(secret),operatorKinds=db==='iv'?['manual-edit']:['enable','pause','stop','ack','manual-edit'];need(operatorKinds.includes(kind)?actor==='operator':actor===db,'Cross-database, legacy or unauthorized operation');const s=snapshot();need(s.commit===g&&s.gate.mode==='open'&&s.gate.permitted[db]===true,'Closed, revoked or stale gate');return s.gate.trust[db];}
 function updateAnchor(name,before,next,perform,observe,afterCommitTest,afterIntentTest){need(eq(settled(name),before),'Witness changed');const adjudications=anchor(name).adjudications??[];setAnchor(name,{name,status:'pending',before,next,adjudications});
  // Outside catch deliberately models abrupt process termination after durable intent.
  if(afterIntentTest)afterIntentTest();
  try{perform();if(afterCommitTest)afterCommitTest();need(eq(observe(),next),'Committed transaction readback uncertain');setAnchor(name,{name,status:'settled',current:next,adjudications});}
  catch(e){ // Only an exact unchanged observed ref set is a safe abort.
   try{if(eq(observe(),before))setAnchor(name,{name,status:'settled',current:before,adjudications});}catch{}throw e;
  }}
 try{
  if(!restart){
   git(['init','--bare','--object-format=sha1','-q']);
   const gate={schema:1,sequence:0,mode:'closed',permitted:{iv:false,xp:false},trust:{iv:emptyTrust(),xp:emptyTrust()}};
   const gh=commit(null,{'gate.json':json(gate)});git(['update-ref',gateRef,gh,zero]);setAnchor('gate',{name:'gate',status:'settled',current:gh});
   const packs={iv:iv.preparePausedRev5({...ivBootstrap,key:active.iv,clock,isolated:true}),xp:xp.migrate(BASE_RAW,LEGACY1_RAW,active.xp,{activationApproved:true})};
   for(const db of databases){const h=commit(null,packs[db]),v=verified(db,packs[db]),f=commit(null,{'floor.json':json(floorValue(db,h,packs[db],v,0,0,gh))});git(['update-ref',dataRef(db),h,zero]);git(['update-ref',floorRef(db),f,zero]);setAnchor(db,{name:db,status:'settled',current:{head:h,floor:f}});current(db);}
  }else{
   need(git(['rev-parse','--is-bare-repository']).trim()==='true'&&git(['remote']).trim()==='','Only isolated bare repository without remotes accepted');
   const allowed=[gateRef,...databases.flatMap(d=>[dataRef(d),floorRef(d)])].sort();need(eq(git(['for-each-ref','--format=%(refname)']).trim().split('\n').sort(),allowed),'Unexpected isolated authority ref');
   for(const name of names){try{need(hash(anchorBytes(name))===restart.witnessPins[name],'Trusted restart witness pin mismatch');const a=anchor(name);if(name==='gate'&&a.status==='settled')snapshot();if(name!=='gate'&&a.status==='settled')loadPair(name,a.current);}catch(e){if(name==='gate')throw e;startupBlocked.add(name);}}
  }
 }catch(e){closeSync(lockFd);for(const k of Object.values(active))k.fill(0);if(!restart)rmSync(root,{recursive:true,force:true});throw e;}
 const owner=issue('operator'),credentials={iv:issue('iv'),xp:issue('xp'),reader:issue('reader'),legacy:issue('legacy')};
 function changeGate(secret,expected,action,{afterIntentTest,afterCommitTest}={}){ownerOnly(secret);need(!startupHold||action.kind==='stop','Startup authority held closed');need(exposeTestInternals||(!afterIntentTest&&!afterCommitTest),'Test hooks disabled');const {commit:h,gate}=snapshot();need(h===expected&&gate.sequence<Number.MAX_SAFE_INTEGER,'Stale gate lease');const g=structuredClone(gate);g.sequence++;
  switch(action.kind){
   case 'stop':g.mode='closed';g.permitted={iv:false,xp:false};break;
   case 'open':need(g.mode==='closed','Stop before reopening');g.mode='open';g.permitted={iv:false,xp:false};break;
   case 'permit':case 'revoke':validateDb(action.db);need(g.mode==='open','No permission while closed');if(action.kind==='permit'){current(action.db);need(g.trust[action.db].epoch>0,'Missing operator trust');}g.permitted[action.db]=action.kind==='permit';break;
   case 'trust':{validateDb(action.db);need(g.mode==='closed'&&Number.isSafeInteger(action.epoch)&&action.epoch>g.trust[action.db].epoch,'Closed monotonic trust update required');const t={epoch:action.epoch,...Object.fromEntries(trustFields.map(k=>[k,action[k]??null]))};need(trustFields.every(k=>t[k]===null||hex(t[k]))&&trustFields.some(k=>hex(t[k]))&&((t.intakeRegistrySha256===null)===(t.intakeEvidenceSha256===null)),'Invalid trust digests');g.trust[action.db]=t;break;}
   default:throw Error('Unknown operator action');
  }
  const next=commit(h,{'gate.json':json(g)});direct(h,next);updateAnchor('gate',h,next,()=>git(['update-ref',gateRef,next,h]),()=>head(gateRef),afterCommitTest,afterIntentTest);return snapshot();
 }
 function renewWriter(secret,db,expected){ownerOnly(secret);validateDb(db);const s=snapshot();need(s.commit===expected&&s.gate.mode==='closed','Writer renewal requires exact closed gate');for(const [token,r] of roles)if(r===db)roles.delete(token);return issue(db);}
 function read(secret,db){validateDb(db);const a=role(secret);need(a===db||a==='operator'||a==='reader','Read scope denied');const x=current(db);return {head:x.head,floor:x.floor,descriptor:structuredClone(x.descriptor),files:x.pack};}
 function requireBytes(bytes,digest){need(Buffer.isBuffer(bytes)&&hex(digest)&&hash(bytes)===digest,'Untrusted source/approval bytes');return bytes;}
 function intake(t,extra,g){need(extra&&hex(t.intakeRegistrySha256)&&hex(t.intakeEvidenceSha256),'Independent intake trust absent');const registryBytes=requireBytes(extra.registryBytes,t.intakeRegistrySha256),evidenceBytes=requireBytes(extra.evidenceBytes,t.intakeEvidenceSha256);
  const readTrust=()=>{const s=snapshot();need(s.commit===g,'Gate trust changed');const a=s.gate.trust.iv;return {epoch:a.epoch,registrySha256:a.intakeRegistrySha256,evidenceSha256:a.intakeEvidenceSha256};};
  const verifiedIntake=openIntake({registryBytes,evidenceBytes,readTrust,minimumEpoch:t.epoch,clock});
  return {intake:verifiedIntake,artifacts:extra.artifacts};
 }
 function ivPlan(x,request,t,g){const base={files:x.pack,key:active.iv,expectedReceipt:x.v.receipt,isolated:true,clock};let p;
  if(request.kind==='manual-edit'){
   const source=intake(t,request.independent,g);p=iv.prepareManualIV({...base,...source,ids:request.ids,reason:request.reason,preparedAt:request.preparedAt,approvalBytes:requireBytes(request.approvalBytes,t.approvalSha256),trustedApprovalSha256:t.approvalSha256});
  }else{
   need(['auto-content','auto-metadata'].includes(request.kind),'Unsupported IV authority operation');
   const a=request.reviewArgs;need(a,'Missing IV review input');
   const reviewArgs={snapshot:a.snapshot,registryBytes:requireBytes(a.registryBytes,t.registrySha256),trustedSha256:t.registrySha256,evidenceBytes:requireBytes(a.evidenceBytes,t.evidenceSha256),trustedEvidenceSha256:t.evidenceSha256,...(a.independent?{manualResolution:intake(t,a.independent,g)}:{})};
   p=(request.kind==='auto-content'?iv.prepareContentUpdate:iv.prepareMetadataUpdate)({...base,reviewArgs});
  }
  return {status:p.status,files:p.files,final:()=>{iv.checkPreparedFiles(p.files,active.iv,clock(),x.v.receipt);}};
 }
 function xpPlan(x,request,t){const kind=request.kind,allowed=['enable','pause','stop','ack','begin-daily','daily','manual','manual-edit'];need(allowed.includes(kind),'Unsupported XP authority operation');
  const at=clock();let sourceResult,registryBytes,approvalBytes,coreRequest={kind,attemptId:request.attemptId,id:request.id,enableApproved:kind==='enable'};
  if(['daily','manual','manual-edit'].includes(kind)){
   registryBytes=requireBytes(request.registryBytes,t.registrySha256);
   sourceResult=candidate(x.v.database,reviewedPolicy(registryBytes,{trustedSha256:t.registrySha256,clock}),{quarantine:x.v.record.quarantine});
  }
  if(kind==='manual-edit'){approvalBytes=requireBytes(request.approvalBytes,t.approvalSha256);coreRequest={...coreRequest,isolated:true,reason:request.reason,preparedAt:request.preparedAt,approvalBytes,trustedApprovalSha256:t.approvalSha256};}
  const p=xp.plan({files:x.pack,key:active.xp,request:coreRequest,sourceResult,now:at,activationApproved:true,globalStop:false});
  const checkedAt=registryBytes?JSON.parse(registryBytes.toString('utf8')).checkedAt:null,preparedAt=coreRequest.preparedAt;
  return {status:p.status,files:Object.keys(p.files).length?{...x.pack,...p.files}:null,conflicts:p.conflicts,final:()=>{const n=clock();if(registryBytes){requireBytes(registryBytes,t.registrySha256);need(sourceFresh(Date.parse(checkedAt),n),'XP source expired at final write');}if(approvalBytes){requireBytes(approvalBytes,t.approvalSha256);need(n>=preparedAt&&n-preparedAt<=900000,'XP approval expired at final write');}}};
 }
 function transition(db,x,pack){const v=verified(db,pack),pre=x.v;need(v.manifest.version===pre.manifest.version||v.manifest.version===pre.manifest.version+1,'Nonmonotonic content revision');
  for(const p of Object.keys(x.pack).filter(p=>p.startsWith('revisions/')||p.startsWith('reports/')||p.startsWith('availability-revisions/')))need(pack[p]===x.pack[p],'Historical file altered');
  if(db==='iv'){
   need(v.availabilityRevision===pre.availabilityRevision+1&&eq(v.manifest.availabilityHistory.slice(0,-1),pre.manifest.availabilityHistory),'Invalid availability successor');
   need(v.manifest.version===pre.manifest.version?pack[IV_LEGACY]===x.pack[IV_LEGACY]&&eq(v.manifest.contentHistory,pre.manifest.contentHistory):eq(v.manifest.contentHistory.slice(0,-1),pre.manifest.contentHistory),'Invalid IV successor');
  }else{
   need(pack[xp.LEGACY1]===x.pack[xp.LEGACY1]&&eq(v.record.history.slice(0,pre.record.history.length),pre.record.history)&&eq((v.record.manualResolutions??[]).slice(0,(pre.record.manualResolutions??[]).length),pre.record.manualResolutions??[]),'XP immutable history changed');
   if(v.manifest.version===pre.manifest.version)need(v.raw===pre.raw&&eq(v.manifest,pre.manifest),'XP state-only data changed');
  }
  return v;
 }
 function prepare(secret,db,expected,g,request){
  validateDb(db);const kind=request?.kind,t=auth(secret,db,g,kind),x=current(db);need(expected===x.head,'Target lease changed');need(t.epoch>=x.descriptor.trustEpoch,'Trust epoch below database floor');
  const p=db==='iv'?ivPlan(x,request,t,g):xpPlan(x,request,t);
  if(!p.files)return {status:p.status,ticket:null,conflicts:p.conflicts};
  const post=transition(db,x,p.files),next=commit(x.head,p.files);direct(x.head,next);const pack=files(next);need(packageReceipt(pack)===packageReceipt(p.files),'Prepared content readback mismatch');
  const floor=commit(x.floor,{'floor.json':json(floorValue(db,next,pack,post,x.descriptor.sequence+1,t.epoch,g))});direct(x.floor,floor);
  const ticket=Object.freeze({});tickets.set(ticket,{secret,db,g,kind,x,next,floor,p});return {status:p.status,ticket,conflicts:p.conflicts};
 }
 function finish(secret,ticket,{beforeAtomicTest,beforeRefTransactionTest,afterCommitTest,afterIntentTest}={}){
  const z=tickets.get(ticket);need(z&&z.secret===secret,'Forged or wrong actor ticket');tickets.delete(ticket);
  need(exposeTestInternals||(!beforeAtomicTest&&!beforeRefTransactionTest&&!afterCommitTest&&!afterIntentTest),'Test hooks disabled');
  auth(secret,z.db,z.g,z.kind);const old={head:z.x.head,floor:z.x.floor},next={head:z.next,floor:z.floor};
  need(eq(rawPair(z.db),old)&&eq(settled(z.db),old),'Target/floor lease changed');if(beforeAtomicTest)beforeAtomicTest();
  auth(secret,z.db,z.g,z.kind);need(eq(rawPair(z.db),old),'Target/floor lease changed');z.p.final();
  updateAnchor(z.db,old,next,()=>{auth(secret,z.db,z.g,z.kind);z.p.final();if(beforeRefTransactionTest)beforeRefTransactionTest();return git(['update-ref','--stdin'],`start\nverify ${gateRef} ${z.g}\nupdate ${dataRef(z.db)} ${next.head} ${old.head}\nupdate ${floorRef(z.db)} ${next.floor} ${old.floor}\nprepare\ncommit\n`);},()=>rawPair(z.db),afterCommitTest,afterIntentTest);
  const x=current(z.db);return {status:z.p.status,head:x.head,descriptor:x.descriptor};
 }
 // Exact-current repair: distinct operator action, never a writer ticket or
 // selection of an old revision. The trusted objects must still be intact.
 function checkObject(type,id){need(oid(id),'Invalid trusted object id');const r=spawnSync('git',['-C',repo,'cat-file',type,id],{timeout:30000,maxBuffer:40_000_000,env});need(r.status===0,'Trusted recovery object unavailable');const bytes=r.stdout;need(createHash('sha1').update(`${type} ${bytes.length}\0`).update(bytes).digest('hex')===id,'Trusted recovery object hash mismatch');return bytes;}
 function checkTree(h){const first=checkObject('commit',h).toString('utf8').split('\n')[0],m=first.match(/^tree ([a-f0-9]{40})$/);need(m,'Invalid trusted commit tree');checkObject('tree',m[1]);for(const row of git(['ls-tree','-rtz','--full-tree',h]).split('\0').filter(Boolean)){const q=row.match(/^(?:040000|100644) (tree|blob) ([a-f0-9]{40})\t([^\n]+)$/);need(q,'Unsafe recovery tree');checkObject(q[1],q[2]);}}
 function trustedRepairPair(db,pair){checkTree(pair.head);checkTree(pair.floor);return loadPair(db,pair);}
 function repairGate(db){const s=snapshot();need(!s.startupHold&&s.gate.mode==='open'&&!s.gate.permitted[db],'Exact repair requires explicit open operator gate with affected writer revoked');return s;}
 function tryVerified(fn){try{return fn();}catch{return null;}}
 function repairPreview(secret,db,{preparedAt=clock()}={}){
  ownerOnly(secret);validateDb(db);const s=repairGate(db),n=clock();need(Number.isSafeInteger(preparedAt)&&n>=preparedAt&&n-preparedAt<=900000,'Repair approval expired or invalid');
  const trusted=settled(db),observed=rawPair(db);need(pairOK(observed)&&!eq(trusted,observed),'No differing current refs to repair');
  // Refuse an alternate fully valid data package/floor, even if stale. This
  // transport repairs invalid objects/pairs, never adjudicates competing valid state.
  const x=trustedRepairPair(db,trusted);checkTree(s.commit);
  // This transport requires readable, hash-verified observed Git objects.
  // Physical object loss/corruption needs a separately escrowed recovery path.
  checkTree(observed.head);checkTree(observed.floor);
  need(!tryVerified(()=>loadPair(db,observed)),'Alternate authenticated package; recovery held');
  if(observed.head!==trusted.head)need(!tryVerified(()=>verified(db,files(observed.head))),'Alternate authenticated data head; recovery held');
  if(observed.floor!==trusted.floor)need(!tryVerified(()=>{const f=JSON.parse(files(observed.floor)['floor.json']);return loadPair(db,{head:f.head,floor:observed.floor});}),'Alternate authenticated floor; recovery held');
  git(['merge-base','--is-ancestor',x.descriptor.gate,s.commit]);need(x.descriptor.sequence<Number.MAX_SAFE_INTEGER&&s.gate.trust[db].epoch>=x.descriptor.trustEpoch,'Repair floor exhausted or trust regressed');
  const preview={kind:'exact-current-repair',database:db,gateCommit:s.commit,trusted,observed,witnessPin:pins[db],revision:x.descriptor.revision,availabilityRevision:x.descriptor.availabilityRevision,receipt:x.descriptor.receipt,sequence:x.descriptor.sequence,nextSequence:x.descriptor.sequence+1,preparedAt};
  return {...preview,previewHash:hash(json(preview))};
 }
 function repairExact(secret,db,approval,{beforeRefTransactionTest,afterIntentTest,afterCommitTest}={}){
  ownerOnly(secret);need(exposeTestInternals||(!beforeRefTransactionTest&&!afterIntentTest&&!afterCommitTest),'Test hooks disabled');
  const p=repairPreview(secret,db,{preparedAt:approval?.preparedAt});need(approval?.approved===true&&approval.preparedAt===p.preparedAt&&approval.previewHash===p.previewHash,'Exact current repair approval required');
  const x=trustedRepairPair(db,p.trusted),h=commit(x.head,x.pack),f=commit(x.floor,{'floor.json':json(floorValue(db,h,x.pack,x.v,p.nextSequence,x.descriptor.trustEpoch,p.gateCommit))}),next={head:h,floor:f};
  direct(x.head,h);direct(x.floor,f);const post=trustedRepairPair(db,next);need(eq(post.pack,x.pack)&&post.descriptor.receipt===x.descriptor.receipt,'Exact repair bytes changed');
  need(repairPreview(secret,db,{preparedAt:p.preparedAt}).previewHash===p.previewHash,'Repair review changed');
  const a=anchor(db),adjudications=a.adjudications??[],intent={name:db,status:'pending',before:p.trusted,next,repair:p,adjudications};setAnchor(db,intent);
  if(afterIntentTest)afterIntentTest();
  // Uncertain repair retains its intent even when the corrupt refs remain.
  // An explicit adjudication settles it; never issue a retry automatically.
  const s=repairGate(db);need(s.commit===p.gateCommit&&clock()>=p.preparedAt&&clock()-p.preparedAt<=900000&&eq(rawPair(db),p.observed)&&eq(anchor(db),intent),'Repair gate, lease or approval changed');
  if(beforeRefTransactionTest)beforeRefTransactionTest();
  git(['update-ref','--stdin'],`start\nverify ${gateRef} ${p.gateCommit}\nupdate ${dataRef(db)} ${h} ${p.observed.head}\nupdate ${floorRef(db)} ${f} ${p.observed.floor}\nprepare\ncommit\n`);
  if(afterCommitTest)afterCommitTest();
  need(eq(rawPair(db),next),'Repair transaction readback uncertain');trustedRepairPair(db,next);
  const audit={kind:p.kind,outcome:'committed',preview:p,observed:next,resolvedAt:new Date(clock()).toISOString()};
  setAnchor(db,{name:db,status:'settled',current:next,adjudications:[...adjudications,audit]});
  return {status:'repaired',head:h,floor:f,descriptor:current(db).descriptor,audit};
 }
 function inspectRepair(name,a,observed){
  const p=a.repair,base={name,kind:'exact-current-repair',before:a.before,next:a.next,observed,intentSha256:hash(anchorBytes(name))};
  const outcome=eq(observed,p.observed)?'not-committed':eq(observed,a.next)?'committed':'held';if(outcome==='held')return {...base,outcome,reason:'Mixed or unrelated repair refs; no settlement'};
  const {previewHash,...review}=p;need(hash(json(review))===previewHash&&p.kind==='exact-current-repair'&&p.database===name&&eq(p.trusted,a.before)&&pairOK(p.observed)&&!eq(p.observed,a.before),'Invalid authenticated repair intent');
  const {commit:g,gate}=snapshot(),pre=trustedRepairPair(name,a.before),post=trustedRepairPair(name,a.next);checkTree(g);checkTree(p.gateCommit);const original=gateFor(p.gateCommit);
  direct(a.before.head,a.next.head);direct(a.before.floor,a.next.floor);git(['merge-base','--is-ancestor',p.gateCommit,g]);
  need(original.mode==='open'&&!original.permitted[name]&&post.descriptor.gate===p.gateCommit&&post.descriptor.sequence===pre.descriptor.sequence+1&&p.sequence===pre.descriptor.sequence&&p.nextSequence===post.descriptor.sequence&&post.descriptor.trustEpoch===pre.descriptor.trustEpoch&&p.receipt===pre.descriptor.receipt&&p.revision===pre.descriptor.revision&&p.availabilityRevision===pre.descriptor.availabilityRevision&&post.descriptor.receipt===pre.descriptor.receipt&&eq(post.pack,pre.pack),'Invalid exact-current repair successor');
  const preview={...base,outcome,gateCommit:g,permitted:gate.permitted[name],revision:pre.descriptor.revision,receipt:pre.descriptor.receipt,sequence:outcome==='committed'?post.descriptor.sequence:pre.descriptor.sequence,settle:outcome==='committed'?a.next:a.before,repairPreviewHash:p.previewHash};
  return {...preview,previewHash:hash(json(preview))};
 }
 // Historical semantic recovery is intentionally separate from normal writer
 // preparation and exact-current ref repair. Trust readers belong to the
 // isolated authority configuration, not to an operator/worker request.
 function rocketEvidence(expected=null){
  need(rocketReaders,'Independent Rocket authority absent');
  const pin=()=>{const r=rocketReaders.readTrust();need(exact(r,'commit,manifestSha256,payloadSha256')&&oid(r.commit)&&hex(r.manifestSha256)&&hex(r.payloadSha256),'Invalid independent Rocket pin');return {commit:r.commit,manifestSha256:r.manifestSha256,payloadSha256:r.payloadSha256};};
  const t=pin(),s=rocketReaders.readSnapshot();need(exact(s,'commit,manifestRaw,payload')&&s.commit===t.commit&&typeof s.manifestRaw==='string'&&typeof s.payload==='string'&&hash(s.manifestRaw)===t.manifestSha256&&hash(s.payload)===t.payloadSha256&&eq(pin(),t),'Untrusted or changed current Rocket snapshot');
  need(!expected||eq(t,expected),'Rocket receipt changed after review');return {pin:t,snapshot:{manifest:JSON.parse(s.manifestRaw),payload:s.payload}};
 }
 function semanticGate(db){const s=snapshot();need(!s.startupHold&&s.gate.mode==='open'&&!s.gate.permitted[db],'Semantic recovery requires explicit open operator gate with affected writer revoked');return s;}
 function approvalFresh(at){const n=clock();need(Number.isSafeInteger(at)&&n>=at&&n-at<=900000,'Semantic recovery approval expired or invalid');}
 function semanticPlan(db,x,revision,preparedAt,expectedRocket=null,prepare=false){
  if(db==='iv'){
   const rocket=rocketEvidence(expectedRocket),readRocket=()=>rocketEvidence(rocket.pin).snapshot,args={files:x.pack,key:active.iv,expectedReceipt:x.v.receipt,revision,readRocket,clock,isolated:true};
   const core=iv.previewSemanticRecovery(args),p=prepare?iv.prepareSemanticRecovery({...args,approval:core.approval}):null;
   return {core,rocketPin:rocket.pin,files:p?.files,final:()=>{approvalFresh(preparedAt);rocketEvidence(rocket.pin);iv.checkPreparedFiles(p.files,active.iv,clock(),x.v.receipt);}};
  }
  const core=xp.previewRecovery({files:x.pack,key:active.xp,revision,now:preparedAt}),p=xp.plan({files:x.pack,key:active.xp,request:{kind:'recover',revision,recoveryApproved:true,approval:core.approval},now:clock(),activationApproved:true,globalStop:false});
  need(p.status==='published'&&p.published===true,'Semantic XP recovery was not published by planner');
  // The dry-run above also enforces protected manual corrections and XP stop state.
  return {core,rocketPin:null,files:prepare?{...x.pack,...p.files}:null,final:()=>approvalFresh(preparedAt)};
 }
 function semanticPreview(secret,db,{revision,preparedAt=clock()}={}){
  ownerOnly(secret);validateDb(db);const s=semanticGate(db);approvalFresh(preparedAt);const pair=rawPair(db);need(eq(pair,settled(db)),'External current receipt floor mismatch');
  const x=trustedRepairPair(db,pair);checkTree(s.commit);git(['merge-base','--is-ancestor',x.descriptor.gate,s.commit]);
  need(Number.isSafeInteger(revision)&&revision<x.descriptor.revision&&x.descriptor.revision<Number.MAX_SAFE_INTEGER&&x.descriptor.sequence<Number.MAX_SAFE_INTEGER&&s.gate.trust[db].epoch>=x.descriptor.trustEpoch,'Invalid semantic historical revision or floor');
  const p=semanticPlan(db,x,revision,preparedAt),preview={kind:'semantic-recovery',database:db,gateCommit:s.commit,before:pair,witnessPin:pins[db],receipt:x.descriptor.receipt,priorRevision:x.descriptor.revision,nextRevision:x.descriptor.revision+1,availabilityRevision:x.descriptor.availabilityRevision,sequence:x.descriptor.sequence,nextSequence:x.descriptor.sequence+1,trustEpoch:s.gate.trust[db].epoch,revision,preparedAt,rocketPin:p.rocketPin,core:p.core};
  approvalFresh(preparedAt);return {...preview,previewHash:hash(json(preview))};
 }
 function semanticSuccessor(db,p,pre,post){
  transition(db,pre,post.pack);const {previewHash,...review}=p;
  need(hash(json(review))===previewHash&&p.kind==='semantic-recovery'&&p.database===db&&eq(p.before,{head:pre.head,floor:pre.floor})&&p.receipt===pre.descriptor.receipt&&p.priorRevision===pre.descriptor.revision&&p.nextRevision===pre.descriptor.revision+1&&post.descriptor.revision===p.nextRevision&&post.v.manifest.kind==='recovery'&&post.v.manifest.recoveredFrom===p.revision&&p.sequence===pre.descriptor.sequence&&p.nextSequence===pre.descriptor.sequence+1&&post.descriptor.sequence===p.nextSequence&&p.availabilityRevision===pre.descriptor.availabilityRevision&&post.descriptor.gate===p.gateCommit&&post.descriptor.trustEpoch===p.trustEpoch&&p.trustEpoch>=pre.descriptor.trustEpoch&&post.v.record.genuineChanges===pre.v.record.genuineChanges,'Invalid semantic recovery successor');
  if(db==='iv'){
   const proof=post.v.manifest.contentHistory.at(-1).recoveryProof,{approval,...core}=p.core,{approval:innerApproval,...proofCore}=proof.preview;need(innerApproval.revision===approval.revision&&innerApproval.historicalHash===approval.historicalHash&&hex(innerApproval.previewHash)&&p.rocketPin&&oid(p.rocketPin.commit)&&hex(p.rocketPin.manifestSha256)&&p.rocketPin.payloadSha256===p.core.rocket.sha256&&eq(proof.approval,approval)&&eq(proofCore,core)&&post.v.manifest.sha256===p.core.proposed.sha256&&p.core.currentReceipt===pre.v.receipt,'Semantic IV recovery proof mismatch');
  }else{
   const provenance=post.v.manifest.provenance;need(p.rocketPin===null&&provenance.previewHash===p.core.approval.previewHash&&eq(provenance.historical,p.core.historical)&&post.v.manifest.sha256===p.core.after.sha256&&p.core.before.sha256===pre.v.manifest.sha256,'Semantic XP recovery proof mismatch');
  }
 }
 function publishSemantic(secret,db,approval,{beforeRefTransactionTest,afterIntentTest,afterCommitTest}={}){
  ownerOnly(secret);need(exposeTestInternals||(!beforeRefTransactionTest&&!afterIntentTest&&!afterCommitTest),'Test hooks disabled');
  const p=semanticPreview(secret,db,{revision:approval?.revision,preparedAt:approval?.preparedAt});need(approval?.approved===true&&approval.preparedAt===p.preparedAt&&approval.previewHash===p.previewHash,'Exact semantic recovery approval required');
  const x=trustedRepairPair(db,p.before),plan=semanticPlan(db,x,p.revision,p.preparedAt,p.rocketPin,true);need(eq(plan.core,p.core)&&eq(plan.rocketPin,p.rocketPin),'Semantic recovery proposal changed');
  const v=transition(db,x,plan.files),h=commit(x.head,plan.files),pack=files(h);need(packageReceipt(pack)===packageReceipt(plan.files),'Semantic recovery readback mismatch');const f=commit(x.floor,{'floor.json':json(floorValue(db,h,pack,v,p.nextSequence,p.trustEpoch,p.gateCommit))}),next={head:h,floor:f};
  direct(x.head,h);direct(x.floor,f);semanticSuccessor(db,p,x,trustedRepairPair(db,next));plan.final();
  need(semanticPreview(secret,db,{revision:p.revision,preparedAt:p.preparedAt}).previewHash===p.previewHash,'Semantic recovery review changed');
  const a=anchor(db),adjudications=a.adjudications??[],intent={name:db,status:'pending',before:p.before,next,semantic:p,adjudications};setAnchor(db,intent);if(afterIntentTest)afterIntentTest();
  const s=semanticGate(db);need(s.commit===p.gateCommit&&eq(rawPair(db),p.before)&&eq(anchor(db),intent),'Semantic recovery gate or lease changed');
  if(beforeRefTransactionTest)beforeRefTransactionTest();
  // Final source/approval fence after test hook; the gate and data CAS still
  // occur together. Real independent remote Rocket atomicity remains open.
  plan.final();need(eq(anchor(db),intent),'Semantic recovery intent changed');
  git(['update-ref','--stdin'],`start\nverify ${gateRef} ${p.gateCommit}\nupdate ${dataRef(db)} ${h} ${p.before.head}\nupdate ${floorRef(db)} ${f} ${p.before.floor}\nprepare\ncommit\n`);
  if(afterCommitTest)afterCommitTest();need(eq(rawPair(db),next),'Semantic recovery readback uncertain');semanticSuccessor(db,p,x,trustedRepairPair(db,next));
  const audit={kind:p.kind,outcome:'committed',preview:p,observed:next,resolvedAt:new Date(clock()).toISOString()};setAnchor(db,{name:db,status:'settled',current:next,adjudications:[...adjudications,audit]});
  return {status:'recovered',head:h,floor:f,descriptor:current(db).descriptor,audit};
 }
 function inspectSemantic(name,a,observed){
  const p=a.semantic,outcome=eq(observed,a.before)?'not-committed':eq(observed,a.next)?'committed':'held',base={name,kind:'semantic-recovery',outcome,before:a.before,next:a.next,observed,intentSha256:hash(anchorBytes(name))};
  if(outcome==='held')return {...base,reason:'Mixed or unrelated semantic recovery refs; no settlement'};
  const {commit:g,gate}=snapshot(),pre=trustedRepairPair(name,a.before),post=trustedRepairPair(name,a.next);checkTree(g);checkTree(p.gateCommit);const original=gateFor(p.gateCommit);
  direct(a.before.head,a.next.head);direct(a.before.floor,a.next.floor);git(['merge-base','--is-ancestor',p.gateCommit,g]);
  need(original.mode==='open'&&!original.permitted[name]&&original.trust[name].epoch===p.trustEpoch,'Invalid original semantic recovery gate');semanticSuccessor(name,p,pre,post);
  // Already committed content is recognized by its authenticated historical
  // approval; no current Rocket snapshot, expiry renewal or write is required.
  const actual=outcome==='committed'?post:pre,preview={...base,gateCommit:g,permitted:gate.permitted[name],priorRevision:pre.descriptor.revision,nextRevision:post.descriptor.revision,revision:actual.descriptor.revision,receipt:actual.descriptor.receipt,sequence:actual.descriptor.sequence,semanticPreviewHash:p.previewHash};
  return {...preview,previewHash:hash(json(preview))};
 }
 // Inspect only the authenticated pending intent, never a caller-selected
 // historic revision. Verify both originally prepared endpoints and exact refs.
 function inspectPending(secret,name){ownerOnly(secret);need(names.includes(name),'Unmanaged recovery name');const a=anchor(name);need(a.status==='pending','No pending transaction');
  const observed=name==='gate'?head(gateRef):rawPair(name);if(a.repair){need(name!=='gate','Unexpected gate repair');return inspectRepair(name,a,observed);}if(a.semantic){need(name!=='gate','Unexpected gate semantic recovery');return inspectSemantic(name,a,observed);}const outcome=eq(observed,a.before)?'not-committed':eq(observed,a.next)?'committed':'held';
  const base={name,outcome,before:a.before,next:a.next,observed,intentSha256:hash(anchorBytes(name))};
  if(outcome==='held')return {...base,reason:'Mixed or unrelated observed refs; no settlement'};
  if(name==='gate'){
   need(oid(a.before)&&oid(a.next)&&a.before!==a.next,'Invalid gate intent');direct(a.before,a.next);const pre=gateFor(a.before),post=gateFor(a.next);
   need(post.sequence===pre.sequence+1&&databases.every(d=>post.trust[d].epoch>=pre.trust[d].epoch),'Invalid gate successor intent');
   const preview={...base,priorSequence:pre.sequence,nextSequence:post.sequence,gateMode:gateFor(observed).mode};
   return {...preview,previewHash:hash(json(preview))};
  }
  need(pairOK(a.before)&&pairOK(a.next)&&a.before.head!==a.next.head&&a.before.floor!==a.next.floor,'Invalid package intent');
  const {commit:g,gate}=snapshot();direct(a.before.head,a.next.head);direct(a.before.floor,a.next.floor);
  const pre=loadPair(name,a.before),post=loadPair(name,a.next);transition(name,pre,post.pack);
  const original=gateFor(post.descriptor.gate);git(['merge-base','--is-ancestor',post.descriptor.gate,g]);
  need(post.descriptor.sequence===pre.descriptor.sequence+1&&post.descriptor.trustEpoch>=pre.descriptor.trustEpoch&&original.mode==='open'&&original.permitted[name]&&original.trust[name].epoch===post.descriptor.trustEpoch,'Invalid authorized successor intent');
  const actual=outcome==='committed'?post:pre,preview={...base,gateCommit:g,permitted:gate.permitted[name],priorRevision:pre.descriptor.revision,nextRevision:post.descriptor.revision,revision:actual.descriptor.revision,receipt:actual.descriptor.receipt,sequence:actual.descriptor.sequence};
  return {...preview,previewHash:hash(json(preview))};
 }
 function adjudicate(secret,name,approval){
  ownerOnly(secret);const p=inspectPending(secret,name);need(p.outcome!=='held'&&approval?.approved===true&&approval.previewHash===p.previewHash,'Exact current adjudication approval required');
  if(name==='gate')startupHold=true;else need(!p.permitted,'Revoke affected database before adjudication');
  const a=anchor(name);
  // Only verify existing refs, no content/ref update, no retry of old plan.
  const checks=name==='gate'?[['verify',gateRef,p.observed]]:[['verify',gateRef,p.gateCommit],['verify',dataRef(name),p.observed.head],['verify',floorRef(name),p.observed.floor]];
  git(['update-ref','--stdin'],['start',...checks.map(x=>x.join(' ')),'prepare','commit',''].join('\n'));
  const fresh=inspectPending(secret,name);need(fresh.previewHash===p.previewHash,'Pending intent or refs changed');
  const record={...p,resolvedAt:new Date(clock()).toISOString()};
  setAnchor(name,{name,status:'settled',current:p.settle??p.observed,adjudications:[...(a.adjudications??[]),record]});
  if(name==='gate'){need(snapshot().commit===p.observed,'Gate settlement uncertain');}else if(p.kind==='exact-current-repair'&&p.outcome==='not-committed')need(eq(rawPair(name),p.observed)&&trustedRepairPair(name,p.settle).descriptor.receipt===p.receipt,'Repair abort settlement uncertain');else need(eq(rawPair(name),p.observed)&&current(name).descriptor.receipt===p.receipt,'Database settlement uncertain');
  return record;
 }
 function startupClose(secret){ownerOnly(secret);need(startupHold,'No startup closure pending');const s=snapshot();changeGate(secret,s.commit,{kind:'stop'});startupHold=false;return snapshot();}
 // The pins are for an independently protected operator checkpoint, never
 // regenerated from a restored repository at startup. A blocked DB retains
 // its previous trusted pin rather than approving changed bytes.
 function checkpoint(secret){ownerOnly(secret);return {root,witnessPins:Object.fromEntries(names.map(name=>[name,startupBlocked.has(name)?restart.witnessPins[name]:(anchor(name),hash(anchorBytes(name)))]))};}
 function release(remove){if(closed)return;closed=true;roles.clear();for(const k of Object.values(active))k.fill(0);try{if(remove){const grave=root+'-disposed-'+randomBytes(8).toString('hex');renameSync(root,grave);rmSync(grave,{recursive:true,force:true});}}finally{closeSync(lockFd);}}
 function suspend(secret){const saved=checkpoint(secret);release(false);return saved;}
 function close(){release(true);}
 return {owner,credentials,snapshot,read,changeGate,renewWriter,prepare,finish,repairPreview,repairExact,semanticPreview,publishSemantic,inspectPending,adjudicate,startupClose,checkpoint,suspend,close,...(exposeTestInternals?{testPaths:{repo,anchorDir,gateRef,dataRef,floorRef}}:{})};
}
