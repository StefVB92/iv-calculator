import fs from 'node:fs';
// Build 8: exclusive release/tour/discovery routes and capacity safety regression.
async function testCapacityOffers(html){
 let n=0;const check=(x,m)=>{if(!x)throw Error(m);n++};
 const block=(a,b)=>{const i=html.indexOf(a),j=html.indexOf(b,i);if(i<0||j<=i)throw Error('Missing '+a);return html.slice(i,j)};
 class E{
  constructor(tag=''){this.tag=tag;this.children=[];this.attrs={};this.dataset={};this.hidden=false;this.open=false;this.textContent='';this.listeners={}}
  append(...x){for(const e of x)e.parent=this;this.children.push(...x)} replaceChildren(...x){this.children=[];this.append(...x)} get firstElementChild(){return this.children[0]||null} remove(){if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this)} focus(){} setAttribute(k,v){this.attrs[k]=v}
  addEventListener(k,f){(this.listeners[k]||=[]).push(f)} showModal(){this.open=true} close(){this.open=false;for(const f of this.listeners.close||[])f()}
  walk(){return this.children.flatMap(x=>[x,...x.walk()])}
  querySelector(q){return this.walk().find(x=>q.startsWith('.')?x.className?.split(' ').includes(q.slice(1)):x.tag===q)||null}
  querySelectorAll(q){return this.walk().filter(x=>x.tag===q)}
 }
 const nodes=new Map();
 const $=id=>{for(const root of nodes.values()){const dynamic=root.walk().find(e=>e.id===id);if(dynamic)return dynamic}if(!nodes.has(id))nodes.set(id,new E());return nodes.get(id)};
 const settingsBar=$('historyCapacityOptions');
 for(const k of [20,50,100,150]){const e=new E('button');e.dataset.capacity=String(k);settingsBar.append(e)}
 const intro=new E('p');intro.className='featureIntro';$('featureBody').append(intro);$('pvpDetect').onchange=()=>{};
 const document={createElement:t=>new E(t),createElementNS:(_,t)=>new E(t),querySelectorAll(q){
  const all=[...new Set([...nodes.values()].flatMap(x=>[x,...x.walk()]))];
  if(q==='#historyCapacityOptions button,.offeredHistoryCapacityOptions button')return [...settingsBar.children,...all.filter(x=>x.className==='offeredHistoryCapacityOptions').flatMap(x=>x.children)];
  if(q==='.offeredHistoryCapacityDescription')return all.filter(x=>x.className?.includes('offeredHistoryCapacityDescription'));
  return [];
 }};
 const fresh=(historyCount=0,capacity=100,keep=true,choice)=>({settings:{keepHistory:keep,historyCapacity:capacity,featureChoices:{quickTour:'chosen',rank1Detection:'chosen',doNotPrompt:'chosen',...(choice?{historyCapacity:choice}:{})}},history:Array.from({length:historyCount},(_,i)=>({id:String(i)}))});
 const state={data:fresh(),fail:false,writes:0,version:'1.9.1',previous:'1.9.0',release:true};
 const code=block('const HISTORY_CAPACITIES=','const LEGACY_USER_KEYS=')+block('let settingsFromHistory=','\nfunction openSettings(')+block('async function finishHistoryRelease(','\nfunction versionGreater(')+block('function versionGreater(','\nlet previousRelease=')+block('function showWhatsNew(){','\npages.updates')+block('const FEATURE_REGISTRY=','\nconst tourSteps =')+block('const tourSteps = [','\nconst isIOS =')+block('function readTourProgress() {','\npages.updates[1]');
 const setup=function(){
 let settings,sharedState,storageWritable=true,VERSION,previousKnown,showRelease,incomingUpdate=true,tourIndex=-1,tourOrigin='setup';
 const whatsNew=$('whatsNewDialog'),tourVersion='1.8.6',updateChoice=$('updateChoiceDialog');
 const releaseNotes=[{version:'1.9.2'},{version:'1.9.1'}];
 const clone=x=>JSON.parse(JSON.stringify(x)),cloneUser=clone;
 function normalizeUserSettings(s){return {keepHistory:true,historyCapacity:100,autoUpdates:false,...s,featureChoices:{...(s?.featureChoices||{})}}}
 function refreshSharedState(){sharedState=clone(state.data);settings=normalizeUserSettings(sharedState.settings)}
 async function editUserState(edit){if(state.fail)return false;const d=clone(state.data);try{edit(d)}catch{return false}state.data=d;state.writes++;refreshSharedState();return true}
 const whatsNewElement=note=>{const el=document.createElement('article');el.className='releaseEntry';el.textContent=note.version;return el};
 const rememberRelease=()=>{},syncAutoInstallSetting=()=>{},saveSettings=()=>{state.data.settings=clone(settings);return Promise.resolve(true)},onUpdatePreference=()=>{},refreshPvPMatches=()=>{},writeSharedField=(field,value)=>{state.data[field]=clone(value);sharedState=clone(state.data);return Promise.resolve(true)},showHelp=()=>{};
 refreshSharedState();VERSION=state.version;previousKnown=state.previous;showRelease=state.release;
 };
 const tail=function(){
 return {showWhatsNew,openFeatures,finishFeatures,syncHistoryCapacity,requestHistoryCapacity,acknowledgeHistoryCapacity,historyCapacityOfferPending,historyCapacityReleaseRoute,changeHistoryCapacity,refreshSharedState,renderHistoryCapacityOffer,rememberHistoryCapacityOffer,commitHistoryCapacity,settings:()=>settings,reset(next,version,previous){state.data=clone(next);state.version=VERSION=version;previousKnown=previous;refreshSharedState();tourIndex=-1;tourOrigin='setup';historyReleaseOffered=false;historyReleaseFinalized=false;tourCapacityShown=false;historyTourSkipSeen=false;incomingUpdate=!!previous;$('tourDialog').open=false;$('tourHistoryChoice').hidden=true;$('tourHistoryChoice').replaceChildren();featureActive=[];pendingCapacity=null;capacityBusy=false;$('whatsNewDialog').open=false;$('featureDialog').open=false;$('whatsNewEntries').replaceChildren();$('featureRows').replaceChildren();},openTour,renderTour,finishTour,tourIndex:()=>tourIndex,finishHistoryRelease,offerFeatures,acceptRelease(){return finishHistoryRelease(true)},dismissRelease(){return finishHistoryRelease(false)},setWritable(v){storageWritable=v;syncHistoryCapacity()}};
 };
 const body=f=>f.toString().slice(f.toString().indexOf('{')+1,f.toString().lastIndexOf('}'));
 const api=new Function('$','document','state',body(setup)+code+body(tail))($,document,state);
 const reset=(data=fresh(),version='1.9.1',previous='1.9.0')=>api.reset(data,version,previous);
 const tourPanel=()=>{const p=$('tourHistoryChoice').children[0];if(!p)throw Error('Missing tour panel');return p};
 const featurePanel=()=>$('featureRows').children.find(e=>e.className==='featureRow historyCapacityFeature')?.children[0];
 const releasePanel=()=>$('whatsNewEntries').querySelector('.historyCapacityOffer');
 const choices=()=>state.data.settings.featureChoices;
 const groupOf=p=>p.children[1];
 const click=async(p,value)=>await groupOf(p).children.find(e=>Number(e.dataset.capacity)===value).onclick();
 const selected=p=>Number(groupOf(p).children.find(e=>e.attrs['aria-pressed']==='true').dataset.capacity);
 const lastTour=()=>api.openTour(4);
 const skipTour=()=>api.finishTour();
 const continueTour=()=> $('tourNext').onclick();
 api.showWhatsNew();
 check($('whatsNewDialog').open&&!!releasePanel(),'direct update uses Whats New');
 check(selected(releasePanel())===100,'default 100 in Whats New');
 check(groupOf(releasePanel()).children.map(b=>b.textContent).join(',')==='20,50,100,150','all options');
 await click(releasePanel(),150);
 check(state.data.settings.historyCapacity===150&&choices().historyCapacity==='chosen','immediate durable release choice');
 check(settingsBar.children[3].attrs['aria-pressed']==='true','settings synchronized');
 check(releasePanel().children[2].textContent==='Store up to 150 calculation history entries.','description synchronized');
 await api.acceptRelease();check(!$('whatsNewDialog').open,'accept closes');
 api.openFeatures();check(!$('featureDialog').open,'no duplicate discovery');
 lastTour();check($('tourHistoryChoice').hidden,'chosen not shown again in new tour');await skipTour();
 reset();api.showWhatsNew();await api.acceptRelease();
 check(choices().historyCapacity==='chosen'&&state.data.settings.historyCapacity===100,'accept default in release');
 api.openFeatures();check(!$('featureDialog').open,'default confirmation suppresses discovery');
 reset(fresh(0,50));api.showWhatsNew();check(selected(releasePanel())===50,'existing value preserved');
 await api.acceptRelease();check(state.data.settings.historyCapacity===50,'accept never resets value');
 reset();api.showWhatsNew();await api.dismissRelease();
 check(choices().historyCapacity==='later:1.9.1'&&state.data.settings.historyCapacity===100,'close defers without modification');
 api.openFeatures();check(!$('featureDialog').open,'no duplicate in same version');
 reset(state.data,'1.9.2','1.9.1');api.showWhatsNew();check(!releasePanel(),'later release not direct offer');
 await api.acceptRelease();api.openFeatures();
 check($('featureDialog').open&&$('featureTitle').textContent==='What have you missed?'&&!!featurePanel(),'deferred rediscovery in later version');
 await click(featurePanel(),50);await api.finishFeatures(false);
 check(state.data.settings.historyCapacity===50&&choices().historyCapacity==='chosen','Maybe later cannot undo saved choice');
 reset(fresh(),'1.9.2','1.9.0');api.showWhatsNew();
 check(!releasePanel(),'skipped introduction no bar in later Whats New');
 await api.acceptRelease();api.openFeatures();
 check(!!featurePanel()&&$('featureTitle').textContent==='What have you missed?','skipped release uses discovery');
 await api.finishFeatures(true);check(choices().historyCapacity==='chosen','accept discovery default');
 const freshUser=fresh();delete freshUser.settings.featureChoices.quickTour;
 reset(freshUser,'1.9.1',null);api.offerFeatures();
 check($('tourDialog').open&&!$('featureDialog').open&&api.tourIndex()===-1,'fresh user gets tour first');
 await continueTour();check($('tourHistoryChoice').hidden,'not shown at first step');
 await continueTour();check($('tourHistoryChoice').hidden&&!$('tourRankChoice').hidden,'rank choice unchanged');
 await continueTour();await continueTour();await continueTour();
 check($('tourTitle').textContent==='History and settings'&&!$('tourHistoryChoice').hidden,'capacity in history step only');
 let panel=tourPanel(),group=groupOf(panel);check(selected(panel)===100,'tour default');
 await click(panel,50);check(choices().historyCapacity==='chosen'&&state.data.settings.historyCapacity===50,'tour choice stored');
 $('tourBack').onclick();check($('tourHistoryChoice').hidden,'back hides selector');
 await continueTour();check(tourPanel()===panel&&selected(panel)===50,'return keeps selected bar');
 await continueTour();check(!$('tourDialog').open&&!$('featureDialog').open,'no repeat after tour');
 reset(freshUser,'1.9.1',null);api.offerFeatures();await skipTour();
 check($('featureDialog').open&&!!featurePanel()&&$('featureTitle').textContent==='What have you missed?','skip intro routes to missed');
 await api.finishFeatures(false);
 check(choices().historyCapacity==='later:1.9.1','missed offer defers');
 reset(freshUser,'1.9.1',null);lastTour();await skipTour();
 check(!$('featureDialog').open&&!$('tourDialog').open&&choices().historyCapacity==='chosen','skip at history step does not repeat capacity');
 check(state.data.settings.historyCapacity===100,'skip preserves default');
 reset(state.data,'1.9.2','1.9.1');api.openFeatures();check(!$('featureDialog').open,'seen capacity remains acknowledged on later release');
 reset(fresh(25,150),'1.9.1',null);lastTour();await skipTour();
 check(state.data.settings.historyCapacity===150&&state.data.history.length===25&&choices().historyCapacity==='chosen','skip preserves existing capacity and history');
 reset(fresh(0,100,false),'1.9.1',null);lastTour();await skipTour();
 check(choices().historyCapacity==='chosen'&&!$('featureDialog').open&&!state.data.settings.keepHistory,'skip after dimmed offer also acknowledges without enabling history');
 reset(freshUser,'1.9.1',null);lastTour();$('tourBack').onclick();await skipTour();
 check(choices().historyCapacity==='chosen'&&!$('featureDialog').open,'skip after going back from history step does not repeat');
 const otherMissing=fresh();delete otherMissing.settings.featureChoices.rank1Detection;
 reset(otherMissing,'1.9.1',null);lastTour();await skipTour();
 check($('featureDialog').open&&!featurePanel()&&$('featureRows').children.length===1,'other missed feature remains offered');
 await api.finishFeatures(false);
 reset(freshUser,'1.9.1',null);api.openTour(3);await skipTour();
 check($('featureDialog').open&&!!featurePanel(),'skip immediately before history still offers capacity');
 await api.finishFeatures(false);
 reset(freshUser,'1.9.1',null);lastTour();await click(tourPanel(),50);await skipTour();
 check(state.data.settings.historyCapacity===50&&choices().historyCapacity==='chosen'&&!$('featureDialog').open,'skip retains already saved selection');
 reset(freshUser,'1.9.1',null);lastTour();state.fail=true;await skipTour();
 check(!featurePanel()&&!$('featureDialog').open&&state.data.settings.historyCapacity===100&&choices().historyCapacity===undefined,'failed acknowledgment does not repeat in same session or claim durable choice');
 state.fail=false;
 reset(freshUser,'1.9.1',null);lastTour();api.setWritable(false);await skipTour();
 check(!$('featureDialog').open&&choices().historyCapacity===undefined,'unwritable storage no immediate duplicate');
 api.setWritable(true);
 const unfinished=fresh();delete unfinished.settings.featureChoices.quickTour;
 reset(unfinished);api.showWhatsNew();check(!releasePanel(),'pending tour has priority');
 await api.acceptRelease();api.openFeatures();
 check($('featureDialog').open&&!$('missedTourOffer').hidden&&!featurePanel(),'invitation alone, no duplicate capacity row');
 $('missedTourStart').onclick();check($('tourDialog').open,'accepted invitation opens tour');
 lastTour();await click(tourPanel(),150);await continueTour();
 check(!$('tourDialog').open&&!$('featureDialog').open&&state.data.settings.historyCapacity===150,'tour chosen, no underlying duplicate');
 reset(unfinished);api.showWhatsNew();await api.acceptRelease();api.openFeatures();
 await api.finishFeatures(false);
 check($('featureDialog').open&&!!featurePanel()&&$('missedTourOffer').hidden,'declined invitation gives missed capacity only');
 reset(unfinished);api.openFeatures();$('missedTourStart').onclick();await skipTour();
 check($('featureDialog').open&&!!featurePanel()&&$('missedTourOffer').hidden,'skipped invited tour before history reveals missed capacity');
 reset(unfinished);api.openFeatures();$('missedTourStart').onclick();lastTour();await skipTour();
 check(!$('featureDialog').open&&choices().historyCapacity==='chosen','skip invited tour after capacity step removes duplicate underlying offer');
 const resumed=fresh();resumed.tour={version:'1.8.6',stepCount:5,index:4,origin:'setup'};
 reset(resumed);api.showWhatsNew();check(!releasePanel(),'resumed tour has priority even if quickTour marked chosen');
 await api.acceptRelease();api.offerFeatures();check($('tourDialog').open&&!$('tourHistoryChoice').hidden,'resume correct step');
 await continueTour();check(choices().historyCapacity==='chosen'&&!$('featureDialog').open,'resume default no duplicate');
 for(const origin of ['release','tour','feature']){
  const enter=()=>{if(origin==='release'){api.showWhatsNew();return releasePanel()}if(origin==='tour'){lastTour();return tourPanel()}api.openFeatures();return featurePanel()};
  reset(fresh(25,100));panel=enter();
  await click(panel,20);check($('historyCapacityDialog').open&&$('historyCapacityWarning').textContent.includes('5 oldest entries'),origin+' destructive confirmation');
  check(state.data.history.length===25&&state.data.settings.historyCapacity===100,origin+' no deletion before consent');
  if(origin==='release'){await api.acceptRelease();check($('whatsNewDialog').open,origin+' navigation blocked')}
  if(origin==='tour'){await continueTour();check($('tourDialog').open,origin+' navigation blocked')}
  if(origin==='feature'){await api.finishFeatures(true);check($('featureDialog').open,origin+' navigation blocked')}
  $('cancelHistoryCapacity').onclick();check(state.data.history.length===25&&!$('historyCapacityDialog').open,origin+' cancel preserves');
  await click(panel,20);await $('confirmHistoryCapacity').onclick();await Promise.resolve();
  check(state.data.history.length===20&&state.data.settings.historyCapacity===20&&choices().historyCapacity==='chosen',origin+' confirmed trim');
  check(state.data.history.map(e=>e.id).join(',')===Array.from({length:20},(_,i)=>String(i)).join(','),origin+' retain newest');
  reset(fresh(25,100));panel=enter();
  await click(panel,20);state.data.history.unshift({id:'new'});await $('confirmHistoryCapacity').onclick();await Promise.resolve();
  check(state.data.history.length===26&&state.data.settings.historyCapacity===100&&$('historyCapacityDialog').open,origin+' stale consent rejected');
  check(!$('historyCapacityConfirmError').hidden,origin+' stale error visible');$('cancelHistoryCapacity').onclick();
  reset(fresh(0,100,false));panel=enter();
  check(groupOf(panel).children.every(b=>b.disabled),origin+' disabled history dimmed');
  const writes=state.writes;await click(panel,20);check(state.writes===writes,origin+' disabled choice no write');
  reset();panel=enter();state.fail=true;await click(panel,150);
  check(state.data.settings.historyCapacity===100&&!panel.children.at(-1).hidden,origin+' failed write visible and unchanged');
  state.fail=false;api.setWritable(false);check(groupOf(panel).children.every(b=>b.disabled),origin+' unwritable storage dimmed');api.setWritable(true);
 }
 reset(fresh(0,150,true,'chosen'),'1.9.2','1.9.0');api.showWhatsNew();check(!releasePanel(),'existing confirmed choice no release offer');
 await api.acceptRelease();api.openFeatures();check(!$('featureDialog').open&&state.data.settings.historyCapacity===150,'existing confirmed choice no discovery');
 lastTour();check($('tourHistoryChoice').hidden,'existing confirmed choice no tour offer');await skipTour();
 check(html.includes('id="tourHistoryChoice" hidden')&&html.includes("renderTourHistoryCapacity(title);"),'tour markup');
 check(html.includes("renderHistoryCapacityOffer('release')")&&html.includes("renderHistoryCapacityOffer('feature')")&&html.includes("renderHistoryCapacityOffer('tour')"),'all three surfaces shared renderer');
 check(html.includes("historyReleaseFinalized=true;historyReleaseOffered=false;"),'external replacement invalidates release offer');
 check(!html.includes('HISTORY_PREVIEW')&&!html.includes('history-preview')&&!html.includes('history-alteration-test'),'production scenarios removed');
 return n;
}
console.log(await testCapacityOffers(fs.readFileSync(new URL('../index.html',import.meta.url),'utf8'))+' Production capacity checks passed');
