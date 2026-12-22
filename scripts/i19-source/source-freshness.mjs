// D9.1 public metadata-only freshness diagnostic. No blob retrieval for newly
// observed content, no trust admission, writes, credentials or automatic repin.
import {createHash} from 'node:crypto';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
const execFileAsync=promisify(execFile);
const API='https://api.github.com/repos/pvpoke/pvpoke';
const REF='refs/heads/master';
const ORIGIN='https://github.com/pvpoke/pvpoke.git';
const oid=x=>typeof x==='string'&&/^[a-f0-9]{40}$/.test(x);
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const pin='175bbf4794ca925842c0f65d02f71ffd24e22a1d';
const pinnedTree='299ea5400c1daa03f3bd9c0f89acea1a037f12cd';
const targets=Object.freeze({
  'src/data/gamemaster.min.json':'44ac91a859bf300cbabef8d23b71058adca07ffb',
  'src/js/pokemon/Pokemon.js':'2935ecf78fece4e088c1717d730afd2d66145b3c',
  'LICENSE':'19295f2ae4280e78e4ac77cd70cbcb6089dd3f6e'
});
const maxBytes=4_000_000;
export const MAX_AGE=15*60*1000;
const HTTP_AGE=120_000;
const need=(x,m)=>{if(!x)throw Error(m)};
const flags=()=>({mode:'review-only',status:'hold',productionWrite:false,admittedEvidence:false,sourceRightsVerified:false,independentLineageVerified:false,automaticRepin:false});
const safeReason=x=>typeof x==='string'?x.replace(/[\x00-\x1f\x7f]/g,' ').slice(0,240):'Metadata retrieval failed';
const trustedPath=p=>p===''||p==='/git/ref/heads/master'||/^\/git\/commits\/[a-f0-9]{40}$/.test(p)||/^\/git\/trees\/[a-f0-9]{40}\?recursive=1$/.test(p)||new RegExp('^/compare/'+pin+'\\.\\.\\.[a-f0-9]{40}\\?per_page=1$').test(p);

export function receiptFresh(receipt,now){
  const n=Date.parse(receipt?.checkedAt),d=Date.parse(receipt?.responseDate);
  return Number.isFinite(now)&&Number.isFinite(n)&&Number.isFinite(d)&&n<=now&&now-n<=MAX_AGE&&Math.abs(n-d)<=HTTP_AGE&&(receipt.ageSeconds===null||Number.isSafeInteger(receipt.ageSeconds)&&receipt.ageSeconds>=0&&receipt.ageSeconds*1000<=HTTP_AGE)&&hex(receipt.sha256);
}
export async function getPublic(path,{transport=fetch,clock=Date.now}={}){
  need(trustedPath(path),'Unexpected metadata endpoint');
  const url=API+path;
  const r=await transport(url,{method:'GET',redirect:'error',signal:AbortSignal.timeout(15000),headers:{
    Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28','User-Agent':'IV-Calculator isolated read-only check','Cache-Control':'no-cache, max-age=0',Pragma:'no-cache'
  }});
  need(r.status===200&&r.url===url&&r.redirected===false,'Unexpected GitHub HTTP response');
  need(/^application\/(?:vnd\.github\+)?json(?:;|$)/i.test(r.headers.get('content-type')??''),'Unexpected GitHub content type');
  const declared=r.headers.get('content-length');
  need(declared===null||/^\d+$/.test(declared)&&Number(declared)<=maxBytes,'Metadata response too large');
  const reader=r.body?.getReader();
  need(reader,'Missing GitHub response body');
  const chunks=[];let size=0;
  try{
    while(true){
      const part=await reader.read();if(part.done)break;
      size+=part.value.byteLength;need(size<=maxBytes,'Metadata response too large');chunks.push(Buffer.from(part.value));
    }
  }catch(e){try{await reader.cancel();}catch{}throw e;}finally{reader.releaseLock();}
  const raw=Buffer.concat(chunks),value=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw));
  const date=r.headers.get('date'),age=r.headers.get('age');
  const receipt={path,checkedAt:new Date(clock()).toISOString(),responseDate:date,ageSeconds:age===null?null:/^\d+$/.test(age)?Number(age):-1,sha256:createHash('sha256').update(raw).digest('hex')};
  need(receiptFresh(receipt,clock()),'Stale or invalid HTTP metadata receipt');
  return {value,receipt};
}
export function parseGitRef(stdout){
  need(typeof stdout==='string','Invalid Git reference response');
  const m=stdout.match(/^([a-f0-9]{40})\trefs\/heads\/master\r?\n$/);
  need(m,'Missing or ambiguous Git reference');return m[1];
}
function gitEnv(){
  const env={};
  for(const name of ['PATH','SystemRoot','WINDIR','TEMP','TMP','TMPDIR','LANG','LC_ALL'])if(typeof process.env[name]==='string')env[name]=process.env[name];
  return {...env,GIT_TERMINAL_PROMPT:'0',GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:'/dev/null',GIT_NO_REPLACE_OBJECTS:'1'};
}
export async function gitRef({clock=Date.now,runner=execFileAsync}={}){
  let r;
  try{
    r=await runner('git',['-c','credential.helper=','-c','http.followRedirects=false','ls-remote','--exit-code',ORIGIN,REF],{shell:false,env:gitEnv(),timeout:20000,maxBuffer:16384,encoding:'utf8',killSignal:'SIGKILL'});
  }catch{throw Error('Git HTTPS reference read failed');}
  return {head:parseGitRef(r.stdout),checkedAt:new Date(clock()).toISOString()};
}
function checkedRef(value){
  need(value?.ref===REF&&value?.url===API+'/git/refs/heads/master'&&value?.object?.type==='commit'&&oid(value.object.sha)&&value.object.url===API+'/git/commits/'+value.object.sha,'Wrong or malformed API reference');
  return value.object.sha;
}
function checkedRepo(value){
  need(value?.id===165881200&&value?.owner?.id===46719444&&value?.owner?.login==='pvpoke'&&value?.full_name==='pvpoke/pvpoke'&&value?.default_branch==='master'&&value?.private===false&&value?.archived===false&&value?.disabled===false&&value?.html_url==='https://github.com/pvpoke/pvpoke','Upstream repository identity changed');
  need(value?.license?.spdx_id==='MIT','Upstream license metadata changed');
}
function selectedTree(value,tree){
  need(value?.sha===tree&&value?.url===API+'/git/trees/'+tree&&value?.truncated===false&&Array.isArray(value.tree)&&value.tree.length<=100000,'Unexpected or truncated source tree');
  const result={};
  for(const [path,reviewedBlob] of Object.entries(targets)){
    const entries=value.tree.filter(x=>x?.path===path);
    need(entries.length===1,'Missing or duplicate relevant Git tree path');
    const e=entries[0];
    need(e.type==='blob'&&e.mode==='100644'&&oid(e.sha)&&Number.isSafeInteger(e.size)&&e.size>0&&e.size<=maxBytes&&e.url===API+'/git/blobs/'+e.sha,'Unexpected relevant Git tree object');
    result[path]={reviewedBlob,observedBlob:e.sha,size:e.size};
  }
  return result;
}
function ancestry(value){
  need(value?.status==='ahead'&&value?.base_commit?.sha===pin&&value?.merge_base_commit?.sha===pin&&Number.isSafeInteger(value.ahead_by)&&value.ahead_by>0&&value.behind_by===0,'New head does not establish forward continuity');
  return 'forward';
}

