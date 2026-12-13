// Schema 2 packing for independent client updates. Legacy schema 1 remains read-only compatible.
import {createHash} from 'node:crypto';
import {canonical} from './core.mjs';
import {buildRocketCatalog} from './catalog.mjs';
import {verifyPackage} from './publication.mjs';
export function independentPackage(manifest,payload,reference){
 const p=verifyPackage(manifest,payload,reference);
 if(manifest.schema!==1)throw Error('Expected legacy approved revision');
 if(reference.version!==manifest.minIvVersion)throw Error('Exact approved reference required');
 const catalog=buildRocketCatalog(p.data,reference);
 const text=JSON.stringify({schema:2,version:p.version,fictional:false,data:JSON.parse(canonical(p.data)),catalog});
 const sha256=createHash('sha256').update(text).digest('hex');
 const m={...manifest,schema:2,file:'revisions/'+p.version+'-'+sha256+'.json',sha256,size:Buffer.byteLength(text)};
 verifyPackage(m,text);return {manifest:m,payload:text};
}
