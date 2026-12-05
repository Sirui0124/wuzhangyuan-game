import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {EIGHT_CONFIG} from '../route-config.mjs';
process.env.EIGHT_BALANCE_LIBRARY='1';
const {simulate,aggregate,seedFor}=await import('./eight-balance.mjs');
const lateWork=Number(process.env.LATE_WORK||2.93),original=structuredClone(EIGHT_CONFIG);
const out=new URL(`../../../outputs/eight-front-balance-20261118/safe-candidates/${lateWork===2.93?'optimize':`optimize-${lateWork}`}/`,import.meta.url);await mkdir(out,{recursive:true});
for(const id of ['ma','cheng','du','wang','huang']){const r=EIGHT_CONFIG[id],work=['du','huang'].includes(id)?lateWork:id==='cheng'?1.85:r.work;r.stages=r.stages.map(x=>({...x,work:x.work*work/r.work}));r.work=work;r.base=id==='ma'?.78:id==='cheng'?.65:.6;}
const candidate={maBase:.78,chengBase:.65,lateBase:.6,chengWork:1.85,lateWork};
const sourceHashes=async()=>Object.fromEntries(await Promise.all(['campaign-engine.mjs','route-config.mjs'].map(async f=>[f,createHash('sha256').update(await readFile(new URL('../'+f,import.meta.url))).digest('hex')])));
const hashesBefore=await sourceHashes(),policies=[];
for(const cover of [200,300,400])for(const ma of [400,500,600])for(const cheng of [400,500,600])for(const late of [500,600])for(const guardFirst of [false,true]){
 policies.push({id:`opt-${cover}-${ma}-${cheng}-${late}-${guardFirst}`,family:'longFirst',priority:['camp','sha','fu','ma','cheng','huang','du','wang'],escort:500,cover,dispatch:'spread',fuCover:0,routeEscort:{sha:400,fu:300,camp:500,ma,cheng,huang:late,du:late,wang:400},extraWater:0,shortDelta:0,partial:true,signal:false,scout:false,guardFirst});
}
const ranked=policies.map(p=>({policy:p,...aggregate(Array.from({length:12},(_,t)=>simulate(2500,p,seedFor('safe-optimize-train',t))))})).sort((a,b)=>b.allSafe-a.allSafe||b.meanSafeRoutes-a.meanSafeRoutes||a.meanLoss-b.meanLoss);
await writeFile(new URL('screen.json',out),JSON.stringify({candidate,trials:12,candidateCount:policies.length,ranked},null,2));
console.log(JSON.stringify({candidate,best:ranked.slice(0,3).map(r=>({policy:r.policy,allSafe:r.allSafe,meanSafeRoutes:r.meanSafeRoutes}))}));
const results=[],traces=[];
for(const total of [2000,2500,3000])for(const p of ranked.slice(0,3).map(r=>r.policy)){
 const runs=Array.from({length:200},(_,t)=>simulate(total,p,seedFor('safe-final-validation',t),t===0));const stats=aggregate(runs);results.push({total,policy:p,...stats});traces.push({total,policy:p.id,...runs[0]});console.log(JSON.stringify({total,policy:p.id,safe:stats.allSafe,routes:stats.meanSafeRoutes}));
}
await writeFile(new URL('results.json',out),JSON.stringify({scope:'In-memory counterfactual only. Success=all8 safe/home. Three targeted optimized policies selected on different training seeds, then200 heldout seeds for all3 budgets.',candidate,hashesBefore,hashesAfter:await sourceHashes(),seedSequence:Array.from({length:200},(_,t)=>seedFor('safe-final-validation',t)),results,traces},null,2));
for(const id of Object.keys(original))EIGHT_CONFIG[id]=original[id];
