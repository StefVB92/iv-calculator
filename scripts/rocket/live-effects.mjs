import {createHash} from 'node:crypto';
import {SOURCE} from './engine.mjs';
import {verifySource} from './source-verification.mjs';
async function bounded(url,max,redirect='error',headers={Accept:'application/json'}){
 const r=await fetch(url,{redirect,cache:'no-store',signal:AbortSignal.timeout(20000),headers});
 if(!r.ok)throw Object.assign(Error('HTTP failure'),{httpStatus:r.status});
 if(!r.body||Number(r.headers.get('content-length'))>max)throw Error('Invalid response');
 const chunks=[];let size=0;
 for await(const b of r.body){size+=b.length;if(size>max)throw Error('Response too large');chunks.push(b)}
 const bytes=Buffer.concat(chunks);return {bytes,size,text:new TextDecoder('utf-8',{fatal:true}).decode(bytes)};
}
export function liveEffects(now=new Date().toISOString()){
 const read=async(name,max)=>{if(!['manifest.json','rocket_lineups.json'].includes(name))throw Error('Unexpected source');return bounded(new URL(name,SOURCE),max)};
 const upstream=async(url,max)=>{const u=new URL(url);if(u.origin!=='https://api.github.com'||!u.pathname.startsWith('/repos/pokelitee/leak-duck/actions/'))throw Error('Unexpected proof source');return (await bounded(u,max,'follow',{Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'})).text};
 const referenceSnapshot=async()=>{
  const head=JSON.parse((await bounded('https://api.github.com/repos/pvpoke/pvpoke/commits/master',2_000_000,'error',{Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'})).text);
  const commit=head.sha;if(typeof commit!=='string'||!/^[a-f0-9]{40}$/.test(commit))throw Error('Invalid PvPoke commit');
  const root='https://raw.githubusercontent.com/pvpoke/pvpoke/'+commit+'/';
  const [gm,js]=await Promise.all([bounded(root+'src/data/gamemaster.min.json',20_000_000),bounded(root+'src/js/pokemon/Pokemon.js',2_000_000)]);
  return {commit,gameMaster:gm.text,pokemonJS:js.text};
 };
 return {now,read,referenceSnapshot,digest:b=>createHash('sha256').update(b.bytes).digest('hex'),verify:clock=>verifySource(upstream,clock)};
}
