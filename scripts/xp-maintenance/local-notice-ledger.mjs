// Local-only persistent claim ledger for synthetic delivery tests; no credentials,
// external destination, branch or production writes. D must prove a real scoped ledger.
import {openSync,closeSync,writeFileSync,readFileSync,fsyncSync,realpathSync,lstatSync,linkSync,unlinkSync} from 'node:fs';
import path from 'node:path';import {randomBytes} from 'node:crypto';
import {assert,sha256} from './contract.mjs';
export function localNoticeLedger(dir){
 const root=realpathSync(dir);assert(lstatSync(root).isDirectory(),'Invalid local test ledger');
 function file(id,kind){
  assert(/^xp:(?:published:[1-9]\d*|blocked:[a-f0-9]{64}|manual-failure:[a-f0-9]{32}|failure:\d{4}-\d{2}-\d{2})$/.test(id),'Invalid independent XP ledger id');
  return path.join(root,sha256(id)+'.'+kind+'.json');
 }
 function read(id,kind){
  try{const p=file(id,kind);assert(lstatSync(p).isFile(),'Invalid ledger artifact');const r=JSON.parse(readFileSync(p,'utf8'));assert(r.id===id&&r.kind===kind&&(kind==='pending'?typeof r.claim==='string'&&/^[0-9a-f]{32}$/.test(r.claim):typeof r.receipt==='string'&&r.receipt.length>0&&r.receipt.length<=256),'Invalid ledger record');return r}
  catch(e){if(e.code==='ENOENT')return null;throw e}
 }
 // Write/fsync a private temporary file, atomically link only once; existing
 // claims/receipts are immutable. Fsync the directory before authorizing send.
 function append(id,kind,data){
  const dst=file(id,kind),tmp=path.join(root,'.tmp-'+randomBytes(16).toString('hex'));
  const fd=openSync(tmp,'wx',0o600);try{writeFileSync(fd,JSON.stringify({id,kind,...data}));fsyncSync(fd)}finally{closeSync(fd)}
  try{try{linkSync(tmp,dst)}catch(e){if(e.code==='EEXIST')return false;throw e}const d=openSync(root,'r');try{fsyncSync(d)}finally{closeSync(d)}return true}finally{unlinkSync(tmp)}
 }
 return {
  async read(id){const c=read(id,'confirmed');if(c)return {state:'confirmed',receipt:c.receipt};return read(id,'pending')?{state:'pending'}:null},
  async reserve(id){if(read(id,'confirmed'))return false;return append(id,'pending',{claim:randomBytes(16).toString('hex')})},
  async confirm(id,receipt){assert(typeof receipt==='string'&&receipt.length>0&&receipt.length<=256,'Invalid receipt');append(id,'confirmed',{receipt});assert(read(id,'confirmed')?.receipt===receipt,'Conflicting confirmed receipt')}
 };
}
