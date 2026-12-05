import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { initial, settle, supplies } from './rules.ts';
import { spots } from './story.ts';

const official=process.argv.includes('--official');
const url=official?'http://127.0.0.1:8812/?chapter=jieting&scene=camp&legacy=1':'http://127.0.0.1:'+(process.env.JIETING_PORT||8934)+'/?legacy=1';
const screenshots = new URL('../../source-art/maps/jieting-camp-20261201/实机核验/', import.meta.url);
const capture = process.argv.includes('--capture');
if (capture) await mkdir(screenshots, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const phone=process.argv.includes('--phone');
const page=await browser.newPage({viewport:phone?{width:844,height:390}:{width:1440,height:810},isMobile:phone,hasTouch:phone});
const errors = [];
page.on('pageerror', error => errors.push(error.message));
const key=official?'jieting-camp-session-v3':'jieting-camp-lab.v3';
const camp=official?page.frameLocator('iframe[title="街亭 · 山麓驻营"]'):page;
const action = id => camp.locator('[data-act="' + id + '"]');
const map = camp.frameLocator('#map');
const pin = id => map.locator('[data-id="' + id + '"]');
const saved = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)).state, key);

async function restore(state) {
  await page.evaluate(({ key, state }) => localStorage.setItem(key, JSON.stringify({ version: 3, state })), { key, state });
  await page.reload({waitUntil:'domcontentloaded',timeout:90000});
  await map.locator('#panorama[data-image]:visible').waitFor();
}
async function view(area, name) {
  await map.locator('#zone').selectOption(area);
  await map.locator('#panorama[data-image]:visible').waitFor();
  await page.waitForFunction(({key,area})=>JSON.parse(localStorage.getItem(key))?.state.area===area,{key,area});
  if (capture && name) {
    await page.mouse.move(4, 4);
    await page.screenshot({ path: fileURLToPath(new URL(name + '.png', screenshots)) });
  }
}
async function visit(id) {
  await view(spots.find(x => x.id === id).zone);
  // Sweep the camera until the actual hotspot is reachable, then use a normal pointer click.
  const target=pin(id);
  let found=false,lastBlocker='屏外';
  for(let i=0;i<80;i++){
    if(await target.isVisible()){
      lastBlocker=await target.evaluate(b=>{
        const r=b.getBoundingClientRect(),el=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
        return b.contains(el)?'':el?.closest('button')?.dataset.id||el?.id||el?.tagName||'屏外';
      });found=!lastBlocker;
      if(found)break;
    }
    await page.keyboard.press('ArrowRight');
    await target.evaluate(()=>new Promise(requestAnimationFrame));
  }
  assert.ok(found,'可点击调查点 '+id+'，遮挡 '+lastBlocker);
  if(phone)await target.tap();else await target.click();
  await camp.locator('.dialogue-advance').waitFor();
  while (await camp.locator('.dialogue-advance').count()) await page.keyboard.press('Space');
}

try {
  await page.addInitScript(()=>localStorage.setItem('wuzhang-runtime-mode-v1','offline'));
  if(process.argv.includes('--preview-plates')&&!official){
    await page.route('**/ridge-*.webp',r=>{
      const name=new URL(r.request().url()).pathname.split('/').at(-1).replace(/-s[12]\.webp$/,'.webp');
      return r.fulfill({contentType:'image/webp',path:fileURLToPath(new URL('../../outputs/jieting-ridge/preview/'+name,import.meta.url))});
    });
  }
  await page.goto(url,{waitUntil:'domcontentloaded',timeout:90000});
  await map.locator('#station[data-id="01"]').waitFor();
  await view('clerk');await visit('stone');
  assert.ok((await saved()).done.includes('stone'));
  const seed = initial();
  seed.choice = 1; seed.choiceRead = true;
  seed.done = ['stone','board','driver']; seed.known = [0,1];
  seed.verdict = { facts: [0, 1], aim: true, care: true };
  seed.phase = 'order'; settle(seed);
  await restore(seed);
  await view('overview', '第二轮-全营');
  await view('cook', '第二轮-灶棚');
  assert.equal(await pin('prints').count(),1);
  await view('clerk', '第二轮-营务帐');
  await view('water', '第二轮-水站');
  await visit('herb'); await visit('sick'); await visit('porter'); await visit('mules'); await visit('prints');
  await action('talk').click();
  await camp.locator('#mode').selectOption('guided');
  for (const id of ['cite/2', 'cite/3', 'cite/4', 'cite/5', 'opinion/0']) {
    await action(id).click(); await action('submit').click();
  }
  await action('settle').click();
  assert.equal((await saved()).index, 2);
  await view('water', '第三轮-水站');
  assert.equal(await pin('porter').count(), 0);
  await visit('grain'); await visit('rope'); await visit('well'); await visit('beds');
  const beforeTicket = await saved();
  for (const [receipt, other, expected] of [
    ['stock', 'grain-for-lodging', { grain:5000, water:5000, beds:2000 }],
    ['grain-for-lodging', 'stock', { grain:3500, water:5000, beds:3500 }],
  ]) {
    await restore(beforeTicket); await visit(receipt); await visit(other);
    const state = await saved();
    assert.ok(!state.items.includes('领粮木牌'));
    assert.ok(!state.done.includes(other));
    assert.deepEqual(supplies(state), expected);
    await page.reload({waitUntil:'domcontentloaded',timeout:90000}); assert.deepEqual(supplies(await saved()), expected);
    console.log(receipt, expected);
  }
  assert.deepEqual(errors, []);
  console.log('PASS · 首轮棋子、三轮共图、三处分区与两种粮牌交割');

} finally {
  await browser.close();
}
