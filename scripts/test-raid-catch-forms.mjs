// Run from the repository with: node scripts/test-raid-catch-forms.mjs
// Optional argument: path to the Build 1 HTML for an additional comparison.
// Isolated logic/render checks with mock DOM nodes; not a browser or mobile test.
import fs from 'node:fs';
function runRaidTests(html,sw,gen,baselineHtml){
 const checks={syntax:0,forms:0,cpComparisons:0,weather:0,typeGroups:0,ui:0,db:0};
 function assert(cond,msg){if(!cond)throw Error(msg)}
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const expectThrow=(fn,msg)=>{let threw=false;try{fn()}catch{threw=true}assert(threw,msg);checks.db++};
 const line=(s,start)=>{const l=s.split("\n").find(x=>x.startsWith(start));assert(l,"Missing line: "+start);return l};
 const getJSON=(s,prefix)=>JSON.parse(line(s,prefix).slice(prefix.length).replace(/;\s*$/,""));
 const db={schema:1,version:1,simulated:false,data:getJSON(html,"let PVP_DATA="),megaForms:getJSON(html,"let RAID_MEGA_FORMS=")};
 const known=new Map([["kyurem_black","kyurem"],["kyurem_white","kyurem"],["necrozma_dawn_wings","necrozma"],["necrozma_dusk_mane","necrozma"],["zacian_crowned_sword","zacian_hero"],["zamazenta_crowned_shield","zamazenta_hero"]]);
 const expectations={
 kyurem_black:[1957,2042,2446,2553,"Windy · Snow"],kyurem_white:[1957,2042,2446,2553,"Windy · Snow"],
 necrozma_dawn_wings:[2018,2104,2522,2630,"Windy"],necrozma_dusk_mane:[2018,2104,2522,2630,"Windy"],
 zacian_crowned_sword:[2100,2188,2625,2735,"Cloudy"],zamazenta_crowned_shield:[2100,2188,2625,2735,"Cloudy"]};
 const syntax=(s)=>{new Function(s);checks.syntax++};
 for(const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)){if(/application\/ld\+json/.test(m[1])){JSON.parse(m[2]);checks.syntax++}else if(!/\bsrc\s*=/.test(m[1]))syntax(m[2])}
 syntax(sw);
 const genBody=gen.slice(gen.indexOf("/* Raid boss -> encounter form."),gen.indexOf("const [dbPath,gmPath,cpmsPath]"));
 syntax(genBody);
 const version=html.match(/const VERSION='([^']+)'/)[1],buildNo=html.match(/const BUILD=(\d+);/)[1];
 assert(sw.includes("const VERSION='"+version+"'")&&sw.includes("const BUILD="+buildNo+";")&&html.includes("Build revision: "+version+"-"+buildNo),"Build identifiers");
 const chart=html.slice(html.indexOf("const RAID_CHART="),html.indexOf("/* Raid-only forms;"));
 const mapping=html.slice(html.indexOf("/* Raid boss -> encounter form."),html.indexOf("function raidBuildGroups("));
 assert(gen.includes(mapping),"App and generator mappings differ");
 const build=line(html,"function raidBuildGroups("),catcher=line(html,"function raidCatchForm("),update=line(html,"function raidUpdateForm()");
 const dbValidation=html.slice(html.indexOf("function validateDatabase(db,baseline)"),html.indexOf("const DB_BASE="));
 const runtime=new Function("PVP_DATA","RAID_MEGA_FORMS",chart+mapping+build+"\n"+catcher+"\n"+line(html,"const DB_TYPES=")+"\n"+dbValidation+`
 const nodes=new Map();let raidGroup=null;
 const $=id=>{if(!nodes.has(id))nodes.set(id,{textContent:'',hidden:false,value:'',replaceChildren(...args){this.children=args}});return nodes.get(id)};
 const pvpCard=(group,form)=>form,raidTypeChip=t=>t;
 function raidRenderTypes(id,groups,exponents){$(id).rendered=exponents.map(n=>[n,groups[n]||[]])}
 ${update}
 return {raidBuildGroups,raidCatchForm,raidCP,raidWeather,raidDamage,validateDatabase,raidCatchMappings,render(group,id){raidGroup=group;$('raidForm').value=id;raidUpdateForm();return Object.fromEntries([...nodes].map(([k,v])=>[k,{...v}]))}};
 `)(db.data,db.megaForms);
 const groups=runtime.raidBuildGroups(db.data.groups,db.megaForms);
 const original=baselineHtml?new Function("PVP_DATA","RAID_MEGA_FORMS",chart+line(baselineHtml,"function raidBuildGroups(")+"\n"+line(baselineHtml,"function raidCatchForm(")+"\nreturn {raidBuildGroups,raidCatchForm};")(db.data,db.megaForms):null;
 const originalGroups=original?.raidBuildGroups(db.data.groups,db.megaForms);
 const expectedCatch=(g,f)=>{if(f.kind==="shadow")return f;const expected=known.get(f.id)??f.catchId;return expected?g.forms.find(x=>x.id===expected):f};
 const cp=(stats,l,iv)=>Math.max(10,Math.floor((stats[0]+iv)*Math.sqrt((stats[1]+iv)*(stats[2]+iv))*db.data.cpms[(l-1)*2]**2/10));
 for(const [i,g] of groups.entries())for(const [j,f] of g.forms.entries()){
  const caught=runtime.raidCatchForm(g,f),want=expectedCatch(g,f),floor=f.kind==="shadow"?6:10;assert(caught.id===want.id,"Catch ID "+f.id);
  const actual=[runtime.raidCP(caught.stats,db.data.cpms,20,floor),runtime.raidCP(caught.stats,db.data.cpms,20),runtime.raidCP(caught.stats,db.data.cpms,25,floor),runtime.raidCP(caught.stats,db.data.cpms,25)];
  assert(same(actual,[cp(want.stats,20,floor),cp(want.stats,20,15),cp(want.stats,25,floor),cp(want.stats,25,15)]),"CP "+f.id);checks.cpComparisons+=4;
  const w=runtime.raidWeather(caught.types).join(" · ");
  if(expectations[f.id])assert(same([...actual,w],expectations[f.id]),"Special raid expected "+f.id);
  if(original){const og=originalGroups[i],of=og.forms[j],oc=original.raidCatchForm(og,of);assert(of.id===f.id&&same(of.types,f.types),"Boss changed "+f.id);if(!known.has(f.id)){assert(same(caught.stats,oc.stats)&&same(caught.types,oc.types),"Ordinary encounter changed "+f.id)}assert(same(runtime.raidDamage(of.types),runtime.raidDamage(f.types)),"Boss type groups "+f.id)}
  checks.forms++;checks.weather++;checks.typeGroups++;
  const ui=runtime.render(g,f.id),label=ui.raidCatchLabel;
  assert(label.hidden===(f.id===want.id)&&label.textContent===(f.id===want.id?"":"Catch form: "+want.name),"Label "+f.id);
  assert(ui.raidNormal.textContent===actual[1]+" CP"&&ui.raidBoosted.textContent===actual[3]+" CP"&&ui.raidNormalMin.textContent==="Min. "+actual[0]+" CP"&&ui.raidBoostedMin.textContent==="Min. "+actual[2]+" CP"&&ui.raidWeather.textContent==="Boosted by: "+w,"Render CP/weather "+f.id);
  const d=runtime.raidDamage(f.types);assert(same(ui.raidWeak.rendered,[2,1].map(n=>[n,d[n]||[]]))&&same(ui.raidResist.rendered,[-1,-2,-3].map(n=>[n,d[n]||[]]))&&same(ui.raidNeutralTypes.children,d[0]||[]),"Render boss damage "+f.id);checks.ui++;
 }
 const clone=x=>JSON.parse(JSON.stringify(x));
 assert(runtime.validateDatabase(db,db)===db,"Old schema rejected");checks.db++;
 const fixture={timestamp:db.data.source.timestamp,pokemon:db.data.groups.flatMap(g=>g.forms.map(f=>({speciesId:f.id,speciesName:f.name,dex:g.dex,released:true,tags:[],baseStats:{atk:f.stats[0],def:f.stats[1],hp:f.stats[2]},types:f.types}))),shadowPokemon:db.data.groups.flatMap(g=>g.forms.filter(f=>f.shadow).map(f=>f.id))};
 for(const m of db.megaForms){const g=db.data.groups.find(g=>g.dex===m.dex),f=g.forms.find(f=>f.id===m.catchId),suffix=m.id.endsWith("_mega_x")?"Mega X":m.id.endsWith("_mega_y")?"Mega Y":m.kind==="primal"?"Primal":"Mega";fixture.pokemon.push({speciesId:m.id,speciesName:f.name+" ("+suffix+")",dex:m.dex,released:true,tags:["mega"],types:m.types})}
 const generate=new Function("db","gm","pokemonJS","source",genBody+"\nreturn buildDatabase(db,gm,pokemonJS,source);");
 const cpmsJS="var cpms = "+JSON.stringify(db.data.cpms)+";";
 // Explicitly remove the known metadata to exercise a legacy database even if the embedded data is later refreshed.
 const legacy=clone(db);for(const g of legacy.data.groups)for(const f of g.forms)if(known.has(f.id))delete f.catchId;
 const next=generate(legacy,fixture,cpmsJS,{});
 assert(next.version===legacy.version+1,"Mapping-only revision not created");checks.db++;
 assert(runtime.validateDatabase(next,db)===next,"New data rejected");checks.db++;
 const all=next.data.groups.flatMap(g=>g.forms);
 for(const [id,target] of known){assert(all.find(f=>f.id===id).catchId===target,"Generator mapping "+id);checks.db++}
 assert(same(db.data.rank1,next.data.rank1),"PvP rank index changed");checks.db++;
 assert(generate(next,fixture,cpmsJS,{})===next,"Identical update creates revision");checks.db++;
 const updated=runtime.raidBuildGroups(next.data.groups,next.megaForms);
 for(const [i,g] of updated.entries())for(const [j,f] of g.forms.entries()){assert(f.id===groups[i].forms[j].id&&runtime.raidCatchForm(g,f).id===runtime.raidCatchForm(groups[i],groups[i].forms[j]).id,"Generated database changes encounter "+f.id)}
 checks.db++;
 const get=(x,id)=>x.data.groups.flatMap(g=>g.forms).find(f=>f.id===id);
 for(const value of ["kyurem_white","zacian_hero",null,"missing_form"]){let bad=clone(next);get(bad,"kyurem_black").catchId=value;expectThrow(()=>runtime.validateDatabase(bad,db),"App accepted bad mapping");expectThrow(()=>generate(bad,fixture,cpmsJS,{}),"Generator accepted bad mapping")}
 let bad=clone(next);get(bad,"kyurem").catchId="kyurem_black";expectThrow(()=>runtime.validateDatabase(bad,db),"Chained mapping accepted");
 bad=clone(db);bad.data.groups.find(g=>g.dex===646).forms=bad.data.groups.find(g=>g.dex===646).forms.filter(f=>f.id!=="kyurem");expectThrow(()=>runtime.raidBuildGroups(bad.data.groups,bad.megaForms),"Missing target accepted");
 bad=clone(fixture);bad.pokemon=bad.pokemon.filter(p=>p.speciesId!=="kyurem");expectThrow(()=>generate(db,bad,cpmsJS,{}),"Upstream disappearance accepted");
 assert(html.includes('id="raidCatchLabel" class="raidCatchLabel pvpNote" hidden'),"Missing hidden label markup");checks.ui++;
 return checks;
}
const read=name=>fs.readFileSync(new URL('../'+name,import.meta.url),'utf8');
console.log(JSON.stringify(runRaidTests(read('index.html'),read('sw.js'),read('scripts/update-pokemon-data.mjs'),process.argv[2]?fs.readFileSync(process.argv[2],'utf8'):null),null,2));
