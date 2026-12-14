// Independent Rocket publisher reference. No dependency on IV publications.
import {createHash} from 'node:crypto';
import {formIndex} from './core.mjs';
const fail=m=>{throw Error(m)};
const timestamp=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(s)&&Number.isFinite(Date.parse(s.replace(' ','T')+'Z'));
const label=s=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=160&&!/[\x00-\x1f\x7f]/.test(s);
const positive=n=>Number.isSafeInteger(n)&&n>0;
const sha=s=>typeof s==='string'&&/^[a-f0-9]{40}$/.test(s);
const blob=text=>{const b=Buffer.from(text);return createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex')};
const cosmetic=new Set(['pikachu_5th_anniversary','pikachu_flying','pikachu_horizons','pikachu_kariyushi','pikachu_libre','pikachu_pop_star','pikachu_rock_star','pikachu_shaymin']);
export function validateReference(ref){
 const d=ref?.data,s=d?.source;
 if(!s||s.url!=='https://github.com/pvpoke/pvpoke'||!timestamp(s.timestamp)||!sha(s.gameMasterBlob)||!sha(s.cpmsBlob)||typeof s.license!=='string'||!s.license.includes('MIT License')||(s.commit!==undefined&&!sha(s.commit)))fail('Invalid reference provenance');
 if(!Array.isArray(d.cpms)||d.cpms.length!==25||d.cpms.some((v,i)=>!Number.isFinite(v)||v<=0||v>=1||i>0&&v<=d.cpms[i-1]))fail('Invalid CP reference');
 if(!Array.isArray(d.groups)||!d.groups.length||d.groups.length>4800)fail('Invalid reference coverage');
 const dex=new Set();
 for(const g of d.groups){
  if(!positive(g.dex)||g.dex>10000||dex.has(g.dex)||!label(g.name)||!Array.isArray(g.forms)||!g.forms.length||g.forms.length>100)fail('Invalid reference group');
  dex.add(g.dex);
  for(const f of g.forms)if(!/^[a-z0-9][a-z0-9_-]{0,159}$/.test(f.id)||!label(f.name)||!Array.isArray(f.stats)||f.stats.length!==3||!f.stats.every(v=>positive(v)&&v<=1000)||!Array.isArray(f.types)||new Set(f.types).size!==f.types.length)fail('Invalid reference form');
 }
 formIndex(ref);return ref;
}
export function updateReference(old,{commit,gameMaster,pokemonJS}){
 validateReference(old);
 if(!sha(commit)||typeof gameMaster!=='string'||typeof pokemonJS!=='string'||gameMaster.length>20_000_000||pokemonJS.length>2_000_000)fail('Invalid reference snapshot');
 const gm=JSON.parse(gameMaster);
 if(!timestamp(gm.timestamp)||gm.timestamp<old.data.source.timestamp||!Array.isArray(gm.pokemon)||!Array.isArray(gm.shadowPokemon)||gm.shadowPokemon.some(x=>typeof x!=='string'))fail('Invalid or regressed snapshot');
 const cpms=JSON.parse(pokemonJS.match(/var cpms\s*=\s*(\[[\s\S]*?\]);/)?.[1]||'null')?.slice(0,25);
 const prev=new Map(old.data.groups.map(g=>[g.dex,g])),groups=new Map(),shadow=new Set(gm.shadowPokemon),seen=new Set();
 for(const p of gm.pokemon){
  if(p?.released!==true||p.tags?.includes('mega')||p.tags?.includes('shadow')||cosmetic.has(p.speciesId))continue;
  if(seen.has(p.speciesId)||!Array.isArray(p.types)||!p.baseStats)fail('Invalid upstream form');
  seen.add(p.speciesId);
  const f={id:p.speciesId,name:p.speciesName,types:p.types.filter(t=>t!=='none'),stats:[p.baseStats.atk,p.baseStats.def,p.baseStats.hp],shadow:shadow.has(p.speciesId)};
  if(!groups.has(p.dex))groups.set(p.dex,{dex:p.dex,name:prev.get(p.dex)?.name||p.speciesName.split(' (')[0],forms:[]});
  groups.get(p.dex).forms.push(f);
 }
 for(const g of old.data.groups)for(const f of g.forms)if(!seen.has(f.id))fail('Existing reference form disappeared');
 const by=(a,b)=>a<b?-1:a>b?1:0;
 const list=[...groups.values()].sort((a,b)=>a.dex-b.dex);
 for(const g of list){const order=new Map((prev.get(g.dex)?.forms||[]).map((f,i)=>[f.id,i]));g.forms.sort((a,b)=>(order.get(a.id)??1e6)-(order.get(b.id)??1e6)||by(a.id,b.id))}
 const equal=JSON.stringify(list)===JSON.stringify(old.data.groups)&&JSON.stringify(cpms)===JSON.stringify(old.data.cpms);
 if(!equal&&old.version===Number.MAX_SAFE_INTEGER)fail('Reference revision overflow');
 return validateReference({schema:1,version:old.version+(equal?0:1),simulated:false,data:{source:{...old.data.source,timestamp:gm.timestamp,gameMasterBlob:blob(gameMaster),cpmsBlob:blob(pokemonJS),commit},cpms,groups:list}});
}
