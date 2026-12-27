// N17: read-only source consistency checks. No external dependencies.
import fs from 'node:fs';

function checkSources(files){
 const required=["index.html","sw.js","pvp-engine.js","pvp-data.json","scripts/update-pokemon-data.mjs","xp-database-v2.json"];
 for(const path of required)if(typeof files[path]!=="string"||!files[path].trim())throw Error("Missing or empty source: "+path);
 const [html,worker,engine,pvp,generator,xp]=required.map(p=>files[p].replace(/\r\n/g,"\n"));
 const results=[];
 function check(id,label,fn){try{if(!fn())throw Error("Copies differ");results.push({id,label,ok:true});}catch(e){results.push({id,label,ok:false,error:e.message});}}
 function unique(s,marker){const i=s.indexOf(marker);if(i<0||s.indexOf(marker,i+marker.length)>=0)throw Error("Missing or ambiguous marker: "+marker);return i;}
 function block(s,start,end,includeEnd=false){const i=unique(s,start),j=unique(s,end);if(j<=i)throw Error("Invalid block: "+start);return s.slice(i,j+(includeEnd?end.length:0)).trim();}
 function literal(s,prefix,suffix=";"){const i=unique(s,"\n"+prefix)+1;const end=s.indexOf("\n",i);const line=s.slice(i,end<0?undefined:end).trimEnd();if(!line.endsWith(suffix))throw Error("Invalid literal: "+prefix);return JSON.parse(line.slice(prefix.length,-suffix.length));}
 function same(a,b){if(a===b)return true;if(a===null||b===null||typeof a!=="object"||typeof b!=="object")return false;if(Array.isArray(a)||Array.isArray(b))return Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((v,i)=>same(v,b[i]));const keys=Object.keys(a);return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&same(a[k],b[k]));}
 const base=()=>literal(html,"const XP_BASE=");
 const actions=()=>{const entries=literal(html,"const LEVEL_ACTIONS=").flatMap(([category,rows])=>rows);const map=new Map();for(const [name,value,egg=true] of entries){if(map.has(name))throw Error("Duplicate XP action: "+name);map.set(name,{xp:value,egg});}return map;};
 check("SC01","PvP engine (HTML, standalone, generator)",()=>{const start="(function(root){\n'use strict';",end="root.IVPvP=Object.freeze({rank,matches,validateEvolutionIntelligence,optimizeDefaults,optimizeOptions,optimizeResult,evolutionModel});\n})(globalThis);";const canonical=block(engine,start,end,true);return canonical===block(html,start,end,true)&&canonical===block(generator,start,end,true);});
 check("SC02","Embedded PvP data and local snapshot",()=>same(literal(html,"let PVP_DATA="),JSON.parse(pvp)));
 check("SC03","Raid catch mapping",()=>block(html,"const RAID_CATCH_EXCEPTIONS=new Map([","function raidCatchMappings")===block(generator,"const RAID_CATCH_EXCEPTIONS=new Map([","function raidCatchMappings"));
 check("SC04","Raid catch validation",()=>block(html,"function raidCatchMappings(groups){","return mappings;\n}",true)===block(generator,"function raidCatchMappings(groups){","return mappings;\n}",true));
 check("SC05","IV database validation",()=>block(html,"const DB_TYPES=","function sameDatabaseContent(")===block(generator,"const DB_TYPES=","function chooseDatabase("));
 check("SC06","XP baseline and local schema 2 snapshot",()=>{const b=base();return b.schema===2&&same(b,JSON.parse(xp));});
 check("SC07","XP level thresholds",()=>same(literal(html,"let LEVEL_XP="),base().levels));
 check("SC08","XP research tasks",()=>same(literal(html,"let LEVEL_TASKS="),base().tasks));
 check("SC09","XP actions and Lucky Egg flags",()=>{const a=actions(),b=base().actions;return a.size===Object.keys(b).length&&[...a].every(([k,v])=>Object.hasOwn(b,k)&&v.xp===b[k].xp&&v.egg===b[k].egg);});
 check("SC10","Unconfirmed XP flags",()=>{const a=literal(html,"const LEVEL_UNCONFIRMED=new Set(",");"),b=base().actions;if(!Array.isArray(a)||new Set(a).size!==a.length)return false;return Object.values(b).every(v=>typeof v.unconfirmed==="boolean")&&same([...a].sort(),Object.keys(b).filter(k=>b[k].unconfirmed).sort());});
 check("SC11","HTML and service worker release metadata",()=>{function meta(s){const v=[...s.matchAll(/^const VERSION='(\d+\.\d+\.\d+)';$/gm)],b=[...s.matchAll(/^const BUILD=(\d+);$/gm)];if(v.length!==1||b.length!==1)throw Error("Missing or ambiguous release metadata");return v[0][1]+"-"+b[0][1];}const marker=[...html.matchAll(/^\/\/ Build revision: (\d+\.\d+\.\d+-\d+)$/gm)];return marker.length===1&&meta(html)===meta(worker)&&meta(html)===marker[0][1];});
 return results;
}

const paths=["index.html","sw.js","pvp-engine.js","pvp-data.json","scripts/update-pokemon-data.mjs","xp-database-v2.json"];
try {
 const files=Object.fromEntries(paths.map(path=>[path,fs.readFileSync(new URL('../'+path,import.meta.url),'utf8')]));
 const results=checkSources(files);
 for(const row of results) console.log((row.ok?'PASS ':'FAIL ')+row.id+' '+row.label+(row.error?' — '+row.error:''));
 console.log(results.filter(row=>row.ok).length+'/'+results.length+' checks passed');
 if(results.some(row=>!row.ok))process.exitCode=1;
} catch(error){console.error('Source consistency check failed: '+error.message);process.exitCode=1;}
