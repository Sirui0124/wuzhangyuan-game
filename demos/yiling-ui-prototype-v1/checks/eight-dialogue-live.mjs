import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fresh,settle} from '../campaign-engine.mjs';
import {createCampaignRuntime} from '../campaign-runtime.mjs';
const questions={
 fu:['你听谁说陛下出了事？','我没见到陛下。单凭我的话，你肯走吗？'],
 camp:['张南，前面的人能动身，后头的伤员怎么办？','我还没派人。冯将军，你那里已经有人接替了吗？'],
 sha:['你上回听到族人的消息，是谁带来的？','我不想先派探路的人。去接你的人顺路找，行吗？'],
 ma:['你能领人去找马良吗？','有人说他已经回营了，你亲眼见过吗？'],
 cheng:['船来了先顾谁，最后一船怎么办？','我还没派船，你们已经接到伤员了吗？'],
 wang:['要接走伤员，一定得先遣人认路吗？','你亲眼看见王甫进营了？'],
 du:['只有一队人来接，还能帮上什么忙？多一队呢？','你亲自看过出口？我可还没派人。'],
 huang:['前面的人先过去，你们留下的人怎么办？','一定得分两趟？船还没来，你能担保今晚都过去吗？']
};
const directory=await mkdtemp(join(tmpdir(),'yiling-live-'));
const out=new URL('../../../outputs/ch4-ai-20261203/'+new Date().toISOString().replace(/:/g,'-')+'/',import.meta.url);
await mkdir(out,{recursive:true});
const runtime=createCampaignRuntime({directory,reportModel:false,eventModel:false});
await Promise.all(Object.entries(questions).map(async ([front,qs])=>{
 let s=fresh({seed:712});
 while(s.fronts[front].status==='locked')settle(s);
 const path=join(directory,s.scenarioId+'.json');
 await writeFile(path,JSON.stringify(s));
 const rows=[];
 for(const question of qs){
  const before=structuredClone(s);
  const row={question,round:s.round,front};
  rows.push(row);
  try{
   await runtime.act('chat',{scenarioId:s.scenarioId,expectedRevision:s.revision,requestId:crypto.randomUUID(),front,text:question},AbortSignal.timeout(110000));
   s=JSON.parse(await readFile(path,'utf8'));
   row.answers=s.messages.slice(before.messages.length).filter(m=>m.kind==='dialogue').map(({speaker,text})=>({speaker,text}));
   const turn=front==='fu'?s.turns.at(-1):s.routeTurns.at(-1);
   row.model=turn.model;
   row.speakers=front==='fu'?['傅肜']:turn.replies.map(r=>r.speaker);
   for(const field of ['units','reserve','round'])assert.deepEqual(s[field],before[field]);
   assert.ok(row.answers.length);
   if(front==='camp')assert.deepEqual(row.speakers,[question.startsWith('张南')?'张南':'冯习']);
   row.stateChecked=true;
  }catch(e){row.error=e.message;process.exitCode=1;}
  await writeFile(new URL(front+'.json',out),JSON.stringify(rows,null,2));
 }
 console.log(front,rows.map(r=>r.error||'ok'));
}));
