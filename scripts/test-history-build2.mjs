import fs from 'node:fs';
// Build 2: badge behavior and the scoped visual refinements.
function testHeaderBadge(html){
 let count=0;const check=(x,m)=>{if(!x)throw Error(m);count++};
 const header=html.match(/<main><header>([\s\S]*?)<\/header>/)?.[1]||'';
 check(header.includes('id="pvpMatchLink"')&&(html.match(/id="pvpMatchLink"/g)||[]).length===1,'badge in header only');
 check(header.includes('rankBadgeCup')&&header.includes('rankBadgeWatermark')&&header.includes('id="rankBadgeCount"'),'badge structure');
 check(!html.includes('main>#pvpMatchLink')&&!html.includes('main:not(:has(> #pvpMatchLink'),'no rank dependent main grid selectors');
 check(/main>header>#pvpMatchLink\{[^}]*position:absolute[^}]*height:44px/.test(html),'out of flow hit target');
 check(/\.rankBadgeFace\{[^}]*height:38px[^}]*background:#1766bd[^}]*border-radius:9px/.test(html),'approved face');
 check(/\.rankBadgeWatermark\{[^}]*opacity:\.13[^}]*font-size:40px/.test(html),'watermark');
 check(html.includes('main>.output{grid-template-columns:max-content minmax(0,1fr) 32px}'),'center between actual label and reset');
 check(html.includes('<h3 class="settingsSection">History</h3><label class="settingRow settingRowInternal">')&&html.includes('<h3 class="settingsSection settingsSectionDivider">PvP Assistant</h3>'),'divider positions');
 check(html.includes('#historyCapacityLabel{font-size:15px}')&&html.includes('.settingRow strong{font-size:15px}'),'label matches');
 check(/#historyCapacityOptions button\{[^}]*min-height:32px[^}]*font-size:14px/.test(html),'compact capacity');
 const start=html.indexOf('function refreshPvPMatches(){'),end=html.indexOf("$('pvpMatchLink').onclick=",start);
 check(start>=0&&end>start,'refresh source');
 const nodes={pvpMatchLink:{hidden:true,disabled:false,setAttribute(k,v){this[k]=v}},rankBadgeCount:{},rankBadgeWord:{}};
 let groups=[],calls=0;
 const settings={pvpDetect:true},vals=[0,7,10],state={calculated:true};
 const fn=new Function('$','settings','vals','IVPvP','PVP_DATA','state','let pvpMatchSnapshot=null;let calculated=true;'+html.slice(start,end)+';return {run(){calculated=state.calculated;refreshPvPMatches();return pvpMatchSnapshot}}')(id=>nodes[id],settings,vals,{matches(){calls++;return groups}},null,state);
 const link=nodes.pvpMatchLink;
 check(fn.run()===null&&link.hidden,'no matches hidden');
 groups=[{cap:1500,ids:['a']}];
 check(fn.run().groups===groups&&!link.hidden&&nodes.rankBadgeCount.textContent==='1 Rank 1'&&nodes.rankBadgeWord.textContent==='match','singular');
 groups=[{cap:1500,ids:['a','b']},{cap:2500,ids:['a','c']}];
 check(fn.run().groups===groups&&!link.hidden&&nodes.rankBadgeCount.textContent==='3 Rank 1'&&nodes.rankBadgeWord.textContent==='matches','dedup plural');
 check(link['aria-label'].includes('3 Rank 1 PvP matches'),'accessible label');
 groups=[{cap:1500,ids:Array.from({length:601},(_,i)=>String(i))}];
 check(fn.run()&&!link.hidden&&nodes.rankBadgeCount.textContent==='601 Rank 1','large count');
 settings.pvpDetect=false;check(fn.run()===null&&link.hidden,'detection disabled');settings.pvpDetect=true;
 state.calculated=false;check(fn.run()===null&&link.hidden,'reset/calculation invalidated');state.calculated=true;
 vals[0]=null;check(fn.run()===null&&link.hidden,'incomplete inputs');vals[0]=0;
 link.disabled=true;check(fn.run()===null&&link.hidden,'database pending');link.disabled=false;
 check(fn.run()&&!link.hidden,'database settled');
 groups=[];check(fn.run()===null&&link.hidden,'subsequent no-match');
 return count;
}
console.log(testHeaderBadge(fs.readFileSync(new URL('../index.html',import.meta.url),'utf8'))+' Build 2 checks passed');
