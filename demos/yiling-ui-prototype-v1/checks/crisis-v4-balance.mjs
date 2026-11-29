import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {fresh as freshEngine,orders,settle,assertLedger,publicSession} from '../campaign-engine.mjs';
import {crisisProbability,refreshCrisis} from '../crisis-rules.mjs';

const fresh=(options={})=>freshEngine({...options,rules:'eight-v4'});
const OUT=new URL(`../../../outputs/eight-crisis-v4-balance-20261118/${process.env.RUN_TAG||'final'}/`,import.meta.url);
const FS=['sha','camp','fu','ma','cheng','du','wang','huang'];
const FAMILIES={balanced:['sha','fu','camp','ma','cheng','huang','du','wang'],longFirst:['camp','fu','sha','ma','cheng','huang','du','wang'],fastFirst:['sha','fu','camp','cheng','ma','wang','du','huang'],waterFirst:['sha','fu','camp','cheng','ma','huang','du','wang'],landFirst:['fu','sha','camp','ma','cheng','du','wang','huang']};
const seedFor=(phase,t)=>createHash('sha256').update(`eight-crisis-${phase}-${t}`).digest().readUInt32LE()||1;
const order=(target,action,men,unit='new')=>({target,action,men,unit,via:action==='scout'?'side':'normal'});
const crisis=r=>Number.isFinite(r.crisis)?r.crisis:r.urgency;
function assertCrisisState(s){
 assert.match(s.routeVersion,/v4/,'Must test actual v4 crisis engine, never old v2 progress engine.');
 assert.equal(s.roundLimit,8);assert.equal(Object.keys(s.fronts).length,8);
 for(const [id,r] of Object.entries(s.fronts)){
  for(const key of ['progress','work','executions','minExecutions'])assert.equal(Object.hasOwn(r,key),false,`${id} must not retain hidden ${key}`);
  for(const st of r.stages||[])for(const key of ['progress','work','minExecutions'])assert.equal(Object.hasOwn(st,key),false,`${id} stage must not retain hidden ${key}`);
  assert.ok(Number.isFinite(crisis(r))&&crisis(r)>=0&&crisis(r)<=100,`${id} crisis must be real 0..100 number`);
  if(['safe','home'].includes(r.status))assert.equal(crisis(r),0,`${id} escaped crisis must remain zero`);
  for(const st of r.stages||[]){const a=st.lastResolution;if(a){assert.equal(a.probability,a.eligible?crisisProbability(a.urgency,s.crisisRules):0,`${id} uses the common crisis probability`);if(a.eligible&&a.urgency<=s.crisisRules.certainBelow)assert.equal(a.outcome,'safe');if(a.urgency>=s.crisisRules.impossibleAbove)assert.equal(a.outcome,'holding');}}
 }
 assertLedger(s);
}
function simulate(total,p,seed,trace=false,options={}){
 const s=fresh({total,difficulty:'normal',seed});if(options.crisisRules){Object.assign(s.crisisRules,options.crisisRules);refreshCrisis(s);}assert.equal(s.total,total);assertCrisisState(s);
 const timing={},rows=[],issued=[],blocked={funds:0,slots:0};
 const active=f=>s.fronts[f]?.status==='holding';
 const planned=(f,a)=>Object.values(s.units).some(u=>(u.pending?.target===f&&u.pending?.action===a)||(!u.pending&&u.target===f&&u.task===a&&u.state!=='returning'));
 function send(f,a,n){
  if(!active(f)||planned(f,a))return;
  if(p.autonomousRoutes?.includes(f)&&a==='rescue'){if(!s.fronts[f].localOrganization)send(f,'scout',100);return;}
  if(a==='signal'&&(!s.facts.withdrawalAccepted||s.facts.withdrawalSignalDelivered))return;
  if(p.budgetScale&&['rescue','relieve'].includes(a))n=Math.max(100,Math.round(n*total/2500/100)*100);
  const ready=Object.values(s.units).find(u=>u.state==='ready'&&(!p.readyLate||s.round<4||f===p.readyLate));let cmd;
  if(ready&&!['verify','signal','scout'].includes(a))cmd=order(f,a,ready.men,ready.id);
  else {const available=Math.floor(s.reserve/100)*100;if(Object.keys(s.units).length>=5){blocked.slots++;return;}if(available<100||(!p.partial&&available<n)){blocked.funds++;return;}cmd=order(f,a,Math.min(n,available));}
  orders(s,[cmd]);issued.push({round:s.round+1,...cmd});
 }
 while(!s.ended){const r=s.round+1;
  if(s.facts.liubeiAliveVerified&&p.consent!==false)s.facts.withdrawalAccepted=true;
  if(p.relay!==false&&active('camp')&&!['safe','home'].includes(s.fronts.camp.stages?.[0]?.status))s.fronts.camp.planAccepted=true;
  if(!s.facts.liubeiAliveVerified&&active('fu'))send('fu','verify',100);
  const priority=(p.priority||FAMILIES[p.family]).filter(active);
  const escort=f=>p.routeEscort?.[f]??(p.escort+(f==='huang'?p.extraWater:0)+(f==='wang'?p.shortDelta:0));
  const cover=f=>p.routeCover?.[f]??(['camp','cheng','du','huang'].includes(f)?p.cover:f==='fu'?p.fuCover:0);
  if(p.guardFirst&&r>=3)for(const f of priority)if(planned(f,'rescue')&&cover(f)>0)send(f,'relieve',cover(f));
  if(p.dispatch==='pairs'){for(const f of priority){send(f,'rescue',Math.max(100,escort(f)));if(cover(f)>0)send(f,'relieve',cover(f));}}
  else {for(const f of priority)send(f,'rescue',Math.max(100,escort(f)));for(const f of priority)if(cover(f)>0)send(f,'relieve',cover(f));}
  if(p.signal&&active('fu'))send('fu','signal',100);if(p.scout&&active('fu')&&!s.facts.routeScouted)send('fu','scout',100);
  settle(s);assertCrisisState(s);
  for(const f of FS){timing[f]??={};const status=s.fronts[f].status;if(status==='safe'&&timing[f].safe===undefined)timing[f].safe=r;if(status==='home'&&timing[f].home===undefined)timing[f].home=r;}
  if(trace)rows.push({round:r,status:Object.fromEntries(FS.map(f=>[f,s.fronts[f].status])),crisis:Object.fromEntries(FS.map(f=>[f,crisis(s.fronts[f])])),assessments:Object.fromEntries(FS.map(f=>[f,structuredClone(s.fronts[f].assessment)])),resolutions:Object.fromEntries(FS.map(f=>[f,s.fronts[f].stages.map(st=>({id:st.id,status:st.status,lastResolution:structuredClone(st.lastResolution)}))])),crisisEvents:structuredClone(s.crisisEvents),reserve:s.reserve,loss:s.dead+s.wounded,boats:structuredClone(s.boats),units:Object.values(s.units).map(({id,men,target,task,state,fleetId})=>({id,men,target,task,state,fleetId})),events:s.lastReport?.events});
 }
 const status=Object.fromEntries(FS.map(f=>[f,s.fronts[f].status])),allSafe=FS.every(f=>['safe','home'].includes(status[f]));
 if(allSafe)assert.equal(s.endReason,'rescued','All safe succeeds without requiring return home.');
 return {seed,allSafe,allHome:FS.every(f=>status[f]==='home'),safeCount:FS.filter(f=>['safe','home'].includes(status[f])).length,status,timing,loss:s.dead+s.wounded,dead:s.dead,blocked,round:s.round,endReason:s.endReason,returning:Object.values(s.units).some(u=>u.state==='returning'),...(trace?{rows,issued}:{})};
}
function aggregate(runs){const n=runs.length,mean=k=>runs.reduce((sum,r)=>sum+r[k],0)/n;return {n,allSafe:mean('allSafe'),allHome:mean('allHome'),meanSafeRoutes:mean('safeCount'),meanLoss:mean('loss'),meanDead:mean('dead'),successfulWhileReturning:runs.filter(r=>r.allSafe&&r.returning).length,meanBlocked:Object.fromEntries(['funds','slots'].map(k=>[k,runs.reduce((sum,r)=>sum+r.blocked[k],0)/n])),status:Object.fromEntries(FS.map(f=>[f,Object.fromEntries(['home','safe','holding','locked'].map(st=>[st,runs.filter(r=>r.status[f]===st).length/n]))]))};}
function audit(){
 const s=fresh({seed:1027});assertCrisisState(s);const publicS=publicSession(s);for(const f of FS)assert.equal(crisis(publicS.fronts[f]),crisis(s.fronts[f]),`Published ${f} crisis must equal real state`);
 const before=Object.fromEntries(FS.map(f=>[f,crisis(s.fronts[f])])),rises=[];settle(s);assertCrisisState(s);
 for(const f of ['sha','camp','fu'])if(crisis(s.fronts[f])>before[f])rises.push(f);assert.ok(rises.length,'At least one exposed unaided route must worsen.');
 let rebound=null;
 for(const men of [100,200,300,400,500]){const t=fresh({seed:307});const start=crisis(t.fronts.camp);orders(t,[order('camp','rescue',men)]);settle(t);settle(t);const lowered=crisis(t.fronts.camp),u=Object.values(t.units).find(u=>u.target==='camp'&&u.task==='rescue'&&u.state==='active');
  if(t.fronts.camp.status!=='holding'||lowered>=start||!u)continue;orders(t,[order('camp','retreat',u.men,u.id)]);settle(t);const after=crisis(t.fronts.camp);if(after>lowered){rebound={men,start,lowered,after};break;}}
 assert.ok(rebound,'A partially relieved route must worsen again after real rescue withdrawal.');
 return {noHiddenProgressOrWork:true,publicCrisisMatches:true,unaidedRises:rises,rebound};
}
export {simulate,aggregate,seedFor,audit};
if(process.env.CRISIS_BALANCE_LIBRARY!=='1'){
 await mkdir(OUT,{recursive:true});
 const files=['campaign-engine.mjs','route-config.mjs','crisis-rules.mjs','crisis-events.mjs','crisis-v3.mjs','fu-ai.mjs','checks/crisis-policies.json','../../docs/design/chapter-four-ai-library-20261117/furong-rescue.ts'];
 const hashes=async()=>Object.fromEntries(await Promise.all(files.map(async f=>{try{return[f,createHash('sha256').update(await readFile(new URL('../'+f,import.meta.url))).digest('hex')];}catch(e){if(e.code==='ENOENT')return[f,null];throw e;}})));
 const hashesBefore=await hashes(),audits=audit();
 const fixture=JSON.parse(await readFile(new URL('./crisis-policies.json',import.meta.url),'utf8'));
 const policies=structuredClone(fixture.fixedMature);if(process.env.CORE_ONLY!=='1')policies.push(...policies.map(p=>({...structuredClone(p),id:p.id+'-budget-scaled',budgetScale:true,group:'budget-aware'})));policies.push(...structuredClone(fixture.optimized));
 if(process.env.AUTONOMOUS_ONLY==='1'){const p=structuredClone(fixture.optimized[0]);p.id='crisis-autonomous-scout-sha-ma';p.group='autonomous-auxiliary';p.autonomousRoutes=['sha','ma'];p.routeCover.ma=0;policies.splice(0,policies.length,p);}
 const n=Number(process.env.TRIALS||200),seeds=Array.from({length:n},(_,t)=>seedFor(process.env.SEED_PHASE||'v4-final',t)),results=[],traces=[],outcomes=[];
 const options=process.env.CRISIS_UPPER?{crisisRules:{impossibleAbove:Number(process.env.CRISIS_UPPER)}}:{};
 for(const total of (process.env.TOTALS||'2000,2500,3000').split(',').map(Number))for(const p of policies){const runs=seeds.map((seed,t)=>simulate(total,p,seed,t===0,options));const stats=aggregate(runs);results.push({total,policy:p,...stats});traces.push({total,policy:p.id,...runs[0]});outcomes.push({total,policy:p.id,runs:runs.map(({seed,allSafe,status,timing})=>({seed,allSafe,status,timing}))});console.log(JSON.stringify({total,policy:p.id,allSafe:stats.allSafe,routes:stats.meanSafeRoutes}));}
 const hashesAfter=await hashes(),sourceChangedDuringRun=JSON.stringify(hashesBefore)!==JSON.stringify(hashesAfter);
 const current=fresh();
 await writeFile(new URL('results.json',OUT),JSON.stringify({scope:'Actual v4 crisis engine. Success=all8 safe/home; no return requirement. Same preselected mature policies and independent optimized policy, not measured player rate. No runtime file mutation; any counterfactual session override explicitly recorded.',options,version:current.routeVersion,rules:current.crisisRules,routeTuning:Object.fromEntries(FS.map(f=>[f,current.fronts[f].crisisTuning])),hashesBefore,hashesAfter,sourceChangedDuringRun,audits,trials:n,seedAlgorithm:'sha256(UTF-8 eight-crisis- + phase + - + index), first4bytes unsigned little-endian, zero replaced by1',seedPhase:process.env.SEED_PHASE||'v4-final',seedSequence:seeds,results,traces},null,2));await writeFile(new URL('outcomes.json',OUT),JSON.stringify(outcomes));
 assert.equal(sourceChangedDuringRun,false,'Runtime changed during numerical validation.');
}
