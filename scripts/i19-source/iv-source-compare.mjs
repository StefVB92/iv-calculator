// D9.1 isolated diagnostic. Read only; never returns an admissible candidate.
import {readFileSync,statSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {buildDatabase} from '../update-pokemon-data.mjs';
import {diff,semantic,gitBlob,sha256,validateStrict} from '../iv-maintenance/core.mjs';
import {pinnedSource,verifyPinnedSnapshot} from '../iv-maintenance/pinned-source.mjs';

export const PIN=Object.freeze({
  repository:'https://github.com/pvpoke/pvpoke',
  commit:'175bbf4794ca925842c0f65d02f71ffd24e22a1d',
  gameMasterBlob:'44ac91a859bf300cbabef8d23b71058adca07ffb',
  cpmsBlob:'2935ecf78fece4e088c1717d730afd2d66145b3c',
  licenseBlob:'19295f2ae4280e78e4ac77cd70cbcb6089dd3f6e',
  baselineCommit:'1096d2273bc919d7d11f9025c1b4c2946e2b138d',
  baselineBlob:'5c99bbd3268ff623fd05a5d9dd5d81d9bafb6dab'
});
const need=(v,m)=>{if(!v)throw Error(m)};
const maxBytes=4_000_000;
const oid=/^[a-z0-9_]+$/;
const types=new Set('normal fire water electric grass ice fighting poison ground flying psychic bug rock ghost dragon dark steel fairy none'.split(' '));
const fixedFlags=()=>({mode:'review-only',status:'hold',productionWrite:false,admittedEvidence:false,releaseVerified:false,cpmChangeVerified:false,sourceRightsVerified:false});
const ids=db=>new Map(db.data.groups.flatMap(g=>g.forms.map(f=>['form:'+f.id,{dex:g.dex,...f}])));
const megaIds=db=>new Map(db.megaForms.map(f=>['mega:'+f.id,f]));
const readFile=path=>{
  const st=statSync(path);need(st.isFile()&&st.size>0&&st.size<=maxBytes,'Unexpected input file size');
  const bytes=readFileSync(path);need(bytes.length>0&&bytes.length<=maxBytes,'Unexpected input byte size');return bytes;
};
function checkedBaseline(raw) {
  need(Buffer.isBuffer(raw)&&gitBlob(raw)===PIN.baselineBlob,'Pinned IV Rev4 baseline mismatch');
  const base=validateStrict(JSON.parse(raw.toString('utf8')));
  need(base.version===4&&base.simulated===false,'Unexpected IV baseline');
  return base;
}
function inspectSource(gm,pokemonJS,base) {
  need(gm&&typeof gm.timestamp==='string'&&/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(gm.timestamp)&&Number.isFinite(Date.parse(gm.timestamp.replace(' ','T')+'Z'))&&new Date(gm.timestamp.replace(' ','T')+'Z').toISOString().slice(0,19)===gm.timestamp.replace(' ','T')&&gm.timestamp>=base.data.source.timestamp,'Invalid or regressed source timestamp');
  need(Array.isArray(gm.pokemon)&&gm.pokemon.length>0&&gm.pokemon.length<=10000&&Array.isArray(gm.shadowPokemon)&&gm.shadowPokemon.length<=10000,'Invalid source coverage');
  const known=new Set(),duplicates=new Set(),shadows=new Set();
  for(const p of gm.pokemon) {
    need(p&&typeof p.speciesId==='string'&&oid.test(p.speciesId)&&!known.has(p.speciesId)&&typeof p.speciesName==='string'&&p.speciesName.trim()&&p.speciesName.length<=200&&Number.isInteger(p.dex)&&p.dex>0&&typeof p.released==='boolean','Invalid or duplicate species identity');
    need(p.baseStats&&['atk','def','hp'].every(k=>Number.isSafeInteger(p.baseStats[k])&&p.baseStats[k]>0&&p.baseStats[k]<=1000),'Invalid source stats');
    need(Array.isArray(p.types)&&p.types.length>=1&&p.types.length<=2&&new Set(p.types).size===p.types.length&&p.types.every(t=>types.has(t))&&p.types.some(t=>t!=='none'),'Invalid source types');
    need(p.tags===undefined||Array.isArray(p.tags)&&p.tags.every(t=>typeof t==='string'&&t.length>0&&t.length<=100),'Invalid source tags');
    known.add(p.speciesId);
  }
  for(const id of gm.shadowPokemon) {
    need(typeof id==='string'&&oid.test(id),'Invalid Shadow identity');
    if(shadows.has(id))duplicates.add(id);shadows.add(id);
  }
  // Existing upstream duplicate/unknown Shadow IDs are visible, never silently
  // taken as confirmation of a form actually being encounterable.
  const unknown=[...shadows].filter(id=>!known.has(id)).sort();
  const matches=[...pokemonJS.matchAll(/var cpms\s*=\s*(\[[\s\S]*?\]);/g)];
  need(matches.length===1,'Missing or ambiguous CPM literal');
  const all=JSON.parse(matches[0][1]);
  need(Array.isArray(all)&&all.length>=99&&all.length<=200&&all.every((x,i)=>Number.isFinite(x)&&x>0&&x<1&&(i===0||x>all[i-1])),'Invalid CPM table');
  return {sourcePokemonRows:known.size,sourceShadowRows:gm.shadowPokemon.length,duplicateShadowIds:[...duplicates].sort(),unknownShadowIds:unknown,sourceCpmCount:all.length,appCpmCount:99,cpms:all.slice(0,99)};
}

// Pure semantic review of bytes for both synthetic tests and pinned diagnosis.
// This cannot issue an IV candidate or alter trust/authority, even on a match.
export function compareIV(raw,gm,pokemonJS) {
  const base=checkedBaseline(raw);
  const {cpms:observedCpms,...inspection}=inspectSource(gm,pokemonJS,base);
  const cpmDifferences=base.data.cpms.flatMap((v,i)=>v===observedCpms[i]?[]:[{level:1+i/2,old:v,observed:observedCpms[i]}]);
  // Avoid a full rank-index rebuild for an unadmitted CPM change. The existing
  // B10 candidate pipeline must independently validate ranks after admission.
  const projectionCPMs=cpmDifferences.length?'var cpms = '+JSON.stringify(base.data.cpms)+';':pokemonJS;
  const next=buildDatabase(base,gm,projectionCPMs,{});
  const delta={...diff(base,next),cpmChanged:cpmDifferences.length>0};
  const a=new Map([...ids(base),...megaIds(base)]),b=new Map([...ids(next),...megaIds(next)]);
  const details=[];
  for(const id of [...delta.additions,...delta.changes,...delta.removals]) {
    if(id.startsWith('shadow:'))continue;
    details.push({id,old:a.get(id)??null,observed:b.get(id)??null});
  }
  const shadowDetails=delta.shadow.map(id=>({id,old:a.get('form:'+id.slice(7))?.shadow??false,observed:b.get('form:'+id.slice(7))?.shadow??false}));
  const matches=!delta.cpmChanged&&semantic(next)===semantic(base);
  return {...fixedFlags(),comparison:matches?'matches-baseline':'differences-detected',
    baselineRevision:base.version,baselineSourceTimestamp:base.data.source.timestamp,sourceTimestamp:gm.timestamp,
    coverage:{...inspection,groups:next.data.groups.length,forms:next.data.groups.flatMap(g=>g.forms).length,megaForms:next.megaForms.length,matchingCpmCount:99-cpmDifferences.length},
    delta,details,shadowDetails,cpmDifferences,
    requiredReleaseEvidence:[...delta.additions,...delta.shadow],requiresIndependentCpmEvidence:delta.cpmChanged};
}
export function comparePinnedBytes(raw,gm,cpms,license) {
  need([gm,cpms,license].every(b=>Buffer.isBuffer(b)&&b.length>0&&b.length<=maxBytes),'Invalid source bytes');
  need(gitBlob(gm)===PIN.gameMasterBlob&&gitBlob(cpms)===PIN.cpmsBlob&&gitBlob(license)===PIN.licenseBlob,'Pinned upstream blob mismatch');
  need(license.toString('utf8').includes('MIT License'),'Missing upstream license notice');
  const report=compareIV(raw,JSON.parse(gm.toString('utf8')),cpms.toString('utf8'));
  return {...report,transport:'pinned-bytes',sourcePin:PIN,
    artifactSha256:{gameMaster:sha256(gm),cpms:sha256(cpms),license:sha256(license)}};
}
function git(dir,args) {
  const r=spawnSync('git',['-C',dir,...args],{timeout:15000,maxBuffer:maxBytes});
  need(r.status===0&&Buffer.isBuffer(r.stdout),'Pinned Git read failed');return r.stdout;
}
export function compareGit(raw,dir) {
  const origin=git(dir,['config','--get','remote.origin.url']).toString('utf8').trim();
  need(origin===PIN.repository||origin===PIN.repository+'.git','Unexpected upstream origin');
  need(git(dir,['rev-parse','HEAD']).toString().trim()===PIN.commit,'Unexpected upstream checkout head');
  const snap=pinnedSource(dir,PIN.commit,Date.now());
  need(verifyPinnedSnapshot(snap)&&snap.gameMasterBlob===PIN.gameMasterBlob&&snap.cpmsBlob===PIN.cpmsBlob,'Unverified pinned snapshot');
  const license=git(dir,['cat-file','blob',PIN.commit+':LICENSE']);
  const result=comparePinnedBytes(raw,snap.gm,snap.cpms,license);
  return {...result,transport:'pinned-git-checkout'};
}
function main() {
  try {
    const [mode,base,...args]=process.argv.slice(2);
    need((mode==='--git'&&args.length===1)||(mode==='--files'&&args.length===3),'Usage: --git baseline checkout OR --files baseline gm cpms license');
    const raw=readFile(base);
    const result=mode==='--git'?compareGit(raw,args[0]):comparePinnedBytes(raw,...args.map(readFile));
    console.log(JSON.stringify(result));
    return result.comparison==='matches-baseline'?0:2;
  }catch(e){
    console.log(JSON.stringify({...fixedFlags(),comparison:'input-hold',reason:e instanceof Error?e.message.slice(0,240):'Invalid input'}));return 2;
  }
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)process.exitCode=main();
