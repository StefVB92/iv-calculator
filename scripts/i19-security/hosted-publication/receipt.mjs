// D9.2 isolated transport contract. No network, credentials or production wiring.
// A trusted independent receipt reader is configured by the host, never by a worker.
import {createHash} from 'node:crypto';
const require=(ok,label)=>{if(!ok)throw Error(label);};
const sha=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const oid=s=>typeof s==='string'&&/^[a-f0-9]{40}$/.test(s)&&!/^0+$/.test(s);
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).sort().join(',')===keys.split(',').sort().join(',');
const digest=b=>createHash('sha256').update(b).digest('hex');
const dbs=['iv','xp'];
const pathOK=p=>/^[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)*(?:\.enc)?\.json$/.test(p)&&p!=='receipt.json';
const fields='schema,database,sequence,previous,gateEpoch,revision,availabilityRevision,packageCommit,packageSha256,sourceSha256';
export function packageDigest(files){
 require(files&&typeof files==='object'&&!Array.isArray(files),'Invalid package');
 const paths=Object.keys(files).sort();require(paths.length>0&&paths.every(p=>pathOK(p)&&(Buffer.isBuffer(files[p])||typeof files[p]==='string')),'Unsafe package file');
 return digest(JSON.stringify(paths.map(p=>[p,digest(files[p])])));
}
export function receiptDigest(r){validateReceipt(r);return digest(JSON.stringify(Object.fromEntries(fields.split(',').map(k=>[k,r[k]]))));}
export function validateReceipt(r){
 require(exact(r,fields)&&r.schema===1&&dbs.includes(r.database)&&nat(r.sequence)&&((r.sequence===0&&r.previous===null)||(r.sequence>0&&sha(r.previous)))&&nat(r.gateEpoch)&&nat(r.revision)&&(r.database==='iv'?nat(r.availabilityRevision):r.availabilityRevision===null)&&oid(r.packageCommit)&&sha(r.packageSha256)&&sha(r.sourceSha256),'Invalid receipt');
 return r;
}
export function nextReceipt(before,after){
 validateReceipt(before);validateReceipt(after);
 require(after.database===before.database&&after.sequence===before.sequence+1&&after.previous===receiptDigest(before)&&after.gateEpoch>=before.gateEpoch&&after.revision>=before.revision&&after.revision<=before.revision+1&&after.packageCommit!==before.packageCommit,'Invalid receipt successor');
 if(after.database==='iv')require(after.availabilityRevision===before.availabilityRevision+1,'Invalid IV availability revision');
 // A new operational state may leave the public semantic revision unchanged.
 return after;
}
function anchor(a,db){
 require(exact(a,'database,receiptHead,receiptSha256,sequence')&&a.database===db&&oid(a.receiptHead)&&sha(a.receiptSha256)&&nat(a.sequence),'Invalid independent anchor');return a;
}
function equal(a,b){return a.database===b.database&&a.receiptHead===b.receiptHead&&a.receiptSha256===b.receiptSha256&&a.sequence===b.sequence;}
// All readers must be provisioned by trusted host config. The caller only chooses a DB.
// readAnchor must be fresh, authenticated, independent of the package writer;
// readReceipt must resolve exact immutable commit, not a mutable branch alias.
// commitCursor must be a durable, atomic compare-and-swap against expected cursor.
export function createConsumer({isolated,readAnchor,readReceipt,readPackage,readCursor,commitCursor,verifyPackage,bootstrap,maxCatchup=64}){
 require(isolated===true&&[readAnchor,readReceipt,readPackage,readCursor,commitCursor,verifyPackage].every(f=>typeof f==='function')&&nat(maxCatchup)&&maxCatchup>0,'Isolated trusted readers required');
 const base=structuredClone(bootstrap);for(const d of dbs)anchor(base?.[d],d);
 return async function read(db){
  require(dbs.includes(db),'Unknown database');
  const saved=structuredClone(await readCursor(db)),floor=anchor(saved===null?base[db]:saved,db),pin=anchor(structuredClone(await readAnchor(db)),db);
  require(pin.sequence>=floor.sequence&&pin.sequence-floor.sequence<=maxCatchup,'Rollback or unreviewed catch-up range');
  if(pin.sequence===floor.sequence)require(equal(pin,floor),'Conflicting receipt at current floor');
  let head=pin.receiptHead,expectedDigest=pin.receiptSha256,previous=null,tip;
  for(let seq=pin.sequence;seq>=floor.sequence;seq--){
   const node=await readReceipt(db,head);
   require(exact(node,'head,parent,receipt')&&node.head===head&&(node.parent===null||oid(node.parent)),'Receipt object identity mismatch');
   const r=validateReceipt(node.receipt);
   require(r.database===db&&r.sequence===seq&&receiptDigest(r)===expectedDigest,'Receipt digest or database mismatch');
   if(previous)nextReceipt(r,previous);
   if(seq===pin.sequence)tip=structuredClone(r);
   if(seq===floor.sequence){require(head===floor.receiptHead&&expectedDigest===floor.receiptSha256,'Receipt history does not reach trusted floor');break;}
   require(node.parent!==null,'Missing receipt parent');head=node.parent;expectedDigest=r.previous;previous=r;
  }
  const pkg=await readPackage(db,tip.packageCommit);
  require(exact(pkg,'head,files')&&pkg.head===tip.packageCommit&&packageDigest(pkg.files)===tip.packageSha256,'Package identity or digest mismatch');
  // Product-specific strict public contract checks are mandatory, not just hashes.
  require(await verifyPackage(db,pkg.files,structuredClone(tip))===true,'Database semantic validation rejected');
  require(packageDigest(pkg.files)===tip.packageSha256,'Package changed during validation');
  require(equal(anchor(await readAnchor(db),db),pin),'Independent anchor changed during read');
  require(await commitCursor(db,saved,pin)===true,'Consumer cursor CAS rejected');
  return {receipt:tip,files:pkg.files,anchor:pin};
 };
}
