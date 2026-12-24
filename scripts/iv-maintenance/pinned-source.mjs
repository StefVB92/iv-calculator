// Read-only snapshot adapter. A caller must separately authenticate/authorize its source.
// This module never fetches a network resource or accesses the game servers.
import {spawnSync} from 'node:child_process';
import {gitBlob} from './core.mjs';
const GM='src/data/gamemaster.min.json', CPM='src/js/pokemon/Pokemon.js';
const verified=new WeakMap();
function git(dir,args){const r=spawnSync('git',['-C',dir,...args],{timeout:15000,maxBuffer:40_000_000});if(r.status!==0)throw Error('Pinned source Git read failed');return r.stdout}
export function pinnedSource(dir,commit,checkedAt){if(!/^[a-f0-9]{40}$/.test(commit)||!Number.isFinite(checkedAt))throw Error('Invalid source reference');if(git(dir,['rev-parse',commit+'^{commit}']).toString().trim()!==commit)throw Error('Not an exact commit');const read=p=>{const blob=git(dir,['rev-parse',commit+':'+p]).toString().trim(),bytes=git(dir,['cat-file','blob',blob]);if(gitBlob(bytes)!==blob)throw Error('Source blob mismatch');return {blob,bytes}};const a=read(GM),b=read(CPM),license=read('LICENSE');if(!license.bytes.toString().includes('MIT License'))throw Error('Missing MIT notice');const snapshot={commit,gm:a.bytes,cpms:b.bytes,gameMasterBlob:a.blob,cpmsBlob:b.blob,checkedAt};verified.set(snapshot,{commit,gameMasterBlob:a.blob,cpmsBlob:b.blob,checkedAt});return snapshot}
export function verifyPinnedSnapshot(s){const p=verified.get(s);return !!p&&p.commit===s.commit&&p.gameMasterBlob===s.gameMasterBlob&&p.cpmsBlob===s.cpmsBlob&&p.checkedAt===s.checkedAt&&gitBlob(s.gm)===p.gameMasterBlob&&gitBlob(s.cpms)===p.cpmsBlob}
