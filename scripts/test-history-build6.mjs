import fs from 'node:fs';
// Build 7: Build 6 capacity safety regression and tour/feature discovery lifecycle.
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
 const code=block('const HISTORY_CAPACITIES=','const LEGACY_USER_KEYS=')+block('let settingsFromHistory=','\nfunction openSettings(')+block('function versionGreater(','\nlet previousRelease=')+block('function showWhatsNew(){','\nif(showRelease)')+block('const FEATURE_REGISTRY=','\nconst tourSteps =')+block('const tourSteps = [','\nconst isIOS =')+block('function renderTour() {','\nfunction offerFeatures');
 const setup=function(){
 let settings,sharedState,storageWritable=true,VERSION,previousKnown,showRelease,incomingUpdate=true,tourIndex=-1,tourOrigin='setup';
 const whatsNew=$('whatsNewDialog'),tourVersion='1.8.6';
 const releaseNotes=[{version:'1.9.1'}];
 const clone=x=>JSON.parse(JSON.stringify(x));
 function normalizeUserSettings(s){return {keepHistory:true,historyCapacity:100,autoUpdates:false,...s,featureChoices:{...(s?.featureChoices||{})}}}
 function refreshSharedState(){sharedState=clone(state.data);settings=normalizeUserSettings(sharedState.settings)}
 async function editUserState(edit){if(state.fail)return false;const d=clone(state.data);try{edit(d)}catch{return false}state.data=d;state.writes++;refreshSharedState();return true}
 const whatsNewElement=()=>{const el=document.createElement('article');el.className='releaseEntry';return el};
 const rememberRelease=()=>{},syncAutoInstallSetting=()=>{},saveSettings=()=>{state.data.settings=clone(settings);return Promise.resolve(true)},onUpdatePreference=()=>{},refreshPvPMatches=()=>{},writeSharedField=()=>Promise.resolve(true),showHelp=()=>{};
 refreshSharedState();VERSION=state.version;previousKnown=state.previous;showRelease=state.release;
 };
 const tail=function(){
 return {showWhatsNew,openFeatures,finishFeatures,syncHistoryCapacity,requestHistoryCapacity,acknowledgeHistoryCapacity,historyCapacityOfferPending,changeHistoryCapacity,refreshSharedState,renderHistoryCapacityOffer,rememberHistoryCapacityOffer,commitHistoryCapacity,settings:()=>settings,reset(next,version,previous){state.data=next;state.version=VERSION=version;previousKnown=previous;refreshSharedState();tourIndex=-1;tourOrigin='setup';$('tourDialog').open=false;$('tourHistoryChoice').hidden=true;$('tourHistoryChoice').replaceChildren();featureActive=[];pendingCapacity=null;capacityBusy=false;$('whatsNewDialog').open=false;$('featureDialog').open=false;$('whatsNewEntries').replaceChildren();$('featureRows').replaceChildren();},openTour,renderTour,finishTour,tourIndex:()=>tourIndex,acceptRelease(){whatsNew.close()},setWritable(v){storageWritable=v;syncHistoryCapacity()}};
 };
 const body=f=>f.toString().slice(f.toString().indexOf('{')+1,f.toString().lastIndexOf('}'));
 const api=new Function('$','document','state',body(setup)+code+body(tail))($,document,state);
 const reset=(data=fresh(),version='1.9.1',previous='1.9.0')=>api.reset(data,version,previous);
 const tourPanel=()=>{const p=$('tourHistoryChoice').children[0];if(!p)throw Error('Missing tour panel');return p};
 const featurePanel=()=>$('featureRows').children.find(e=>e.className==='featureRow historyCapacityFeature').children[0];
 api.showWhatsNew();
 check($('whatsNewDialog').open,'normal update');
 check(!$('whatsNewEntries').querySelector('.historyCapacityOffer'),'no selector in Whats New');
 api.acceptRelease();
 check(state.data.settings.featureChoices.historyCapacity===undefined,'no acknowledgement by closing release notes');
 api.openFeatures();
 check($('featureDialog').open&&$('featureTitle').textContent==='What have you missed?','completed-tour user sees missed feature');
 let panel=featurePanel(),group=panel.children[1];
 check(group.children.map(b=>b.textContent).join(',')==='20,50,100,150','all capacities in feature discovery');
 check(group.children.find(b=>b.attrs['aria-pressed']==='true').textContent==='100','default selected in discovery');
 await group.children[3].onclick();
 check(state.data.settings.historyCapacity===150&&state.data.settings.featureChoices.historyCapacity==='chosen','immediate durable choice');
 check(settingsBar.children[3].attrs['aria-pressed']==='true'&&group.children[3].attrs['aria-pressed']==='true','bars synchronized');
 check(panel.children[2].textContent==='Store up to 150 calculation history entries.','description synchronized');
 api.finishFeatures(false);
 check(state.data.settings.historyCapacity===150&&state.data.settings.featureChoices.historyCapacity==='chosen','Maybe later cannot undo saved choice');
 api.openFeatures();check(!$('featureDialog').open,'chosen not offered again');
 reset();api.openFeatures();api.finishFeatures(false);
 check(state.data.settings.featureChoices.historyCapacity==='later:1.9.1','defer untouched capacity');
 api.openFeatures();check(!$('featureDialog').open,'no same-version reoffer');
 reset(state.data,'1.9.2','1.9.1');api.openFeatures();check($('featureDialog').open,'later version rediscovery');
 reset(fresh(0,150,true,'chosen'),'1.9.2','1.9.0');api.openFeatures();check(!$('featureDialog').open&&state.data.settings.historyCapacity===150,'existing choice not offered or reset');
 reset();api.openTour(0);
 check($('tourHistoryChoice').hidden,'not shown at first step');
 await $('tourNext').onclick();check($('tourHistoryChoice').hidden&&!$('tourRankChoice').hidden,'rank choice unchanged');
 await $('tourNext').onclick();await $('tourNext').onclick();await $('tourNext').onclick();
 check($('tourTitle').textContent==='History and settings'&&!$('tourHistoryChoice').hidden,'selector in existing history step');
 panel=tourPanel();group=panel.children[1];
 check(group.children.map(b=>b.textContent).join(',')==='20,50,100,150','tour capacity options');
 check(group.children[2].attrs['aria-pressed']==='true','tour default 100');
 await group.children[1].onclick();check(state.data.settings.historyCapacity===50&&state.data.settings.featureChoices.historyCapacity==='chosen','tour choice stored');
 check(settingsBar.children[1].attrs['aria-pressed']==='true','settings synchronizes');
 $('tourBack').onclick();check($('tourHistoryChoice').hidden,'back hides selector');
 await $('tourNext').onclick();check(tourPanel()===panel&&group.children[1].attrs['aria-pressed']==='true','return keeps choice, single selector');
 await $('tourNext').onclick();check(!$('tourDialog').open&&!$('featureDialog').open,'no duplicate after tour choice');
 reset(fresh(0,50));api.openTour(4);check(tourPanel().children[1].children[1].attrs['aria-pressed']==='true','existing nondefault selected');
 await $('tourNext').onclick();check(state.data.settings.historyCapacity===50&&state.data.settings.featureChoices.historyCapacity==='chosen','accept existing choice without reset');
 check(!$('featureDialog').open,'no repeated offer on acceptance');
 reset();api.openTour(4);await $('tourNext').onclick();check(state.data.settings.historyCapacity===100&&state.data.settings.featureChoices.historyCapacity==='chosen','accept default 100');
 reset();api.openTour(0);await api.finishTour();check($('featureDialog').open&&state.data.settings.featureChoices.historyCapacity===undefined,'skip before history permits discovery');
 reset();api.openTour(4);await api.finishTour();check(!$('featureDialog').open&&state.data.settings.featureChoices.historyCapacity==='later:1.9.1','skip displayed history defers');
 reset(fresh());state.data.settings.featureChoices.quickTour=undefined;api.refreshSharedState();api.openFeatures();
 check($('featureDialog').open&&!$('missedTourOffer').hidden,'tour invitation from missed dialog');
 $('missedTourStart').onclick();api.openTour(4);
 await tourPanel().children[1].children[3].onclick();await $('tourNext').onclick();
 check(!$('tourDialog').open&&!$('featureDialog').open&&state.data.settings.historyCapacity===150,'underlying duplicate capacity offer removed after tour');
 reset(fresh(0,100,false));api.openTour(4);panel=tourPanel();group=panel.children[1];
 check(group.children.every(b=>b.disabled),'disabled history dims tour');
 const writes=state.writes;await group.children[0].onclick();check(state.writes===writes&&state.data.settings.historyCapacity===100,'disabled choice cannot write');
 await $('tourNext').onclick();check(state.data.settings.featureChoices.historyCapacity==='later:1.9.1','disabled offer defers');
 reset(fresh(25,100));api.openTour(4);panel=tourPanel();group=panel.children[1];
 await group.children[0].onclick();check($('historyCapacityDialog').open&&$('historyCapacityWarning').textContent.includes('5 oldest entries'),'destructive confirmation in tour');
 check(state.data.history.length===25&&state.data.settings.historyCapacity===100,'no deletion before consent');
 await $('tourNext').onclick();check($('tourDialog').open&&$('historyCapacityDialog').open,'tour navigation blocked by confirmation');
 $('cancelHistoryCapacity').onclick();check(state.data.history.length===25&&!$('historyCapacityDialog').open,'cancel preserves history');
 await group.children[0].onclick();await $('confirmHistoryCapacity').onclick();await Promise.resolve();
 check(state.data.history.length===20&&state.data.settings.historyCapacity===20&&state.data.settings.featureChoices.historyCapacity==='chosen','confirmed trim');
 check(state.data.history.map(e=>e.id).join(',')===Array.from({length:20},(_,i)=>String(i)).join(','),'retain most recent');
 await $('tourNext').onclick();check(!$('featureDialog').open,'no reoffer after confirmed trim');
 reset(fresh(25,100));api.openTour(4);panel=tourPanel();group=panel.children[1];await group.children[0].onclick();
 state.data.history.unshift({id:'new'});await $('confirmHistoryCapacity').onclick();await Promise.resolve();
 check(state.data.history.length===26&&state.data.settings.historyCapacity===100&&$('historyCapacityDialog').open,'stale consent rejected');
 check(!$('historyCapacityConfirmError').hidden,'stale error visible');$('cancelHistoryCapacity').onclick();
 reset(fresh(25,100));api.openFeatures();group=featurePanel().children[1];await group.children[0].onclick();check($('historyCapacityDialog').open,'feature discovery uses same confirmation');
 $('cancelHistoryCapacity').onclick();check(state.data.history.length===25,'feature cancel preserves all');
 reset();api.openTour(4);panel=tourPanel();group=panel.children[1];state.fail=true;
 await group.children[3].onclick();check(state.data.settings.historyCapacity===100&&!panel.children.at(-1).hidden,'failed write unchanged and visible');
 state.fail=false;api.setWritable(false);check(group.children.every(b=>b.disabled),'unwritable storage dimmed');api.setWritable(true);
 check(html.includes('id="tourHistoryChoice" hidden')&&html.includes("renderTourHistoryCapacity(title);"),'tour markup');
 check(!html.includes("renderHistoryCapacityOffer('release')")&&!html.includes('historyReleaseOffered'),'release selector removed');
 check(html.includes('HISTORY_PREVIEW=true')&&html.includes("'tour-confirm'")&&html.includes("'tour-disabled'"),'isolated scenarios');
 return n;
}
console.log(await testCapacityOffers(fs.readFileSync(new URL('../index.html',import.meta.url),'utf8'))+' Build 7 capacity checks passed');
