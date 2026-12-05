import test from 'node:test';
import assert from 'node:assert/strict';
import {fresh,orders,settle,prepareSettlement,completeSettlement,publicSession} from '../campaign-engine.mjs';
import {refreshCrisis,settleCrisis,recordCrisisArrival} from '../crisis-rules.mjs';
import {prepareCrisisEvents,applyCrisisEvents} from '../crisis-events.mjs';
const O=(target,action,men=100,unit='new')=>({target,action,men,unit,via:'normal'});
function isolated(value){const s=fresh({seed:712});s.round=1;for(const [id,r]of Object.entries(s.fronts))if(id!=='sha')r.status='locked';const r=s.fronts.sha;r.crisisTuning.base=value;refreshCrisis(s);return s;}
const seq=(...values)=>()=>values.shift()??.5;

test('v4新局无隐藏累计进度，旧v3算法仍可显式复现',()=>{const s=fresh();assert.match(s.routeVersion,/v4/);for(const r of Object.values(s.fronts))for(const o of[r,...r.stages])for(const key of['work','progress','executions'])assert.equal(Object.hasOwn(o,key),false);const old=fresh({rules:'eight-v3'});settle(old);assert.match(old.routeVersion,/v3/);assert.equal(old.crisisEvents,undefined);assert.equal(old.fronts.sha.pressure,6);});
test('30与50含边界五档等概率映射，>50只增5或10',()=>{for(const c of[30,40,50])for(const [i,delta]of[-10,-5,0,5,10].entries()){const s=isolated(c),d=prepareCrisisEvents(s,seq((i+.1)/5,.1));assert.equal(d.events[0].delta,delta);assert.equal(d.events[0].candidates.length,2);}for(const c of[51,99,100])for(const[i,delta]of[5,10].entries()){const d=prepareCrisisEvents(isolated(c),seq((i+.1)/2,.1));assert.equal(d.events[0].delta,delta);}assert.equal(prepareCrisisEvents(isolated(29),seq(.1)).events.length,0);});
test('事件应用保留偏移、不重抽、不重复加压，刷新和JSON读档一致',()=>{const s=isolated(40);let draws=0;const rng=()=>{draws++;return .01;};const d=prepareCrisisEvents(s,rng);assert.equal(draws,2);assert.deepEqual(prepareCrisisEvents(s,rng),d);assert.equal(draws,2);applyCrisisEvents(s,[]);refreshCrisis(s);assert.equal(s.fronts.sha.urgency,30);applyCrisisEvents(s,[]);refreshCrisis(s);assert.equal(s.fronts.sha.urgency,30);assert.equal(s.crisisEvents.length,1);settleCrisis(s,rng,()=>{});assert.equal(s.fronts.sha.pressure,0);const loaded=JSON.parse(JSON.stringify(s));refreshCrisis(loaded);assert.deepEqual(loaded,s);});
test('边界实际危机增量截断，记录名义幅度与实际幅度',()=>{const s=isolated(98);prepareCrisisEvents(s,seq(.9,.1));applyCrisisEvents(s,[]);refreshCrisis(s);assert.equal(s.fronts.sha.urgency,100);assert.equal(s.fronts.sha.lastCrisisEvent.delta,10);assert.equal(s.fronts.sha.lastCrisisEvent.actualDelta,2);});
test('在岗护送/掩护/压制免无人事件，在途/待命不免除',()=>{for(const task of['rescue','relieve','suppress']){const s=isolated(80);s.units['1']={...s.units['1'],state:'active',task,target:'sha'};refreshCrisis(s);assert.equal(prepareCrisisEvents(s,seq(.1)).events.length,0);}for(const[state,task]of[['marching','rescue'],['active','hold'],['active','rest']]){const s=isolated(80);s.units['1']={...s.units['1'],state,task,target:'sha'};refreshCrisis(s);assert.equal(prepareCrisisEvents(s,seq(.1)).events.length,1);}});
test('AI只能选已抽定delta合法ID，不可信原因不能变军情',()=>{const s=isolated(40),e=prepareCrisisEvents(s,seq(.1)).events[0];applyCrisisEvents(s,[{front:'sha',round:1,snapshotHash:e.snapshotHash,eventId:e.candidates[1].id,source:'model',reason:'凭空新增援军',delta:999}]);assert.equal(s.crisisEvents[0].text,e.candidates[1].text);assert.equal(s.crisisEvents[0].source,'model');assert.equal(s.crisisEvents[0].delta,-10);const bad=isolated(40),b=prepareCrisisEvents(bad,seq(.1)).events[0];applyCrisisEvents(bad,[{front:'sha',round:1,snapshotHash:'stale',eventId:b.candidates[1].id,source:'model'}]);assert.equal(bad.crisisEvents[0].source,'fallback');assert.equal(bad.crisisEvents[0].eventId,b.fallbackId);});
test('沙摩柯真实侦察与联络后无需护送在岗，自主分支实际可达且能力不累加',()=>{let success;for(let seed=1;seed<=80;seed++){const s=fresh({seed});orders(s,[O('sha','scout')]);settle(s);assert.ok(s.fronts.sha.localOrganization);assert.equal(Object.values(s.units).some(u=>u.target==='sha'&&u.state==='active'&&u.task==='rescue'),false);const capability=structuredClone(s.fronts.sha.localOrganization);recordCrisisArrival(s,'sha','scout');assert.deepEqual(s.fronts.sha.localOrganization,capability);if(s.fronts.sha.status==='safe'){success=s;break;}}assert.ok(success);assert.equal(success.fronts.sha.stages[0].lastResolution.mode,'autonomous');});
test('未核实条件不能仅凭低危自救，傅肜/水路/伤员不凭空获得能力',()=>{for(const id of['sha','ma','fu','cheng','huang','wang','camp']){const s=fresh();const r=s.fronts[id];r.status='holding';r.crisisTuning.base=5;refreshCrisis(s);assert.equal(r.assessment.eligible,false,id);assert.equal(r.assessment.autonomousEligible,false,id);}});
test('事件先于自主判定，跨到低于30同轮获得真实条件下机会',()=>{const s=isolated(40),r=s.fronts.sha;r.localOrganization={retreatVerified:true,mobileGroup:true,verifiedRound:0,relief:45};r.searchVerified=true;r.crisisTuning.base=97;refreshCrisis(s);assert.equal(r.urgency,40);prepareCrisisEvents(s,seq(0,0)); // 40 ->30, still not <30
applyCrisisEvents(s,[]);refreshCrisis(s);assert.equal(r.urgency,30);assert.equal(r.assessment.autonomousEligible,false);s.round=2;prepareCrisisEvents(s,seq(.21,0));settleCrisis(s,()=>0,()=>{});assert.equal(r.status,'safe');assert.equal(r.stages[0].lastResolution.urgency,25);assert.equal(r.stages[0].lastResolution.mode,'autonomous');});
test('新组织能力不能抵消全部撤兵影响，真实撤兵后仍可回升',()=>{let rebound=false;for(let seed=1;seed<=60;seed++){const s=fresh({seed});settle(s);settle(s);orders(s,[O('ma','rescue',500)]);settle(s);settle(s);if(s.fronts.ma.status!=='holding')continue;assert.ok(s.fronts.ma.localOrganization);const before=s.fronts.ma.urgency,u=Object.values(s.units).find(u=>u.target==='ma'&&u.task==='rescue'&&u.state==='active');assert.ok(u);orders(s,[O('ma','retreat',u.men,u.id)]);settle(s);if(s.fronts.ma.status==='holding'&&s.fronts.ma.urgency>before){rebound=true;break;}}assert.ok(rebound);
});
test('分段结算与同步结算同seed相同结果，保存draft后继续不重抽',()=>{const s=fresh({seed:731}),t=structuredClone(s);settle(s);const p=prepareSettlement(t),mid=JSON.parse(JSON.stringify(t));completeSettlement(t,p);completeSettlement(mid,JSON.parse(JSON.stringify(p)));assert.deepEqual(t,s);assert.deepEqual(mid,s);assert.equal(publicSession(s).fronts.sha.urgency,s.fronts.sha.urgency);});

