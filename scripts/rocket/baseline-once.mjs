// One-shot isolated approval of ONLY the exact user-accepted B31 snapshot. No publication.
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {canonical} from './core.mjs';
import {validateState} from './engine.mjs';
const approvedHash='8a7c6e87375a7204df8c937d7aaf3de17d9195db1cf70e627da8c3bae5e0a80d';
const ivPath=process.argv[2],out=process.argv[3];
const iv=JSON.parse(await fs.readFile(ivPath,'utf8'));
const base=JSON.parse(await fs.readFile('rocket-data-preview.json','utf8'));
const parent=await fs.mkdtemp(path.join(os.tmpdir(),'rocket-baseline-')),dir=path.join(parent,'private');
const cli=async(cmd,...args)=>{
 const r=spawnSync(process.execPath,['scripts/rocket/private-check.mjs',cmd,dir,ivPath,...args],{encoding:'utf8',timeout:120000});
 if(r.status!==0)throw Error('Private baseline '+cmd+' failed');
 const result=JSON.parse(r.stdout);
 console.log(JSON.stringify({operation:cmd,...result}));return result;
};
try{
 await cli('init');await cli('enable');
 const observed=await cli('check');
 if(observed.status!=='baseline-review'||observed.pendingRevision!==1||observed.pendingHash!==approvedHash)throw Error('Approved source hash changed; manual review required');
 const p=JSON.parse(await fs.readFile(path.join(dir,'state.json'),'utf8'));
 if(canonical(p.pending.data)!==canonical(base.data))throw Error('Approved B31 snapshot changed');
 await cli('approve','1',approvedHash);await cli('pause');
 const file=path.join(dir,'state.json'),raw=await fs.readFile(file),s=validateState(JSON.parse(raw),iv);
 if(s.current?.revision!==1||s.control.enabled||s.control.reviewedChanges!==0||s.pending!==null||s.history.length||canonical(s.current.data)!==canonical(base.data))throw Error('Invalid baseline state');
 await fs.mkdir(out,{mode:0o700});
 await fs.writeFile(path.join(out,'rocket-baseline-rev1.json'),raw,{mode:0o600,flag:'wx'});
 console.log(JSON.stringify({baseline:'approved-paused',revision:1,sourceHash:approvedHash,stateSha256:createHash('sha256').update(raw).digest('hex'),bytes:raw.length,method:s.sourceVerification.method,reviewedChanges:0}));
}finally{await fs.rm(parent,{recursive:true,force:true})}
