// Exact pinned Rocket Rev1 test input, not a publisher or proof of live state.
import {readFileSync} from 'node:fs';import {join} from 'node:path';import {createHash} from 'node:crypto';import assert from 'node:assert/strict';
const hash=v=>createHash('sha256').update(v).digest('hex'),blob=v=>createHash('sha1').update('blob '+v.length+'\0').update(v).digest('hex');
export const ROCKET_FIXTURE_COMMIT='963981d13e8aa59c179ed4aa9d0a44b3a724a5f3';
export function isolatedRocketFixture(){
 const dir=process.env.I19_SEMANTIC_ROCKET_DIR??'rocket-semantic-current',raw=readFileSync(join(dir,'manifest.json')),manifest=JSON.parse(raw),payload=readFileSync(join(dir,manifest.file));
 assert.equal(blob(raw),'0d2f0ce39703f564bf20491a757065ee700a636c');assert.equal(blob(payload),'7cd0d6cbd8abb96a2b248d3b89aa1d3dff0ac3ed');
 const original={commit:ROCKET_FIXTURE_COMMIT,manifestRaw:raw.toString(),payload:payload.toString()},pinFor=s=>({commit:s.commit,manifestSha256:hash(s.manifestRaw),payloadSha256:hash(s.payload)});
 let snapshot=structuredClone(original),pin=pinFor(original);
 return {original:structuredClone(original),pinFor,rocketAuthority:{readSnapshot:()=>structuredClone(snapshot),readTrust:()=>structuredClone(pin)},setSnapshot:s=>{snapshot=structuredClone(s);},setPin:p=>{pin=structuredClone(p);},reset:()=>{snapshot=structuredClone(original);pin=pinFor(original);}};
}
