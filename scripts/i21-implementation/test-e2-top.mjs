import fs from 'node:fs';
import assert from 'node:assert/strict';
import '../../pvp-engine.js';
const db=JSON.parse(fs.readFileSync(process.argv[2],'utf8')),legacy=JSON.parse(fs.readFileSync(process.argv[3],'utf8')),html=fs.readFileSync('index.html','utf8');
const slice=(a,b)=>{const i=html.indexOf(a),j=html.indexOf(b,i+a.length);assert(i>=0&&j>i,a);return html.slice(i,j)};
let n=0,rankCalls=0;
const eq=(a,b)=>{assert.deepEqual(a,b);n++},ok=x=>{assert.ok(x);n++};
const api={...IVPvP,rank:(...args)=>{rankCalls++;return IVPvP.rank(...args)}};
const runtime=new Function('IVPvP','db','legacy',`
const node=(tag='',cls='',text='')=>({tag,cls,text,children:[],dataset:{},hidden:false,value:'',scrollTop:0,open:false,events:{},setAttribute(k,v){this[k]=v},append(...a){this.children.push(...a)},replaceChildren(...a){this.children=a},querySelector(c){return this.children.find(x=>'.'+x.cls===c||x.tag===c)},showModal(){this.open=true},close(){this.open=false;this.events.close?.()},addEventListener(e,fn){this.events[e]=fn},blur(){},after(){},remove(){}});
const nodes=new Map(),$=id=>{if(!nodes.has(id))nodes.set(id,node());return nodes.get(id)};
const pvpEl=node,leagueMark=cap=>node('span','leagueMark',cap),cloneModuleIcon=()=>node(),favoriteLeagueLabels={500:'Little',1500:'Great',2500:'Ultra',master:'Master'};
const pvpCard=(group,form,action,kind,choose,cap)=>({...node('card','pvpCard',form.name),children:[{...node('span','pvpCardText'),children:[{...node('strong','',''),textContent:form.name},{...node('span','pvpDexLine'),children:[node('small','','#'+String(group.dex).padStart(4,'0'))]}]},node('span','pvpIcon')],id:form.id,action,kind,cap});
const pvpColors=Object.fromEntries('normal fire water electric grass ice fighting poison ground flying psychic bug rock ghost dragon dark steel fairy'.split(' ').map(x=>[x,'']));
let PVP_DATA=db.data,pvpEvolution,pvpForms,pvpGroup={},pvpComparisons={list:null,check:null},pvpFromMatches=false,refreshes=0;
const settings={list:'hard',check:'hard',score:75,cp:95},pvpOptimizeSettings=()=>settings;
const syncLeagueDropdown=()=>{},returnToPvPAssistant=()=>$('pvpAssistantDialog').showModal();
const pvpSelect=(group,id)=>{pvpGroup=group;$('pvpForm').value=id;pvpUpdateForm()},pvpRefreshEvolution=()=>refreshes++,pvpRank=()=>{},rank1OpenSearch=()=>{};
`+slice('function pvpCatalog(','let initialPvPCatalog=')+
slice('function pvpSearchText(','function pvpSearchRank(')+
slice('function pvpUpdateForm(','function pvpRank(')+slice('function pvpComparison(','function pvpRenderComparison(')+
slice('function pvpRankedCardInfo(','let pvpMatchReturnView=')+slice('let topLimit=10,','$(\'pvpIVSearchOpen\').onclick=')+slice("$('pvpBack').onclick=","$('backImport').onclick=")+`
function install(data,availability=new Map()){PVP_DATA=data;const catalog=pvpCatalog(data,availability);pvpEvolution=catalog.model;pvpForms=catalog.forms}
install(db.data);$('topLeague').value='1500';$('topType').value='all';$('pvpLeague').value='2500';
return {$,rankCard:(rank)=>{const c=pvpCard({dex:1},{name:"Test"},null,"pvp",false,"1500");pvpRankedCardInfo(c,rank,90,[0,15,15]);return c},entries:(cap,q='',type='all')=>topRankedEntries(pvpEvolution,pvpForms,cap,q,type),install,refresh:topRefreshCatalog,render:topRender,compare:pvpComparison,stageResults:pvpStageResults,model:()=>pvpEvolution,settings,refreshes:()=>refreshes,legacy:()=>install(legacy.data),cache:()=>topRankCache.size};
`)(api,db,legacy);
const r=runtime,{$}=r;
eq($('topType').children.length,18);
$('topPerformanceInfo').children[0].onclick();ok($('pvpPerformanceInfoDialog').open);$('pvpPerformanceInfoDialog').close();
for(const league of ['500','1500','2500','master']){
 const entries=r.entries(league),cap=league==='master'?Infinity:Number(league);
 ok(entries.length>10);ok(entries.every((e,i)=>!i||entries[i-1].perf.rank<=e.perf.rank));
 ok(entries.every(e=>r.model().eligible(e.id,cap)&&r.model().performance(e.id,cap)===e.perf));
 $('topLeague').value=league;const start=rankCalls;r.render(true);eq($('topList').children.length,10);
 ok(rankCalls-start<=10&&rankCalls-start>0);
 eq($('topList').children.map(c=>c.id),entries.slice(0,10).map(e=>e.id));
 ok($('topList').children.every(c=>c.kind==='pvp'&&c.cap===league&&c.children[0].querySelector('.pvpDexLine').querySelector('small').children.some(x=>/^ · Score \d+(?:\.\d+)?\/100$/.test(x.text))&&/^IVs \d+\/\d+\/\d+$/.test(c.children[0].children.at(-1).text)&&!/^#\d+ /.test(c.children[0].children[0].textContent)&&c.children[1].children[0].text===String(entries.find(e=>e.id===c.id).perf.rank)&&c.children[1].children[0].dataset.digits===String(c.children[1].children[0].text.length)));
}
for(const rank of [1,42,142,1234,12345]){const card=r.rankCard(rank),mark=card.children[1].children[0];eq(mark.text,String(rank));eq(mark.dataset.digits,String(String(rank).length));eq(card.children[0].children[0].textContent,'Test')}
const alphabetical=r.entries('1500','a');ok(alphabetical.length>10);ok(alphabetical.every((e,i)=>!i||alphabetical[i-1].group.name.localeCompare(e.group.name,'en')<=0));ok(alphabetical.some((e,i)=>i&&alphabetical[i-1].perf.rank>e.perf.rank));
$('topLeague').value='1500';$('pvpAssistantDialog').showModal();$('pvpTopPerformersOpen').onclick();ok($('topDialog').open&&!$('pvpAssistantDialog').open);
const first=$('topList').children.map(c=>c.id),start=rankCalls;
$('topBody').scrollTop=123;$('topMore').onclick();eq($('topList').children.length,20);eq($('topList').children.slice(0,10).map(c=>c.id),first);
ok(rankCalls-start<=10);eq($('topBody').scrollTop,123);
const beyond=r.entries('1500')[40];$('topQuery').value=String(beyond.group.dex);$('topQuery').oninput();ok($('topList').children.some(c=>c.id===beyond.id));eq($('topBody').scrollTop,0);
$('topQuery').value='a';$('topQuery').oninput();eq($('topList').children.map(c=>c.id),alphabetical.slice(0,10).map(e=>e.id));$('topQuery').value='';$('topQuery').oninput();eq($('topList').children.map(c=>c.id),first);
$('topQuery').value='Alolan Raichu';$('topQuery').oninput();ok($('topList').children.some(c=>c.id==='raichu_alolan'));
$('topType').value='electric';$('topType').onchange();ok($('topList').children.some(c=>c.id==='raichu_alolan'));
$('topType').value='fire';$('topType').onchange();eq($('topList').children[0].text,'No matching Pokémon.');
$('topQuery').value='';$('topType').value='water';$('topType').onchange();ok($('topList').children.every(c=>r.entries('1500','','water').some(e=>e.id===c.id)));
$('topType').value='all';$('topType').onchange();
const card=$('topList').children[0];$('topBody').scrollTop=77;card.action();ok($('pvpDialog').open&&$('topDialog').open);
eq($('pvpForm').value,card.id);eq($('pvpLeague').value,'1500');eq($('pvpDialog').dataset.topDetail,'true');
ok(!$('pvpTopReport').hidden);eq(r.settings.list,'hard');
const state=r.compare('list');eq(state.result.mode,'off');eq(state.result.stages.map(s=>s.id),[card.id]);
const section=r.stageResults(state.result.stages[0],'list',true);
const rows=section.children.find(c=>c.children[0]?.tag==='table');eq(rows.children[0].children[1].children.length,3);
const check=r.compare('check',[10,12,14]);eq(check.result.stages.map(s=>s.id),[card.id]);eq(check.result.stages[0].row.ivs,[10,12,14]);
const selected=$('pvpSelected').children[0];eq(selected.id,card.id);eq(typeof selected.action,'function');selected.action();eq($('pvpDialog').dataset.topDetail,'false');eq($('pvpTitle').textContent,'PvP IV Search');eq($('pvpSelected').children[0].action,null);eq($('pvpLeague').value,'1500');eq(r.refreshes(),1);eq(r.compare('list').result.mode,'hard');eq($('pvpForm').value,card.id);
$('pvpBack').onclick();ok(!$('pvpDialog').open&&$('topDialog').open);eq($('pvpLeague').value,'2500');eq($('topBody').scrollTop,77);
eq($('topQuery').value,'');eq($('topType').value,'all');
card.action();$('pvpTopReport').onclick();eq($('pvpDialog').dataset.topDetail,'false');$('pvpBack').onclick();
const unavailable=r.model().identities.get(card.id).ivId;
card.action();r.install(db.data,new Map([['form:'+unavailable,'announced']]));r.refresh();
ok(!$('pvpDialog').open&&$('topDialog').open);ok(!$('topList').children.some(c=>c.id===card.id));
$('topClose').onclick();eq(r.cache(),0);eq($('topList').children.length,0);
r.legacy();r.render(true);ok($('topList').children[0].text.includes('not available'));ok($('topMore').hidden);
ok(html.includes("['pvpDialog','pvpMatchesDialog','topDialog','raidDialog'].some"));
ok(html.includes("$('pvpDialogRefresh').onclick=$('topDialogRefresh').onclick=$('raidDialogRefresh').onclick"));
ok(html.includes('data-top-detail="true"'));
console.log('E2: '+n+'/'+n+' focused Top Performers checks passed (actual Rev6 engine/data, simulated DOM).');
