import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {fresh as engineFresh,orders,settle,assertLedger} from '../campaign-engine.mjs';

// Historical v2 progress-model comparator; new calibration lives in crisis-balance.mjs.
const fresh=options=>engineFresh({...options,rules:'eight-v2'});
const targeted=process.env.TARGETED==='1';
const lowBudget=process.env.LOW_BUDGET==='1';
const finalOnly=process.env.FINAL_ONLY==='1';
const out=new URL(`../../../outputs/eight-front-balance-20261118/${finalOnly?'final-boat-validation/':lowBudget?'low-budget/':targeted?'targeted/':''}`,import.meta.url);
await mkdir(out,{recursive:true});
const files=['campaign-engine.mjs','route-config.mjs','fu-ai.mjs','../../docs/design/chapter-four-ai-library-20261117/furong-rescue.ts'];
const sourceHashes=()=>Promise.all(files.map(async f=>[f,createHash('sha256').update(await readFile(new URL('../'+f,import.meta.url))).digest('hex')])).then(Object.fromEntries);
const hashesAtStart=await sourceHashes();
const FS=['sha','camp','fu','ma','cheng','du','wang','huang'];
const totals=[2000,2500,3000];
const seedFor=(phase,t)=>createHash('sha256').update(`eight-front-${phase}-${t}`).digest().readUInt32LE()||1;
const order=(target,action,men,unit='new')=>({target,action,men,unit,rush:true,via:action==='scout'?'side':'normal'});
const families={
 balanced:['sha','fu','camp','ma','cheng','huang','du','wang'],
 longFirst:['camp','fu','sha','ma','cheng','huang','du','wang'],
 fastFirst:['sha','fu','camp','cheng','ma','wang','du','huang'],
 waterFirst:['sha','fu','camp','cheng','ma','huang','du','wang'],
 landFirst:['fu','sha','camp','ma','cheng','du','wang','huang'],
};
function simulate(total,p,seed,trace=false){
 const s=fresh({seed,difficulty:'normal',total});
 if(s.roundLimit!==8||!s.fronts.huang)throw Error('Eight-route engine is not ready.');
 if(s.total!==total)throw Error('fresh({total}) did not configure requested troop budget.');
 const rows=[],timing={},blocked={funds:0,slots:0},issued=[];
 const active=f=>s.fronts[f]?.status==='holding';
 const planned=(f,a)=>Object.values(s.units).some(u=>(u.pending?.target===f&&u.pending?.action===a)||(!u.pending&&u.target===f&&u.task===a&&u.state!=='returning'));
 function send(f,a,n){
  if(!active(f)||planned(f,a))return;
  if(a==='signal'&&(!s.facts.withdrawalAccepted||s.facts.withdrawalSignalDelivered))return;
  if(p.budgetScale&&['rescue','relieve'].includes(a))n=Math.max(100,Math.round(n*total/2500/100)*100);
  const ready=Object.values(s.units).find(u=>u.state==='ready'&&(!p.readyLate||s.round<4||f===p.readyLate));
  let cmd;
  if(ready&&a!=='verify'&&a!=='signal'&&a!=='scout')cmd=order(f,a,ready.men,ready.id);
  else {
   if(Object.keys(s.units).length>=5){blocked.slots++;return;}
   const available=Math.floor(s.reserve/100)*100;
   if(available<100||(!p.partial&&available<n)){blocked.funds++;return;}
   cmd=order(f,a,Math.min(n,available));
  }
  orders(s,[cmd]);issued.push({round:s.round+1,...cmd});
 }
 while(!s.ended){
  const r=s.round+1;
  if(s.facts.liubeiAliveVerified&&p.consent!==false)s.facts.withdrawalAccepted=true;
  if(p.relay!==false&&s.fronts.camp.stages?.[0]?.status==='holding')s.fronts.camp.planAccepted=true;
  if(!s.facts.liubeiAliveVerified&&active('fu'))send('fu','verify',100);
  const priority=(p.priority||families[p.family]).filter(active);
  const escort=f=>p.routeEscort?.[f]??(p.escort+(f==='huang'?p.extraWater:0)+(f==='wang'?p.shortDelta:0));
  const cover=f=>p.routeCover?.[f]??(['camp','cheng','du','huang'].includes(f)?p.cover:(f==='fu'?p.fuCover:0));
  if(p.guardFirst&&r>=3)for(const f of priority)if(planned(f,'rescue')&&cover(f)>0)send(f,'relieve',cover(f));
  if(p.dispatch==='pairs'){
   for(const f of priority){send(f,'rescue',Math.max(100,escort(f)));if(cover(f)>0)send(f,'relieve',cover(f));}
  }else{
   for(const f of priority)send(f,'rescue',Math.max(100,escort(f)));
   for(const f of priority)if(cover(f)>0)send(f,'relieve',cover(f));
  }
  if(p.signal&&active('fu'))send('fu','signal',100);
  if(p.scout&&active('fu')&&!s.facts.routeScouted)send('fu','scout',100);
  settle(s);assertLedger(s);
  for(const f of FS){const st=s.fronts[f].status;timing[f]??={};if(st==='safe'&&timing[f].safe===undefined)timing[f].safe=r;if(st==='home'&&timing[f].home===undefined)timing[f].home=r;}
  if(trace)rows.push({round:r,status:Object.fromEntries(FS.map(f=>[f,s.fronts[f].status])),progress:Object.fromEntries(FS.map(f=>[f,s.fronts[f].progress])),reserve:s.reserve,loss:s.dead+s.wounded,boats:structuredClone(s.boats),units:Object.values(s.units).map(({id,men,target,task,state,fleetId})=>({id,men,target,task,state,fleetId})),fu:s.core.journal.at(-1)});
 }
 const status=Object.fromEntries(FS.map(f=>[f,s.fronts[f].status]));
 return {seed,allHome:FS.every(f=>status[f]==='home'),allSafe:FS.every(f=>['safe','home'].includes(status[f])),homeCount:FS.filter(f=>status[f]==='home').length,safeCount:FS.filter(f=>['safe','home'].includes(status[f])).length,status,timing,loss:s.dead+s.wounded,dead:s.dead,blocked,...(trace?{rows,issued}:{})};
}
function aggregate(runs){const n=runs.length,mean=k=>runs.reduce((a,r)=>a+r[k],0)/n;return {n,allHome:mean('allHome'),allSafe:mean('allSafe'),meanHomeRoutes:mean('homeCount'),meanSafeRoutes:mean('safeCount'),meanLoss:mean('loss'),meanDead:mean('dead'),status:Object.fromEntries(FS.map(f=>[f,Object.fromEntries(['home','safe','holding','locked'].map(st=>[st,runs.filter(r=>r.status[f]===st).length/n]))])),meanBlocked:Object.fromEntries(['funds','slots'].map(k=>[k,runs.reduce((a,r)=>a+r.blocked[k],0)/n])),timing:Object.fromEntries(FS.map(f=>[f,Object.fromEntries(['safe','home'].map(k=>{const times=runs.flatMap(r=>r.timing[f][k]===undefined?[]:[r.timing[f][k]]);return [k,{count:times.length,mean:times.length?times.reduce((a,b)=>a+b)/times.length:null}];}))]))};}
export {simulate,aggregate,seedFor};
if(process.env.EIGHT_BALANCE_LIBRARY!=='1'){
let candidates=[];
for(const family of Object.keys(families))for(const escort of [300,400,500,600])for(const cover of [0,150,200,300])for(const dispatch of ['spread','pairs']){
 // All newly formed teams follow the actual 100-person step.
 if(cover===150)continue;
 const p={family,escort,cover,dispatch,fuCover:cover?200:0,extraWater:0,shortDelta:-100,partial:true,signal:true,scout:true};
 candidates.push({...p,id:`${family}-${escort}-${cover}-${dispatch}`});
}
if(targeted){
 candidates=[];
 let x=97123;const rnd=n=>{x^=x<<13;x^=x>>>17;x^=x<<5;return (x>>>0)%n;};
 for(let i=0;i<120;i++){
  const routeEscort={sha:400,fu:[300,400][rnd(2)],camp:[400,500,600][rnd(3)],ma:[400,500,600][rnd(3)],cheng:[400,500,600][rnd(3)],huang:[500,600,700][rnd(3)],du:[500,600,700][rnd(3)],wang:[300,400][rnd(2)]};
  const family=i%2?'longFirst':'waterFirst',priority=i%2?['camp','sha','fu','ma','cheng','huang','du','wang']:['sha','fu','camp','ma','cheng','huang','du','wang'];
  candidates.push({id:`target-${i}`,family,priority,escort:500,cover:[200,300][rnd(2)],dispatch:'spread',fuCover:0,routeEscort,extraWater:0,shortDelta:0,partial:true,signal:false,scout:false});
 }
 for(const cover of [200,300])for(const fu of [300,400])for(const late of [500,600])candidates.push({id:`specific-${cover}-${fu}-${late}`,family:'waterFirst',priority:['sha','fu','camp','ma','cheng','huang','du','wang'],escort:500,cover,dispatch:'spread',fuCover:0,routeEscort:{sha:500,fu,camp:500,ma:500,cheng:500,huang:late,du:late,wang:400},extraWater:0,shortDelta:0,partial:true,signal:false,scout:false});
}
if(lowBudget){
 candidates=[];
 for(const ma of [200,300,400])for(const cheng of [300,400,500])for(const campCover of [200,300])for(const late of [500,600])for(const readyLate of ['huang','du']){
  const priority=['camp','sha','fu','ma','cheng',readyLate==='huang'?'du':'huang',readyLate,'wang'];
  candidates.push({id:`low-${ma}-${cheng}-${campCover}-${late}-${readyLate}`,family:'longFirst',priority,escort:500,cover:0,dispatch:'spread',fuCover:0,readyLate,routeEscort:{sha:400,fu:300,camp:500,ma,cheng,huang:late,du:late,wang:400},routeCover:{camp:campCover,huang:200,du:200},extraWater:0,shortDelta:0,partial:false,signal:false,scout:false});
 }
}
const searchTrials=Number(process.env.SEARCH_TRIALS||12),validationTrials=Number(process.env.TRIALS||200);
const baseline=[
 {family:'balanced',escort:400,cover:200,dispatch:'spread',fuCover:200,extraWater:0,shortDelta:-100,partial:true,signal:true,scout:true,id:'baseline-balanced'},
 {family:'waterFirst',escort:500,cover:200,dispatch:'pairs',fuCover:200,extraWater:0,shortDelta:-100,partial:true,signal:true,scout:true,id:'baseline-water-pairs'},
 {family:'balanced',escort:400,cover:200,dispatch:'spread',fuCover:200,extraWater:0,shortDelta:-100,partial:true,signal:true,scout:true,consent:false,id:'baseline-no-consent'},
];
const selected=new Map(baseline.map(p=>[p.id,p])),screen=[];
if(finalOnly){
 selected.clear();
 for(const [file,id] of [['low-budget/results.json','low-400-300-300-500-huang'],['targeted/results.json','target-77']]){
  const previous=JSON.parse(await readFile(new URL('../../../outputs/eight-front-balance-20261118/'+file,import.meta.url),'utf8'));
  const p=previous.results.find(r=>r.policy.id===id).policy;selected.set(id,p);
 }
}
for(const total of finalOnly?[]:totals){
 const ranked=candidates.map(p=>{const runs=Array.from({length:searchTrials},(_,t)=>simulate(total,p,seedFor('search',t)));return {policy:p,stats:aggregate(runs)};}).sort((a,b)=>b.stats.allHome-a.stats.allHome||b.stats.meanHomeRoutes-a.stats.meanHomeRoutes||a.stats.meanLoss-b.stats.meanLoss);
 screen.push({total,ranked});for(const row of ranked.slice(0,3))selected.set(row.policy.id,row.policy);
 console.log(JSON.stringify({phase:'screen',total,best:ranked[0]}));
 await writeFile(new URL('screen.json',out),JSON.stringify({searchTrials,screen},null,2));
}
const policies=[...selected.values()],results=[],traces=[];
for(const total of totals)for(const p of policies){
 const runs=Array.from({length:validationTrials},(_,t)=>simulate(total,p,seedFor('validation',t),t===0));
 const stats=aggregate(runs);results.push({total,policy:p,...stats});traces.push({total,policy:p.id,...runs[0]});
 console.log(JSON.stringify({phase:'validation',total,policy:p.id,allHome:stats.allHome,allSafe:stats.allSafe,homeRoutes:stats.meanHomeRoutes,loss:stats.meanLoss}));
}
const hashes=await sourceHashes();
await writeFile(new URL('results.json',out),JSON.stringify({scope:'Actual eight-route engine, normal difficulty. Same fixed strategy union and held-out seeds across all troop budgets. Controlled consent only after actual verified evidence; no AI/player pass-rate claim. No illegal order is counted as a failed run; errors abort.',searchTrials:finalOnly?0:searchTrials,validationTrials,candidateCount:finalOnly?0:candidates.length,policyCount:policies.length,seedSequence:{algorithm:'sha256 eight-front-validation-N first4bytes LE, zero=>1',seeds:Array.from({length:validationTrials},(_,t)=>seedFor('validation',t))},hashesAtStart,hashes,sourceChangedDuringRun:JSON.stringify(hashesAtStart)!==JSON.stringify(hashes),results,traces},null,2));
}
