// E2 browser-compatible client adapter. No endpoint, scheduler or UI activation.
// The caller supplies fetch/read, IV catalog, clock and durable storage lock.
import {validateManifest,validatePayload} from './contract.mjs';
import {canonical} from './core.mjs';
const fail=m=>{throw Error(m)};
const encoder=new TextEncoder(),decoder=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true});
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const hex=bytes=>Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
export async function verifyClientPackage(manifest,bytes,iv,digest=async b=>hex(await globalThis.crypto.subtle.digest('SHA-256',b))){
 validateManifest(manifest,iv);
 if(!(bytes instanceof Uint8Array)||bytes.byteLength!==manifest.size||await digest(bytes)!==manifest.sha256)fail('Payload integrity mismatch');
 const payload=decoder.decode(bytes);
 const data=validatePayload(manifest,payload,iv);
 return {manifest,payload,data};
}
function parseManifest(bytes,iv){
 if(!(bytes instanceof Uint8Array)||bytes.byteLength<1||bytes.byteLength>32000)fail('Manifest too large or invalid');
 return validateManifest(JSON.parse(decoder.decode(bytes)),iv);
}
export async function readClientPackage(read,iv,digest){
 const first=parseManifest(await read('manifest.json',32000),iv);
 const payload=await read(first.file,first.size);
 const checked=await verifyClientPackage(first,payload,iv,digest);
 const second=parseManifest(await read('manifest.json',32000),iv);
 if(!same(first,second))fail('Manifest changed during download');
 return checked;
}
export function chooseClientPackage(current,next,baseline,now){
 if(!next?.manifest||!next.data||!Number.isFinite(now))fail('Unverified package or clock');
 const m=next.manifest,s=m.source;
 if([s.approvedAt,s.checkedAt,s.verifiedAt,s.changedAt].some(t=>t!==null&&Date.parse(t)>now+300000))fail('Future source metadata');
 if(m.version<baseline.version)fail('Older revision than embedded baseline');
 if(m.version===baseline.version&&canonical(next.data.data)!==canonical(baseline.data))fail('Embedded revision conflict');
 // Old source evidence remains usable offline, but must never look fresh.
 if(!current)return next;
 const old=current.manifest,o=old.source;
 if(m.version<old.version)fail('Older revision offered');
 if(m.schema<old.schema)fail('Rocket package schema regressed');
 if(m.reviewedChanges<old.reviewedChanges)fail('Reviewed count regressed');
 if(m.version===old.version){
  if(m.schema!==old.schema||m.sha256!==old.sha256||m.minIvVersion!==old.minIvVersion||m.recoveredFrom!==old.recoveredFrom||
     m.reviewedChanges!==old.reviewedChanges||['snapshotHash','changedAt','approvedAt'].some(k=>s[k]!==o[k]))fail('Immutable revision conflict');
  if(same(m,old))return current;
  if(m.recoveredFrom!==null||Date.parse(s.verifiedAt)<Date.parse(o.verifiedAt)||Date.parse(s.checkedAt)<Date.parse(o.checkedAt))fail('Source verification regressed');
 }else if(m.recoveredFrom===null&&old.recoveredFrom===null&&Date.parse(s.changedAt)<Date.parse(o.changedAt))fail('Source content time regressed');
 return next;
}
export function clientSourceStale(record,now){
 const t=record?.manifest?.source?.verifiedAt;
 return !Number.isFinite(now)||!t||!Number.isFinite(Date.parse(t))||Date.parse(t)>now||now-Date.parse(t)>7*86400000;
}
export async function readCachedPackage(raw,iv,digest){
 if(raw===null)return null;
 if(typeof raw!=='string'||raw.length>2_100_000)fail('Invalid cache');
 const x=JSON.parse(raw);
 if(!x||Object.keys(x).length!==2||typeof x.payload!=='string')fail('Invalid cache envelope');
 return verifyClientPackage(x.manifest,encoder.encode(x.payload),iv,digest);
}
// Persist before activation; caller supplies a cross-tab lock, current IV and permission checks.
// An open Assistant retains its active snapshot; sync after closing reads durable data.
export async function installClientPackage({lock,storage,key,getCurrent,getIv,baseline,candidate,allowed,isOpen,activate,now,digest}){
 if(typeof lock!=='function')fail('Safe database storage unavailable');
 return lock(key,async()=>{
  if(!allowed())return 'cancelled';
  const iv=candidate.manifest.schema===1?getIv?.():undefined,clock=now();
  const checked=await verifyClientPackage(candidate.manifest,encoder.encode(candidate.payload),iv,digest);
  const current=getCurrent();
  let saved=null;const raw=storage.getItem(key);
  if(raw!==null)saved=await readCachedPackage(raw,iv,digest);
  let latest=current;
  if(saved&&(!latest||saved.manifest.version>=latest.manifest.version))latest=chooseClientPackage(latest,saved,baseline,clock);
  const next=chooseClientPackage(latest,checked,baseline,clock);
  if(!allowed())return 'cancelled';
  if(candidate.manifest.schema===1&&getIv()!==iv)fail('IV database changed during validation');
  const write=!saved||!same(saved.manifest,next.manifest);
  if(write)storage.setItem(key,JSON.stringify({manifest:next.manifest,payload:next.payload}));
  if(!isOpen())activate(next);
  return isOpen()?'deferred':write?'updated':'unchanged';
 });
}
