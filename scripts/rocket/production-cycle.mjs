// Reusable single-run controller. No scheduling or activation by itself.
import {createHash} from 'node:crypto';
import {canonical} from './core.mjs';
import {buildRocketCatalog} from './catalog.mjs';
import {validateReference} from './publisher-reference.mjs';
import {initialState,validateState} from './engine.mjs';
import {verifyPackage} from './publication.mjs';
import {pendingReview,checkReview} from './production-review.mjs';
import {sealState,planTransaction,STATE_FILE} from './system-transaction.mjs';
const approvedHash='8dab3bf94417cdc8e0fd92ce2c8b90ee421046d09d0da607aa4f8ae42f866651';
const approvedSource='8a7c6e87375a7204df8c937d7aaf3de17d9195db1cf70e627da8c3bae5e0a80d';
const approvedManifest={"schema":1,"version":1,"file":"revisions/1-8dab3bf94417cdc8e0fd92ce2c8b90ee421046d09d0da607aa4f8ae42f866651.json","sha256":"8dab3bf94417cdc8e0fd92ce2c8b90ee421046d09d0da607aa4f8ae42f866651","size":12004,"minIvSchema":1,"minIvVersion":4,"source":{"snapshotHash":"8a7c6e87375a7204df8c937d7aaf3de17d9195db1cf70e627da8c3bae5e0a80d","changedAt":"2026-10-12T17:30:07Z","approvedAt":"2026-12-13T20:00:31.962Z","checkedAt":"2026-12-13T20:00:30.834Z","verifiedAt":"2026-12-13T06:52:07.000Z","runId":49078786249,"jobId":150968828433},"reviewedChanges":0,"recoveredFrom":null};
const approvedHash2='9b336421c8c255c6f03ee758994bfd897dd6953fdfc67529387de9bc6cced554';
const approvedManifest2={...approvedManifest,schema:2,file:'revisions/1-'+approvedHash2+'.json',sha256:approvedHash2,size:36285};
export function bootstrap({manifest,payload,iv,key,baseline,independent=false,managedReference=false}){
 const parsed=verifyPackage(manifest,payload,iv);
 if(JSON.stringify(manifest)!==JSON.stringify(independent?approvedManifest2:approvedManifest)||manifest.sha256!==(independent?approvedHash2:approvedHash)||manifest.source.snapshotHash!==approvedSource||manifest.version!==1||canonical(parsed.data)!==canonical(baseline.data))throw Error('Not the approved baseline');
 if(independent&&(iv.version!==manifest.minIvVersion||JSON.stringify(buildRocketCatalog(parsed.data,iv))!==JSON.stringify(parsed.catalog)))throw Error('Approved Rocket reference mismatch');
 const s=manifest.source,state=initialState();
 state.current={revision:1,data:parsed.data,approvedAt:s.approvedAt,sourceHash:s.snapshotHash,sourceChangedAt:s.changedAt,ivRevision:manifest.minIvVersion,recoveredFrom:null};
 state.lastReviewedSource=parsed.data;state.lastApiCheck=s.checkedAt;state.lastAttemptAt=s.checkedAt;state.sourceChangedAt=s.changedAt;
 state.sourceVerification={verifiedAt:s.verifiedAt,runId:s.runId,jobId:s.jobId,method:'reviewed-workflow'};
 validateState(state,iv);
 if(managedReference&&!independent)throw Error('Managed reference requires independent packages');
 const record={schema:1,state,notices:[],...(managedReference?{reference:validateReference(iv)}:{})};
 return {[STATE_FILE]:sealState(record,key),'manifest.json':JSON.stringify(manifest),[manifest.file]:payload};
}
export function summarize(record,status,newNotices=[]){
 const s=record.state;
 const required=record.notices.filter(n=>n.kind==='published'&&n.lineupChange===true).slice(0,Math.max(0,3-s.control.reviewedChanges));
 const retrospectiveReviewedChanges=Math.min(3,s.control.reviewedChanges+required.filter(n=>n.acknowledged===true).length);
 return {status,retrospectiveReviewedChanges,retrospectivePending:required.filter(n=>!n.acknowledged).map(n=>n.id),enabled:s.control.enabled,revision:s.current?.revision??null,reviewedChanges:s.control.reviewedChanges,pendingRevision:s.pending?.revision??null,pendingHash:s.pending?.sourceHash??null,pendingPayloadSha256:record.reference?pendingReview(record)?.payloadSha256??null:null,consecutiveFailures:s.consecutiveFailures,newNotices:newNotices.map(n=>({id:n.id,kind:n.kind}))};
}
export async function runOnce({store,iv,key,request,effects,activationApproved=false,approvedBaseline,independent=false,managedReference=false,requireReviewDigest=false}){
 if(activationApproved!==true)throw Error('Activation approval missing');
 const h=store.head(),{record,previous,readRevision}=store.read(h);
 if(request.kind==='initialize'){
  if(record||previous)throw Error('Already initialized');
  const next=store.commit(h,bootstrap({...approvedBaseline,iv,key,independent,managedReference}));
  return summarize(store.read(next).record,'initialized');
 }
 if(!record||!previous)throw Error('Initialize baseline first');
 if(previous.manifest.schema!==(independent?2:1)||managedReference!==Object.hasOwn(record,'reference'))throw Error('Storage schema mismatch');
 if(request.kind==='status')return summarize(record,'status');
 if(request.kind==='approve'&&requireReviewDigest)checkReview(record,request);
 const plan=await planTransaction({record,previous,iv,head:h,key,request,effects,activationApproved,readRevision});
 const next=store.commit(h,plan.files),saved=store.read(next).record;
 if(JSON.stringify(saved)!==JSON.stringify(plan.record))throw Error('State readback differs');
 const notices=saved.notices.filter(n=>!record.notices.some(o=>o.id===n.id));
 return summarize(saved,plan.status,notices);
}
