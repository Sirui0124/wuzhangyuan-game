import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import ts from 'typescript';

// Isolate player data. Send the map contract from its actual frame, independently of its hotspots.
const browser=await chromium.launch({channel:'chrome'});
const page=await browser.newPage({viewport:{width:844,height:390}});
const url='http://127.0.0.1:8812/?chapter=jieting&scene=camp&legacy=4';
const navigation={waitUntil:'domcontentloaded',timeout:90000};
page.setDefaultTimeout(60000);
const key='jieting-camp-session-v4';
const state=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key))?.state,key);
async function frames(){
 const camp=await (await page.waitForSelector('iframe[title="街亭 · 山麓驻营"]')).contentFrame();
 const map=await (await camp.waitForSelector('#map',{state:'attached'})).contentFrame();
 await map.waitForLoadState('domcontentloaded');
 return {camp,map};
}
const send=(map,data)=>map.evaluate(data=>new Promise(resolve=>{
 parent.postMessage(data,location.origin);
 setTimeout(resolve,60);
}),data);
async function walkRoad(){
 const {camp,map}=await frames();
 let index=1;
 for(const [station,speaker] of [['07','抬水卒'],['12','山道挑夫']]){
   while(index<Number(station)){
     await map.locator('#next').click();
     if(await map.locator('#station').getAttribute('data-id')==='04b')await map.locator('#next').click();
     index++;
   }
   await map.locator('#station[data-id="'+station+'"]').waitFor();
   await map.locator('#panorama[data-image="ridge-'+station+'.webp"]').waitFor();
   await map.locator('#view').focus();
   await page.waitForFunction(({key,station})=>JSON.parse(localStorage.getItem(key))?.state.campView?.station===station,{key,station});
   const entryYaw=(await state()).campView.yaw;
   await page.keyboard.press('ArrowLeft');
   await page.waitForFunction(({key,entryYaw})=>JSON.parse(localStorage.getItem(key)).state.campView.yaw!==entryYaw,{key,entryYaw});
   const before=await state();
   await map.locator('[data-id="road-'+station+'"]').click();
   const box=camp.locator('.field-reading .dialogue-box');
   assert.equal(await box.locator('.dialogue-speaker').innerText(),speaker);
   await box.click();
   await page.keyboard.press('Space');
   await box.waitFor({state:'detached'});
   assert.deepEqual(await state(),before);
   assert.equal(await map.locator('#station').getAttribute('data-id'),station);
   await map.locator('#view').focus();
   await page.keyboard.press('ArrowRight');
   await page.waitForFunction(({key,yaw})=>Math.abs(JSON.parse(localStorage.getItem(key)).state.campView.yaw-yaw)<0.00001,
     {key,yaw:Math.atan2(Math.sin(before.campView.yaw+0.09),Math.cos(before.campView.yaw+0.09))});
   assert.equal((await state()).campView.pitch,before.campView.pitch);
   console.log(station,speaker,'walk passed');
 }
}
try{
 if(process.argv.includes('--preview-map')){
   await page.route('**/jieting-camp/camp-map/*',async route=>{
     const file=new URL(route.request().url()).pathname.split('/').pop();
     const preview=/^ridge-\d\d\.webp$/.test(file);
     const path=new URL((preview?'../../outputs/jieting-ridge/preview/':'./camp-map/')+file,import.meta.url);
     await route.fulfill({path:fileURLToPath(path)});
   });
 }
 if(process.argv.includes('--source')){
   await page.route(/\/jieting-camp\/(app|story|rules)\.js$/,async route=>{
     const file=new URL(route.request().url()).pathname.split('/').pop().replace('.js','.ts');
     const source=await readFile(new URL(file,import.meta.url),'utf8');
     const compiled=ts.transpileModule(source,{compilerOptions:{
       target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext,rewriteRelativeImportExtensions:true
     }});
     await route.fulfill({contentType:'text/javascript',body:compiled.outputText});
   });
 }
 await page.addInitScript(()=>localStorage.setItem('wuzhang-runtime-mode-v1','offline'));
 await page.goto(url,navigation);
 if(process.argv.includes('--walk'))await walkRoad();
 for(const [station,zone,speaker] of [['07','water','抬水卒'],['12','cook','山道挑夫']]){
   let {camp,map}=await frames();
   const event={type:'jieting-road-chat',station};
   await send(map,{type:'jieting-area',id:zone});
   const view={station,yaw:0.42,pitch:-0.11};
   await send(map,{type:'jieting-view',area:zone,view:{...view,station:station==='07'?'06':'11'}});
   await send(map,event);
   assert.equal((await state()).reading,null);
   await send(map,{type:'jieting-view',area:zone,view});
   const before=await state();
   assert.equal(before.area,zone);
   assert.deepEqual(before.campView,view);
   await send(map,{...event,station:station==='07'?'12':'07'});
   await send(map,{...event,station:'08'});
   await camp.evaluate(event=>window.postMessage(event,location.origin),event);
   await map.evaluate(event=>parent.dispatchEvent(new MessageEvent('message',{
     data:event,source:window,origin:'https://example.invalid'
   })),event);
   assert.deepEqual(await state(),before);
   for(let attempt=0;attempt<2;attempt++){
     await send(map,event);
     const box=camp.locator('.field-reading .dialogue-box');
     await box.waitFor();
     assert.equal(await box.locator('.dialogue-speaker').innerText(),speaker);
     await box.click();
     assert.equal(await box.locator('.dialogue-speaker').innerText(),'我');
     await send(map,event);
     assert.equal((await state()).reading.page,1);
     if(attempt===0){
       await page.reload(navigation);
       ({camp,map}=await frames());
       assert.equal(await camp.locator('.field-reading .dialogue-speaker').innerText(),'我');
     }
     const actor=camp.locator('.field-reading .aside-actor');
     await actor.evaluate(img=>img.decode());
     assert.equal(await actor.getAttribute('alt'),speaker);
     const portraitId=station==='07'?'pail-carrier':'hill-porter';
     assert.equal(await actor.getAttribute('src'),`./art/people/${portraitId}.webp`);
     const portraitBounds=await actor.boundingBox(), dialogueBounds=await camp.locator('.field-reading .dialogue-box').boundingBox();
     assert.ok(portraitBounds.height>=page.viewportSize().height*0.65);
     assert.ok(portraitBounds.x+portraitBounds.width<=dialogueBounds.x+1);
     await map.evaluate(()=>window.roadChatCameraSentinel=1);
     await page.keyboard.press('Space');
     await camp.locator('.field-reading').waitFor({state:'detached'});
     assert.deepEqual(await state(),before);
     assert.equal(await map.evaluate(()=>window.roadChatCameraSentinel),1);
   }
   console.log(station,speaker,'passed');
 }
 const checkpoint=await state();
 for(const phase of ['field','talk']){
   const reading=phase==='field'?{speaker:'老驮夫',lines:['这条路我走过。'],page:0}:null;
   const saved={...checkpoint,phase,reading};
   await page.evaluate(({key,saved})=>localStorage.setItem(key,JSON.stringify({version:4,state:saved})),{key,saved});
   await page.reload(navigation);
   const camp=await (await page.waitForSelector('iframe[title="街亭 · 山麓驻营"]')).contentFrame();
   if(phase==='field'){
     const {map}=await frames();
     await send(map,{type:'jieting-road-chat',station:'12'});
     assert.deepEqual((await state()).reading,reading);
   }else{
     await camp.waitForSelector('#game-root main');
     assert.equal(await camp.locator('#map').count(),0);
   }
   assert.deepEqual(await state(),saved);
 }
}finally{await browser.close();}
