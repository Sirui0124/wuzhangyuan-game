import assert from 'node:assert/strict';
import {chromium} from 'playwright';

const base=process.env.JIETING_TEST_BASE||'http://127.0.0.1:8812';
const browser=await chromium.launch({channel:'chrome',headless:true});
async function run(full) {
  const ctx=await browser.newContext({viewport:full?{width:1440,height:810}:{width:844,height:390},reducedMotion:'reduce'});
  try{
    await ctx.addInitScript(()=>{
      localStorage.setItem('wuzhang-runtime-mode-v1','offline');
      localStorage.setItem('jieting-camp-session-v3',JSON.stringify({version:3,state:{}}));
    });
    const page=await ctx.newPage();
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(20000);
    await page.addLocatorHandler(page.locator('aside[aria-label="游戏版本更新"]'),l=>l.getByRole('button',{name:'稍后'}).click());
    await page.goto(base+'/?chapter=jieting',{waitUntil:'domcontentloaded'});
    await page.locator('.dialogue-advance').click();
    const mainLine=await page.locator('#spoken-line').innerText();
    await page.getByText('山麓驻营',{exact:true}).first().click();
    const frame=page.frameLocator('iframe[title="街亭 · 山麓驻营"]');
    const map=frame.frameLocator('iframe[title="街亭营地地图"]');
    const action=id=>frame.locator('[data-action="'+id+'"]');
    const click=async id=>action(id).click();
    const read=async()=>{
      const line=frame.locator('.dialogue-advance');
      while(await line.count())await line.click();
    };
    await frame.locator('.dialogue-advance').waitFor();
    assert.equal(await frame.getByText(/续玩旧驻营/).count(),0);
    const firstLine=await frame.locator('.dialogue-text').innerText();
    await page.keyboard.press('Space');
    assert.notEqual(await frame.locator('.dialogue-text').innerText(),firstLine);
    await read();await click('stance/0');await click('say/0');await read();
    const visit=async id=>{

      const station={water:'04b',cook:'09',medical:'15'}[id];
      await map.locator('#station[data-id]').waitFor();
      while(await map.locator('#station').getAttribute('data-id')!==station){
        if(await map.locator('#next').isVisible())await map.locator('#next').click();
        else await map.locator('#view').press('d');
      }
      assert.ok((await map.locator('#station').innerText()).includes({water:'山脚水棚',cook:'半山灶棚',medical:'帐前药帐'}[id]));
      await map.locator('#pins [data-id="'+id+'"]').click();
      try{await frame.locator('.dialogue-advance').waitFor({timeout:10000});}
      catch(err){console.log('Map visit',id,await frame.locator('body').innerText(),await map.locator('body').innerText(),errors);throw err;}
      await read();
    };
    await visit('water');
    await click(full?'water-follow':'water-short');await read();
    if(full){
      await visit('cook');await visit('medical');
    }
    await map.locator('#to-tent').click();await map.locator('#station[data-id="16"]').waitFor();
    await map.locator('#pins [data-id="tent"]').click();await click('say/tell-water');
    const speech=frame.locator('.dialogue-text');
    assert.match(await speech.innerText(),/陪他走|扶他/);
    const question=await speech.innerText();
    await page.reload({waitUntil:'domcontentloaded'});
    await speech.waitFor();
    assert.equal(await speech.innerText(),question);
    if(full){
      await click('say/plea-water');await read();await click('say/plea-cook');await read();
      await click('say/plea-medical');
    }else{
      await click('say/plea-waterShort');await read();await click('say/finish');
    }
    while(!(await frame.locator('.dialogue-key-hint').innerText()).includes('返回街亭'))await frame.locator('.dialogue-advance').click();
    const lastLine=await speech.innerText();
    await frame.locator('.dialogue-advance').click();
    assert.equal(await page.locator('#spoken-line').innerText(),mainLine);
    const decisions=await page.evaluate(()=>JSON.parse(localStorage.getItem('jieting-camp-session-v5')).state.hearing.decisions);
    assert.deepEqual(decisions,full?['water','cook','medical']:['waterShort']);
    await page.getByText('山麓驻营',{exact:true}).first().click();
    assert.equal(await speech.innerText(),lastLine);
    assert.equal(await frame.getByText(/续玩旧驻营|当夜的交代|查看托付/).count(),0);
    await frame.locator('.dialogue-advance').click();
    assert.equal(await page.locator('#spoken-line').innerText(),mainLine);
    assert.deepEqual(errors,[]);
    console.log(JSON.stringify({interviewed:full?3:1,question,decisions}));
  }finally{await ctx.close();}
}
try{await run(false);await run(true);}finally{await browser.close();}
