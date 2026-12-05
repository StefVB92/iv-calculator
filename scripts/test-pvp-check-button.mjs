import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
function run(html,assert){
let count=0;function check(v,m){assert(v,m);count++}
function extract(name){const line=html.split('\n').find(l=>l.startsWith('function '+name+'('));assert(line,'missing '+name);return line}
const nodes=new Map();
const $=id=>{if(!nodes.has(id))nodes.set(id,{value:'',hidden:true,disabled:true,textContent:'',children:[],replaceChildren(){this.children=[];this.textContent=''},append(...c){this.children.push(...c)},setAttribute(){}});return nodes.get(id)};
const vals=[null,null,null];
const pvpRows=[{id:15*256+15*16+15,rank:1,level:25,cp:1500,percent:100}];
const pvpEl=(tag,cls,text)=>({tag,cls,text});
const api=new Function('$','vals','pvpRows','pvpEl',['pvpCheckReady','pvpSyncCheckButton','pvpClearCheck','pvpSetMode','pvpCheck'].map(extract).join('\n')+'\nreturn {pvpCheckReady,pvpSyncCheckButton,pvpClearCheck,pvpSetMode,pvpCheck};')($,vals,pvpRows,pvpEl);
check(/id="pvpCheckNow" disabled>/.test(html),'initial native disabled');
check(html.includes('#calc,#pvpCheckNow{background:#16803d}'),'shared enabled background');
check(html.includes('#calc:disabled,#pvpCheckNow:disabled{opacity:.4}'),'shared disabled opacity');
check(html.includes('html[data-theme="light"] #calc,html[data-theme="light"] #pvpCheckNow{background:#16803d;color:white}'),'light theme specificity');
const inputs=['',...Array.from({length:16},(_,i)=>String(i))];
for(const a of inputs)for(const d of inputs)for(const h of inputs){
 [a,d,h].forEach((v,i)=>$('pvpIV'+i).value=v);
 api.pvpSyncCheckButton();
 check($('pvpCheckNow').disabled===[a,d,h].includes(''),'complete selection '+[a,d,h].join('/'));
}
for(const bad of ['-1','16','1.5','NaN',' ','01','1e1']){
 $('pvpIV0').value=bad;$('pvpIV1').value='0';$('pvpIV2').value='15';api.pvpSyncCheckButton();
 check($('pvpCheckNow').disabled,'invalid value '+bad);
 api.pvpCheck();check($('pvpResultPanel').hidden,'invalid calculation blocked');
}
api.pvpClearCheck(true);check($('pvpCheckNow').disabled,'reset disabled');
check([0,1,2].every(i=>$('pvpIV'+i).value===''),'reset clears IVs');
[15,15,15].forEach((v,i)=>$('pvpIV'+i).value=String(v));api.pvpSetMode('check');
check(!$('pvpCheckNow').disabled,'mode switch sync');
api.pvpCheck();check(!$('pvpResultPanel').hidden&&$('pvpCheckResult').children[0].text==='Rank #1 / 1','valid result preserved');
api.pvpClearCheck();check(!$('pvpCheckNow').disabled&&$('pvpResultPanel').hidden,'form/league reset retains IVs');
vals.fill(15);vals.forEach((v,i)=>$('pvpIV'+i).value=String(v));api.pvpCheck();
check(!$('pvpCheckNow').disabled&&!$('pvpResultPanel').hidden,'calculator IV transfer sync');
api.pvpClearCheck(true);check($('pvpCheckNow').disabled,'reopen/return reset');
check(html.includes("$('pvpIV'+i).onchange=()=>pvpClearCheck()"),'input change wired');
check(html.includes("snapshot.ivs.forEach((v,i)=>$('pvpIV'+i).value=String(v));pvpSetMode('check');pvpCheck()"),'rank-one path wired');
check(html.includes("if(settings.resetReturn){resetCalculator();pvpClearCheck(true)}"),'return reset wired');
return {assertions:count};

}
console.log(JSON.stringify(run(html,assert)));