test('本轮真实核实送达免无人事件，重复旧核实不能无限免压',()=>{const s=fresh({seed:17});orders(s,[O('fu','verify')]);settle(s);assert.equal(s.fronts.fu.lastResponseRound,1);assert.equal(s.crisisEvents.some(e=>e.front==='fu'),false);settle(s);assert.equal(s.crisisEvents.some(e=>e.front==='fu'&&e.round===2),true);orders(s,[O('fu','verify')]);settle(s);assert.equal(s.fronts.fu.lastResponseRound,1);assert.equal(s.crisisEvents.some(e=>e.front==='fu'&&e.round===3),true);});
test('马良真实侦察后可在无护送在岗时自主脱险',()=>{let success;for(let seed=1;seed<=100;seed++){const s=fresh({seed});settle(s);settle(s);orders(s,[O('ma','scout')]);settle(s);assert.ok(s.fronts.ma.localOrganization);if(s.fronts.ma.status==='safe'){success=s;break;}}assert.ok(success);assert.equal(success.fronts.ma.stages[1].lastResolution.mode,'autonomous');});
test('新局实地兵力按路线和批次生效，旧局与在途队伍保留原结算',()=>{
 const s=fresh({seed:123});
 for(const id of ['cheng','du','huang','wang']){
  const r=s.fronts[id];r.status='holding';
  Object.assign(r,{located:true,notified:true,boatReady:true,passageReady:true});
  s.units={'1':{id:'1',state:'active',target:id,task:'rescue',men:500},'2':{id:'2',state:'marching',target:id,task:'relieve',men:300}};
  const relief=()=>{refreshCrisis(s);return r.stages.map(st=>-(st.assessment.components.routeTactic??0)||0)};
  const initial={cheng:[12,0],du:[0],huang:[0,0],wang:[0]};
  assert.deepEqual(relief(),initial[id]);
  s.units['2'].state='active';
  if(id==='wang')recordCrisisArrival(s,id,'scout');
  if(id==='huang')r.stages[0].status='safe';
  const supported={cheng:[12,12],du:[18],huang:[0,24],wang:[16]};
  assert.deepEqual(relief(),supported[id]);
  const old=structuredClone(s);delete old.crisisRules.routeTactics;refreshCrisis(old);
  assert.ok(old.fronts[id].stages.every(st=>!('routeTactic' in st.assessment.components)));
  s.units['1'].state='returning';
  assert.ok(relief().every(n=>n===0));
 }
});
