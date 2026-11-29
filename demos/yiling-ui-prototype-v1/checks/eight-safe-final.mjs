import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {EIGHT_CONFIG,EIGHT_ROUTE_VERSION} from '../route-config.mjs';
process.env.EIGHT_BALANCE_LIBRARY='1';
const {simulate,aggregate,seedFor}=await import('./eight-balance.mjs');
const out=new URL('../../../outputs/eight-front-balance-20261118/safe-runtime-final/',import.meta.url);await mkdir(out,{recursive:true});
// This final check uses the actual checked-in/runtime configuration directly. No mutation.
assert.equal(EIGHT_CONFIG.ma.base,.78);assert.equal(EIGHT_CONFIG.cheng.base,.65);assert.equal(EIGHT_CONFIG.cheng.work,1.85);
for(const id of ['du','huang']){assert.equal(EIGHT_CONFIG[id].work,2.93);assert.equal(EIGHT_CONFIG[id].base,.6);}
assert.equal(EIGHT_CONFIG.wang.base,.6);
const files=['campaign-engine.mjs','route-config.mjs','fu-ai.mjs','../../docs/design/chapter-four-ai-library-20261117/furong-rescue.ts'];
const hashes=async()=>Object.fromEntries(await Promise.all(files.map(async f=>[f,createHash('sha256').update(await readFile(new URL('../'+f,import.meta.url))).digest('hex')])));
const hashesBefore=await hashes();
const fixture=JSON.parse(await readFile(new URL('./eight-safe-policies.json',import.meta.url),'utf8'));
assert.equal(fixture.fixedMature.length,6);assert.equal(fixture.optimized.length,1);
const policies=structuredClone(fixture.fixedMature);
policies.push(...policies.map(p=>({...structuredClone(p),id:p.id+'-budget-scaled',budgetScale:true,group:'budget-aware'})));
policies.push(...structuredClone(fixture.optimized));
const n=200,seeds=Array.from({length:n},(_,t)=>seedFor('safe-runtime-final-v2',t)),results=[],traces=[],outcomes=[];
for(const total of [2000,2500,3000])for(const p of policies){
 const runs=seeds.map((seed,t)=>simulate(total,p,seed,t===0));
 const stats=aggregate(runs);results.push({total,policy:p,...stats});traces.push({total,policy:p.id,...runs[0]});
 outcomes.push({total,policy:p.id,runs:runs.map(({seed,allSafe,status,timing})=>({seed,allSafe,status,timing}))});
 console.log(JSON.stringify({total,policy:p.id,allSafe:stats.allSafe,routes:stats.meanSafeRoutes}));
}
const hashesAfter=await hashes(),sourceChangedDuringRun=JSON.stringify(hashesBefore)!==JSON.stringify(hashesAfter);
await writeFile(new URL('results.json',out),JSON.stringify({scope:'Direct runtime configuration; no EIGHT_CONFIG mutation. All8 safe/home is success, return time excluded. Six preselected mature policies, budget-aware secondary counterparts and one separately optimized strategy; not measured player win rate.',routeVersion:EIGHT_ROUTE_VERSION,config:EIGHT_CONFIG,seedSequence:{algorithm:'sha256 eight-front-safe-runtime-final-v2-N first4bytesLE zero=>1',seeds},trials:n,policies:policies.length,hashesBefore,hashesAfter,sourceChangedDuringRun,results,traces},null,2));
await writeFile(new URL('outcomes.json',out),JSON.stringify(outcomes));
assert.equal(sourceChangedDuringRun,false,'Source changed during final validation; recheck against frozen version.');
