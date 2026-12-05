import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {EIGHT_CONFIG} from '../route-config.mjs';
process.env.EIGHT_BALANCE_LIBRARY='1';
const {simulate,aggregate,seedFor}=await import('./eight-balance.mjs');
const refine=process.env.REFINE==='1';
const differentiated=process.env.DIFFERENTIATED==='1';
const fine=process.env.FINE==='1';
const validate=process.env.VALIDATE==='1';
const validatedWork=Number(process.env.LATE_WORK||2.93),budgetAware=process.env.BUDGET_AWARE==='1';
const out=new URL(`../../../outputs/eight-front-balance-20261118/safe-candidates/${validate?(validatedWork===2.93?'validation/':`validation-${validatedWork}/`):fine?'fine/':differentiated?'differentiated/':refine?'refine/':''}`,import.meta.url);await mkdir(out,{recursive:true});
const original=structuredClone(EIGHT_CONFIG),files=['campaign-engine.mjs','route-config.mjs'];
const hashes=()=>Promise.all(files.map(async f=>[f,createHash('sha256').update(await readFile(new URL('../'+f,import.meta.url))).digest('hex')])).then(Object.fromEntries);
const hashesBefore=await hashes();
const mature=JSON.parse(await readFile(new URL('./eight-safe-policies.json',import.meta.url),'utf8')).fixedMature;
if(budgetAware)mature.push(...mature.map(p=>({...structuredClone(p),id:p.id+'-budget-scaled',budgetScale:true})));
const candidates=[{id:'unchanged',base:null,lateWork:null,chengWork:null}];
if(validate){candidates.length=0;candidates.push({id:`ma78-cheng65-late${validatedWork}`,base:.6,maBase:.78,chengBase:.65,lateWork:validatedWork,chengWork:1.85});}
else if(fine){for(const lateWork of [2.925,2.93,2.935])candidates.push({id:`ma78-cheng65-late${lateWork}`,base:.6,maBase:.78,chengBase:.65,lateWork,chengWork:1.85});}
else if(differentiated){for(const maBase of [.75,.78,.8])for(const lateWork of [2.9,2.95])candidates.push({id:`ma${maBase}-cheng65-late${lateWork}`,base:.6,maBase,chengBase:.65,lateWork,chengWork:1.85});}
else for(const base of refine?[.6,.65]:[.45,.5,.55,.6,.65])for(const lateWork of refine?[2.85,2.9,2.95]:[2.6,2.8,3])candidates.push({id:`base${base}-late${lateWork}`,base,lateWork,chengWork:1.9});
function configure(c){
 for(const id of Object.keys(original))EIGHT_CONFIG[id]=structuredClone(original[id]);
 if(c.base===null)return;
 for(const id of ['ma','cheng','du','wang','huang']){
  const r=EIGHT_CONFIG[id],work=['du','huang'].includes(id)?c.lateWork:id==='cheng'?c.chengWork:r.work;
  const scale=work/r.work;r.work=work;r.base=id==='ma'?(c.maBase??c.base+.05):id==='cheng'?(c.chengBase??c.base):c.base;r.stages=r.stages.map(s=>({...s,work:s.work*scale}));
 }
}
const n=Number(process.env.CANDIDATE_TRIALS||(validate?200:24)),results=[],traces=[];
for(const candidate of candidates){
 configure(candidate);
 const rows=[];
 for(const total of [2000,2500,3000])for(const p of mature){const runs=Array.from({length:n},(_,t)=>simulate(total,p,seedFor(validate?'safe-final-validation':'safe-candidate-screen',t),t===0));rows.push({total,policy:p.id,...aggregate(runs)});traces.push({candidate:candidate.id,total,policy:p.id,...runs[0]});console.log(JSON.stringify({phase:validate?'held-out-validation':'candidate',candidate:candidate.id,total,policy:p.id,allSafe:rows.at(-1).allSafe}));}
 const summary=[2000,2500,3000].map(total=>{const rs=rows.filter(x=>x.total===total&&!x.policy.endsWith('-budget-scaled')),scaled=rows.filter(x=>x.total===total&&x.policy.endsWith('-budget-scaled'));return {total,matureMean:rs.reduce((v,r)=>v+r.allSafe,0)/rs.length,min:Math.min(...rs.map(x=>x.allSafe)),max:Math.max(...rs.map(x=>x.allSafe)),safeRoutes:rs.reduce((v,r)=>v+r.meanSafeRoutes,0)/rs.length,...(scaled.length?{budgetAwareMean:scaled.reduce((v,r)=>v+r.allSafe,0)/scaled.length}:{})};});
 results.push({candidate,summary,rows});console.log(JSON.stringify({candidate,summary}));
 await writeFile(new URL('screen.json',out),JSON.stringify({scope:'Counterfactual in-memory EIGHT_CONFIG only; unchanged runtime files. Success=all8 safe or home. Six preselected mature policies, not player-population estimate.',trials:n,policies:mature,hashesBefore,seedSequence:Array.from({length:n},(_,t)=>seedFor(validate?'safe-final-validation':'safe-candidate-screen',t)),results,traces},null,2));
}
configure(candidates[0]);
const hashesAfter=await hashes();if(JSON.stringify(hashesBefore)!==JSON.stringify(hashesAfter))console.warn('Runtime source changed during sweep; inspect before treating as frozen.');
await writeFile(new URL('source-hashes.json',out),JSON.stringify({hashesBefore,hashesAfter},null,2));
