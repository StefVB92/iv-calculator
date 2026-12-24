// Keep detailed maintenance reports and diagnostic metadata private on public refs.
// Same existing database state-encryption key; no extra signing/writing credential.
import {createCipheriv,createDecipheriv,randomBytes} from 'node:crypto';
const detailed=p=>p==='manifest.json'||p==='status.json'||p.startsWith('reports/');
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function projection(database,path,raw){
 const m=JSON.parse(raw);
 if(path==='manifest.json'){
  const {schema,version,file,sha256,kind,publishedAt,recoveredFrom}=m;
  return {schema,database,version,file,sha256,kind,publishedAt,recoveredFrom};
 }
 if(path==='status.json')return {schema:m.schema,database,revision:m.revision,...(database==='iv'?{availabilityRevision:m.availabilityRevision}:{})};
 return {schema:1,database};
}
const aad=(db,p)=>Buffer.from(`iv-calculator/private/${db}/${p}`);
export function encodeFile(database,path,raw,key){
 if(!detailed(path))return raw;
 const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key,iv);cipher.setAAD(aad(database,path));
 const data=Buffer.concat([cipher.update(raw,'utf8'),cipher.final()]);
 return JSON.stringify({...projection(database,path,raw),private:{iv:iv.toString('base64'),tag:cipher.getAuthTag().toString('base64'),data:data.toString('base64')}});
}
export function decodeFile(database,path,raw,key){
 if(!detailed(path))return raw;
 const {private:envelope,...publicFields}=JSON.parse(raw);
 if(!envelope)throw Error('Missing private maintenance envelope');
 const cipher=createDecipheriv('aes-256-gcm',key,Buffer.from(envelope.iv,'base64'));cipher.setAAD(aad(database,path));cipher.setAuthTag(Buffer.from(envelope.tag,'base64'));
 const bytes=Buffer.concat([cipher.update(Buffer.from(envelope.data,'base64')),cipher.final()]).toString('utf8');
 if(!same(publicFields,projection(database,path,bytes)))throw Error('Public metadata differs from verified private metadata');
 return bytes;
}
