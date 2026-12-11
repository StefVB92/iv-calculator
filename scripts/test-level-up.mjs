import fs from 'node:fs';
async function runTests(html,worker,json){
 let stats={syntax:0,parse:0,format:0,rows:0,calc:0,validation:0,ui:0,regression:0};
 function check(ok,k,msg){if(!ok)throw Error(k+": "+msg);stats[k]++}
 for(const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)){if(m[1].includes("application/ld+json"))JSON.parse(m[2]);else new Function(m[2]);stats.syntax++}
 new Function(worker);stats.syntax++;JSON.parse(json);stats.syntax++;
 const nodes=new Map();
 class E{constructor(tag="",text=""){this.tag=tag;this.textContent=text;this.children=[];this.value="";this.hidden=false;this.attrs={};this.style={}}append(...els){for(const e of els){e.parentNode=this;this.children.push(e);if(this.tag==="select"&&!this.value)this.value=e.value}}replaceChildren(...e){this.children=[];this.value="";this.append(...e)}replaceWith(e){const p=this.parentNode;if(!p)throw Error("missing parent");const i=p.children.indexOf(this);p.children[i]=e;e.parentNode=p}setAttribute(k,v){this.attrs[k]=v}removeAttribute(k){delete this.attrs[k]}querySelector(){return this.q||(this.q=new E())}}
 const $=id=>{if(!nodes.has(id)){let e=new E(id==="levelCurrent"||id==="levelTarget"?"select":"");if(id==="levelXPMode")e.value="progress";nodes.set(id,e)}return nodes.get(id)};
 const pvpEl=(tag,cls,txt)=>new E(tag,txt);
 const document={createElement:tag=>new E(tag)};
 function Option(text,value){const e=new E("option",text);e.value=String(value);return e}
 const start=html.indexOf("let LEVEL_XP="),end=html.indexOf("// Phase B: synthetic-only client Rocket DB.",start);
 const source=html.slice(start,end);
 const storage=new Map();
 const localStorage={getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)};
 const out=new Function("$","document","pvpEl","Option","settings","saveSettings","location","localStorage","setDatabaseStatus",source+"\nreturn {levelParseXP,levelReadXP,levelFmt,levelCalculate,levelCount,levelRows,LEVEL_SIMPLE,LEVEL_UNCONFIRMED,XP_BASE,validateXpDatabase,xpActivate,xpRestore,levelRender,levelSetView,XP_CACHE_KEY,XP_DB_URL,getCurrent:()=>xpCurrent};")($,document,pvpEl,Option,{levelView:"simple"},()=>{},{hostname:"raw.githack.com"},localStorage,()=>{});
 const p=out.levelParseXP;
 for(const [input,n] of [["0",0],["000",0],["1250000",1250000],["1.250.000",1250000],["1,250,000",1250000],["1 250 000",1250000],["1\u00a0250\u00a0000",1250000],["1\u202f250\u202f000",1250000],["  135.456.447  ",135456447],["1.000",1000],["1,000",1000],["9007199254740991",Number.MAX_SAFE_INTEGER]])check(p(input)===n,"parse",input);
 for(const input of [""," ","12.5","12,5","1.25.000","1,250.000","100_000","-500","+1","1e6","0x10","1  000","1234.567","1.000.","1\t000","9007199254740992","１２３"]){let failed=false;try{p(input)}catch{failed=true}check(failed,"parse",input)}
 for(const [input,limit] of [["0",{min:1}],["1.000.000.001",{max:1e9}]]){let bad=false;try{p(input,limit)}catch{bad=true}check(bad,"parse",input)}
 for(const n of [0,999,1000,1000000,135456447,Number.MAX_SAFE_INTEGER])check(p(out.levelFmt(n))===n&&out.levelFmt(n)===n.toLocaleString("de-DE"),"format",n);
 const d=JSON.parse(json);check(JSON.stringify(d)===JSON.stringify(out.XP_BASE),"validation","embedded/external identical");
 const rows=out.levelRows.filter(r=>!r.custom);check(rows.length===73&&Object.keys(d.actions).length===73,"rows","count");
 check(out.LEVEL_SIMPLE.size===37&&out.LEVEL_UNCONFIRMED.size===7,"rows","simple/uncertain count");
 for(const row of rows){const a=d.actions[row.name];check(a&&row.xp===a.xp&&row.egg===a.egg&&row.unconfirmed===a.unconfirmed,"rows",row.name);check(!!row.tag===a.unconfirmed,"rows","tag "+row.name);if(row.name.startsWith("Gym spin"))check(!row.simple,"rows","extended gym")}
 for(const [name,n] of [["Mega Legendary raid",13000],["Primal raid",10000],["Eternamax Max Battle",50000],["6-star Max Battle (Gigantamax)",25000],["Gym spin — your team, gold",125]])check(d.actions[name].xp===n,"rows",name);
 for(let l=1;l<80;l++)for(const target of [l+1,80])for(const x of [0,1,1000])for(const mode of ["progress","total"]){const v=mode==="total"?d.levels[l-1]+x:x;check(out.levelCalculate(l,target,v,mode).remaining===Math.max(0,d.levels[target-1]-d.levels[l-1]-x),"calc","level")}
 for(const row of rows)for(const m of [1,2,4,5]){const n=100001;const a=out.levelCount(n,row.xp,m,row.egg);check(a[0]===Math.ceil(n/(row.xp*m))&&a[1]===Math.ceil(n/(row.xp*m*(row.egg?2:1))),"calc",row.name)}
 const clone=()=>JSON.parse(json);const bad=(change)=>{const a=clone();change(a);let fail=false;try{out.validateXpDatabase(a)}catch{fail=true}check(fail,"validation","rejected invalid candidate")};
 out.validateXpDatabase(d);stats.validation++;
 bad(a=>a.schema=1);bad(a=>delete a.actions["Primal raid"]);bad(a=>a.actions["Primal raid"].xp=0);bad(a=>{a.actions["2-star Max Battle"].unconfirmed=false;delete a.actions["2-star Max Battle"].evidence});bad(a=>{a.actions["Regular catch"].xp=999;delete a.actions["Regular catch"].evidence});bad(a=>a.levels[3]=0);bad(a=>a.tasks["71"]=[]);

 const xpInput=html.match(/<input\b[^>]*\bid="levelXP"[^>]*>/);
 check(!!xpInput&&/\bplaceholder="0"/.test(xpInput[0])&&!/\bvalue=/.test(xpInput[0]),"ui","main XP input uses placeholder, not a prefilled value");
 check($("levelXP").value===""&&out.levelReadXP()===0&&!$("levelOutput").hidden,"ui","initial blank is zero");
 $("levelXP").value+="500";$("levelXP").oninput();check($("levelXP").value==="500"&&out.levelReadXP()===500,"ui","first typing adds no leading zero");
 $("levelCurrent").value="2";$("levelCurrent").onchange();check($("levelXP").value===""&&out.levelReadXP()===0,"ui","change level in progress mode clears input");
 $("levelXPMode").value="total";$("levelXPMode").onchange();check(out.levelReadXP()===d.levels[1]&&!$("levelError").hidden===false,"ui","mode switch keeps required nonzero total");
 $("levelXPMode").value="progress";$("levelXPMode").onchange();check($("levelXP").value===""&&out.levelReadXP()===0,"ui","mode switch back to zero progress is blank");
 $("levelXP").value="500";$("levelXP").oninput();$("levelXPMode").value="total";$("levelXPMode").onchange();check(out.levelReadXP()===d.levels[1]+500,"ui","positive progress converts to total");
 $("levelXPMode").value="progress";$("levelXPMode").onchange();check(out.levelReadXP()===500,"ui","positive total converts back");
 $("levelCurrent").value="1";$("levelCurrent").onchange();$("levelXPMode").value="total";$("levelXPMode").onchange();check($("levelXP").value===""&&out.levelReadXP()===0,"ui","zero total at level one is blank");
 $("levelCurrent").value="2";$("levelCurrent").onchange();check(out.levelReadXP()===d.levels[1],"ui","total mode level change retains nonzero threshold");
 $("levelCurrent").value="1";$("levelCurrent").onchange();check($("levelXP").value===""&&out.levelReadXP()===0,"ui","total mode level one resets blank");
 $("levelXPMode").value="progress";$("levelXPMode").onchange();$("levelTarget").value="2";out.levelRender();
 const later=clone();later.version++;later.actions["Primal raid"].xp=11000;out.validateXpDatabase(later);out.xpActivate(later);check(out.getCurrent().version===4&&rows.find(r=>r.name==="Primal raid").xp===11000,"validation","revision activation");
 check(out.XP_CACHE_KEY.includes("-v2-")&&out.XP_DB_URL==="https://raw.githubusercontent.com/StefVB92/iv-calculator/xp-data/xp-database-v2.json","validation","production schema 2 feed");
 $("levelXP").value="0";out.levelRender();const zeroRemaining=$("levelRemaining").textContent;
 for(const blank of [""," ","\u00a0","\u202f"]){$("levelXP").value=blank;out.levelRender();check(out.levelReadXP()===0&&!$("levelOutput").hidden&&$("levelError").hidden&&$("levelRemaining").textContent===zeroRemaining&&$("levelXP").value===blank,"ui","blank equals zero without rewriting");}
 $("levelCurrent").value="2";$("levelTarget").value="3";$("levelXPMode").value="total";$("levelXP").value="";out.levelRender();check($("levelOutput").hidden&&!$("levelError").hidden&&$("levelError").textContent.includes("current level threshold"),"ui","blank total XP respects threshold");
 $("levelCurrent").value="1";$("levelTarget").value="2";out.levelRender();check(!$("levelOutput").hidden&&$("levelError").hidden,"ui","blank total XP at level one");
 $("levelXPMode").value="progress";$("levelXP").value="";out.levelRender();check(!$("levelOutput").hidden,"ui","blank progress");
 $("levelXPMode").value="total";$("levelXPMode").onchange();check(!$("levelOutput").hidden&&out.levelReadXP()===0,"ui","blank mode switch");
 $("levelXPMode").value="progress";$("levelXPMode").onchange();
 $("levelXP").value="12.5";out.levelRender();check($("levelOutput").hidden&&!$("levelError").hidden&&rows.every(r=>r.normal.textContent==="—"&&r.lucky.textContent==="—"),"ui","invalid input hides stale results");
 $("levelXP").value="1.000";out.levelRender();check(!$("levelOutput").hidden&&$("levelError").hidden,"ui","valid correction");
 $("levelXP").value="12.5";$("levelXPMode").value="total";$("levelXPMode").onchange();check($("levelOutput").hidden,"ui","invalid mode switch");
 out.levelSetView("extended",false);check(rows.every(r=>!r.tr.hidden),"ui","extended");
 out.levelSetView("simple",false);check(rows.filter(r=>r.simple).every(r=>!r.tr.hidden)&&rows.filter(r=>!r.simple).every(r=>r.tr.hidden),"ui","simple");
 function checkReleaseAlignment(html,worker){
  const read=(s,key,pattern)=>{const a=[...s.matchAll(new RegExp("^const "+key+"="+pattern+";\\r?$","gm"))];if(a.length!==1)throw Error("release metadata: "+key);return a[0][1]};
  const tuple=s=>[read(s,"VERSION","'([0-9]+\\.[0-9]+\\.[0-9]+)'"),read(s,"BUILD","([1-9][0-9]*)"),read(s,"RELEASE_GENERATION","([0-9]+)")];
  const a=tuple(html),b=tuple(worker);
  const markers=[...html.matchAll(/^\/\/ Build revision: ([^\r\n]+)\r?$/gm)];
  if(a.some((v,i)=>v!==b[i])||markers.length!==1||markers[0][1]!==a[0]+"-"+a[1]||read(worker,"FORCED","(true|false)")!=="false")throw Error("release alignment");
 }
 checkReleaseAlignment(html,worker);stats.regression++;
 for(const [a,b] of [[html,worker.replace(/^const BUILD=\d+;$/m,'const BUILD=999999;')],[html.replace(/^\/\/ Build revision: .*$/m,'// Build revision: 0.0.0-1'),worker],[html,worker.replace(/^const VERSION=.*;$/m,"const VERSION='0.0.0';")],[html,worker.replace(/^const RELEASE_GENERATION=\d+;$/m,'const RELEASE_GENERATION=999999;')],[html,worker.replace(/^const FORCED=false;$/m,'const FORCED=true;')]]){let failed=false;try{checkReleaseAlignment(a,b)}catch{failed=true}check(failed,"regression","mismatched release rejected")}


 const customRow=out.levelRows.find(r=>r.custom);
 const walk=e=>[e,...e.children.flatMap(walk)];
 const custom=walk($("levelCategories")).find(e=>e.attrs["aria-describedby"]==="levelCustomError");
 check(!!custom&&!!customRow.customError,"ui","custom input");
 $("levelXP").value="1.000";out.levelRender();
 out.levelSetView("extended",false);
 custom.value="12.5";custom.oninput();
 check(customRow.xp===0&&!customRow.customError.hidden&&customRow.normal.textContent==="—","ui","custom invalid");
 out.levelSetView("simple",false);
 check(customRow.customError.hidden,"ui","custom error hidden in Simple");
 out.levelSetView("extended",false);
 check(!customRow.customError.hidden,"ui","custom error restored in Extended");
 custom.value="1.500";custom.oninput();
 check(customRow.xp===1500&&customRow.customError.hidden,"ui","custom valid");
 custom.value="";custom.oninput();check(customRow.xp===0&&!customRow.customError.hidden,"ui","custom blank remains invalid");
 custom.value="0";custom.oninput();
 check(customRow.xp===0&&!customRow.customError.hidden,"ui","custom minimum");
 custom.value="1.000.000.001";custom.oninput();
 check(customRow.xp===0&&!customRow.customError.hidden,"ui","custom maximum");
 custom.value="1.000";custom.oninput();
 const legacy=clone();legacy.schema=1;legacy.version=99;
 storage.set("iv-calculator-xp-db-v1-cache",JSON.stringify(legacy));out.xpRestore();
 check(out.getCurrent().version===4&&storage.has("iv-calculator-xp-db-v1-cache"),"validation","legacy storage ignored but retained");
 storage.set(out.XP_CACHE_KEY,JSON.stringify(legacy));out.xpRestore();
 check(out.getCurrent().version===4,"validation","legacy schema rejected in new storage");
 const same=clone();same.actions["Primal raid"].xp=999;storage.set(out.XP_CACHE_KEY,JSON.stringify(same));out.xpRestore();
 check(out.getCurrent().version===4,"validation","changed same-revision cache rejected");
 const older=clone();older.version=2;storage.set(out.XP_CACHE_KEY,JSON.stringify(older));out.xpRestore();
 check(out.getCurrent().version===4,"validation","older cache rejected");
 const next=clone();next.version=5;next.actions["Primal raid"].xp=12000;storage.set(out.XP_CACHE_KEY,JSON.stringify(next));out.xpRestore();
 check(out.getCurrent().version===5&&rows.find(r=>r.name==="Primal raid").xp===12000,"validation","new cache accepted");


 // Exercise the actual XP check catch path with an incomplete candidate.
 const checkSource=html.slice(html.indexOf("async function xpDatabaseCheck("),html.indexOf("// Phase B: synthetic-only client Rocket DB."));
 let errorStatus='';
 const invalid=clone();delete invalid.actions['Primal raid'];
 const xpFailure=new Function('validateXpDatabase','invalid','setDatabaseStatus',
  "let xpBusy=false,xpIdle=Promise.resolve(),xpLastCheck=0,xpPreferenceGeneration=0;const settings={autoXpUpdates:true},navigator={onLine:true},XP_DB_URL='test',XP_CACHE_KEY='xp';const xpCurrent=invalid,XP_BASE=invalid,xpChoose=()=>{},xpActivate=()=>{},xpAssistantOpen=()=>false;const AbortController=class{signal={};abort(){}};const setTimeout=()=>1,clearTimeout=()=>{};const fetch=async()=>({ok:true,json:async()=>invalid});const databaseInstall=async()=>validateXpDatabase(invalid);\n"+checkSource+"\nreturn xpDatabaseCheck;")(out.validateXpDatabase,invalid,(id,msg)=>errorStatus=msg);
 await xpFailure(true);
 check(errorStatus==="XP update not applied: Incomplete XP rewards. Last working data retained.","regression","XP error punctuation");
 return stats;
}
console.log(JSON.stringify(await runTests(fs.readFileSync('index.html','utf8'),fs.readFileSync('sw.js','utf8'),fs.readFileSync('xp-database-v2.json','utf8'))));
