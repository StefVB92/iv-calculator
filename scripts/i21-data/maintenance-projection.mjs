// I21 shares the I19 source, numeric generator and availability transaction.
// Only semantic content (not a source timestamp/hash alone) creates a revision.
import {projectEvolution,reviewedHistoricalIds,historicalAdditions} from './evolution-projection.mjs';
import {validateEvolutionIntelligence} from './contract.mjs';
import {gitBlob} from '../iv-maintenance/core.mjs';
export const historicalIds=reviewedHistoricalIds();
export function evolutionContent(db){
 const ext=db.data.evolutionIntelligence;
 if(!ext)return null;
 const {source,...content}=ext;
 return content;
}
export function attachEvolution(old,numeric,snapshot,availability){
 if(!snapshot.rankings||!snapshot.license)throw Error('Missing pinned I21 sources');
 const next=structuredClone(numeric);
 // Use the newly generated exact IV rows, with inherited availability facts.
 const databaseBytes=Buffer.from(JSON.stringify(next));
 const metadata={...availability,version:next.version,databaseBlob:gitBlob(databaseBytes)};
 const availabilityBytes=Buffer.from(JSON.stringify(metadata));
 const projection=projectEvolution({databaseBytes,availabilityBytes,gameMasterBytes:snapshot.gm,licenseBytes:snapshot.license,
 rankingBytes:Object.fromEntries(Object.entries(snapshot.rankings).map(([cap,r])=>[cap,r.bytes])),
 pins:{commit:snapshot.commit,database:gitBlob(databaseBytes),availability:gitBlob(availabilityBytes),gameMaster:snapshot.gameMasterBlob,license:snapshot.licenseBlob,
 rankings:Object.fromEntries(Object.entries(snapshot.rankings).map(([cap,r])=>[cap,r.blob]))}});
 next.data.evolutionIntelligence={schema:1,source:projection.source,identities:projection.identities,variants:projection.variants,
 reviewedReleases:projection.missingForms.map(f=>({id:f.id,evidence:f.evidence})),ranking:projection.ranking,edges:projection.edges};
 const ext=validateEvolutionIntelligence(next,metadata),prior=old.data.evolutionIntelligence;
 if(historicalAdditions(next).length!==historicalIds.length)throw Error('Historical release review mismatch');
 if(prior){
   if(prior.identities.some(id=>!ext.identities.includes(id)))throw Error('I21 identity disappearance requires review');
   const edges=new Set(ext.edges.map(e=>e.from+'>'+e.to));
   if(prior.edges.some(e=>!edges.has(e.from+'>'+e.to)))throw Error('I21 evolution removal requires review');
   for(const cap of Object.keys(prior.ranking))if(ext.ranking[cap].length<prior.ranking[cap].length*.95)throw Error('I21 ranking coverage regressed: '+cap);
 }else{
   // C1/C2 reviewed format coverage, reject incomplete initial downloads.
   const minimum={500:528,1500:1157,2500:853,10000:410};
   for(const cap of Object.keys(minimum))if(ext.ranking[cap].length<minimum[cap]*.95)throw Error('I21 ranking coverage incomplete: '+cap);
 }
 return next;
}
