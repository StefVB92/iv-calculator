import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createConsumer,packageDigest,receiptDigest,nextReceipt} from './receipt.mjs';
const id=n=>n.toString(16).padStart(40,'0'),h=n=>n.toString(16).padStart(64,'0');
function fixture(){
 const data=new Map(),nodes=new Map(),pins={},cursors={},base={};
 function add(db,n,prev=null){
  const files={'manifest.json':JSON.stringify({db,revision:10+n})},packageCommit=id((db==='iv'?100:200)+n),head=id((db==='iv'?300:400)+n);
  const receipt={schema:1,database:db,sequence:n,previous:prev?receiptDigest(prev.receipt):null,gateEpoch:n,revision:10+n,availabilityRevision:db==='iv'?20+n:null,packageCommit,packageSha256:packageDigest(files),sourceSha256:h(500+n)};
  const node={head,parent:prev?.head??null,receipt};nodes.set(head,node);data.set(packageCommit,{head:packageCommit,files});pins[db]={database:db,receiptHead:head,sequence:n,receiptSha256:receiptDigest(receipt)};return node;
 }
 const iv0=add('iv',0),xp0=add('xp',0);Object.assign(base,structuredClone(pins));const iv1=add('iv',1,iv0),iv2=add('iv',2,iv1),xp1=add('xp',1,xp0);
 const options={isolated:true,bootstrap:base,readAnchor:async d=>structuredClone(pins[d]),readReceipt:async(d,c)=>structuredClone(nodes.get(c)),readPackage:async(d,c)=>structuredClone(data.get(c)),readCursor:async d=>structuredClone(cursors[d]??null),commitCursor:async(d,expected,newPin)=>{if(JSON.stringify(cursors[d]??null)!==JSON.stringify(expected))return false;cursors[d]=structuredClone(newPin);return true;},verifyPackage:async(d,files,r)=>{const m=JSON.parse(files['manifest.json']);return m.db===d&&m.revision===r.revision;}};
 return {data,nodes,pins,cursors,base,iv0,iv1,iv2,xp0,xp1,options,read:createConsumer(options)};
}
test('IV catch-up and XP independent adoption',async()=>{const f=fixture();assert.equal((await f.read('iv')).receipt.sequence,2);assert.equal((await f.read('xp')).receipt.sequence,1);});
test('same receipt re-read is permitted, no rollback',async()=>{const f=fixture();await f.read('iv');assert.equal((await f.read('iv')).receipt.sequence,2);});
test('older valid anchor rejected after adoption',async()=>{const f=fixture();await f.read('iv');f.pins.iv=f.base.iv;await assert.rejects(f.read('iv'),/Rollback/);});
test('conflicting anchor at same sequence rejected',async()=>{const f=fixture();await f.read('iv');f.pins.iv.receiptSha256=h(99);await assert.rejects(f.read('iv'),/Conflicting/);});
test('wrong parent rejected even with valid receipt digest',async()=>{const f=fixture();f.iv2.parent=f.iv0.head;await assert.rejects(f.read('iv'),/digest/);});
test('missing or altered receipt rejected',async()=>{const f=fixture();f.iv1.receipt.sourceSha256=h(1);await assert.rejects(f.read('iv'),/digest/);});
test('cross-database anchor rejected',async()=>{const f=fixture();f.pins.iv=f.pins.xp;await assert.rejects(f.read('iv'),/anchor/);});
test('package forged but trusted receipt untouched',async()=>{const f=fixture();f.data.get(f.iv2.receipt.packageCommit).files['manifest.json']='{}';await assert.rejects(f.read('iv'),/digest/);assert.equal((await f.read('xp')).receipt.sequence,1);});
test('wrong immutable package identity rejected',async()=>{const f=fixture();f.data.get(f.iv2.receipt.packageCommit).head=id(1000);await assert.rejects(f.read('iv'),/identity/);});
test('semantically invalid but hash-valid package rejected',async()=>{const f=fixture();await assert.rejects(createConsumer({...f.options,verifyPackage:async()=>false})('iv'),/semantic/);});
test('anchor change before install leaves cursor unchanged',async()=>{const f=fixture();let reads=0;const r=createConsumer({...f.options,readAnchor:async d=>++reads===1?f.pins[d]:f.base[d]});await assert.rejects(r('iv'),/changed/);assert.equal(f.cursors.iv,undefined);});
test('competing cursor CAS leaves adoption held',async()=>{const f=fixture();await assert.rejects(createConsumer({...f.options,commitCursor:async()=>false})('iv'),/CAS/);});
test('bounded catch-up',async()=>{const f=fixture();await assert.rejects(createConsumer({...f.options,maxCatchup:1})('iv'),/range/);});
test('unsupported/unsafe package fields rejected',()=>{for(const p of ['../foo.json','/foo.json','receipt.json','a.js'])assert.throws(()=>packageDigest({[p]:'{}'}),/Unsafe/);});
test('rollback of gate epoch and invalid revision jump denied',()=>{const f=fixture();assert.throws(()=>nextReceipt(f.iv1.receipt,{...f.iv2.receipt,gateEpoch:0}),/successor/);assert.throws(()=>nextReceipt(f.iv1.receipt,{...f.iv2.receipt,revision:14}),/successor/);});
test('IV availability rollback and XP non-null availability denied',()=>{const f=fixture();assert.throws(()=>nextReceipt(f.iv1.receipt,{...f.iv2.receipt,availabilityRevision:20}),/availability/);assert.throws(()=>receiptDigest({...f.xp1.receipt,availabilityRevision:1}),/Invalid/);});
test('untrusted worker cannot pass its own receipt into consumer; invalid bootstrap rejected',async()=>{const f=fixture();const x=await f.read('iv',{receiptHead:f.iv0.head});assert.equal(x.receipt.sequence,2);assert.throws(()=>createConsumer({...f.options,bootstrap:{}}),/anchor/);});
test('validator cannot mutate verified package then silently install',async()=>{const f=fixture();await assert.rejects(createConsumer({...f.options,verifyPackage:async(d,files)=>{files['manifest.json']='{}';return true;}})('iv'),/changed during validation/);});
