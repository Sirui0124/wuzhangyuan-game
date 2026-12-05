import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';

const url='http://127.0.0.1:8812/?chapter=jieting&scene=camp';
const browser=await chromium.launch({channel:'chrome'});
const page=await browser.newPage({viewport:{width:1440,height:900}});
const camp=page.frameLocator('iframe[title="街亭 · 山麓驻营"]');
const map=camp.frameLocator('#map');
const land=map.locator('#land');
async function hold(key){
  await page.keyboard.down(key);
  await page.waitForTimeout(120);
  await page.keyboard.up(key);
}
async function drag(x,y,dx,dy){
  await page.mouse.move(x,y);
  await page.mouse.down();
  await page.mouse.move(x+dx,y+dy,{steps:8});
  await page.mouse.up();
}
try{
  await page.addInitScript(()=>localStorage.setItem('wuzhang-runtime-mode-v1','offline'));
  await page.goto(url);
  await map.locator('[data-id="water"]').waitFor();
  await map.locator('[data-id="water"]').click();
  await map.locator('#depth').click();
  await map.locator('#depth').click();
  assert.equal(await map.locator('#depth').getAttribute('aria-pressed'),'false');
  await page.keyboard.press('r');
  assert.equal(await map.locator('#depth').getAttribute('aria-pressed'),'true');
  const aperture=await map.locator('#aperture').boundingBox();
  const x0=aperture.x+aperture.width*.8,y0=aperture.y+aperture.height*.25;
  await drag(x0,y0,-aperture.width*.34,0);
  await map.locator('#zone').evaluate(el=>el.value==='cook'||new Promise((resolve,reject)=>{
    const end=Date.now()+3000;const timer=setInterval(()=>{
      if(el.value==='cook'){clearInterval(timer);resolve();}
      else if(Date.now()>end){clearInterval(timer);reject(Error('horizontal drag failed'));}
    },25);}));
  await map.locator('#zone').selectOption('water');
  await map.locator('#depth').click();
  const person=map.locator('[data-id="npc-阿全"]');
  assert.equal(await person.getAttribute('aria-label'),'阿全');
  assert.equal(await person.locator('.caption').isVisible(),false);
  assert.equal(await person.evaluate(b=>getComputedStyle(b,'::before').width),'8px');
  assert.equal(await person.evaluate(b=>getComputedStyle(b,'::after').display),'none');
  assert.equal(await map.locator('[data-id="driver"] .pin-action').textContent(),'问旧事');
  assert.ok(!(await map.locator('[data-id="driver"]').innerText()).includes('·'));
  const pin=await person.boundingBox(),before=await land.boundingBox();
  await drag(pin.x+pin.width/2,pin.y+pin.height/2,48,-26);
  const after=await land.boundingBox();
  assert.ok(after.x>before.x+35&&after.y<before.y-16,'drag in both axes starting on a person');
  assert.equal(await camp.locator('.dialogue-box').count(),0);
  const anchored=await person.boundingBox();
  assert.ok(Math.abs(anchored.x-pin.x-(after.x-before.x))<1);
  assert.ok(Math.abs(anchored.y-pin.y-(after.y-before.y))<1);
  await camp.getByRole('button',{name:'人物造型'}).click();
  await camp.getByRole('dialog').getByRole('combobox').focus();
  await hold('a');
  assert.deepEqual(await land.boundingBox(),after,'gallery owns the keyboard');
  await page.keyboard.press('Escape');
  await map.locator('#reset').click();await map.locator('#depth').click();
  if(process.argv.includes('--capture')){
    const output='outputs/jieting-map-controls';
    await mkdir(output,{recursive:true});
    await land.evaluate(el=>Promise.all(el.getAnimations().map(animation=>animation.finished)));
    await page.mouse.move(2,2);
    await page.screenshot({path:output+'/水站人物标注.png'});
  }
  const camera=await land.boundingBox();
  const oldFrame=await land.elementHandle();
  await person.click();
  assert.equal(await camp.locator('.dialogue-speaker').innerText(),'阿全');
  await camp.locator('.camp-aside .aside-actor').evaluate(img=>img.decode());
  assert.equal(await camp.locator('.camp-aside .scene-image').count(),0);
  assert.equal(await camp.locator('.field').evaluate(el=>el.inert),true);
  if(process.argv.includes('--capture'))await page.screenshot({path:'outputs/jieting-map-controls/阿全短对白.png'});

  await page.keyboard.press('Space');
  await camp.locator('.field-reading-exit').waitFor({state:'detached'});
  assert.ok(await oldFrame.evaluate(el=>el.isConnected),'same live map after conversation');
  assert.deepEqual(await land.boundingBox(),camera,'same camera position on return');
  assert.equal(await map.locator('#depth').getAttribute('aria-pressed'),'true');
  const phone=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true});
  await phone.goto(url);
  const mobileCamp=phone.frameLocator('iframe[title="街亭 · 山麓驻营"]');
  const mobile=mobileCamp.frameLocator('#map');
  await mobile.locator('[data-id="water"]').tap();
  const pic=mobile.locator('#land'),frame=await mobile.locator('#aperture').boundingBox();
  const x=frame.x+frame.width*.4,y=frame.y+frame.height*.43;
  const client=await phone.context().newCDPSession(phone);
  const touch=(type,points)=>client.send('Input.dispatchTouchEvent',{type,touchPoints:points});
  const start=await pic.boundingBox();
  await touch('touchStart',[{x,y,id:1}]);
  await touch('touchMove',[{x:x+30,y:y+14,id:1}]);await touch('touchEnd',[]);
  const moved=await pic.boundingBox();
  assert.ok(moved.x>start.x+15&&moved.y>start.y+6,'single finger pan');
  await touch('touchStart',[{x,y,id:1},{x:x+40,y,id:2}]);
  await touch('touchMove',[{x:x-20,y,id:1},{x:x+60,y,id:2}]);await touch('touchEnd',[]);
  assert.ok((await pic.boundingBox()).width>moved.width*1.45,'pinch zoom');
  assert.equal(await mobileCamp.locator('.dialogue-box').count(),0);
  console.log('PASS · 定点地图的人物拖拽、标注随动、造型页按键隔离、点人及单指与双指手势');
}finally{await browser.close();}
