import test from 'node:test';
import assert from 'node:assert/strict';
import {answerFree,answerGuided,hearingView,startHearing} from './two-round-council.ts';

const all=['water','cook','medical'];

test('分开转达三件托付，第三句话后仍可补谈或主动告辞',()=>{
  let h=answerGuided(startHearing(30),all,'tell-cook');
  h=answerGuided(h,all,'plea-cook');
  h=answerGuided(h,all,'plea-medical');
  assert.deepEqual(h.decisions,['cook','medical']);
  assert.equal(h.done,false);
  assert.equal(answerGuided(h,all,'finish').done,true);
  h=answerGuided(h,all,'plea-water');
  assert.equal(h.done,true);
  assert.deepEqual(h.decisions,['cook','medical','water']);
});

test('初见时提出查粮水不会多领一桩差事，空锅见闻仍按原话回应',async context=>{
  const original=globalThis.location;
  if(!original)globalThis.location={pathname:'/jieting-camp/',search:''};
  context.after(()=>{if(!original)delete globalThis.location;});
  const {assessFirstReply}=await import('./ai.ts');
  let result={judge:null,doubt:1,stores:2,reply:'好，等你清点了再来。'};
  context.mock.method(globalThis,'fetch',async()=>Response.json({text:JSON.stringify(result)}));
  const hear=words=>assessFirstReply('守路','山上能等几天？',words,new AbortController().signal);
  const counted=await hear('水数我没点过。容我去问问还够几天。');
  assert.deepEqual(counted,{judge:false,doubt:true,reply:'山上还剩多少粮水，我叫管事的来报。'});
  result={judge:1,doubt:null,stores:null,reply:'你晚到一步，灶上就得跟着等。'};
  assert.equal((await hear('我水挑晚了，贺丰还在灶边等。')).reply,result.reply);
});

test('守卒只能替当面问过的人带话，初始好感只改第一句',()=>{
  for(const trust of [20,40]){
    const h=startHearing(trust);
    assert.equal(hearingView(h,['cook']).options.length,2);
    assert.equal(answerGuided(h,['cook'],'tell-medical'),h);
    assert.deepEqual(answerGuided(h,[],'finish').decisions,[]);
  }
  assert.notEqual(hearingView(startHearing(20),[]).question,hearingView(startHearing(40),[]).question);
});

test('陈茂独自带话只能暂缓，补问阿全以后才能改为交班后同行',()=>{
  let h=answerGuided(startHearing(30),['waterShort'],'tell-water');
  assert.match(hearingView(h,['waterShort']).question,/陪他走的人/);
  h=answerGuided(h,['waterShort'],'plea-waterShort');
  assert.deepEqual(h.decisions,['waterShort']);
  assert.equal(h.done,false);
  h=answerGuided(h,['water'],'plea-water');
  assert.deepEqual(h.decisions,['water']);
  assert.match(h.response,/交了班/);
});

test('三处的口信无顺序要求，两三次发言可以说清，也可只递一件',()=>{
  const fullWater=answerGuided(startHearing(30),['water'],'plea-water');
  assert.deepEqual(fullWater.decisions,['water']);
  assert.doesNotMatch(hearingView(fullWater,['water']).question,/陪他走的人/);
  for(const start of all) {
    const others=all.filter(t=>t!==start);
    let h=answerGuided(startHearing(30),all,'tell-'+start);
    assert.deepEqual(h.decisions,[]);
    h=answerGuided(h,all,'plea-'+start+'+plea-'+others[0]);
    assert.deepEqual(h.decisions,[start,others[0]]);
    h=answerGuided(h,all,'plea-'+others[1]);
    assert.equal(h.turns,3);
    assert.equal(h.done,true);
    assert.equal(hearingView(h,all).question,'');
    assert.deepEqual(new Set(h.decisions),new Set(all));
  }
  let h=answerGuided(startHearing(40),all,'tell-medical');
  h=answerGuided(h,all,'plea-medical');
  h=answerGuided(h,all,'finish');
  assert.deepEqual(h.decisions,['medical']);
});

test('AI 回话逐句引用，错报不单独作许可，补答能用上一句',async context=>{
  const original=globalThis.location;
  if(!original)globalThis.location={pathname:'/jieting-camp/',search:''};
  context.after(()=>{if(!original)delete globalThis.location;});
  let classification=[];
  const service=context.mock.method(globalThis,'fetch',async(_url,request)=>{
    const prompt=JSON.parse(request.body).text;
    const result=prompt.startsWith('只判断守卒')?{asserted:false,quote:'还得等人接班'}:{claims:classification};
    return Response.json({text:JSON.stringify(result)});
  });
  const answer=(h,known,words,ids)=>{
    classification=ids.map(id=>({id,quote:words}));
    return answerFree(h,known,words,new AbortController().signal);
  };
  let h=await answer(startHearing(40),['cook'],'药帐的两个人今晚都先留下。',['tent','bed']);
  assert.deepEqual(h.decisions,[]);
  assert.match(h.response,/问过本人/);
  h=await answer(startHearing(40),all,'陈茂愿跟阿全走，已经交班了。贺丰请给当值的留饭。',['chen','wrongWater','stove','meal']);
  assert.deepEqual(h.decisions,['cook']);
  assert.match(hearingView(h,all).question,/见着接班/);
  const words='我说错了。阿全肯陪他，还得等人接班。';
  h=await answer(h,all,words,['wrongWater','willing','shift']);
  assert.deepEqual(h.decisions,['cook','water']);
  assert.doesNotMatch(hearingView(h,all).question,/接班/);
  assert.ok(JSON.parse(service.mock.calls.at(-2).arguments[1].body).text.includes('已经交班了'));
  assert.equal(await answerFree(h,all,'  ',new AbortController().signal),h);
  classification=[{id:'bed',quote:'冒出来的句子'}];
  await assert.rejects(answerFree(h,all,'是么？',new AbortController().signal),/原话没有对上/);
  assert.equal(h.turns,1);
});
