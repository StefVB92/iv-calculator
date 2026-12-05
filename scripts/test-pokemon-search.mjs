// Run: node scripts/test-pokemon-search.mjs [optional Build 2 index.html]
// Mock DOM and CSS source assertions only; no real browser layout checks.
import fs from 'node:fs';
function runSearchTests(html,sw,baseline){
 const counts={syntax:0,groupNames:0,dex:0,formNames:0,aliases:0,partial:0,ui:0,contrast:0,css:0,unchanged:0,regional:0,ordinaryPreference:0,explicitVariants:0};
 const assert=(ok,msg)=>{if(!ok)throw Error(msg)};
 const line=(s,p)=>{const l=s.split('\n').find(x=>x.startsWith(p));assert(l,'Missing '+p);return l};
 for(const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)){if(/application\/ld\+json/.test(m[1])){JSON.parse(m[2]);counts.syntax++}else if(!/\bsrc\s*=/.test(m[1])){new Function(m[2]);counts.syntax++}}
 new Function(sw);counts.syntax++;
 const ver=html.match(/const VERSION='([^']+)'/)[1],build=html.match(/const BUILD=(\d+);/)[1];
 assert(sw.includes("const VERSION='"+ver+"'")&&sw.includes('const BUILD='+build+';')&&html.includes('Build revision: '+ver+'-'+build),'Build sync');
 const json=p=>JSON.parse(line(html,p).slice(p.length).replace(/;$/,''));
 const data=json('let PVP_DATA='),mega=json('let RAID_MEGA_FORMS=');
 const mapping=html.slice(html.indexOf('/* Raid boss -> encounter form.'),html.indexOf('function raidCatchForm('));
 const source=html.slice(html.indexOf('function pvpSearchText('),html.indexOf('function pvpSearchResults('));
 const code=['const pvpColors=','const pvpPaths=','const pvpEl=','function pvpCard('].map(p=>line(html,p)).join('\n')+'\n'+source+'\n'+mapping;
 const document={createElement(tag){return {tag,children:[],style:{setProperty(k,v){this[k]=v}},append(...items){this.children.push(...items)},querySelector(tag){if(this.tag===tag)return this;for(const c of this.children){const found=c.querySelector?.(tag);if(found)return found}}}}};
 const rt=new Function('document',code+'\nreturn {pvpFindGroups,pvpPreferredForm,pvpSearchCard,pvpCard,pvpColors,raidBuildGroups};')(document);
 const raid=rt.raidBuildGroups(data.groups,mega);
 for(const groups of [data.groups,raid]){
  for(const g of groups){
   assert(rt.pvpFindGroups([g],g.name).includes(g)&&rt.pvpPreferredForm(g,g.name)===null,'Group '+g.name);counts.groupNames++;
   assert(rt.pvpFindGroups(groups,'#'+String(g.dex).padStart(4,'0')).includes(g)&&rt.pvpPreferredForm(g,String(g.dex))===null,'Dex '+g.dex);counts.dex++;
   for(const f of g.forms){
    assert(rt.pvpFindGroups([g],f.name).includes(g),'Exact '+f.name);
    const chosen=rt.pvpPreferredForm(g,f.name)||g.forms[0];assert(chosen.id===f.id,'Exact ID '+f.name+' got '+chosen.name);counts.formNames++;
    let selected;const card=rt.pvpSearchCard(g,f.name,(group,id)=>{selected={group,id}});card.onclick();
    assert(selected.group===g&&selected.id===f.id&&card.querySelector('strong').textContent===(rt.pvpPreferredForm(g,f.name)?f.name:g.name),'Card selection '+f.name);
    assert(card.style['--typeBg']===rt.pvpColors[f.types[0]]+'26','Card colour '+f.name);
    assert(card.children[2].children.map(x=>x.textContent.toLowerCase()).join(',')===f.types.join(','),'Card types '+f.name);counts.ui++;
    const m=f.name.match(/^(.*?)\s*\(([^()]+)\)$/);if(m)for(const q of [m[2]+' '+m[1],m[1]+' '+m[2]]){
     assert(rt.pvpFindGroups([g],q).includes(g)&&rt.pvpPreferredForm(g,q)?.id===f.id,'Alias '+q);counts.aliases++;
    }
   }
  }
  for(const [name,q,id] of [['Raichu','raichu alo','raichu_alolan'],['Meowth','galarian meow','meowth_galarian'],['Necrozma','dawn wings nec','necrozma_dawn_wings'],['Kyurem','black kyur','kyurem_black']]){
   const g=groups.find(g=>g.name===name);assert(rt.pvpFindGroups(groups,q).includes(g)&&rt.pvpPreferredForm(g,q)?.id===id,'Partial '+q);counts.partial++;
  }
 }
 assert(rt.pvpPreferredForm(raid.find(g=>g.name==='Necrozma'),'necrozma d')===null,'Ambiguous fusion');counts.partial++;

 // Regression from the user's Build 3 screenshots: regional search must pick
 // the same ordinary form in both assistants, even if it has a Shadow clone.
 const regional=['alolan','galarian','hisuian','paldean'];
 const raidByDex=new Map(raid.map(g=>[g.dex,g]));
 for(const q of regional){
  const pg=rt.pvpFindGroups(data.groups,q),rg=rt.pvpFindGroups(raid,q);
  assert(pg.map(g=>g.dex).join(',')===rg.map(g=>g.dex).join(','),'Regional group ordering '+q);
  for(const g of pg){
   const f=rt.pvpPreferredForm(g,q),other=raidByDex.get(g.dex),rf=rt.pvpPreferredForm(other,q);
   assert((f?.id||null)===(rf?.id||null),'Regional form parity '+g.name+' '+q);
   let selected;const card=rt.pvpSearchCard(other,q,(group,id)=>{selected=id});card.onclick();
   if(f){assert(selected===f.id&&card.querySelector('strong').textContent===f.name,'Regional card '+g.name);assert(card.children[2].children.map(x=>x.textContent.toLowerCase()).join(',')===f.types.join(','),'Regional types '+g.name)}
   counts.regional++;
  }
 }
 for(const g of data.groups){
  const other=raidByDex.get(g.dex);
  for(const f of g.forms){
   const m=f.name.match(/\(([^()]+)\)$/);if(!m)continue;
   const q=m[1].toLowerCase(),want=rt.pvpPreferredForm(g,q);
   if(want){assert(rt.pvpPreferredForm(other,q)?.id===want.id,'Ordinary form preference '+g.name+' '+q);counts.ordinaryPreference++}
  }
 }
 for(const g of raid)for(const f of g.forms.filter(f=>f.kind!=='normal')){
  assert(rt.pvpPreferredForm(g,f.name)?.id===f.id,'Explicit raid variant '+f.name);
  let selected;const card=rt.pvpSearchCard(g,f.name,(_,id)=>selected=id);card.onclick();
  assert(selected===f.id&&card.querySelector('strong').textContent===f.name,'Explicit variant card '+f.name);counts.explicitVariants++;
 }
 for(const [name,id] of [['Diglett','diglett_alolan'],['Dugtrio','dugtrio_alolan'],['Exeggutor','exeggutor_alolan']]){
  const g=raid.find(g=>g.name===name);assert(rt.pvpPreferredForm(g,'alolan')?.id===id,'Screenshot '+name);
  assert(rt.pvpPreferredForm(g,'Shadow '+name+' (Alolan)')?.id===id+'__raid_shadow','Explicit Shadow '+name);counts.explicitVariants++;
 }
 const contrast=(a,b)=>{const l=h=>[1,3,5].map((p,i)=>{const x=parseInt(h.slice(p,p+2),16)/255;return (x<=.04045?x/12.92:((x+.055)/1.055)**2.4)*[.2126,.7152,.0722][i]}).reduce((a,b)=>a+b);return (Math.max(l(a),l(b))+.05)/(Math.min(l(a),l(b))+.05)};
 for(const c of Object.values(rt.pvpColors)){assert(contrast(c,'#ffffff')>=4.5,'White label contrast '+c);counts.contrast++}
 for(const s of ['html[data-theme="light"] .pvpCard{background:var(--typeBg,#eee)}','flex:0 0 76px;width:76px;height:24px','font-size:11px;line-height:1;padding:0 4px;border-radius:5px','min-width:76px']){assert(html.includes(s),'CSS '+s);counts.css++}
 assert(!html.includes('.raidTypes .pvpType{'),'No raid override');counts.css++;
 if(baseline)for(const p of ['let PVP_DATA=','let RAID_MEGA_FORMS=','function raidBuildGroups(','function raidCatchForm(','function raidUpdateForm(','function raidCP(','function raidWeather(','function raidDamage(','function pvpRank(','function pvpSelect(','const pvpColors=','function raidTypeChip(']){assert(line(html,p)===line(baseline,p),'Unexpected change '+p);counts.unchanged++}
 return counts;
}
console.log(runSearchTests(fs.readFileSync('index.html','utf8'),fs.readFileSync('sw.js','utf8'),process.argv[2]?fs.readFileSync(process.argv[2],'utf8'):null));
