// Isolated B9 notification ledger. No branch creation, secret lookup, deletion,
// production write or automatic retry of uncertain issue delivery.
// Requires a separately approved protected private branch and contents-write token.
import {createHash,randomBytes} from 'node:crypto';
const REPO='StefVB92/iv-calculator-schedule-test',ROOT='https://api.github.com/repos/'+REPO;
const BRANCH='notification-ledger-test',REF='refs/heads/'+BRANCH;
const ensure=(v,m)=>{if(!v)throw Error(m)};
const oid=s=>typeof s==='string'&&/^[a-f0-9]{40}$/.test(s);
const int=n=>Number.isSafeInteger(n)&&n>0;
const hash=(algorithm,b)=>createHash(algorithm).update(b).digest('hex');
const day=s=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;
function safeId(id){
 ensure(typeof id==='string'&&id.length<100,'Invalid ledger event ID');
 const [db,type,value,...rest]=id.split(':');
 ensure(db==='iv'&&!rest.length&&typeof value==='string'&&(
 type==='published'&&/^[1-9]\d*$/.test(value)&&int(Number(value))||
 type==='blocked'&&/^[a-f0-9]{64}$/.test(value)||
 type==='manual-failure'&&/^[a-f0-9]{32}$/.test(value)||
 ['failure','incomplete','monitor-unavailable'].includes(type)&&day(value)),'Invalid ledger event ID');
 return 'notice-ledger/'+hash('sha256',id)+'.json';
}
function parse(raw,id){
 const r=JSON.parse(raw);
 ensure(r&&r.schema===1&&r.eventId===id&&(
 r.state==='pending'&&Object.keys(r).sort().join(',')==='claim,eventId,schema,state'&&typeof r.claim==='string'&&/^[a-f0-9]{32}$/.test(r.claim)||
 r.state==='confirmed'&&Object.keys(r).sort().join(',')==='eventId,number,schema,state'&&int(r.number)),'Invalid ledger record');
 return r;
}
export function createSandboxLedger({token,fetchImpl,writeApproved=false}){
 ensure(typeof token==='string'&&token.length>0&&typeof fetchImpl==='function','Missing ledger configuration');
 async function request(url,method='GET',body){
  const res=await fetchImpl(url,{method,redirect:'error',headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28','Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});
  return res;
 }
 async function checked(res){ensure(res.status===200,'Ledger API request failed: '+res.status);return res.json();}
 async function privateRepo(){
  const r=await checked(await request(ROOT));
  ensure(r.id===1498391812&&r.full_name===REPO&&r.private===true&&r.visibility==='private'&&r.archived===false,'Ledger destination unverified');
 }
 async function head(){
  await privateRepo();
  const r=await checked(await request(ROOT+'/git/ref/heads/'+BRANCH));
  ensure(r.ref===REF&&r.object?.type==='commit'&&oid(r.object.sha),'Ledger ref unverified');
  return r.object.sha;
 }
 async function at(id,h){
  const p=safeId(id);ensure(oid(h),'Invalid ledger head');
  const res=await request(ROOT+'/contents/'+p+'?ref='+h);
  if(res.status===404)return null;
  const r=await checked(res);
  ensure(r.type==='file'&&r.path===p&&r.encoding==='base64'&&typeof r.content==='string'&&oid(r.sha)&&Number.isSafeInteger(r.size)&&r.size>0&&r.size<=512,'Invalid ledger file');
  const encoded=r.content.replace(/\n/g,''),bytes=Buffer.from(encoded,'base64');
  ensure(bytes.length===r.size&&bytes.toString('base64')===encoded&&hash('sha1',Buffer.concat([Buffer.from('blob '+bytes.length+'\0'),bytes]))===r.sha,'Ledger blob mismatch');
  return parse(bytes.toString('utf8'),id);
 }
 async function snapshot(id){
  safeId(id);const h=await head();return {h,record:await at(id,h)};
 }
 async function append(id,h,record){
  ensure(writeApproved===true,'Ledger writes not approved');
  const p=safeId(id);parse(JSON.stringify(record),id);
  await privateRepo();
  const mutation='mutation($input:CreateCommitOnBranchInput!){createCommitOnBranch(input:$input){commit{oid} ref{name}}}';
  const json=await checked(await request('https://api.github.com/graphql','POST',{query:mutation,variables:{input:{
   branch:{repositoryNameWithOwner:REPO,branchName:BRANCH},expectedHeadOid:h,
   message:{headline:'Record IV notification delivery'},
   fileChanges:{additions:[{path:p,contents:Buffer.from(JSON.stringify(record)).toString('base64')}]}
  }}}));
  const result=json.data?.createCommitOnBranch;
  ensure(!json.errors?.length&&oid(result?.commit?.oid)&&result.commit.oid!==h&&result.ref?.name===BRANCH,'Ledger mutation rejected or ambiguous');
  const written=await at(id,result.commit.oid);
  ensure(JSON.stringify(written)===JSON.stringify(record),'Ledger commit readback mismatch');
 }
 return {
  async read(id){
   const {record:r}=await snapshot(id);
   return r===null?null:r.state==='pending'?{state:'pending'}:{state:'confirmed',number:r.number};
  },
  async reserve(id){
   const {h,record}=await snapshot(id);
   if(record!==null)return false;
   const pending={schema:1,eventId:id,state:'pending',claim:randomBytes(16).toString('hex')};
   try{
    await append(id,h,pending);
    // Re-read current branch, not merely the commit that was returned.
    const current=(await snapshot(id)).record;
    ensure(current?.state==='pending'&&current.claim===pending.claim,'Reservation not current');
    return true;
   }catch(error){
    // No issue may be sent unless this process received and verified its own claim.
    // Even if our claim is visible after a lost response it stays uncertain.
    const current=(await snapshot(id)).record;
    if(current!==null)return false;
    throw error;
   }
  },
  async confirm(id,number){
   ensure(int(number),'Invalid issue number');
   const {h,record}=await snapshot(id);
   if(record?.state==='confirmed'){
    ensure(record.number===number,'Confirmed issue number conflict');return;
   }
   const confirmed={schema:1,eventId:id,state:'confirmed',number};
   try{await append(id,h,confirmed);}catch(error){
    const current=(await snapshot(id)).record;
    if(current?.state==='confirmed'&&current.number===number)return;
    throw error;
   }
   const current=(await snapshot(id)).record;
   ensure(current?.state==='confirmed'&&current.number===number,'Confirmation not current');
  }
 };
}
