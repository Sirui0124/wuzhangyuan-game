import assert from 'node:assert/strict';
import {mkdir,readFile,readdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

const shots=new URL('../../source-art/maps/jieting-camp-20261201/实机核验/第三人称步行/',import.meta.url);
await mkdir(shots,{recursive:true});
const assets=new URL('./camp-map/',import.meta.url);
for(const name of (await readdir(assets)).filter(n=>n.startsWith('walk-')||n==='viewer.js')){
  const response=await fetch('http://127.0.0.1:8812/jieting-camp/camp-map/'+name);
  assert.equal(response.status,200,name);
  assert.ok((await readFile(new URL(name,assets))).equals(Buffer.from(await response.arrayBuffer())),name);
}
const browser=await chromium.launch({channel:'chrome'});
try{
  for(const [width,height] of [[1440,810],[844,390]]){
    const page=await browser.newPage({viewport:{width,height},hasTouch:width<900});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')console.error(m.text());});
    await page.goto('http://127.0.0.1:8812/?chapter=jieting&scene=camp');
    const camp=page.frameLocator('iframe[title="街亭 · 山麓驻营"]');
    const map=camp.frameLocator('#map'),canvas=map.locator('#walk-canvas');
    await map.locator('[data-id="water"]').waitFor();
    await page.keyboard.press('w');
    await canvas.waitFor({state:'visible',timeout:12000});
    const state=()=>canvas.evaluate(el=>({pos:el.dataset.position.split(',').map(Number),yaw:Number(el.dataset.yaw),zone:el.dataset.zone}));
    const move=async key=>{
      await page.keyboard.down(key);await page.waitForTimeout(280);await page.keyboard.up(key);
      return (await state()).pos;
    };
    const initial=await state();assert.equal(initial.zone,'water');
    const before=initial.pos;
    const forward=await move('w');
    assert.ok(Math.hypot(forward[0]-before[0],forward[1]-before[1])>.10,'W walks on ground');
    const backward=await move('s');
    assert.ok((backward[0]-forward[0])*Math.sin(initial.yaw)+(backward[1]-forward[1])*Math.cos(initial.yaw)<-.1,'S backs up');
    const left=await move('a'),right=await move('q');
    const across=(a,b)=>(b[0]-a[0])*Math.cos(initial.yaw)-(b[1]-a[1])*Math.sin(initial.yaw);
    assert.ok(across(backward,left)<-.1 && across(left,right)>.1,'A/Q strafe');
    await map.locator('#reset').click();
    await page.screenshot({path:fileURLToPath(new URL('水站出发-'+width+'.png',shots))});
    const rect=await canvas.boundingBox(),cx=rect.x+rect.width*.47,cy=rect.y+rect.height*.48;
    await page.mouse.move(cx,cy);const first=await state();
    await page.mouse.move(cx+135,cy+8,{steps:6});
    const turn=await state();assert.deepEqual(turn.pos,first.pos);assert.ok(turn.yaw>first.yaw+.38,'unpressed mouse turns');
    const newPos=await move('w');
    const along=(newPos[0]-turn.pos[0])*Math.sin(turn.yaw)+(newPos[1]-turn.pos[1])*Math.cos(turn.yaw);
    assert.ok(along>.12,'W follows new heading');
    await page.screenshot({path:fileURLToPath(new URL('转身行走-'+width+'.png',shots))});
    if(width>900){
      await page.mouse.click(cx,cy);
      await canvas.evaluate(el=>new Promise((resolve,reject)=>{
        const start=performance.now();
        function check(){if(document.pointerLockElement===el)return resolve();if(performance.now()-start>2500)return reject(Error('mouse lock'));requestAnimationFrame(check);}check();
      }));
      const lock=await state();
      await page.mouse.move(cx+60,cy+10,{steps:4});
      assert.notEqual((await state()).yaw,lock.yaw);
      // Headless Chrome reserves hardware Esc. Test the same browser unlock event.
      await canvas.evaluate(()=>document.exitPointerLock());
    }else{
      const cdp=await page.context().newCDPSession(page);
      const touch=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
      const x=rect.x+rect.width*.18,y=rect.y+rect.height*.7,rx=rect.x+rect.width*.72;
      await touch('touchStart',[{x,y,id:1}]);
      await touch('touchMove',[{x,y:y-35,id:1}]);await page.waitForTimeout(320);await touch('touchEnd',[]);
      assert.notDeepEqual((await state()).pos,newPos,'landscape touch stick');
      const heading=(await state()).yaw;
      await touch('touchStart',[{x:rx,y,id:2}]);
      await touch('touchMove',[{x:rx+55,y:y+10,id:2}]);await touch('touchEnd',[]);
      assert.ok(Math.abs((await state()).yaw-heading)>.2,'touch turns view');
      let rotation=0,last=(await state()).yaw;
      const fixed=(await state()).pos;
      for(let i=0;i<9;i++){
        await touch('touchStart',[{x:rx-75,y,id:2}]);
        await touch('touchMove',[{x:rx+80,y,id:2}]);await touch('touchEnd',[]);
        const yaw=(await state()).yaw;
        rotation+=Math.atan2(Math.sin(yaw-last),Math.cos(yaw-last));last=yaw;
      }
      assert.ok(rotation>Math.PI*2,'full turn in one yard');assert.deepEqual((await state()).pos,fixed);
    }
    await map.locator('#reset').click();
    await map.locator('#interact').waitFor({timeout:3000});
    await page.keyboard.press('e');
    await camp.locator('.dialogue-speaker').waitFor();
    const stay=await state();await move('a');assert.deepEqual(await state(),stay,'dialogue pauses movement');
    await page.keyboard.press('Space');
    await camp.locator('.field-reading-exit').waitFor({state:'detached'});
    assert.deepEqual(await state(),stay);
    for(const zone of ['cook','clerk']){
      await map.locator('#zone').selectOption(zone);
      await canvas.evaluate((el,z)=>new Promise((resolve,reject)=>{
        const start=performance.now();
        function check(){if(el.dataset.zone===z)return resolve();if(performance.now()-start>6000)return reject(Error(z));requestAnimationFrame(check);}check();
      }),zone);
      assert.equal((await state()).zone,zone);
    }
    await map.locator('#walk-mode').click();
    assert.equal(await map.locator('#aperture').isVisible(),true);
    assert.deepEqual(errors,[]);
    console.log('PASS',width,height,JSON.stringify({initial,forward,turn,newPos}));
    await page.close();
  }
}finally{await browser.close();}
