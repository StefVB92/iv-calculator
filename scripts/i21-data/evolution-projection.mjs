// I21 C2, review-only. Exact linked forms, explicit exceptions and conditions.
// No app, database, network or maintenance side-effects.
import {projectSource} from './source-projection.mjs';

const need=(ok,msg)=>{if(!ok)throw Error(msg)};
const key=(from,to)=>from+'>'+to;
const roots='https://bulbapedia.bulbagarden.net/wiki/';
const family=roots+'Evolution_family_(GO)';
const go='https://pokemongo.com/';
const evidence={
  rockruff:go+'news/lustrous-odyssey-2024',
  maushold:roots+'Maushold_(GO)',
  toxtricity:roots+'Toxtricity_(GO)',
  tyrogue:roots+'Tyrogue_(GO)',
  gender:'https://pokemongohub.net/post/guide/go-hub-guide-to-special-evolutions/',
  meowstic:roots+'Meowstic_(GO)',
  oinkologne:roots+'Lechonk_(GO)',
  wurmple:roots+'Wurmple_(GO)',
  goodra:go+'gowildarea/sendai/gameplay',
  sliggoo:go+'news/communityday-june-2024-goomy',
  corsola:roots+'Cursola_(GO)',
  kleavor:roots+'Kleavor_(GO)',
  wyrdeer:roots+'Wyrdeer_(GO)',
  alola:go+'gotour/global?hl=en',
  regional:'https://www.dexerto.com/pokemon/pokemon-go-special-evolution-method-guide-2906106/',
  spewpa:go+'news/vivillon-launch-postcard-feature',
  cosmoem:go+'news/astraleclipse',
  cosmog:go+'news/solstice-horizons',
  cosmogEvolution:roots+'Cosmog_(GO)',
  family,
  applin:go+'news/harvest-festival-2025',
  poltchageist:go+'news/halloween-part-1-2025',
  swalot:roots+'Swalot_(GO)',
  mime:roots+'Mr._Mime_(GO)',
  basculin:roots+'Basculin_(GO)',
  farigiraf:roots+'Farigiraf_(GO)',
  duraludon:roots+'Duraludon_(GO)'
};
const addedPairs=[
 ['rattata','raticate','family'],['rattata_shadow','raticate_shadow','family'],
 ['burmy_plant','mothim','gender'],['burmy_sandy','mothim','gender'],
 ['shellos','gastrodon','family'],['darumaka_galarian','darmanitan_galarian_standard','family'],
 ['zorua_hisuian','zoroark_hisuian','family'],['rolycoly','carkol','family'],['carkol','coalossal','family'],
 ['espurr','meowstic_female','meowstic'],['lechonk','oinkologne_female','oinkologne'],
 ['sliggoo_hisuian','goodra_hisuian','goodra'],['corsola_galarian','cursola','corsola'],
 ['rockruff_dusk_eligible','lycanroc_dusk','rockruff'],
 ['tandemaus','maushold_family_of_three','maushold'],['tandemaus','maushold_family_of_four','maushold'],
 ['toxel','toxtricity_amped','toxtricity'],['toxel','toxtricity_low_key','toxtricity'],
 ['scatterbug','spewpa','spewpa'],['spewpa','vivillon','spewpa'],
 ['poltchageist','sinistcha','poltchageist'],
 ['cosmog','cosmoem','cosmogEvolution'],['cosmoem','solgaleo','cosmoem'],['cosmoem','lunala','cosmoem']
];
const omitted=new Map([
 [key('scyther','kleavor'),'kleavor'],[key('scyther_shadow','kleavor_shadow'),'kleavor'],
 [key('stantler','wyrdeer'),'wyrdeer'],[key('stantler_shadow','wyrdeer_shadow'),'wyrdeer'],
 [key('cubone','marowak_alolan'),'alola'],[key('cubone_shadow','marowak_alolan_shadow'),'alola'],
 [key('sliggoo_hisuian','goodra'),'goodra'],
 [key('tandemaus','maushold'),'maushold'],
 [key('rockruff','lycranroc_dusk'),'rockruff'],
 [key('rockruff','lycanroc_dusk'),'rockruff'],
 [key('toxel','toxtricity'),'toxtricity'],
 [key('sinistcha','poltchageist'),'poltchageist']
]);
// Alias IDs are I21 view identities; canonical legacy ID remains the exact
// IV/stat key, not another database entry or independent PvPoke rank.
const aliases=[
 ['rockruff_dusk_eligible','rockruff','Rockruff (Dusk-eligible)',null,'rockruff'],
 ['maushold_family_of_three','maushold','Maushold (Family of Three)','maushold_family_of_three','maushold'],
 ['maushold_family_of_four','maushold','Maushold (Family of Four)','maushold_family_of_four','maushold'],
 ['toxtricity_amped','toxtricity','Toxtricity (Amped)','toxtricity_amped','toxtricity'],
 ['toxtricity_low_key','toxtricity','Toxtricity (Low Key)','toxtricity_low_key','toxtricity']
];
// Actual releases absent from Rev5 because PvPoke marks them false.
// Numeric evidence checked independently. C3 must admit via existing DB
// maintenance/validation and generate legacy Rank 1 index before use.
const extra=[
 ['spewpa',665,[48,89,128],['bug'],'spewpa',roots+'Spewpa_(GO)'],
 ['cosmog',789,[54,57,125],['psychic'],'cosmog',roots+'Cosmog_(GO)'],
 ['cosmoem',790,[54,242,125],['psychic'],'cosmoem',roots+'Cosmoem_(GO)']
];
const rules=new Map();
const addRule=(from,to,kind,value,source='family')=>rules.set(key(from,to),{kind,...(value?{value}:{}),evidence:evidence[source]});
for(const [to,stat] of [['hitmonlee','attack'],['hitmonchan','defense'],['hitmontop','hp']])addRule('tyrogue',to,'highest-iv',stat,'tyrogue');
for(const [from,to,gender,source] of [
 ['kirlia','gallade','male','gender'],['snorunt','froslass','female','gender'],
 ['combee','vespiquen','female','gender'],['salandit','salazzle','female','gender'],
 ['burmy_plant','mothim','male','gender'],['burmy_sandy','mothim','male','gender'],['burmy_trash','mothim','male','gender'],
 ['burmy_plant','wormadam_plant','female','gender'],['burmy_sandy','wormadam_sandy','female','gender'],['burmy_trash','wormadam_trash','female','gender'],
 ['espurr','meowstic','male','meowstic'],['espurr','meowstic_female','female','meowstic'],
 ['lechonk','oinkologne','male','oinkologne'],['lechonk','oinkologne_female','female','oinkologne']
])addRule(from,to,'gender',gender,source);
for(const [from,targets,source] of [
 ['wurmple',['silcoon','cascoon'],'wurmple'],['clamperl',['huntail','gorebyss'],'family'],
 ['cherubi',['cherrim_overcast','cherrim_sunny'],'family'],
 ['tandemaus',['maushold_family_of_three','maushold_family_of_four'],'maushold'],
 ['toxel',['toxtricity_amped','toxtricity_low_key'],'toxtricity'],
 ['eevee',['vaporeon','jolteon','flareon'],'family']
])for(const to of targets)addRule(from,to,'random-or-special',null,source);
for(const [from,to,value,source] of [
 ['rockruff','lycanroc_midday','day','rockruff'],['rockruff','lycanroc_midnight','night','rockruff'],
 ['rockruff_dusk_eligible','lycanroc_dusk','dusk','rockruff'],
 ['cosmoem','solgaleo','day','cosmoem'],['cosmoem','lunala','night','cosmoem'],
 ['ursaring','ursaluna','full-moon','family']
])addRule(from,to,'time',value,source);
for(const [from,to,kind,source] of [
 ['eevee','espeon','buddy-and-day','family'],['eevee','umbreon','buddy-and-night','family'],
 ['eevee','leafeon','lure','family'],['eevee','glaceon','lure','family'],['eevee','sylveon','buddy','family'],
 ['sliggoo','goodra','rain-or-lure','sliggoo'],
 ['inkay','malamar','device-orientation','family'],['gimmighoul','gholdengo','coins','family'],
 ['magneton','magnezone','lure','family'],['nosepass','probopass','lure','family'],
 ['charjabug','vikavolt','lure','family'],['crabrawler','crabominable','lure','family'],
 ['sneasel_hisuian','sneasler','buddy-and-day','family'],['dipplin','hydrapple','buddy','applin'],
 ['applin','dipplin','item','applin'],['applin','flapple','item','family'],['applin','appletun','item','family']
])addRule(from,to,kind,null,source);
for(const [from,to] of [
 ['primeape','annihilape'],['bisharp','kingambit'],['pancham','pangoro'],['pawmo','pawmot'],['bramblin','brambleghast'],
 ['spritzee','aromatisse'],['swirlix','slurpuff'],['feebas','milotic'],['woobat','swoobat'],
 ['mime_jr','mr_mime'],['bonsly','sudowoodo'],['happiny','chansey'],['poipole','naganadel'],
 ['qwilfish_hisuian','overqwil'],['yamask_galarian','runerigus'],['farfetchd_galarian','sirfetchd'],
 ['charcadet','armarouge'],['charcadet','ceruledge'],['kubfu','urshifu_rapid_strike'],['kubfu','urshifu_single_strike'],
 ['slowpoke_galarian','slowbro_galarian'],['slowpoke_galarian','slowking_galarian']
])addRule(from,to,'buddy',null);
for(const [from,to] of [
 ['gloom','bellossom'],['poliwhirl','politoed'],['slowpoke','slowking'],['onix','steelix'],['scyther','scizor'],['seadra','kingdra'],['porygon','porygon2'],
 ['porygon2','porygon_z'],['togetic','togekiss'],['roselia','roserade'],['murkrow','honchkrow'],['misdreavus','mismagius'],['gligar','gliscor'],
 ['sneasel','weavile'],['rhydon','rhyperior'],['electabuzz','electivire'],['magmar','magmortar'],['tangela','tangrowth'],['lickitung','lickilicky'],
 ['piloswine','mamoswine'],['dusclops','dusknoir'],['kirlia','gallade'],['snorunt','froslass'],
 ['cottonee','whimsicott'],['petilil','lilligant'],['munna','musharna'],['minccino','cinccino'],['eelektrik','eelektross'],['pansear','simisear'],['panpour','simipour'],['pansage','simisage']
]){
 const k=key(from,to),prior=rules.get(k);
 if(prior)prior.additional='item';else addRule(from,to,'item',null);
}
for(const [from,to] of [['kadabra','alakazam'],['machoke','machamp'],['graveler','golem'],['graveler_alolan','golem_alolan'],['haunter','gengar'],['boldore','gigalith'],['gurdurr','conkeldurr'],['karrablast','escavalier'],['shelmet','accelgor'],['phantump','trevenant'],...['average','large','small','super'].map(s=>['pumpkaboo_'+s,'gourgeist_'+s])])addRule(from,to,'trade-optional',null);
// Every C1 exception is explicitly dispositioned. Unavailable or event-only
// claims are not silently promoted to ordinary evolution access.
const blocked=new Map([
 [key('girafarig','farigiraf'),['unavailable-in-approved-source','farigiraf']],
 [key('girafarig_shadow','farigiraf_shadow'),['unavailable-in-approved-source','farigiraf']],
 [key('basculin','basculegion_female'),['unavailable-in-approved-source','basculin']],
 [key('basculin','basculegion_male'),['unavailable-in-approved-source','basculin']],
 [key('duraludon','archaludon'),['unavailable-in-approved-source','duraludon']],
 [key('rattata_alolan','raticate'),['wrong-form','family']],
 [key('rattata_alolan_shadow','raticate_shadow'),['wrong-form','family']],
 [key('pikachu','raichu_alolan'),['not-ordinary-route','alola']],
 [key('exeggcute','exeggutor_alolan'),['not-ordinary-route','alola']],
 [key('exeggcute_shadow','exeggutor_alolan_shadow'),['not-ordinary-route','alola']],
 [key('koffing','weezing_galarian'),['not-ordinary-route','regional']],
 [key('koffing_shadow','weezing_galarian_shadow'),['not-ordinary-route','regional']],
 [key('mime_jr','mr_mime_galarian'),['not-ordinary-route','mime']],
 [key('quilava','typhlosion_hisuian'),['not-confirmed-ordinary-route','regional']],
 [key('dewott','samurott_hisuian'),['not-confirmed-ordinary-route','regional']],
 [key('petilil','lilligant_hisuian'),['not-confirmed-ordinary-route','regional']],
 [key('rufflet','braviary_hisuian'),['not-confirmed-ordinary-route','regional']],
 [key('bergmite','avalugg_hisuian'),['not-confirmed-ordinary-route','regional']],
 [key('dartrix','decidueye_hisuian'),['not-confirmed-ordinary-route','regional']],
 [key('gulpin','swalotm'),['duplicate-canonical-form','swalot']],
 [key('darumaka','darmanitan_galarian_standard'),['wrong-form','family']],
 [key('zorua','zoroark_hisuian'),['wrong-form','family']],
 [key('goomy','sliggoo_hisuian'),['not-confirmed-ordinary-route','goodra']],
 [key('sliggoo','goodra_hisuian'),['wrong-form','goodra']],
 [key('boltund','carkol'),['wrong-family','family']],
 [key('rolycoly','coalossal'),['skips-stage','family']],
 [key('corsola','cursola'),['wrong-form','corsola']]
]);
// The three independently reviewed historical releases are not announcements.
export function reviewedHistoricalIds(){return extra.map(([id])=>'form:'+id);}
export function historicalAdditions(db){
 const ext=db.data.evolutionIntelligence;
 if(!ext)return [];
 const forms=new Map(db.data.groups.flatMap(g=>g.forms.map(f=>[f.id,{...f,dex:g.dex}])));
 return extra.filter(([id,dex,stats,types,source,statEvidence])=>{
   const f=forms.get(id),r=ext.reviewedReleases.find(x=>x.id===id);
   return f&&f.dex===dex&&JSON.stringify(f.stats)===JSON.stringify(stats)&&JSON.stringify(f.types)===JSON.stringify(types)&&f.shadow===false&&JSON.stringify(r?.evidence)===JSON.stringify([evidence[source],statEvidence]);
 }).map(([id])=>'form:'+id);
}
const normal=id=>id.replace(/_shadow$/,'');
const asc=(a,b)=>a.localeCompare(b,'en');
export function projectEvolution(inputs){
 const intake=projectSource(inputs),db=JSON.parse(inputs.databaseBytes),gm=JSON.parse(inputs.gameMasterBytes);
 const byId=new Map(gm.pokemon.map(p=>[p.speciesId,p]));
 const baseForms=new Map(db.data.groups.flatMap(g=>g.forms.map(f=>[f.id,{...f,dex:g.dex}])));
 const available=new Set(intake.identities);
 const variantRows=aliases.map(([id,baseId,name,upstreamId,source])=>{
   need(available.has(baseId)&&!available.has(id),'Variant baseline conflict '+id);
   if(upstreamId){
      const p=byId.get(upstreamId),base=baseForms.get(baseId);
      need(p&&p.dex===base.dex&&JSON.stringify(base.stats)===JSON.stringify([p.baseStats.atk,p.baseStats.def,p.baseStats.hp])&&JSON.stringify([...base.types].sort())===JSON.stringify(p.types.filter(t=>t!=='none').sort()),'Variant stats/types differ '+id);
      // Exact score is never invented. Maushold generic source has identical
      // moves; Toxtricity variant-specific rows omit Swift, so only shared IV
      // stats are admitted until the ranking/move discrepancy is resolved.
      if(baseId==='maushold'){
        const canonical=byId.get(baseId);
        need(['fastMoves','chargedMoves'].every(k=>JSON.stringify([...canonical[k]].sort())===JSON.stringify([...p[k]].sort())),'Variant moves differ '+id);
      }
   }
   available.add(id);
   return {id,ivId:baseId,name,rankSource:baseId==='toxtricity'?null:baseId,evidence:evidence[source]};
 });
 const missingForms=extra.map(([id,dex,stats,types,source,statEvidence])=>{
   const p=byId.get(id);
   need(p&&p.dex===dex&&JSON.stringify(stats)===JSON.stringify([p.baseStats.atk,p.baseStats.def,p.baseStats.hp])&&JSON.stringify(types)===JSON.stringify(p.types.filter(t=>t!=='none')),'Missing form evidence changed '+id);
   const prior=baseForms.get(id);
   need(!prior||(prior.dex===dex&&JSON.stringify(prior.stats)===JSON.stringify(stats)&&JSON.stringify(prior.types)===JSON.stringify(types)&&prior.shadow===false),'Reviewed historical form changed '+id);
   available.add(id);
   return {id,dex,name:p.speciesName,stats,types,shadow:false,rankSource:null,evidence:[evidence[source],statEvidence]};
 });
 const edges=new Map();
 const push=(from,to,source)=>{
   need(available.has(from)&&available.has(to)&&from!==to&&from.endsWith('_shadow')===to.endsWith('_shadow'),'Invalid evolution '+key(from,to));
   const rule=rules.get(key(normal(from),normal(to)));
   edges.set(key(from,to),{from,to,...(rule?{condition:rule}:{}),...(source?{evidence:evidence[source]}:{})});
 };
 for(const {from,to} of intake.review.consistent)if(!omitted.has(key(from,to))&&!blocked.has(key(from,to)))push(from,to);
 for(const [from,to,source] of addedPairs)push(from,to,source);
 // Reject cycles rather than create a recursively expanding graph.
 const next=new Map();for(const e of edges.values())(next.get(e.from)??(next.set(e.from,[]),next.get(e.from))).push(e.to);
 const done=new Set(),active=new Set();
 function visit(id){if(done.has(id))return;need(!active.has(id),'Evolution cycle '+id);active.add(id);for(const to of next.get(id)??[])visit(to);active.delete(id);done.add(id)}
 for(const id of available)visit(id);
 const audit=intake.review.exceptions.map(e=>{
   const k=key(e.from,e.to);
   if(edges.has(k))return {...e,result:e.issues.includes('duplicate')?'deduplicated':'admitted'};
   if(omitted.has(k))return {...e,result:'replaced-or-blocked',evidence:evidence[omitted.get(k)]};
   if(e.issues.includes('duplicate'))return {...e,result:'deduplicated'};
   if(e.to.endsWith('_shadow')&&!e.from.endsWith('_shadow'))return {...e,result:'blocked-shadow-crossing'};
   const disposition=blocked.get(k);
   need(disposition,'Unreviewed source exception: '+k);
   return {...e,result:disposition[0],evidence:evidence[disposition[1]]};
 });
 return {schema:1,source:intake.source,ranking:intake.ranking,identities:[...available].sort(asc),variants:variantRows,missingForms,
   edges:[...edges.values()].sort((a,b)=>asc(key(a.from,a.to),key(b.from,b.to))),audit};
}
