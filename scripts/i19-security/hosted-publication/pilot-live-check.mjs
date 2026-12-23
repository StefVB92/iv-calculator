// Supervised synthetic-only consumer check. A trusted host bridges read-only
// provider requests; no browser, network credentials, write calls or deployment.
// The pin file lives in a separate repository at an operator-chosen immutable commit.
import {createInterface} from 'node:readline';
import {readFileSync,mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {createConsumer,packageDigest,receiptDigest} from './receipt.mjs';
import {approveBootstrap,createPilotReaders,repo,repoId} from './pilot-receipt.mjs';
const need=(v,m)=>{if(!v)throw Error(m);};
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const evidence=Object.fromEntries(JSON.parse(readFileSync(new URL('pilot-receipt-evidence.json',import.meta.url))).map(e=>[e.db,e]));
const configured=JSON.parse(readFileSync(new URL('pilot-operator-pins.json',import.meta.url)));
const pinCommit=process.argv[2];need(/^[0-9a-f]{40}$/.test(pinCommit??''),'Exact independent pin commit required');
const lines=createInterface({input:process.stdin,crlfDelay:Infinity}),iterator=lines[Symbol.asyncIterator]();
let sequence=0;
async function request(query){
 const id=++sequence;
 console.log('REQUEST '+JSON.stringify({id,...query}));
 const next=await iterator.next();need(!next.done,'Provider transport ended');
 const reply=JSON.parse(next.value);need(reply.id===id&&Object.hasOwn(reply,'value'),'Invalid transport response');
 return reply.value;
}
async function readPin(db){
 const p=await request({kind:'pin',commit:pinCommit});
 need(p.scope==='synthetic-supervised-bootstrap-only'&&p.repository===repo&&p.repositoryId===repoId&&eq(p,configured),'Independent operator pin differs');
 return p.pins[db];
}
const readers=createPilotReaders({readGit:async(r,path)=>request({kind:'git',repo:r,path}),readPin,evidence});
const dir=mkdtempSync(join(tmpdir(),'i19-hosted-consumer-')),file=join(dir,'accepted.sqlite');
let sql=new DatabaseSync(file);
sql.exec('PRAGMA journal_mode=DELETE; PRAGMA synchronous=FULL; CREATE TABLE snapshots (db TEXT PRIMARY KEY, anchor TEXT NOT NULL, receipt TEXT NOT NULL, files TEXT NOT NULL)');
const pending=new Map();
const consume=createConsumer({isolated:true,bootstrap:configured.pins,...readers,
 readCursor:async db=>{const row=sql.prepare('SELECT anchor FROM snapshots WHERE db=?').get(db);return row?JSON.parse(row.anchor):null;},
 verifyPackage:async(db,files,receipt)=>{
  if(!await readers.verifyPackage(db,files,receipt))return false;
  pending.set(db,{files:structuredClone(files),receipt:structuredClone(receipt)});return true;
 },
 commitCursor:async(db,old,pin)=>{
  const p=pending.get(db);need(p&&packageDigest(p.files)===p.receipt.packageSha256&&receiptDigest(p.receipt)===pin.receiptSha256,'Snapshot not bound to pin');
  sql.exec('BEGIN IMMEDIATE');
  try {
   const row=sql.prepare('SELECT anchor FROM snapshots WHERE db=?').get(db);
   if(!eq(row?JSON.parse(row.anchor):null,old)){sql.exec('ROLLBACK');return false;}
   sql.prepare('INSERT INTO snapshots(db,anchor,receipt,files) VALUES(?,?,?,?) ON CONFLICT(db) DO UPDATE SET anchor=excluded.anchor,receipt=excluded.receipt,files=excluded.files').run(db,JSON.stringify(pin),JSON.stringify(p.receipt),JSON.stringify(p.files));
   sql.exec('COMMIT');return true;
  }catch(e){sql.exec('ROLLBACK');throw e;}
 }
});
try{
 for(const db of ['iv','xp']){
  const r=await consume(db);
  need(eq(r.anchor,configured.pins[db])&&eq(r.receipt,approveBootstrap(db,evidence[db])),'Unexpected accepted snapshot');
  console.log('RESULT '+JSON.stringify({db,phase:'actual-host-receipt-acceptance',head:r.anchor.receiptHead,packageCommit:r.receipt.packageCommit,status:'PASS'}));
 }
 // Verify persistent receipt and package saved as one transaction, after reopening.
 sql.close();sql=new DatabaseSync(file);
 for(const db of ['iv','xp']){
  const row=sql.prepare('SELECT anchor,receipt,files FROM snapshots WHERE db=?').get(db);
  need(row&&eq(JSON.parse(row.anchor),configured.pins[db])&&receiptDigest(JSON.parse(row.receipt))===configured.pins[db].receiptSha256&&packageDigest(JSON.parse(row.files))===JSON.parse(row.receipt).packageSha256,'Persistent snapshot mismatch');
 }
 console.log('RESULT '+JSON.stringify({phase:'atomic-local-snapshot-reopen',status:'PASS',databases:2,providerRequests:sequence,productionWrite:false}));
}catch(e){console.error('HOLD '+e.message);process.exitCode=1;}finally{sql.close();lines.close();}
