// B9 sandbox only. Real GitHub use requires an explicitly authorized test workflow.
// No token read from environment, no production destination, no database writes.
// Durable ledger must implement atomic reserve(id), read(id), confirm(id, number).
const REPO='StefVB92/iv-calculator-schedule-test',OWNER='StefVB92',BOT=41898282;
const ROOT='https://api.github.com/repos/'+REPO;
const require=(ok,msg)=>{if(!ok)throw Error(msg)};
const day=s=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;
const integer=n=>Number.isSafeInteger(n)&&n>0;
function render(event){
 require(event&&Object.keys(event).sort().join(',')==='eventId,kind,message,title'&&typeof event.eventId==='string','Invalid notice');
 const [db,type,value,...rest]=event.eventId.split(':');
 require(db==='iv'&&!rest.length&&typeof value==='string','Only IV sandbox notices supported');
 let title,msgs,kind=event.kind;
 if(type==='published'&&['published','recovery'].includes(kind)&&/^[1-9]\d*$/.test(value)&&integer(Number(value))){
  title='IV revision '+value+' '+(kind==='recovery'?'recovered':'published');
  msgs=kind==='recovery'?['Verified revision recorded.']:['Verified revision recorded.','Retrospective review requested; publication is already complete.'];
 }else if(type==='blocked'&&kind==='blocked'&&/^[a-f0-9]{64}$/.test(value)){
  title='IV source review required';msgs=['A source change was blocked; the last valid database is retained.'];
 }else if(kind==='source-failure'&&(type==='failure'&&day(value)||type==='manual-failure'&&/^[a-f0-9]{32}$/.test(value))){
  title='IV source checks failed';msgs=['Failure threshold reached; the last valid database is retained.'];
 }else if(type==='incomplete'&&kind==='incomplete'&&day(value)){
  title='IV daily check not confirmed';msgs=['The automatic check has not completed by the monitoring deadline. A later retry may still succeed.','No automatic attempt recorded by the monitoring deadline. A later trigger may still arrive.'];
 }else if(type==='monitor-unavailable'&&kind===type&&day(value)){
  title='IV monitoring unavailable';msgs=['The daily check cannot be verified from current trusted status. This is not proof of a source failure.'];
 }else throw Error('Invalid notice type or identity');
 require(event.title===title&&msgs.includes(event.message),'Unapproved notification content');
 const marker='<!-- iv-maintenance-notice:'+event.eventId+' -->';
 return {marker,title:'[TEST] '+title,body:'@'+OWNER+' Synthetic/test IV notice. '+event.message+'\n\n'+marker,assignees:[OWNER]};
}
export function createSandboxTransport({token,fetchImpl,ledger}){
 require(typeof token==='string'&&token.length>0&&typeof fetchImpl==='function'&&['read','reserve','confirm'].every(k=>typeof ledger?.[k]==='function'),'Missing isolated transport configuration');
 async function request(path,method='GET',body){
  const res=await fetchImpl(ROOT+path,{method,redirect:'error',headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28','Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});
  require(res.status===(method==='POST'?201:200),'GitHub request failed: '+res.status);
  return res.json();
 }
 async function privateRepo(){
  const r=await request('');
  require(r.id===1498391812&&r.full_name===REPO&&r.private===true&&r.visibility==='private'&&r.archived===false,'Sandbox destination unverified');
 }
 function verifyIssue(issue,expected){
  require(integer(issue?.number)&&!issue.pull_request&&issue.user?.id===BOT&&issue.user?.login==='github-actions[bot]'&&issue.title===expected.title&&typeof issue.body==='string'&&issue.body.split('\n').includes(expected.marker)&&['open','closed'].includes(issue.state)&&issue.assignees?.some(a=>a.login===OWNER),'Existing notice identity or assignment conflict');
  // Message may evolve legitimately from no recorded attempt to incomplete,
  // or retrospective review to recorded. Never edit or re-notify existing issue.
  return issue.number;
 }
 async function discover(expected){
  const matches=[];
  for(let page=1;page<=100;page++){
   const issues=await request('/issues?state=all&per_page=100&page='+page);
   require(Array.isArray(issues)&&issues.length<=100,'Invalid issue listing');
   for(const issue of issues)if(!issue.pull_request&&typeof issue.body==='string'&&issue.body.split('\n').includes(expected.marker))matches.push(issue);
   if(issues.length<100){
    require(matches.length<=1,'Duplicate issue markers');
    return matches.length?verifyIssue(matches[0],expected):null;
   }
  }
  throw Error('Issue pagination limit; no write');
 }
 return {async deliver(event){
  const expected=render(event),id=event.eventId;
  await privateRepo();
  const prior=await ledger.read(id);
  require(prior===null||prior&&['pending','confirmed'].includes(prior.state)&&(prior.state==='pending'||integer(prior.number)),'Invalid delivery ledger');
  const existing=await discover(expected);
  if(existing!==null){
   require(prior?.state!=='confirmed'||prior.number===existing,'Delivery ledger conflict');
   await ledger.confirm(id,existing);
   return {state:'reconciled',number:existing};
  }
  if(prior!==null)return {state:'uncertain',number:null}; // never blindly retry
  // Atomic durable claim, shared by every sender, even across interrupted runs.
  if(await ledger.reserve(id)!==true)return {state:'uncertain',number:null};
  try{
   await privateRepo();
   const created=await request('/issues','POST',{title:expected.title,body:expected.body,assignees:expected.assignees});
   const number=verifyIssue(created,expected);
   require(verifyIssue(await request('/issues/'+number),expected)===number,'Issue readback mismatch');
   await ledger.confirm(id,number);
   return {state:'created',number};
  }catch{
   // A POST response or confirmation may be lost after the write succeeded.
   // Preserve the reservation. Future run may reconcile, not POST again.
   return {state:'uncertain',number:null};
  }
 }};
}
