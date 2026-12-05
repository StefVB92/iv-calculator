import fs from 'node:fs';
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
function testCapacityAlignment(html){
 let n=0;const check=(x,m)=>{if(!x)throw Error(m);n++};
 const rule=s=>{const start=html.indexOf(s+'{');if(start<0)throw Error('Missing '+s);return html.slice(start+s.length+1,html.indexOf('}',start))};
 const base=rule('#historyCapacityOptions button'),offer=rule('.offeredHistoryCapacityOptions button');
 check(rule('#historyCapacityOptions')===rule('.offeredHistoryCapacityOptions'),'Identical four-column tracks, gap and padding');
 check(offer.replace('margin:0;','')===base,'Identical button styling plus margin reset');
 check(offer.includes('margin:0;')&&html.indexOf('.offeredHistoryCapacityOptions button{')>html.indexOf('.backupConfirmBody button{'),'Later same-specificity rule overrides inherited popup margin');
 return n;
}
console.log(testCapacityAlignment(html)+' capacity alignment source assertions passed');
