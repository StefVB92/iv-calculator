import fs from 'node:fs';
import assert from 'node:assert/strict';
import '../../pvp-engine.js';
const db=JSON.parse(fs.readFileSync(process.argv[2],'utf8')),legacy=JSON.parse(fs.readFileSync(process.argv[3],'utf8')),html=fs.readFileSync('index.html','utf8');
const slice=(a,b)=>{const i=html.indexOf(a),j=html.indexOf(b,i+a.length);assert(i>=0&&j>i,a);return html.slice(i,j)};
let n=0;
const eq=(a,b)=>{assert.deepEqual(a,b);n++},ok=x=>{assert.ok(x);n++};
const data=db.data,model=IVPvP.evolutionModel(data),opts={score:75,cp:95,list:'soft',check:'off'};
const {rank1MatchCP,rank1FilteredGroups}=new Function('IVPvP',slice('function rank1MatchCP(','function rank1ViewState(')+'return {rank1MatchCP,rank1FilteredGroups} ')({...IVPvP,rank(){throw Error('Detection must not rank 4096 combinations')}});
const ivs=[15,15,15],g=rank1FilteredGroups(data,model,ivs,opts),all=rank1FilteredGroups(data,model,ivs,{score:0,cp:0});
eq(g.map(x=>x.cap),[500,1500,2500]);
const get=(groups,cap,id)=>groups.find(g=>g.cap===cap).performance.get(id);
ok(!get(g,500,'caterpie'));ok(!get(g,500,'magikarp'));ok(get(g,500,'cosmog').scoreWarning);
ok(!get(g,1500,'slowpoke').scoreWarning);ok(get(g,1500,'slowpoke').cpUtilization<95);
ok(get(g,1500,'sandshrew_alolan'));ok(get(all,500,'magikarp'));
eq(g.map(x=>x.ids),rank1FilteredGroups(data,model,ivs,{...opts,list:'off',check:'hard'}).map(x=>x.ids));
const strict=rank1FilteredGroups(data,model,ivs,{score:100,cp:100});
ok(!get(strict,500,'cosmog'));ok(!get(strict,500,'caterpie'));
eq(new Set(g.flatMap(x=>x.ids)).size,84);eq(g.map(x=>x.ids.length),[1,25,58]);
ok(g.flatMap(x=>[...x.performance.values()]).some(x=>x.score===null&&x.cpUtilization>=95));
ok(!g.flatMap(x=>[...x.performance.values()]).some(x=>x.score===null&&x.cpUtilization<95));
// Hard uses CP only for an unknown score; Extra Hard rejects missing data.
ok(IVPvP.optimizeResult({cp:100},null,1500,opts).excluded);
for(const key of ['list','check']){const extra=rank1FilteredGroups(data,model,ivs,{...opts,[key]:'extra-hard'});ok(extra.flatMap(g=>[...g.performance.values()]).every(x=>x.score>=75&&x.pvpRank!==null));ok(!get(extra,500,'cosmog'));ok(get(extra,1500,'wobbuffet'));}
ok(IVPvP.optimizeResult({cp:1500},{score:74,rank:1},1500,opts).excluded);ok(!IVPvP.optimizeResult({cp:1000},{score:75,rank:1},1500,opts).extraExcluded);ok(IVPvP.optimizeResult({cp:1500},{score:80,rank:null},1500,opts).extraExcluded);
ok(!get(g,500,'mewtwo')); // not eligible for Little Cup
for(const combination of [ivs,[0,15,15],[0,14,15],[1,15,14]]){
 const groups=rank1FilteredGroups(data,model,combination,opts);
 for(const group of groups){
  const indexed=new Set(IVPvP.matches(data,combination).find(g=>g.cap===group.cap).ids);
  ok(group.ids.every(id=>indexed.has(model.identities.get(id).ivId)&&model.eligible(id,group.cap)));
  eq(group.ids.length,new Set(group.ids).size);
  ok(group.ids.every(id=>{const x=group.performance.get(id);return x.score!==null?x.score>=75:x.cpUtilization>=95}));
  for(const id of group.ids.slice(0,2)){
   const form=model.identities.get(id).form;
   const row=IVPvP.rank(form.stats,data.cpms,group.cap).find(r=>r.ivs.join()===combination.join());
   eq(row.rank,1);eq(rank1MatchCP(form.stats,data.cpms,combination,group.cap),row.cp);eq(get(groups,group.cap,id).cp,row.cp);eq(get(groups,group.cap,id).level,row.level);
  }
 }
}
const shadow=rank1FilteredGroups(data,model,[0,14,15],opts);
ok(!get(shadow,500,'ekans'));ok(get(shadow,500,'ekans_shadow'));
ok(!get(shadow,500,'ekans_shadow').scoreWarning);
for(const [base,exactIds] of [['maushold',['maushold_family_of_three','maushold_family_of_four']],['toxtricity',['toxtricity_amped','toxtricity_low_key']],['rockruff',['rockruff','rockruff_dusk_eligible']]]){
 const form=model.identities.get(base).form,cap=1500,iv=IVPvP.rank(form.stats,data.cpms,cap)[0].ivs;
 const group=rank1FilteredGroups(data,model,iv,{score:0,cp:0}).find(x=>x.cap===cap);
 ok(exactIds.every(id=>group.ids.includes(id)));if(!exactIds.includes(base))ok(!group.ids.includes(base));
}
const restricted=IVPvP.evolutionModel(data,new Map([['form:caterpie','announced']]));
ok(!rank1FilteredGroups(data,restricted,ivs,opts).some(g=>g.ids.includes('caterpie')));
const old=IVPvP.evolutionModel(legacy.data);
eq(rank1FilteredGroups(legacy.data,old,ivs,{score:0,cp:0}).map(g=>g.ids),IVPvP.matches(legacy.data,ivs).map(g=>g.ids));
ok(rank1FilteredGroups(legacy.data,old,ivs,{score:100,cp:100}).flatMap(g=>[...g.performance.values()]).every(x=>x.score===null&&x.cpUtilization===100));
const runtime=new Function('IVPvP','data','model',`
const node=(tag='',cls='',text='')=>({tag,cls,text,children:[],dataset:{},hidden:false,open:false,scrollTop:0,value:'',append(...a){this.children.push(...a)},replaceChildren(...a){this.children=a},querySelector(c){return this.children.find(x=>'.'+x.cls===c||x.tag===c)},querySelectorAll(c){return c==='details[open]'?this.children.filter(x=>x.tag==='details'&&x.open):[]},setAttribute(k,v){this[k]=v},showModal(){this.open=true},close(){this.open=false;this.onclose?.()},addEventListener(e,fn){if(e==='close')this.onclose=fn},after(){},remove(){}});
const nodes=new Map(),$=id=>{if(!nodes.has(id))nodes.set(id,node());return nodes.get(id)};
const pvpEl=node,leagueMark=cap=>node('span','leagueMark',cap),document={createTextNode:t=>node('text','',t)},pvpLeagues={500:'Little',1500:'Great',2500:'Ultra'};
const pvpCard=(group,form,action,kind,choose,cap,stageLabel)=>({...node('card','pvpCard',form.name),children:[{...node('span','pvpCardText'),children:[{...node('strong','',''),textContent:form.name},{...node('span','pvpDexLine'),children:[node('small','','#'+String(group.dex).padStart(4,'0'))]}]},node('span','pvpIcon')],id:form.id,action,kind,cap,stageLabel});
let pvpEvolution=model,PVP_DATA=data,pvpForms=new Map([...model.identities].map(([id,e])=>[id,{group:e.group,form:e.form}])),vals=[15,15,15],calculated=true,pvpMatchSnapshot=null,pvpFromMatches=false,pvpFromTop=false,pvpComparisons={list:null,check:null};
const settings={pvpDetect:true,list:'off',check:'soft',score:75,cp:95},favoriteLeagueLabels={500:'Little',1500:'Great',2500:'Ultra'};
let pvpGroup=null,checkCalls=0;
const setModuleHeadingIcon=()=>{},cloneModuleIcon=()=>node(),pvpOptimizeSettings=()=>settings,pvpSelect=(group,id)=>{pvpGroup=group;$('pvpForm').value=id;pvpUpdateForm()},pvpSetMode=mode=>{$('pvpMode').value=mode},pvpRank=()=>{},pvpCheck=()=>{checkCalls++;$('pvpCheckResult').data=pvpComparison('check',[0,1,2].map(i=>Number($('pvpIV'+i).value))).result};

`+slice('function pvpUpdateForm(','function pvpRank(')+slice('function performanceInfoButton(','function pvpPerformance(')+slice('function rank1MatchCP(','let pvpFromMatches=false;')+slice('function pvpRankDetail(','function topOpenDetail(')+slice(" $('pvpBack').onclick=".trim(),"$('backImport').onclick=")+slice('function pvpComparison(','function pvpStageTitle(')+slice('function pvpStageTitle(','function pvpConditionText(')+`
return {$,settings,order:rank1MatchOrder,refresh:refreshPvPMatches,snapshot:()=>pvpMatchSnapshot,compare:pvpComparison,checks:()=>checkCalls,calc:v=>calculated=v,renderGroups:groups=>{pvpMatchSnapshot={ivs:[15,15,15],groups};showRank1Matches()}};
`)(IVPvP,data,model);
const r=runtime,{$}=r;
const leagueCards=details=>details.children.find(e=>e.cls==='pvpList rankedCardList').children;
r.refresh();eq($('rankBadgeCount').textContent,new Set(r.snapshot().groups.flatMap(g=>g.ids)).size+' Rank 1');ok(!$('pvpMatchLink').hidden);
$('pvpMatchLink').onclick();ok($('pvpMatchesDialog').open);
const leagueDetails=()=>$('pvpMatchesBody').children.filter(e=>e.tag==='details');ok(leagueDetails().every(e=>!e.open));
const originalGroups=r.snapshot().groups;r.renderGroups([originalGroups[0]]);eq(leagueDetails().map(e=>e.open),[true]);r.renderGroups([originalGroups[1]]);eq(leagueDetails().map(e=>e.open),[false]);r.renderGroups(originalGroups);ok(leagueDetails().every(e=>!e.open));
const matchInfo=$('pvpMatchesBody').children.find(e=>e.cls==='pvpPerformanceInfoRow').children.at(-1);matchInfo.onclick();ok($('pvpPerformanceInfoDialog').open);$('pvpPerformanceInfoDialog').close();ok($('pvpMatchesDialog').open);
// Visible cards, not the underlying index, must be sorted within each league.
for(const group of r.snapshot().groups.filter(g=>g.ids.length)){
 const cards=leagueCards($('pvpMatchesBody').children.find(e=>e.dataset.cap===String(group.cap)));
 eq(cards.length,group.ids.length);
 const ranks=cards.map(c=>group.performance.get(c.id).pvpRank??Infinity);
 ok(ranks.every((v,i)=>!i||ranks[i-1]<=v));
 for(const c of cards){const perf=group.performance.get(c.id);eq(c.children[0].children[0].textContent,c.text);eq(c.children[0].children.at(-1).text,'Performance Rank '+(perf.pvpRank===null?'N/A':'#'+perf.pvpRank));eq(c.children[0].querySelector('.pvpDexLine').querySelector('small').children[0].text,' · Score '+(perf.score===null?'N/A':perf.score+'/100'));}
}
const sample=[['z','Zulu',null],['b','Beta',9],['a','Alpha',9],['c','Charlie',1],['d','Delta',null]].map(([id,name,rank])=>({form:{id,name},rank}));
const perf=new Map(sample.map(e=>[e.form.id,{pvpRank:e.rank}]));
eq(sample.sort((a,b)=>r.order(a,b,perf)).map(e=>e.form.id),['c','a','b','d','z']);
const little=$('pvpMatchesBody').children.find(e=>e.dataset.cap==='500');little.open=true;$('pvpMatchesBody').scrollTop=123;
const card=leagueCards(little).find(e=>e.id==='cosmog');eq(card.kind,'pvp');eq(card.cap,'500');ok(card.children[0].children.at(-1).cls.includes('pvpPerformanceWarning'));eq(card.children[0].children.at(-1).text,'Performance Rank N/A');const scoreMark=card.children[0].querySelector('.pvpDexLine').querySelector('small').children[0];eq(scoreMark.text,' · Score N/A');ok(scoreMark.cls.includes('pvpPerformanceWarning'));
card.action();ok(!$('pvpMatchesDialog').open&&$('pvpDialog').open);eq($('pvpForm').value,'cosmog');eq($('pvpLeague').value,'500');eq($('pvpTitle').textContent,'Rank 1 PvP match');eq($('pvpDialog').dataset.rankDetail,'true');ok(!$('rank1DetailSummary').hidden);
const detail=$('rank1DetailSummary').children,assessment=get(r.snapshot().groups,500,'cosmog');
eq(detail[0].text,'Rank #1');eq(detail[1].children.map(c=>c.children.map(x=>x.text)),[['IVs','15/15/15'],['Level',String(assessment.level)],['CP',String(assessment.cp)]]);
eq(detail.slice(2).map(c=>c.children.map(x=>x.text)),[['Performance Rank','N/A'],['Performance Score','N/A'],['CP utilization',assessment.cpUtilization.toFixed(1)+'%']]);
detail[2].children[0].children[0].onclick();ok($('pvpPerformanceInfoDialog').open);$('pvpPerformanceInfoDialog').close();ok($('pvpDialog').open);
eq(detail[3].children[1].cls,'pvpPerformanceWarning');eq(r.settings.check,'soft');
eq(r.checks(),0);
const selected=$('pvpSelected').children[0];eq(selected.id,'cosmog');ok(typeof selected.action==='function');selected.action();
eq($('pvpTitle').textContent,'PvP IV Search');eq($('pvpDialog').dataset.rankDetail,'false');ok($('rank1DetailSummary').hidden);
eq($('pvpForm').value,'cosmog');eq($('pvpLeague').value,'500');eq($('pvpMode').value,'check');eq([0,1,2].map(i=>$('pvpIV'+i).value),['15','15','15']);eq(r.checks(),1);
ok($('pvpCheckResult').data.stages.some(s=>s.id==='cosmog'&&s.row.rank===1));eq($('pvpSelected').children[0].action,null);eq($('pvpSelected').children[0].stageLabel,'Basic');
// Search changes must not change the original match returned to.
$('pvpForm').value='mewtwo';$('pvpLeague').value='2500';
$('pvpBack').onclick();ok($('pvpDialog').open&&!$('pvpMatchesDialog').open);eq($('pvpForm').value,'cosmog');eq($('pvpLeague').value,'500');eq($('pvpDialog').dataset.rankDetail,'true');eq($('rank1DetailSummary').children[0].text,'Rank #1');eq(r.checks(),1);

