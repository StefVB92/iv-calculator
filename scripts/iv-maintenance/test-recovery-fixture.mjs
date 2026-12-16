// Explicit synthetic operator decision for isolated tests only.
import fs from 'node:fs';
import {previewRecovery} from './core.mjs';
const read=p=>fs.readFileSync(new URL('../rocket/approved-baseline/'+p,import.meta.url),'utf8');
const manifest=JSON.parse(read('manifest.json'));
export const fixtureRocket={manifest,payload:read(manifest.file)};
export function testApproval(files,key,revision,rocket=fixtureRocket){
 const {approval}=previewRecovery({files,key,revision,rocket});
 return {kind:'recover',revision,recoveryApproved:true,approval};
}