export async function probeMetadata({get=getPublic,readGit=gitRef,clock=Date.now}={}){
  const started=clock(),receipts=[];
  let observed=null,tree=null,files=null,continuity=null,signed=null,gitObservation=null;
  try{
    const read=async path=>{
      const r=await get(path,{clock});
      need(r?.receipt?.path===path&&receiptFresh(r.receipt,clock()),'Invalid metadata receipt');
      receipts.push(r.receipt);return r.value;
    };
    checkedRepo(await read(''));
    observed=checkedRef(await read('/git/ref/heads/master'));
    const c=await read('/git/commits/'+observed);
    need(c?.sha===observed&&c?.url===API+'/git/commits/'+observed&&oid(c?.tree?.sha)&&c.tree.url===API+'/git/trees/'+c.tree.sha&&typeof c?.verification?.verified==='boolean','Unexpected commit metadata');
    tree=c.tree.sha;signed=c.verification.verified;
    need(observed!==pin||tree===pinnedTree,'Reviewed commit tree identity changed');
    files=selectedTree(await read('/git/trees/'+tree+'?recursive=1'),tree);
    need(observed!==pin||Object.values(files).every(x=>x.reviewedBlob===x.observedBlob),'Reviewed commit blob identity changed');
    continuity=observed===pin?'same-commit':ancestry(await read('/compare/'+pin+'...'+observed+'?per_page=1'));
    // Two transport paths to the SAME provider are a consistency check, not
    // independent origin corroboration or proof of cache invalidation.
    gitObservation=await readGit({clock});
    const gitTime=Date.parse(gitObservation?.checkedAt);
    need(gitObservation?.head===observed&&Number.isFinite(gitTime)&&gitTime>=started&&gitTime<=clock()&&clock()-gitTime<=MAX_AGE,'Git/API head disagreement or invalid receipt');
    const end=checkedRef(await read('/git/ref/heads/master'));
    need(end===observed,'Upstream ref changed during check');
    const now=clock();
    need(Number.isFinite(started)&&now>=started&&now-started<=MAX_AGE&&receipts.every(r=>receiptFresh(r,now)),'Metadata diagnostic expired');
    const differences=Object.entries(files).filter(([,x])=>x.reviewedBlob!==x.observedBlob).map(([path,x])=>({path,old:x.reviewedBlob,observed:x.observedBlob,size:x.size}));
    const state=differences.length?'new-source-content-review':'same-reviewed-bytes';
    return {...flags(),metadataComplete:true,state,repository:'pvpoke/pvpoke',reviewedHead:pin,observedHead:observed,tree,continuity,githubSignatureVerified:signed,files,differences,gitObservation,receipts,startedAt:new Date(started).toISOString(),checkedAt:new Date(now).toISOString()};
  }catch(e){
    return {...flags(),metadataComplete:false,state:'source-error',repository:'pvpoke/pvpoke',reviewedHead:pin,observedHead:observed,tree,continuity,githubSignatureVerified:signed,files,gitObservation,receipts,reason:safeReason(e.message)};
  }
}
