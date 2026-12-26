import fs from 'node:fs';
import '../pvp-engine.js';
async function runDatabaseTests(html,worker,publicFeed,previousHtml){
 const counts={syntax:0,revision:0,cache:0,network:0,help:0,raid:0,build:0};
 function check(ok,msg,key){if(!ok)throw Error(msg);counts[key]++}
 function throws(fn,match,key){let err;try{fn()}catch(e){err=e}check(!!err&&match.test(err.message),String(match)+" expected, got "+err,key)}
 const clone=x=>JSON.parse(JSON.stringify(x));
 for(const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)){if(m[1].includes("ld+json"))JSON.parse(m[2]);else new Function(m[2]);counts.syntax++}
 new Function(worker);counts.syntax++;
 const ver=html.match(/const VERSION='([^']+)'/)[1],build=html.match(/const BUILD=(\d+);/)[1];
 check(worker.includes("const VERSION='"+ver+"'")&&worker.includes("const BUILD="+build+";")&&html.includes("Build revision: "+ver+"-"+build)&&worker.includes("const FORCED=false;"),"build metadata","build");
 function slice(a,b){const x=html.indexOf(a),y=html.indexOf(b,x+a.length);if(x<0||y<0)throw Error("source slice "+a);return html.slice(x,y)}
 const base={schema:1,version:Number(html.match(/const DB_BASE=\{schema:1,version:(\d+),/)[1]),simulated:false,data:JSON.parse(html.match(/let PVP_DATA=(\{[^\n]*\});/)[1]),megaForms:JSON.parse(html.match(/let RAID_MEGA_FORMS=(\[[^\n]*\]);/)[1])};
 const newer=publicFeed||{...clone(base),version:base.version+1};
 const core=slice("const RAID_CATCH_EXCEPTIONS=","function raidCatchForm(")+slice("const DB_TYPES=","const DB_BASE=");
 const net=slice("// N24: compare and commit","// Shared database entry point");
 const restore=slice("function dbRestore()","dbRestore();");
 const runtime=new Function("DB_BASE",core+`
 let dbCurrent=DB_BASE,dbBusy=false,dbIdle=Promise.resolve(),dbLastCheck=0,dbPreferenceGeneration=0,combinedDbBusy=false,dbMigrationReady=true;
 const DB_URL='test',DB_CACHE_KEY='cache',settings={autoIvUpdates:true},navigator={onLine:true,locks:{request:async(key,fn)=>fn()}};
 let status='',temporary=false,raw=JSON.stringify(DB_BASE),stored=0,activated=0,assistant=false,failWrite=false,response=null,fetchCount=0,afterFetch=null;
 const node={disabled:false};const $=()=>node;
 const setDatabaseStatus=(id,msg,temp=false)=>{status=msg;temporary=temp};
 const dbActivate=d=>{raidBuildGroups(d.data.groups,d.megaForms);dbCurrent=d;activated++};
 const localStorage={getItem:()=>raw,setItem:(k,v)=>{if(failWrite)throw Error('Storage unavailable');raw=v;stored++}};
 const dbAssistantOpen=()=>assistant;
 const loadAvailability=async()=>{}; // Optional sidecar is exercised in the I21 integration harness.
 const fetch=async()=>{fetchCount++;return {ok:response!==null,json:async()=>{if(afterFetch)afterFetch();return response}}};
 const AbortController=class{signal={};abort(){}};
 const setTimeout=()=>1,clearTimeout=()=>{};
 `+net+restore+`
 return {chooseDatabase,sameDatabaseContent,validateDatabase,raidBuildGroups,dbRestore,dbCheck,configure(o){if('raw'in o)raw=o.raw;if('response'in o)response=o.response;if('online'in o)navigator.onLine=o.online;if('assistant'in o)assistant=o.assistant;if('failWrite'in o)failWrite=o.failWrite;if('auto'in o)settings.autoIvUpdates=o.auto;if('afterFetch'in o)afterFetch=o.afterFetch;},state:()=>({version:dbCurrent.version,status,temporary,raw,stored,activated,fetchCount,disabled:node.disabled,busy:dbBusy})};
 `)(base);
 const rt=runtime;
 check(rt.chooseDatabase(base,clone(base),base)===base,"identical","revision");
 const reorder=x=>Array.isArray(x)?x.map(reorder):x&&typeof x==="object"?Object.fromEntries(Object.keys(x).reverse().map(k=>[k,reorder(x[k])])):x;
 check(rt.chooseDatabase(base,reorder(base),base)===base,"reordered object keys","revision");
 check(rt.chooseDatabase(base,newer,base)===newer,"newer","revision");
 throws(()=>rt.chooseDatabase(newer,base,base),/older revision offered/,"revision");
 const changed=clone(base);changed.data.groups[0].forms[0].stats[0]++;
 throws(()=>rt.chooseDatabase(base,changed,base),/changed data/,"revision");
 const changedNew=clone(newer);changedNew.data.groups[0].forms[0].stats[0]++;
 throws(()=>rt.chooseDatabase(newer,changedNew,base),/changed data/,"revision");
 const reorderedArray=clone(base);reorderedArray.data.groups.reverse();
 throws(()=>rt.chooseDatabase(base,reorderedArray,base),/changed data/,"revision");
 for(const bad of [null,{}, {...base,version:0},{...base,schema:2},{...base,simulated:true},{...base,data:{...base.data,groups:[]}}])throws(()=>rt.chooseDatabase(base,bad,base),/Unsupported|test databases|Incomplete/,"revision");
 const raid=rt.raidBuildGroups(newer.data.groups,newer.megaForms);const mappings=raid.flatMap(g=>g.forms).filter(f=>['kyurem_black','kyurem_white','necrozma_dawn_wings','necrozma_dusk_mane','zacian_crowned_sword','zamazenta_crowned_shield'].includes(f.id));
 check(mappings.length===6&&mappings.every(f=>f.catchId),"six catch mappings","raid");
 for(const [raw,version,rejected,activations] of [[null,base.version,false,0],[JSON.stringify(base),base.version,false,0],[JSON.stringify(reorder(base)),base.version,false,0],[JSON.stringify(newer),newer.version,false,1],[JSON.stringify(changed),base.version,true,0],["{",base.version,true,0],["null",base.version,true,0],[JSON.stringify({...base,simulated:true}),base.version,true,0],[JSON.stringify({...base,version:0}),base.version,true,0]]){
  const fresh=new Function("DB_BASE",core+`let dbCurrent=DB_BASE;const DB_CACHE_KEY='cache';let raw,status='',activated=0;const localStorage={getItem:()=>raw};const setDatabaseStatus=(id,msg)=>status=msg;const dbActivate=d=>{dbCurrent=d;activated++};`+restore+`return v=>{raw=v;dbRestore();return {version:dbCurrent.version,status,activated}}`)(base);const result=fresh(raw);
  check(result.version===version&&result.activated===activations&&result.status.includes("rejected")===rejected,"cache "+String(raw).slice(0,50),"cache");
 }
 const lowerBase={...base,version:base.version+1};const olderRestore=new Function("DB_BASE","raw",core+`let status='',activated=0;const DB_CACHE_KEY='cache';const localStorage={getItem:()=>raw};const setDatabaseStatus=(id,msg)=>status=msg;const dbActivate=()=>activated++;`+restore+`dbRestore();return {status,activated}`)(lowerBase,JSON.stringify(base));check(!olderRestore.status.includes("rejected")&&olderRestore.activated===0,"superseded cache retained without false rejection","cache");
 async function scenario(o,expected){rt.configure(o);await rt.dbCheck(true);const s=rt.state();check(expected(s)&&!s.busy&&!s.disabled,"network "+s.status,"network")}
 await scenario({response:base},s=>s.status==="IV database is up to date."&&s.temporary&&s.stored===0);
 await scenario({response:changed},s=>s.status.includes("changed data")&&!s.temporary&&s.stored===0);
 await scenario({response:newer,failWrite:true},s=>s.status.includes("Storage unavailable")&&s.version===base.version&&s.activated===0&&!s.temporary);
 await scenario({failWrite:false,response:newer},s=>s.version===newer.version&&s.stored===1&&s.activated===1&&s.temporary&&s.status.includes("updated"));
 const saved=rt.state().raw;
 await scenario({response:base},s=>s.status.includes("older revision offered")&&!s.temporary&&s.raw===saved&&s.version===newer.version);
 await scenario({response:changedNew},s=>s.status.includes("changed data")&&!s.temporary&&s.raw===saved);
 await scenario({response:reorder(newer)},s=>s.status==="IV database is up to date."&&s.temporary&&s.stored===1);
 await scenario({response:{...newer,simulated:true}},s=>s.status.includes("test databases")&&!s.temporary&&s.raw===saved);
 await scenario({response:{}},s=>s.status.includes("Unsupported database format")&&!s.temporary&&s.raw===saved);
 await scenario({response:null},s=>s.status.includes("Database download failed")&&!s.temporary&&s.raw===saved);
 await scenario({online:false},s=>s.status.includes("offline")&&!s.temporary&&s.raw===saved);
 await scenario({online:true,assistant:true,response:newer},s=>s.status.includes("up to date")&&s.raw===saved);
 await scenario({assistant:false,response:{...newer,version:newer.version+1},afterFetch:()=>rt.configure({assistant:true})},s=>s.status.includes("Available after closing")&&JSON.parse(s.raw).version===newer.version+1&&s.version===newer.version);
 rt.configure({afterFetch:null,assistant:false,auto:false});const before=rt.state().fetchCount;await rt.dbCheck();check(rt.state().fetchCount===before,"automatic off","network");
 const line=(source,part)=>source.split("\n").find(l=>l.includes(part));
 check(line(html,"pages.pvp=").includes("Little Cup, Great League and Ultra League")&&line(html,"pages.pvp=").includes("Master League is available in PvP IV Search but is not included in automatic detection."),"Help text","help");
 check(html.includes("return [500,1500,2500].map")&&html.includes("league==='master'||league===Infinity?Infinity:Number(league)"),"league behavior","help");
 if(previousHtml){check(line(html,"pages.settings=")===line(previousHtml,"pages.settings="),"Settings help unchanged","help");check(line(html,"function matches(data,ivs)")===line(previousHtml,"function matches(data,ivs)")&&line(html,"function pvpRank()")===line(previousHtml,"function pvpRank()"),"rank source unchanged","help")}
 return counts;
}
const read=p=>fs.readFileSync(p,'utf8');
console.log(JSON.stringify(await runDatabaseTests(read('index.html'),read('sw.js'),process.argv[2]?JSON.parse(read(process.argv[2])):null,process.argv[3]?read(process.argv[3]):null),null,2));
