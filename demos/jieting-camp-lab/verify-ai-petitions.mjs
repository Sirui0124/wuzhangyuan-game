import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {initial} from './rules.ts';

// Run with the local AI service configured. Each page owns a temporary profile.
const url=new URL(process.env.JIETING_TEST_URL??'http://127.0.0.1:8934/');
url.searchParams.set('legacy','1');
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
  const page=await browser.newPage();
  const seed={...initial(),index:1,phase:'talk',mode:'ai',choice:0,choiceRead:true,
    known:[0,1,2,3,4,5],done:['stone','board','driver','prints','porter','sick','mules'],
    results:[{round:0,turns:[],trust:7,reliability:0,amount:200,arrived:200,evidence:[0,1]}]};
  await page.goto(url.href);
  await page.evaluate(state=>localStorage.setItem('jieting-camp-lab.v3',JSON.stringify({version:3,state})),seed);
  await page.reload();
  let turn=0;
  async function report(words){
    await page.locator('#draft').fill(words);
    await page.locator('[data-act=submit]').click();
    await page.waitForFunction(n=>{
      const s=JSON.parse(localStorage.getItem('jieting-camp-lab.v3')).state;
      return s.history.length>n||(!document.querySelector('[data-act=submit]')?.disabled&&document.querySelector('.status')?.textContent.trim());
    },turn,{timeout:130000});
    const state=await page.evaluate(()=>JSON.parse(localStorage.getItem('jieting-camp-lab.v3')).state);
    assert.equal(state.history.length,++turn,await page.locator('main').innerText());
    const reply=state.history.at(-1).reply;
    console.log(JSON.stringify({words,reply,verdict:state.verdict}));
    return {...state.verdict,reply};
  }
  const ch=await report('陈茂托我送来前营的名册。画了记的两千八百人愿意下山，请将军先记下。');
  assert.deepEqual(ch.facts,[3]);assert.equal(ch.aim,true);
  assert.doesNotMatch(ch.reply,/阿全|脚伤|伤脚|崴脚|扶他|伤了脚/);
  const two=await report('贺丰只求照旧灶叫人，省得同一锅吃饭的弟兄分开。田骥替常跑下路的驮卒求个歇脚的地方，想跟骡子一起留在山脚，明早好接驮子。山上守棚的没托我捎话。');
  assert.deepEqual(two.facts.toSorted(),[2,3,5]);assert.equal(two.aim,true);assert.equal(two.care,true);
  const change=await report('贺丰那张我得带回去，请先把他那张从这回的登记里抽出来。陈茂和田骥托的两份仍请留下。');
  assert.deepEqual(change.facts.toSorted(),[3,5]);assert.equal(change.aim,true);
  const wrong=await report('孟安托的小的也带到了，药帐有八百人按了印要下山。');
  assert.equal(wrong.overclaim,true);assert.ok(wrong.numericIssues.includes('孟安'));
  const fixed=await report('药帐的数是我报错了，孟安带来的帖是八十人。请把这一帖也记上。');
  assert.equal(fixed.overclaim,false);assert.deepEqual(fixed.facts.toSorted(),[3,4,5]);assert.equal(fixed.aim,true);
  assert.match(await page.locator('main').innerText(),/本次登记 3,000 人/);
}finally{await browser.close();}
