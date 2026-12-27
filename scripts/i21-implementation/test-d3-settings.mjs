import fs from 'node:fs';
import assert from 'node:assert/strict';
const html=fs.readFileSync('index.html','utf8');
const slice=(a,b)=>{const i=html.indexOf(a),j=html.indexOf(b,i+a.length);assert(i>=0&&j>i,a);return html.slice(i,j)};
for(const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g))if(!m[1].includes('ld+json'))new Function(m[2]);
const runtime=new Function(`
const DEFAULT_HISTORY_CAPACITY=100,HISTORY_CAPACITIES=[20,50,100,150],historyCapacity=v=>HISTORY_CAPACITIES.includes(v)?v:100,storageWritable=true,sharedState={settings:null},cloneUser=structuredClone;
const nodes=new Map(),buttons=['off','soft','hard','extra-hard'].map(mode=>({dataset:{optimizeMode:mode},setAttribute(k,v){this[k]=v}}));
const $=id=>{if(!nodes.has(id))nodes.set(id,{value:'',dataset:{},open:false,querySelectorAll:()=>buttons,setAttribute(k,v){this[k]=v},getAttribute(k){return this[k]},addEventListener(){},showModal(){this.open=true},close(){this.open=false},blur(){this.onchange?.();this.onblur?.()},select(){this.selected=true}});return nodes.get(id)};
const refreshSharedState=()=>{},pvpRefreshEvolution=()=>{},cleanFeatureChoices=s=>s??{},circles=[],validateFavorites=x=>x,validateAchievements=x=>x,validateLogoPreference=x=>x;
let saved=null,matchRefreshes=0;const refreshPvPMatches=()=>{matchRefreshes++};
`+slice('const RETIRED_TEST_RELEASES=','let settingsBaseline=')+slice('function settingsDelta(','function replaceUserState(')+slice('function validateBackup(','function backupFilename(')+`
const saveSettings=()=>{saved=cloneUser(settings);return Promise.resolve(true)};
`+slice('function rank1ExtraHard(','function rank1FilteredGroups(')+slice('function pvpOptimizeSettings(','function pvpSetMode(')+`
return {settings,normalizeUserSettings,normalizeOptimizeSettings,settingsDelta,applySettingsDelta,validateBackup,pvpOptimizeSettings,syncPvPOptimize,buttons,$,saved:()=>saved,matchRefreshes:()=>matchRefreshes,threshold:pvpOptimizeThreshold};
`)();
const r=runtime,defaults={list:'soft',check:'soft',score:75,cp:95};
let checks=0;const eq=(a,b)=>{assert.deepEqual(a,b);checks++};
eq(r.pvpOptimizeSettings(),defaults);
eq(r.normalizeOptimizeSettings({pvpOptimizeList:true,pvpOptimizeCheck:'bad',pvpOptimizeScore:101,pvpOptimizeCP:1.2}),r.normalizeOptimizeSettings(null));
const before=r.normalizeUserSettings(null);
r.$('pvpOptimizeOpen').onclick();eq(r.$('pvpOptimizeDialog').open,true);
r.buttons[2].onclick();await Promise.resolve();eq(r.pvpOptimizeSettings(),{...defaults,list:'hard'});
r.$('pvpModeCheck').setAttribute('aria-pressed','true');r.syncPvPOptimize();eq(r.$('pvpOptimizeOpen').dataset.mode,'soft');
r.buttons[0].onclick();await Promise.resolve();eq(r.pvpOptimizeSettings(),{...defaults,list:'hard',check:'off'});eq(r.matchRefreshes(),0);
r.buttons[3].onclick();await Promise.resolve();eq(r.pvpOptimizeSettings().check,'extra-hard');eq(r.$('pvpOptimizeOpen').textContent,'Optimize · Extra Hard');eq(r.matchRefreshes(),1);
const score=r.$('pvpOptimizeScoreValue'),range=r.$('pvpOptimizeScoreRange');
score.onfocus();eq(score.selected,true);
score.value='0';score.onchange();await Promise.resolve();eq([range.value,r.saved().pvpOptimizeScore],['0',0]);
range.value='100';range.oninput();eq(score.value,'100');range.onchange();await Promise.resolve();eq(r.saved().pvpOptimizeScore,100);
for(const raw of ['', '101','-1','1.5','abc']){score.value=raw;score.onchange();eq([score.value,r.settings.pvpOptimizeScore],['100',100])}
const cp=r.$('pvpOptimizeCPValue');cp.value='88';cp.onchange();await Promise.resolve();eq(r.saved().pvpOptimizeCP,88);
const modified=r.normalizeUserSettings(r.saved());eq(r.applySettingsDelta(before,r.settingsDelta(before,modified)),modified);
const backup={app:'IV Calculator by StefVB',schema:7,settings:{...modified,autoUpdates:false},history:[],historyGap:false,favorites:{},achievements:{},logoPreference:{}};
eq(r.normalizeOptimizeSettings(r.validateBackup(backup).settings),r.normalizeOptimizeSettings(modified));
const older={...backup,schema:1,settings:{autoReset:false,resetReturn:false,keepHistory:true,autoUpdates:false}};
eq(r.normalizeOptimizeSettings(r.validateBackup(older).settings),r.normalizeOptimizeSettings(null));
r.$('pvpOptimizeDefaults').onclick();await Promise.resolve();eq(r.pvpOptimizeSettings(),{...defaults,list:'hard',check:'extra-hard'});eq(r.matchRefreshes(),5);
eq(r.normalizeOptimizeSettings(r.normalizeUserSettings(null)),r.normalizeOptimizeSettings(null));
r.buttons[0].onclick();await Promise.resolve();eq(r.matchRefreshes(),6);
console.log(`D3: ${checks}/${checks} focused checks passed; HTML scripts compile.`);
