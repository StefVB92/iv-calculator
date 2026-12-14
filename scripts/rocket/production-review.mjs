// Review exact future schema-2 payload without exposing pending data in public logs.
import {createHash} from 'node:crypto';
import {canonical,validateNormalized} from './core.mjs';
import {buildRocketCatalog} from './catalog.mjs';
import {validateReference} from './publisher-reference.mjs';
import {verifyPackage} from './publication.mjs';
import fs from 'node:fs';
export function loadApprovedBaseline(){
 const root=new URL('./',import.meta.url);
 const load=name=>fs.readFileSync(new URL(name,root),'utf8');
 const iv=validateReference(JSON.parse(load('reference-seed.json')));
 const manifest=JSON.parse(load('independent-baseline/manifest.json'));
 const payload=load('independent-baseline/'+manifest.file);
 const legacy=JSON.parse(load('approved-baseline/manifest.json'));
 const baseline=verifyPackage(legacy,load('approved-baseline/'+legacy.file),iv);
 return {iv,manifest,payload,baseline};
}
export function pendingReview(record){
 const p=record.state.pending;
 if(!p)return null;
 const iv=validateReference(record.reference);
 const data=JSON.parse(canonical(validateNormalized(p.data,iv)));
 const catalog=buildRocketCatalog(data,iv);
 const payload=JSON.stringify({schema:2,version:p.revision,fictional:false,data,catalog});
 return {revision:p.revision,sourceHash:p.sourceHash,payloadSha256:createHash('sha256').update(payload).digest('hex'),payload};
}
export function checkReview(record,request){
 const p=pendingReview(record);
 if(!p||request.revision!==p.revision||request.sourceHash!==p.sourceHash||request.reviewDigest!==p.payloadSha256)throw Error('Reviewed package mismatch');
}
