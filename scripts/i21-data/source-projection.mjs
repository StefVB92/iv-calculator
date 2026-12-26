// I21 C1: review-only source projection. No network, writes or activation.
// The caller owns pinned checkout/rights verification and publication.
import {createHash} from 'node:crypto';

export const FORMATS=Object.freeze({
  500:'src/data/rankings/little/overall/rankings-500.json',
  1500:'src/data/rankings/all/overall/rankings-1500.json',
  2500:'src/data/rankings/all/overall/rankings-2500.json',
  10000:'src/data/rankings/all/overall/rankings-10000.json'
});
const need=(ok,message)=>{if(!ok)throw Error(message)};
const oid=id=>typeof id==='string'&&/^[a-f0-9]{40}$/.test(id);
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const blob=raw=>createHash('sha1').update('blob '+raw.length+'\0').update(raw).digest('hex');
const checked=(raw,expected,label)=>{
  need(Buffer.isBuffer(raw)&&oid(expected)&&blob(raw)===expected,'Unverified '+label);
  return JSON.parse(raw.toString('utf8'));
};
const baseId=id=>id.endsWith('_shadow')?id.slice(0,-7):id;

export function projectSource({databaseBytes,availabilityBytes,gameMasterBytes,licenseBytes,rankingBytes,pins}){
  // Exact blob IDs are obtained from the independently pinned Git trees.
  need(oid(pins.commit)&&Buffer.isBuffer(licenseBytes)&&blob(licenseBytes)===pins.license&&licenseBytes.toString().includes('MIT License'),'Unverified source license');
  const db=checked(databaseBytes,pins.database,'IV database');
  const availability=checked(availabilityBytes,pins.availability,'availability');
  need(db.schema===1&&db.simulated===false&&availability.schema===1&&availability.version===db.version&&availability.databaseBlob===pins.database&&availability.region==='BE'&&Array.isArray(availability.entries),'Availability / IV baseline mismatch');
  const gm=checked(gameMasterBytes,pins.gameMaster,'game master');
  need(Array.isArray(gm.pokemon)&&Array.isArray(gm.shadowPokemon)&&typeof gm.timestamp==='string'&&gm.timestamp>=db.data.source.timestamp,'Invalid or stale source');
  const little=gm.cups?.find(c=>c.name==='little');
  need(little?.levelCap===50&&same(little.include,[{filterType:'evolution',values:[1]}])&&same(little.exclude,[{filterType:'id',values:['shuckle','smeargle','meltan']}]),'Little format changed: review required');
  const forms=new Map(db.data.groups.flatMap(g=>g.forms.map(f=>[f.id,{...f,dex:g.dex}])));
  const upstream=new Map(gm.pokemon.map(p=>[p.speciesId,p]));
  need(upstream.size===gm.pokemon.length,'Duplicate upstream form');
  const announced=new Set(availability.entries.filter(x=>x.status==='announced').map(x=>x.id));
  const exact=id=>{
    const f=forms.get(baseId(id)),p=upstream.get(id);
    return !!(f&&p&&p.released===true&&!p.tags?.includes('mega')&&!announced.has('form:'+f.id)&&
      (id===f.id?!p.tags?.includes('shadow'):f.shadow===true&&p.tags?.includes('shadow')&&gm.shadowPokemon.includes(f.id))&&
      f.dex===p.dex&&same(f.stats,[p.baseStats.atk,p.baseStats.def,p.baseStats.hp])&&same([...f.types].sort(),p.types.filter(t=>t!=='none').sort()));
  };
  const ranking={};
  for(const [cap,path] of Object.entries(FORMATS)){
    const rows=checked(rankingBytes[cap],pins.rankings[cap],path);
    need(Array.isArray(rows)&&rows.length>0,'Missing ranking '+cap);
    const seen=new Set();
    ranking[cap]=rows.map((r,i)=>{
      need(typeof r.speciesId==='string'&&!seen.has(r.speciesId)&&exact(r.speciesId),'Unmapped or unavailable ranking form '+cap+': '+r.speciesId);
      need(Number.isFinite(r.score)&&r.score>=0&&r.score<=100&&(i===0||rows[i-1].score>=r.score),'Invalid ranking order/score '+cap);
      seen.add(r.speciesId);
      return {id:r.speciesId,rank:i+1,score:r.score};
    });
  }
  // Forward family links are audited against the exact released target and
  // reciprocal parent. Exceptional links are intentionally NOT inferred.
  // This output is a review queue, not a released evolution graph.
  const consistent=[],review=[];
  for(const p of gm.pokemon){
    if(!exact(p.speciesId))continue;
    const seen=new Set();
    for(const to of p.family?.evolutions??[]){
      const target=upstream.get(to);
      const issues=[];
      if(seen.has(to))issues.push('duplicate');
      if(!target)issues.push('missing-source-target');
      else if(!exact(to))issues.push('unavailable-or-unmapped-target');
      if(target&&target.family?.id!==p.family.id)issues.push('family-mismatch');
      if(target&&target.family?.parent!==p.speciesId)issues.push('parent-mismatch');
      if(to===p.speciesId||to.endsWith('_shadow')!==p.speciesId.endsWith('_shadow'))issues.push('invalid-direction');
      const edge={from:p.speciesId,to};
      if(issues.length)review.push({...edge,issues});else consistent.push(edge);
      seen.add(to);
    }
  }
  // A reciprocal parent without a forward link is evidence to review, not
  // a license to invent a regional evolution route.
  for(const p of gm.pokemon){
    if(!exact(p.speciesId)||!p.family?.parent)continue;
    const parent=upstream.get(p.family.parent);
    if(!exact(p.family.parent)||!parent.family?.evolutions?.includes(p.speciesId))review.push({from:p.family.parent,to:p.speciesId,issues:['reverse-only-parent']});
  }
  return {schema:1,source:{repository:'https://github.com/pvpoke/pvpoke',commit:pins.commit,gameMaster:pins.gameMaster,license:pins.license,rankings:{...pins.rankings},timestamp:gm.timestamp},ranking,identities:gm.pokemon.filter(p=>exact(p.speciesId)).map(p=>p.speciesId),review:{consistent,exceptions:review}};
}