$('pvpBack').onclick();ok($('pvpMatchesDialog').open);eq($('pvpDialog').dataset.rankDetail,'false');ok($('rank1DetailSummary').hidden);eq($('rank1DetailSummary').children.length,0);eq($('pvpMatchesBody').scrollTop,123);ok($('pvpMatchesBody').children.find(e=>e.dataset.cap==='500').open);
leagueCards($('pvpMatchesBody').children.find(e=>e.dataset.cap==='500')).find(e=>e.id==='cosmog').action();
r.settings.pvpDetect=false;r.refresh();ok(!$('pvpDialog').open&&$('rank1DetailSummary').hidden);
r.settings.pvpDetect=true;r.refresh();$('pvpMatchLink').onclick();
leagueCards($('pvpMatchesBody').children.find(e=>e.dataset.cap==='500')).find(e=>e.id==='cosmog').action();
$('pvpSelected').children[0].action();$('pvpDialog').close();ok(!$('pvpDialog').open&&!$('pvpMatchesDialog').open);
$('pvpMatchLink').onclick();leagueCards($('pvpMatchesBody').children.find(e=>e.dataset.cap==='500')).find(e=>e.id==='cosmog').action();
$('pvpBack').onclick();ok($('pvpMatchesDialog').open&&!$('pvpDialog').open);

