import assert from 'node:assert/strict';
import { mkdir,readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { initial, settle } from './rules.ts';

const fixture=process.argv.includes('--fixture'),official=process.argv.includes('--official');
if(fixture&&official)throw Error('正式验收需要实际资源');
const address=official?'http://127.0.0.1:8812/?chapter=jieting&scene=camp&legacy=1':'http://127.0.0.1:'+(process.env.JIETING_PORT||8934)+'/?legacy=1';
const key=official?'jieting-camp-session-v3':'jieting-camp-lab.v3';
const names='谷口望山 五路岔口 水站棚外 井台 离井坡口 下段第一弯 抬水歇肩处 灶棚下方 灶棚锅边 灶后上山口 上坡长弯 挑夫让路处 山脊回望 营门外 帐前空地 营务帐口'.split(' ');
const dir=new URL('../../source-art/maps/jieting-camp-20261201/实机核验/十六站/',import.meta.url);
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
const pad=n=>String(n).padStart(2,'0');
async function fixtureData(page){
  const bytes=Buffer.from(await page.evaluate(()=>{
    const canvas=document.createElement('canvas');canvas.width=512;canvas.height=256;
    const ctx=canvas.getContext('2d');
    const gradient=ctx.createLinearGradient(0,0,512,256);
    gradient.addColorStop(0,'#7497aa');gradient.addColorStop(1,'#926436');
    ctx.fillStyle=gradient;ctx.fillRect(0,0,512,256);
    return canvas.toDataURL('image/webp').split(',')[1];
  }),'base64');
  await page.route('**/ridge-*.webp',r=>r.fulfill({contentType:'image/webp',body:bytes}));
  await page.route('**/ridge-views.json',r=>r.fulfill({json:{
    stations:names.map((name,i)=>({name,id:pad(i+1),zone:i<2?'overview':i<7?'water':i<12?'cook':'clerk',eye:[0,0,0],yaw:0,pitch:0,image:'ridge-'+pad(i+1)+'.webp',variants:{1:'ridge-mid.webp',2:'ridge-done.webp'}})),
    actors:{老驮夫:[4,5,0],抬水卒:[0,3,0],山道挑夫:[0,3,0]},spots:{},landmarks:{water:[-1,3,0],cook:[0,3,0],clerk:[1,3,0]},rise:150
  }}));
}
async function run(width,height,touch){
  const page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch});
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.addInitScript(()=>localStorage.setItem('wuzhang-runtime-mode-v1','offline'));
  if(fixture)await fixtureData(page);
  await page.goto(address,{waitUntil:'domcontentloaded',timeout:90000});
  const camp=official?page.frameLocator('iframe[title="街亭 · 山麓驻营"]'):page;
  const map=camp.frameLocator('#map');
  const state=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k))?.state,key);
  const station=async n=>{
    const el=map.locator('#station[data-id="'+pad(n)+'"]');
    try{await el.waitFor({timeout:8000});}catch(error){
      console.error('期望站点',n,'实际站点',await map.locator('#station').innerText(),'存档', (await state())?.campView);
      throw error;
    }assert.equal(await el.textContent(),pad(n)+' · '+names[n-1]);
  };
  const pixels=()=>map.locator('#panorama').evaluate(c=>c.dataset.image);
  const loaded=()=>map.locator('#panorama[data-image]:visible').waitFor();
  async function snapshot(name){
    if(!official||!process.argv.includes('--capture'))return;
    await mkdir(dir,{recursive:true});
    await page.screenshot({path:fileURLToPath(new URL(width+'×'+height+'-'+name+'.png',dir))});
  }
  await station(1);await loaded();assert.ok(await map.locator('#prev').isDisabled());
  const manifest=await map.locator('body').evaluate(async()=>await(await fetch('./ridge-views.json')).json());
  assert.equal(manifest.rise,150);assert.equal(manifest.stations[6].zone,'water');assert.equal(manifest.stations[11].zone,'cook');
  if(!fixture&&width===1440){
    const mapUrl=new URL(official?'/jieting-camp/camp-map/':'/camp-map/',address);
    const files=['index.html','ridge-views.json','viewer.js','ridge-renderer.js','ridge-map.css',
      ...new Set(manifest.stations.flatMap(s=>[s.image,...Object.values(s.variants||{})]))];
    for(const file of files){
      const response=await page.request.get(new URL(file,mapUrl).href);
      assert.equal(response.status(),200,file);
      const source=await readFile(new URL('./camp-map/'+file,import.meta.url));
      assert.ok(source.equals(await response.body()),'发布文件与本地一致 '+file);
    }
    console.log(files.length+' 个地图文件与本地来源逐字节一致');
  }
  const checkLoaded=async n=>{
    const expected=manifest.stations[n-1].image;
    await map.locator('#panorama[data-image="'+expected+'"]:visible').waitFor();
    assert.equal(await pixels(),expected);
  };
  await checkLoaded(1);await snapshot('01-谷口望山');
  for(let n=2;n<=16;n++){
    if(touch)await map.locator('#next').tap();else await page.keyboard.press(n===6?'q':'d');
    if(n===5&&manifest.stations[3].secondView){
      await map.locator('#station[data-id="04b"]').waitFor();
      await map.locator('#panorama[data-image="ridge-04b.webp"]').waitFor();
      await map.locator('#next').click();
    }
    await station(n);await checkLoaded(n);
    if(n===7||n===12){
      await snapshot(pad(n)+'-'+names[n-1]);
      await page.keyboard.press('ArrowRight');await page.keyboard.press('ArrowUp');
      await page.waitForFunction(({key,station,pitch})=>{
        const v=JSON.parse(localStorage.getItem(key))?.state.campView;
        return v?.station===station&&Math.abs(v.pitch-pitch)<1e-6;
      },{key,station:pad(n),pitch:manifest.stations[n-1].pitch+.075});
      const bounds=await map.locator('#view').boundingBox();
      const clip={x:Math.floor(bounds.x+bounds.width*.65),y:Math.floor(bounds.y+bounds.height*.32),width:140,height:60};
      const background=await page.screenshot({clip});
      const before=await state();
      if(!touch&&n===7)await page.keyboard.press('e');else await map.locator('#road').click();
      const box=camp.locator('.field-reading .dialogue-box');
      await box.waitFor();assert.equal(await box.locator('.dialogue-speaker').innerText(),n===7?'抬水卒':'山道挑夫');
      await page.keyboard.press('d');await page.keyboard.press('ArrowDown');
      assert.equal(await map.locator('#station').getAttribute('data-id'),pad(n));
      await map.locator('nav').waitFor({state:'hidden'});
      if(n===7){
        await box.evaluate(async b=>{await Promise.all(b.closest('.field-reading').getAnimations({subtree:true}).map(a=>a.finished));});
        await snapshot('07-闲谈');
      }
      await box.click();assert.equal(await box.locator('.dialogue-speaker').innerText(),'我');
      if(n===12){
        await page.reload({waitUntil:'domcontentloaded',timeout:90000});
        await box.waitFor();assert.equal(await box.locator('.dialogue-speaker').innerText(),'我');
        await map.locator('#panorama[data-image]').waitFor();
      }
      await page.keyboard.press('Space');await box.waitFor({state:'detached'});
      await camp.locator('.field-reading-exit').waitFor({state:'detached'});
      assert.ok(background.equals(await page.screenshot({clip})),'闲谈前后实景画面一致');
      assert.deepEqual(await state(),before);
      await page.reload({waitUntil:'domcontentloaded',timeout:90000});await station(n);await checkLoaded(n);
      const rect=await map.locator('#view').boundingBox();
      const x=rect.x+rect.width*.45,y=rect.y+rect.height*.45;
      if(touch){
        const client=await page.context().newCDPSession(page);
        for(const [type,delta] of [['touchStart',0],['touchMove',46],['touchEnd',0]])
          await client.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x:x+delta,y:y+delta/2}]});
        await client.detach();
      }else{await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+46,y+23,{steps:4});await page.mouse.up();}
      await page.waitForFunction(({key,yaw})=>JSON.parse(localStorage.getItem(key)).state.campView.yaw!==yaw,{key,yaw:before.campView.yaw});
    }
  }
  await snapshot('16-营务帐口');
  assert.ok(await map.locator('#next').isDisabled());
  for(let n=15;n>=1;n--){await page.keyboard.press('a');if(n===4&&manifest.stations[3].secondView)await map.locator('#prev').click();await station(n);}
  await map.locator('#zone').selectOption('water');await station(4);
  await map.locator('#zone').focus();await page.keyboard.press('d');await station(4);
  await map.locator('#view').focus();
  for(let i=0;i<11;i++)await page.keyboard.press('d');
  await station(15);await checkLoaded(15);
  // One event-loop turn: several zone crossings before the parent can acknowledge any one of them.
  await map.locator('#view').evaluate(view=>{
    const press=code=>view.dispatchEvent(new KeyboardEvent('keydown',{code,bubbles:true,cancelable:true}));
    for(let i=0;i<14;i++)press('KeyA');
    for(let i=0;i<14;i++)press('KeyD');
  });
  await station(15);await checkLoaded(15);
  await page.waitForFunction(k=>{const s=JSON.parse(localStorage.getItem(k))?.state;return s?.area==='clerk'&&s.campView?.station==='15';},key);

  await camp.locator('[data-act="book"]').click();await page.keyboard.press('a');await station(15);
  await page.keyboard.press('Escape');
  const seed=initial();seed.phase='order';settle(seed);seed.phase='order';settle(seed);seed.area='water';
  for(const supplied of [false,true]){
    seed.done=supplied?['stock','beds','well']:[];
    await page.evaluate(({key,seed})=>localStorage.setItem(key,JSON.stringify({version:3,state:seed})),{key,seed});
    await page.reload({waitUntil:'domcontentloaded',timeout:90000});await station(4);
    const s=manifest.stations[3],expected=s.variants?.[supplied?2:1]||s.image;
    await map.locator('#panorama[data-image="'+expected+'"]:visible').waitFor();
  }
  assert.deepEqual(errors,[]);await page.close();
  console.log(width+'×'+height,'通过：双向16站、快捷入口、跨区、两处对话、读档、拖动、表单和轮次');
}
try{if(!process.argv.includes('--phone'))await run(1440,810,false);await run(844,390,true);}finally{await browser.close();}
