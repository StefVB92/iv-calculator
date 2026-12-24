// Run only in the EXISTING private owner-notification repository, not the public app.
// That repository's ordinary GITHUB_TOKEN needs contents:write and issues:write.
// Serialize the notice workflow; GitHub issues themselves are the durable ledger.
import {sha256} from '../iv-maintenance/core.mjs';
const repository='StefVB92/iv-calculator-schedule-test',repositoryId=1498391812,base=`https://api.github.com/repos/${repository}`;
const idPattern=/^(iv|xp):(?:(?:published|availability):[1-9]\d*|blocked:[a-f0-9]{64}|manual-failure:[a-f0-9]{32}|(?:failure|incomplete|monitor-unavailable):\d{4}-\d{2}-\d{2})$/;
const need=(ok,msg)=>{if(!ok)throw Error(msg);};
// Use a single private runner and ordinary GitHub issue reconciliation. No cross-
// repository writer credential, public issue, separate ledger branch or paid system.
export function githubOwnerDelivery({token,request=fetch}){
 need(typeof token==='string'&&token.length>0,'Missing private repository token');
 const api=async(path,{method='GET',body,raw=false,missing=false}={})=>{
  const r=await request(base+path,{method,headers:{Authorization:`Bearer ${token}`,Accept:raw?'application/vnd.github.raw+json':'application/vnd.github+json','Content-Type':'application/json','X-GitHub-Api-Version':'2022-11-28'},...(body?{body:JSON.stringify(body)}:{})});
  if(missing&&r.status===404)return null;
  need(r.ok,`Owner notification GitHub request failed (${r.status})`);
  return raw?r.text():r.json();
 };
 async function verifyPrivate(){const r=await api('');need(r.id===repositoryId&&r.private===true&&r.full_name===repository&&r.default_branch==='main','Owner notification destination is not the expected private repository');}
 async function find(marker){
  for(let page=1;;page++){
   const issues=await api(`/issues?state=all&per_page=100&page=${page}`);need(Array.isArray(issues),'Invalid issue listing');
   const matches=issues.filter(x=>!x.pull_request&&typeof x.body==='string'&&x.body.includes(marker));if(matches.length)return matches[0];if(issues.length<100)return null;
  }
 }
 async function ensureReport(event,sourceCommit){
  if(!event.report)return null;
  const {raw,sha256:digest}=event.report;need(typeof raw==='string'&&sha256(raw)===digest,'Invalid report digest');
  const [db,kind,identity]=event.eventId.split(':'),path=`i19-reports/${db}/${kind}-${identity}.json`;
  const endpoint='/contents/'+path,read=async()=>api(endpoint+'?ref=main',{raw:true,missing:true});
  const validate=existing=>{const r=JSON.parse(existing);need(r.eventId===event.eventId&&r.sha256===digest&&sha256(JSON.stringify(r.report))===digest&&/^[a-f0-9]{40}$/.test(r.sourceCommit),'Conflicting saved private report');};
  let existing=await read();if(existing!==null){validate(existing);return path;}
  const stored=JSON.stringify({eventId:event.eventId,sourceCommit,sha256:digest,report:JSON.parse(raw)});
  // Avoid changing report bytes when embedding them; core reports are canonical JSON.
  validate(stored);await verifyPrivate();
  await api(endpoint,{method:'PUT',body:{message:`Save ${db.toUpperCase()} owner report`,content:Buffer.from(stored).toString('base64'),branch:'main'}});
  existing=await read();need(existing!==null,'Private report readback missing');validate(existing);return path;
 }
 async function deliver(event,sourceCommit){
  need(idPattern.test(event.eventId)&&(!event.report||/^[a-f0-9]{40}$/.test(sourceCommit))&&typeof event.title==='string'&&typeof event.message==='string','Invalid owner notice');
  await verifyPrivate();const marker=`<!-- i19-owner-event:${event.eventId} -->`;
  const prior=await find(marker);if(prior){if(event.report)await ensureReport(event,sourceCommit);return {status:'existing',number:prior.number};}
  const path=await ensureReport(event,sourceCommit);await verifyPrivate();
  const source=path?`\n\n[Volledig privérapport](https://github.com/${repository}/blob/main/${path})` : '';
  const body=`@StefVB92\n\n${event.message}${source}\n\n${marker}`;
  // Never resend an ambiguous POST within this run. A later serialized poll
  // reconciles open AND closed issues before any new issue is made.
  const created=await api('/issues',{method:'POST',body:{title:event.title,body,assignees:['StefVB92']}});
  need(Number.isInteger(created.number),'Missing issue receipt');const confirmed=await api(`/issues/${created.number}`);
  need(confirmed.body?.includes(marker),'Issue readback not confirmed');return {status:'created',number:created.number};
 }
 return {deliver};
}