r.settings.pvpDetect=true;r.refresh();$('pvpMatchLink').onclick();
const unknownGroup=r.snapshot().groups.find(g=>[...g.performance.values()].some(x=>x.score===null)),unknownId=unknownGroup.ids.find(id=>unknownGroup.performance.get(id).score===null);
leagueCards($('pvpMatchesBody').children.find(e=>e.dataset.cap===String(unknownGroup.cap))).find(e=>e.id===unknownId).action();
eq($('rank1DetailSummary').children[3].children[1].text,'N/A');eq($('rank1DetailSummary').children[3].children[1].cls,'pvpPerformanceWarning');
$('pvpBack').onclick();
r.settings.score=100;r.settings.cp=100;r.refresh();eq(r.snapshot(),null);ok(!$('pvpMatchesDialog').open);
r.settings.pvpDetect=false;r.refresh();ok($('pvpMatchLink').hidden&&!$('pvpMatchesDialog').open);eq(r.snapshot(),null);
r.settings.pvpDetect=true;r.calc(false);r.refresh();ok($('pvpMatchLink').hidden);
ok(html.includes('before.pvpOptimizeScore!==settings.pvpOptimizeScore||before.pvpOptimizeCP!==settings.pvpOptimizeCP'));
ok(html.includes('[data-rank-detail="true"]'));
ok(html.includes("if(kind)el.append(favoriteStar(kind,form,chooseForms?group:null,context))"));
ok(html.includes("if(kind&&action){const open=pvpEl('button','favoriteSelect')"));
ok(html.includes('.favoriteSelect{position:absolute;inset:0;')&&html.includes('position:relative;z-index:2}'));
console.log('E3: '+n+'/'+n+' focused Rank 1 checks passed (actual index, CP parity and simulated navigation).');
