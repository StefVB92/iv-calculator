import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {approveBootstrap,pinFor,createPilotReaders,repo,root} from './pilot-receipt.mjs';
import {createConsumer} from './receipt.mjs';
const approved=Object.fromEntries(JSON.parse(readFileSync(new URL('pilot-receipt-evidence.json',import.meta.url))).map(e=>[e.db,e]));
const captured=JSON.parse(readFileSync(new URL('pilot-host-readback.json',import.meta.url)));
const oid=n=>n.toString(16).padStart(40,'0');
const blob=s=>{const sha=createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex');return {sha,encoding:'base64',size:Buffer.byteLength(s),content:Buffer.from(s).toString('base64')};};
function fixture(){
 const reads=structuredClone(captured),pins={},cursors={},receipts={};
 for(const [db,e] of Object.entries(approved)){
  // Connector fetch_file returned exact bytes, not a native REST blob envelope.
  // Reconstruct that envelope only for transport replay; the commit/tree/ref readbacks are real.
  const b=blob(e.fixture);assert.equal(b.sha,e.blob);reads['git/blobs/'+b.sha]=b;
  const r=approveBootstrap(db,e),head=oid(db==='iv'?41:42),tree=oid(db==='iv'?51:52),rb=blob(JSON.stringify(r)+'\n');
  receipts[db]={head,r,tree,blob:rb.sha};pins[db]=pinFor(db,head,r);
  // Prepared synthetic receipt object only; NOT a real hosted receipt.
  reads['git/commits/'+head]={sha:head,tree:{sha:tree},parents:[{sha:root}]};
  reads['git/trees/'+tree]={sha:tree,truncated:false,tree:[e.tree[0],{path:'receipt.json',sha:rb.sha,mode:'100644',type:'blob'}]};
  reads['git/blobs/'+rb.sha]=rb;
 }
 const source={readGit:async(r,p)=>{assert.equal(r,repo);assert.ok(Object.hasOwn(reads,p));return structuredClone(reads[p]);},readPin:async db=>structuredClone(pins[db]),evidence:approved};
 const readers=createPilotReaders(source);
 const accept=db=>{reads['git/ref/heads/'+db+'-receipts'].object.sha=receipts[db].head;};
 const options={isolated:true,bootstrap:structuredClone(pins),...readers,readCursor:async db=>structuredClone(cursors[db]??null),commitCursor:async(db,old,pin)=>{if(JSON.stringify(cursors[db]??null)!==JSON.stringify(old))return false;cursors[db]=structuredClone(pin);return true;}};
 return {reads,pins,cursors,receipts,readers,source,accept,consume:createConsumer(options)};
}
test('both actual package bytes and completed run evidence validate',async()=>{const f=fixture();for(const [db,e] of Object.entries(approved)){const p=await f.readers.readPackage(db,e.head);assert.equal(await f.readers.verifyPackage(db,p.files,f.receipts[db].r),true);}});
test('actual protected receipt refs still point to root: package-only NOT accepted',async()=>{const f=fixture();for(const db of ['iv','xp'])await assert.rejects(f.consume(db),/not accepted/);assert.deepEqual(f.cursors,{});});
test('simulated independent approval of IV does not approve XP',async()=>{const f=fixture();f.accept('iv');assert.equal((await f.consume('iv')).receipt.database,'iv');await assert.rejects(f.consume('xp'),/not accepted/);assert.equal(f.cursors.xp,undefined);});
test('simulated accepted two distinct independent bootstrap receipts',async()=>{const f=fixture();for(const db of ['iv','xp']){f.accept(db);assert.equal((await f.consume(db)).receipt.packageCommit,approved[db].head);}});
test('reject writer changed proposal or source',()=>{for(const key of ['head','fixture','blob','run']){const e=structuredClone(approved.iv);e[key]='tampered';assert.throws(()=>approveBootstrap('iv',e));}});
test('reject successful job with protected branch denial missing',()=>{const e=structuredClone(approved.iv);e.lines.splice(3,1);assert.throws(()=>approveBootstrap('iv',e),/Incomplete/);});
test('reject wrong job or workflow even with matching bytes',()=>{const e=structuredClone(approved.iv);e.workflow.run_attempt=2;assert.throws(()=>approveBootstrap('iv',e),/hosted run/);});
test('reject cross-database package commit',async()=>{const f=fixture();await assert.rejects(f.readers.readPackage('xp',approved.iv.head),/Wrong approved/);});
test('reject immutable commit parent mismatch',async()=>{const f=fixture();f.reads['git/commits/'+approved.iv.head].parents=[{sha:oid(99)}];await assert.rejects(f.readers.readPackage('iv',approved.iv.head),/parent/);});
test('reject extra file or truncated tree',async()=>{const f=fixture(),t=f.reads['git/trees/'+approved.iv.commit.tree];t.tree.push({...t.tree[0],path:'extra.json'});await assert.rejects(f.readers.readPackage('iv',approved.iv.head),/tree/);t.tree.pop();t.truncated=true;await assert.rejects(f.readers.readPackage('iv',approved.iv.head),/tree/);});
test('reject corrupted blob bytes',async()=>{const f=fixture();f.reads['git/blobs/'+approved.iv.blob].content=Buffer.from('x'.repeat(Buffer.byteLength(approved.iv.fixture))).toString('base64');await assert.rejects(f.readers.readPackage('iv',approved.iv.head),/identity or bytes/);});
test('reject missing external pin even when receipt branch seems accepted',async()=>{const f=fixture();f.accept('iv');delete f.pins.iv;await assert.rejects(f.consume('iv'),/pin unavailable/);});
test('reject altered external pin digest',async()=>{const f=fixture();f.accept('iv');f.pins.iv.receiptSha256='0'.repeat(64);await assert.rejects(f.consume('iv'),/pin unavailable/);});
test('reject tampered receipt tree, unaffected XP still succeeds',async()=>{const f=fixture();f.accept('iv');f.accept('xp');f.reads['git/trees/'+f.receipts.iv.tree].tree[1].mode='120000';await assert.rejects(f.consume('iv'),/inventory/);assert.equal((await f.consume('xp')).receipt.database,'xp');});
test('reject old unaccepted ref after simulated acceptance',async()=>{const f=fixture();f.accept('iv');await f.consume('iv');f.reads['git/ref/heads/iv-receipts'].object.sha=root;await assert.rejects(f.consume('iv'),/not accepted/);assert.equal(f.cursors.iv.receiptHead,f.receipts.iv.head);});
