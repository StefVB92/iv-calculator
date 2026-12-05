import fs from 'node:fs';
// Build 6: actual offer and capacity handlers with simulated DOM and storage.
async function testCapacityOffers(html){
 let n=0;const check=(x,m)=>{if(!x)throw Error(m);n++};
 const block=(a,b)=>{const i=html.indexOf(a),j=html.indexOf(b,i);if(i<0||j<=i)throw Error('Missing '+a);return html.slice(i,j)};
 class E{
  constructor(tag=''){this.tag=tag;this.children=[];this.attrs={};this.dataset={};this.hidden=false;this.open=false;this.textContent='';this.listeners={}}
  append(...x){this.children.push(...x)} replaceChildren(...x){this.children=x} setAttribute(k,v){this.attrs[k]=v}
  addEventListener(k,f){(this.listeners[k]||=[]).push(f)} showModal(){this.open=true} close(){this.open=false;for(const f of this.listeners.close||[])f()}
  walk(){return this.children.flatMap(x=>[x,...x.walk()])}
  querySelector(q){return this.walk().find(x=>q.startsWith('.')?x.className?.split(' ').includes(q.slice(1)):x.tag===q)||null}
  querySelectorAll(q){return this.walk().filter(x=>x.tag===q)}
 }
 const nodes=new Map();
 const $=id=>{if(!nodes.has(id))nodes.set(id,new E());return nodes.get(id)};
 const settingsBar=$('historyCapacityOptions');
 for(const k of [20,50,100,150]){const e=new E('button');e.dataset.capacity=String(k);settingsBar.append(e)}
 const intro=new E('p');intro.className='featureIntro';$('featureBody').append(intro);
 const document={createElement:t=>new E(t),createElementNS:(_,t)=>new E(t),querySelectorAll(q){
  const all=[...new Set([...nodes.values()].flatMap(x=>[x,...x.walk()]))];
  if(q==='#historyCapacityOptions button,.offeredHistoryCapacityOptions button')return [...settingsBar.children,...all.filter(x=>x.className==='offeredHistoryCapacityOptions').flatMap(x=>x.children)];
  if(q==='.offeredHistoryCapacityDescription')return all.filter(x=>x.className?.includes('offeredHistoryCapacityDescription'));
  return [];
 }};
 const fresh=(historyCount=0,capacity=100,keep=true,choice)=>({settings:{keepHistory:keep,historyCapacity:capacity,featureChoices:{quickTour:'chosen',rank1Detection:'chosen',doNotPrompt:'chosen',...(choice?{historyCapacity:choice}:{})}},history:Array.from({length:historyCount},(_,i)=>({id:String(i)}))});
 const state={data:fresh(),fail:false,writes:0,version:'1.9.1',previous:'1.9.0',release:true};
 const code=block('const HISTORY_CAPACITIES=','const LEGACY_USER_KEYS=')+block('let settingsFromHistory=','\nfunction openSettings(')+block('function versionGreater(','\nlet previousRelease=')+block('function showWhatsNew(){','\nif(showRelease)')+block('const FEATURE_REGISTRY=','\nconst tourSteps =')+block("whatsNew.addEventListener('close', () => {",'\nfunction offerFeatures');
 const setup=function(){
 let settings,sharedState,storageWritable=true,VERSION,previousKnown,showRelease,incomingUpdate=true;
 const whatsNew=$('whatsNewDialog'),tourVersion='1.8.6';
 const releaseNotes=[{version:'1.9.1'}];
 const clone=x=>JSON.parse(JSON.stringify(x));
 function normalizeUserSettings(s){return {keepHistory:true,historyCapacity:100,autoUpdates:false,...s,featureChoices:{...(s?.featureChoices||{})}}}
 function refreshSharedState(){sharedState=clone(state.data);settings=normalizeUserSettings(sharedState.settings)}
 async function editUserState(edit){if(state.fail)return false;const d=clone(state.data);try{edit(d)}catch{return false}state.data=d;state.writes++;refreshSharedState();return true}
 const whatsNewElement=()=>{const el=document.createElement('article');el.className='releaseEntry';return el};
 const rememberRelease=()=>{},rememberTour=()=>{},syncAutoInstallSetting=()=>{},saveSettings=()=>{},onUpdatePreference=()=>{},refreshPvPMatches=()=>{};
 refreshSharedState();VERSION=state.version;previousKnown=state.previous;showRelease=state.release;
 };
 const tail=function(){
 return {showWhatsNew,openFeatures,finishFeatures,syncHistoryCapacity,requestHistoryCapacity,acknowledgeHistoryCapacity,historyCapacityOfferPending,changeHistoryCapacity,refreshSharedState,renderHistoryCapacityOffer,rememberHistoryCapacityOffer,commitHistoryCapacity,settings:()=>settings,reset(next,version,previous){state.data=next;state.version=VERSION=version;previousKnown=previous;refreshSharedState();historyReleaseOffered=false;historyReleaseAccepted=false;featureActive=[];pendingCapacity=null;capacityBusy=false;$('whatsNewDialog').open=false;$('featureDialog').open=false;$('whatsNewEntries').replaceChildren();$('featureRows').replaceChildren();},acceptRelease(){historyReleaseAccepted=true;whatsNew.close()},setWritable(v){storageWritable=v;syncHistoryCapacity()}};
 };
 const body=f=>f.toString().slice(f.toString().indexOf('{')+1,f.toString().lastIndexOf('}'));
 const api=new Function('$','document','state',body(setup)+code+body(tail))($,document,state);
 const reset=(data,version='1.9.1',previous='1.9.0')=>api.reset(data,version,previous);
 const currentPanel=()=>{const p=$('whatsNewEntries').children[0].children[0];nodes.set(p.children.at(-1).id,p.children.at(-1));return p};
 api.showWhatsNew();let panel=currentPanel(),group=panel.children[1];
 check($('whatsNewDialog').open&&panel.className==='historyCapacityOffer','direct update offer');
 check(group.children.map(b=>b.textContent).join(',')==='20,50,100,150','all capacities');
 check(group.children.find(b=>b.attrs['aria-pressed']==='true').textContent==='100','default selected');
 await group.children[3].onclick();
 check(state.data.settings.historyCapacity===150&&state.data.settings.featureChoices.historyCapacity==='chosen','immediate durable choice');
 check(settingsBar.children[3].attrs['aria-pressed']==='true'&&group.children[3].attrs['aria-pressed']==='true','both bars in sync');
 check(panel.children[2].textContent==='Store up to 150 calculation history entries.','description synchronized');
 api.acceptRelease();check(state.data.settings.historyCapacity===150,'accept retains chosen capacity');
 api.openFeatures();check(!$('featureDialog').open,'no duplicate offer after Whats New');
 reset(fresh());api.showWhatsNew();$('whatsNewDialog').close();
 check(state.data.settings.historyCapacity===100&&state.data.settings.featureChoices.historyCapacity==='later:1.9.1','close defers without changing capacity');
 api.openFeatures();check(!$('featureDialog').open,'deferred not shown twice');
 reset(state.data,'1.9.2','1.9.1');api.openFeatures();
 check($('featureDialog').open&&$('featureTitle').textContent==='What have you missed?','later version rediscovery');
 panel=$('featureRows').children[0].children[0];group=panel.children[1];
 check(group.children[2].attrs['aria-pressed']==='true','later offer default');
 nodes.set(panel.children.at(-1).id,panel.children.at(-1));
 await group.children[1].onclick();check(state.data.settings.historyCapacity===50&&state.data.settings.featureChoices.historyCapacity==='chosen','missed choice stored');
 api.finishFeatures(false);check(state.data.settings.historyCapacity===50&&state.data.settings.featureChoices.historyCapacity==='chosen','Maybe later cannot undo saved choice');
 reset(fresh(0,150,true,'chosen'),'1.9.2','1.9.0');api.openFeatures();check(!$('featureDialog').open&&state.data.settings.historyCapacity===150,'existing choice not offered or reset');
 reset(fresh(0,50,true));api.showWhatsNew();check(currentPanel().children[1].children[1].attrs['aria-pressed']==='true','existing nondefault selected');
 api.acceptRelease();check(state.data.settings.historyCapacity===50&&state.data.settings.featureChoices.historyCapacity==='chosen','accept current without resetting');
 reset(fresh(0,100,false));api.showWhatsNew();panel=currentPanel();group=panel.children[1];
 check(group.children.every(b=>b.disabled),'disabled history dims offer');
 const writes=state.writes;await group.children[0].onclick();check(state.writes===writes&&state.data.settings.historyCapacity===100,'disabled choice cannot write');
 api.acceptRelease();check(state.data.settings.featureChoices.historyCapacity==='later:1.9.1','disabled offer defers');
 reset(fresh(25,100));api.showWhatsNew();panel=currentPanel();group=panel.children[1];
 await group.children[0].onclick();check($('historyCapacityDialog').open&&$('historyCapacityWarning').textContent.includes('5 oldest entries'),'destructive confirmation');
 check(state.data.history.length===25&&state.data.settings.historyCapacity===100,'no deletion before consent');
 $('cancelHistoryCapacity').onclick();check(state.data.history.length===25&&!$('historyCapacityDialog').open,'cancel preserves history');
 await group.children[0].onclick();await $('confirmHistoryCapacity').onclick();await Promise.resolve();check(state.data.history.length===20&&state.data.settings.historyCapacity===20&&state.data.settings.featureChoices.historyCapacity==='chosen','confirmed trim');
 check(state.data.history.map(e=>e.id).join(',')===Array.from({length:20},(_,i)=>String(i)).join(','),'retain most recent');
 reset(fresh(25,100));api.showWhatsNew();panel=currentPanel();group=panel.children[1];await group.children[0].onclick();
 state.data.history.unshift({id:'new'});await $('confirmHistoryCapacity').onclick();await Promise.resolve();check(state.data.history.length===26&&state.data.settings.historyCapacity===100&&$('historyCapacityDialog').open,'stale consent rejected');
 check(!$('historyCapacityConfirmError').hidden,'stale error visible');$('cancelHistoryCapacity').onclick();
 reset(fresh());api.showWhatsNew();panel=currentPanel();group=panel.children[1];state.fail=true;
 await group.children[3].onclick();check(state.data.settings.historyCapacity===100&&!panel.children.at(-1).hidden,'failed write unchanged and visible');
 state.fail=false;api.setWritable(false);check(group.children.every(b=>b.disabled),'unwritable storage dimmed');api.setWritable(true);
 check(html.includes("Choose 20, 50, 100 (default) or 150 entries in Settings."),'tour text');
 check(html.includes("historyReleaseOffered=false;\n   for(const id")&&html.includes("'tourDialog','whatsNewDialog'"),'external replacement invalidates offer');
 check(html.includes('HISTORY_PREVIEW=true')&&html.includes("HISTORY_PREVIEW_SCENARIO==='confirm'")&&html.includes("HISTORY_PREVIEW_SCENARIO==='missed'"),'isolated scenarios');
 return n;
}

console.log(await testCapacityOffers(fs.readFileSync(new URL('../index.html',import.meta.url),'utf8'))+' Build 6 checks passed');
