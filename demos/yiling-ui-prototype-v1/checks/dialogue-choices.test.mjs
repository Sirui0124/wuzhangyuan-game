import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fresh,settle} from '../campaign-engine.mjs';
import {suggestDialogue,dialogueDefaults} from '../dialogue-choices.mjs';
import {createCampaignRuntime} from '../campaign-runtime.mjs';

test('八轮所有已开放联络人有两句不同问话；关闭的入口不出题',async()=>{
 const s=fresh();
 for(let i=0;i<=8;i++){
  for(const [front,r] of Object.entries(s.fronts)){
   const {choices,source}=await suggestDialogue(s,front,{model:false});
   assert.equal(new Set(choices).size,r.status==='locked'||s.ended?0:2);
   assert.equal(source,'authored');
  }
  if(!s.ended)settle(s);
 }
});

test('模型重复选项时回到本轮问法',async()=>{
 const s=fresh(),line='你从哪里来的？';
 const result=await suggestDialogue(s,'sha',{model:async()=>({choices:[line,line]})});
 assert.deepEqual(result,{source:'authored',choices:dialogueDefaults(s,'sha')});
});

test('沙摩柯的旧编号、AI首问、第二轮承接及失败后的原存档',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'yiling-questions-'));
 t.after(()=>rm(directory,{recursive:true,force:true}));
 const phrases=['那小卒看清了没有？他认得谷里那些人吗？','若遇上了人，先问哪件事，才知道还该找谁？'];
 const inputs=[];
 const rt=createCampaignRuntime({directory,choicesModel:async({input})=>{
  inputs.push(input);
  return {choices:[phrases[inputs.length-1],'若先等在谷口，大王愿意吗？']};
 }});
 let s=await rt.session();
 const body=(front,text)=>({scenarioId:s.scenarioId,expectedRevision:s.revision,requestId:crypto.randomUUID(),front,text});
 for(const [front,text,err] of [['missing','帮我问问。',/联络人/],['huang','现在怎样？',/尚未/],['shamo',' ',/空/],['sha','字'.repeat(501),/超过500/]]){
  await assert.rejects(rt.act('chat',body(front,text)),err);
  assert.equal((await rt.session(s.scenarioId)).revision,0);
 }
 for(const phrase of phrases){
  const original=s.openingQuestions.sha;
  const result=await rt.choices(body('shamo'));
  assert.equal(result.source,'ai');
  assert.equal(result.choices[0],phrase);
  assert.equal((await rt.session(s.scenarioId)).revision,s.revision);
  s=await rt.act('chat',body('shamo',phrase));
  const [q,a]=s.messages.slice(-2);
  assert.equal(q.front,'sha');assert.equal(q.text,phrase);assert.equal(q.openingQuestion,original);
  assert.equal(a.speaker,'沙摩柯');assert.ok(a.text.length>15);assert.ok(inputs.at(-1).openingPhrasings.includes(phrase));
 }
 assert.equal(s.openingQuestions.sha,undefined);assert.equal(s.revision,2);assert.equal(s.round,0);
 assert.ok(inputs[1].messages.some(m=>m.text===phrases[0]));
});
