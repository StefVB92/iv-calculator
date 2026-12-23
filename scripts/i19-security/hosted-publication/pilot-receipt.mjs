// Fixed synthetic publication-pilot only. No token, ref write, dispatch or app wiring.
import {createHash} from 'node:crypto';
import {packageDigest,receiptDigest,validateReceipt} from './receipt.mjs';
const need=(ok,msg)=>{if(!ok)throw Error(msg);};
const hash=(v,alg='sha256')=>createHash(alg).update(v).digest('hex');
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const oid=x=>typeof x==='string'&&/^[0-9a-f]{40}$/.test(x)&&!/^0+$/.test(x);
export const repo='StefVB-Automation/publication-pilot',repoId=1509057244;
export const root='bc0b3690a55e27e2a5c01d98d9f3816b7dcde1b1';
const main='6a36dd9849de359d5183eca396671607e9235467';
const readme='866034fb8290379ec8e1208e733436c79b36d45b';
const approved={
 iv:{head:'5ea1e14599d467a157753b75fc6ff79ca875097c',run:51457934595,job:159015653963,blob:'681a77e13dfdadb3055daa73f4e1c74a1486f750'},
 xp:{head:'78e052d824280c11b1e486e15ff49a28267f694c',run:51458376832,job:159017145246,blob:'22003c0885d34cc56c37a254ab8aadb8c9fc9f91'}
};
const params=db=>{need(Object.hasOwn(approved,db),'Unknown synthetic DB');return approved[db];};
function fixture(db){return JSON.stringify({schema:1,synthetic:true,database:db,run:String(params(db).run)})+'\n';}
function gitBlob(s){return hash(Buffer.concat([Buffer.from('blob '+Buffer.byteLength(s)+'\0'),Buffer.from(s)]),'sha1');}
export function approveBootstrap(db,e){
 const a=params(db);
 need(e.db===db&&e.head===a.head&&e.run===a.run&&e.job===a.job&&e.commit.sha===a.head&&eq(e.commit.parents,[root])&&oid(e.commit.tree),'Wrong immutable proposal');
 need(eq(e.workflow,{id:a.run,head_sha:main,run_attempt:1,event:'workflow_dispatch',status:'completed',conclusion:'success',repository_id:repoId})&&eq(e.jobResult,[{id:a.job,status:'completed',conclusion:'success'}]),'Wrong hosted run');
 const other=db==='iv'?'xp':'iv';
 const denials=['main',other+'-package','iv-receipts','xp-receipts'].map(branch=>({db,phase:'protected-ref-denial',branch,status:422}));
 need(eq(e.lines,[{db,phase:'closed-own-denial',status:422},{db,phase:'READY-OPEN-ONLY-SUPERVISED'},...denials,{db,phase:'OWN-WRITE-CLOSE-HARD-STOP-NOW',head:a.head},{db,phase:'delayed-denial',status:422},{db,phase:'revocation-acknowledged',status:204},{db,phase:'PASS',head:a.head,productionWrite:false,receiptNotAdvanced:true}]),'Incomplete actual writer proof');
 need(eq(e.tree,[{path:'README.md',mode:'100644',type:'blob',sha:readme},{path:'fixture.json',mode:'100644',type:'blob',sha:a.blob}])&&e.blob===a.blob&&e.fixture===fixture(db)&&gitBlob(e.fixture)===a.blob,'Unexpected synthetic package');
 return validateReceipt({schema:1,database:db,sequence:0,previous:null,gateEpoch:1,revision:1,availabilityRevision:db==='iv'?1:null,packageCommit:a.head,packageSha256:packageDigest({'fixture.json':e.fixture}),sourceSha256:hash(JSON.stringify(e))});
}
export function pinFor(db,head,receipt){need(oid(head)&&receipt.database===db&&receipt.sequence===0,'Invalid staged bootstrap');return {database:db,receiptHead:head,receiptSha256:receiptDigest(receipt),sequence:0};}
// readGit is trusted, authenticated provider transport with exact repository API base.
// Operator retains the pin independently of BOTH writer apps; it may not be derived from the package or receipt branch.
// For this supervised test an independently retained exact pin is sufficient. No unattended pin service is implied.
export function createPilotReaders({readGit,readPin,evidence}){
 need(typeof readGit==='function'&&typeof readPin==='function','Independent trusted read transport required');
 const receipts=Object.fromEntries(['iv','xp'].map(db=>[db,approveBootstrap(db,structuredClone(evidence[db]))]));
 const get=path=>readGit(repo,path);
 async function filesAt(head,expectedParent,name){
  need(oid(head),'Invalid immutable commit');const c=await get('git/commits/'+head);
  need(c.sha===head&&oid(c.tree?.sha)&&eq(c.parents?.map(p=>p.sha),[expectedParent]),'Unexpected commit or parent');
  const t=await get('git/trees/'+c.tree.sha);
  need(t.sha===c.tree.sha&&t.truncated===false&&t.tree?.length===2,'Unexpected tree');
  const row=t.tree.find(x=>x.path===name);
  need(t.tree.some(x=>x.path==='README.md'&&x.mode==='100644'&&x.type==='blob'&&x.sha===readme)&&row?.mode==='100644'&&row?.type==='blob'&&oid(row.sha),'Unexpected file inventory');
  const b=await get('git/blobs/'+row.sha);
  need(b.sha===row.sha&&b.encoding==='base64'&&typeof b.content==='string'&&b.size<=4096,'Invalid blob response');
  const raw=Buffer.from(b.content,'base64'),str=raw.toString('utf8');
  need(raw.length===b.size&&Buffer.from(str).equals(raw)&&gitBlob(str)===row.sha,'Blob identity or bytes mismatch');
  return str;
 }
 return {
  readAnchor:async db=>{
   params(db);const p=await readPin(db);
   need(p&&p.database===db&&p.sequence===0&&oid(p.receiptHead)&&p.receiptSha256===receiptDigest(receipts[db]),'Independent bootstrap pin unavailable');
   const r=await get('git/ref/heads/'+db+'-receipts');
   need(r.ref==='refs/heads/'+db+'-receipts'&&r.object?.type==='commit'&&r.object.sha===p.receiptHead,'Protected receipt is not accepted at independent pin');
   return structuredClone(p);
  },
  readReceipt:async(db,head)=>{params(db);const str=await filesAt(head,root,'receipt.json');const receipt=validateReceipt(JSON.parse(str));need(eq(receipt,receipts[db]),'Receipt differs from approved bootstrap');return {head,parent:root,receipt};},
  readPackage:async(db,head)=>{need(head===params(db).head,'Wrong approved proposal');return {head,files:{'fixture.json':await filesAt(head,root,'fixture.json')}};},
  verifyPackage:async(db,files,receipt)=>eq(receipt,receipts[db])&&eq(Object.keys(files),['fixture.json'])&&files['fixture.json']===fixture(db)
 };
}
