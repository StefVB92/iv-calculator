// I21 C3 isolated initial schema-1 extension. Reuse existing IV generator
// and availability validator. No state key, mutation, manifest or activation.
import {gitBlob,validateStrict,independentRank1} from '../iv-maintenance/core.mjs';
import {validateAvailabilityMetadata} from '../i19-source/announced-availability.mjs';
import {projectEvolution} from './evolution-projection.mjs';
import {validateEvolutionIntelligence} from './contract.mjs';

const need=(ok,msg)=>{if(!ok)throw Error(msg)};
const bytes=x=>Buffer.from(JSON.stringify(x));
export function assembleDatabase(inputs,{now=Date.now()}={}){
 const old=validateStrict(JSON.parse(inputs.databaseBytes));
 const availability=validateAvailabilityMetadata(inputs.availabilityBytes,inputs.databaseBytes,now);
 need(old.data.evolutionIntelligence===undefined,'Initial I21 extension already present');
 const projection=projectEvolution(inputs);
 const db=JSON.parse(JSON.stringify(old));
 for(const f of projection.missingForms){
   need(!db.data.groups.some(g=>g.dex===f.dex||g.forms.some(x=>x.id===f.id)),'New form overlaps legacy data');
   db.data.groups.push({dex:f.dex,name:f.name,forms:[{id:f.id,name:f.name,stats:f.stats,types:f.types,shadow:f.shadow}]});
   // The existing IV engine is loaded by the current maintenance module.
   // Preserve all existing index entries; compute only the three added forms.
   for(const cap of [500,1500,2500]){
      const keys=globalThis.IVPvP.rank(f.stats,db.data.cpms,cap).filter(row=>row.rank===1).map(row=>row.id).sort((a,b)=>a-b);
      const independent=independentRank1(f.stats,db.data.cpms,cap);
      need(JSON.stringify(keys)===JSON.stringify(independent)&&keys.length>0,'Rank 1 mismatch '+f.id+' '+cap);
      for(const k of keys)(db.data.rank1[cap][k]??=[]).push(f.id);
   }
 }
 db.data.groups.sort((a,b)=>a.dex-b.dex);
 db.data.evolutionIntelligence={
   schema:1,source:projection.source,identities:projection.identities,
   variants:projection.variants,reviewedReleases:projection.missingForms.map(f=>({id:f.id,evidence:f.evidence})),
   ranking:projection.ranking,edges:projection.edges
 };
 db.version=old.version+1;
 validateStrict(db,old);
 const databaseBytes=bytes(db);
 // Preserve all existing availability evidence, change only its binding to
 // the exact expanded payload. The three historical releases are not new
 // announcements; their evidence lives in reviewedReleases, above.
 const nextAvailabilityBytes=bytes({...availability,version:db.version,databaseBlob:gitBlob(databaseBytes)});
 const nextAvailability=validateAvailabilityMetadata(nextAvailabilityBytes,databaseBytes,now);
 validateEvolutionIntelligence(db,nextAvailability);
 return {database:db,databaseBytes,availability:nextAvailability,availabilityBytes:nextAvailabilityBytes,projection};
}
