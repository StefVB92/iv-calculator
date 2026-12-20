// Isolated XP report retrieval and delivery orchestration.
// The report transport is intentionally injected and never activated here.
// Phase D must supply authenticated private retrieval and isolated durable delivery.
import {verify} from './core.mjs';
import {assert,sha256} from './contract.mjs';
import {planNotices} from './notification-plan.mjs';
export function reportFor(files,key,revision){
 const {record}=verify(files,key),h=record.history.find(x=>x.revision===revision);
 assert(h?.reportHash,'No content change report for revision');
 const path='reports/'+revision+'-'+h.reportHash+'.json',raw=files[path];
 assert(sha256(raw)===h.reportHash,'Invalid report digest');
 return {path,sha256:h.reportHash,raw};
}
export function noticesFor(files,key,{deliveredIds=[]}={}){
 const {record}=verify(files,key);
 const status={schema:1,database:'xp',revision:record.revision,notices:record.notices};
 return planNotices(status,{database:'xp',deliveredIds}).map(event=>{
  const m=event.eventId.match(/^xp:published:(\d+)$/);
  if(!m)return event;
  const report=reportFor(files,key,Number(m[1]));
  return {...event,report:{path:report.path,sha256:report.sha256}};
 });
}
// Separate durable ledger contract (B9 reserve/read/confirm). No retry on uncertain delivery.
// Sink must prove report access before acknowledging a publication notice.
export async function deliverNotice(event,{ledger,sink}){
 assert(/^xp:(?:published:[1-9]\d*|blocked:[a-f0-9]{64}|manual-failure:[a-f0-9]{32}|failure:\d{4}-\d{2}-\d{2})$/.test(event.eventId),'Invalid XP notice identity');
 assert(['read','reserve','confirm'].every(k=>typeof ledger?.[k]==='function')&&typeof sink?.send==='function'&&typeof sink?.find==='function','Missing isolated delivery adapter');
 const id=event.eventId,prior=await ledger.read(id),existing=await sink.find(event);
 if(existing!==null){assert(prior?.state!=='confirmed'||prior.receipt===existing.receipt,'Conflicting prior receipt');assert(existing.eventId===id&&typeof existing.receipt==='string'&&(!event.report||existing.reportSha256===event.report.sha256),'Notice receipt conflict');await ledger.confirm(id,existing.receipt);return 'reconciled'}
 if(prior!==null||await ledger.reserve(id)!==true)return 'uncertain';
 try{
  const sent=await sink.send(event);assert(sent.eventId===id&&typeof sent.receipt==='string'&&(!event.report||sent.reportSha256===event.report.sha256),'Report delivery not verified');
  const current=await sink.find(event);assert(current?.eventId===id&&current.receipt===sent.receipt&&(!event.report||current.reportSha256===event.report.sha256),'Notice readback failed');
  await ledger.confirm(id,sent.receipt);return 'delivered';
 }catch{return 'uncertain'}
}
