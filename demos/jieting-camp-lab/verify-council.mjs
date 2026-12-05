import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createStaticServer} from '../../GameStarter/web-demo/serve.mjs';
const server=createStaticServer();await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
const base=process.env.JIETING_COUNCIL_BASE||'http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({channel:'chrome',headless:true});
const people=['prints','porter','sick','mules','liang','aquan','shi','luo'];
const zones=['cook','water','clerk','water','cook','water','clerk','water'];
async function run(route){
 const context=await browser.newContext({viewport:{width:1280,height:720},reducedMotion:'reduce'});
 const page=await context.newPage();page.setDefaultTimeout(20000);
 const updateNotice=page.locator('aside[aria-label="游戏版本更新"]');
 await page.addLocatorHandler(updateNotice,()=>updateNotice.getByRole('button',{name:'稍后'}).click());
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 try{
 await page.goto(base+'/?chapter=jieting&scene=camp&legacy=4',{waitUntil:'domcontentloaded',timeout:45000});
 const f=page.frameLocator('iframe[src*="jieting-camp/index"]');
 const button=id=>f.locator('[data-act="'+id+'"]');
 const click=async id=>button(id).click();
 const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('jieting-camp-session-v4'))?.state);
 async function choose(id){await click('book');const nav=f.locator('#nav');if(await nav.getAttribute('open')===null)await nav.locator('summary').click();await click('visit/'+id);}
 async function place(area){const old=(await saved()).area;if(area===old)return;if(old!=='overview')await click('back');await choose(area);}
 async function read(){while(await f.locator('.field-reading .dialogue-advance').count())await f.locator('.field-reading .dialogue-advance').click();}
 async function visit(id,area){await place(area);await choose(id);await read();}
 async function speak(ids,number){for(const id of ids)await click('claim/'+id);
 if(number!==undefined){await f.locator('#request-count').fill(String(number));await click('insert-count');}await click('submit');}
 await click('talk');await click('choice/0');await click('begin');await f.locator('#mode').selectOption('guided');
 for(const id of ['low','signed-low','first-only'].includes(route)?['pass','pass','pass','pass']:['judge','doubt','pass','pass']){
   if(process.env.JIETING_COUNCIL_LIVE&&id==='judge'){
     await f.locator('#mode').selectOption('ai');
     await f.locator('#draft').fill('将军，倘若他们就在坡脚等着，咱们下山打水的人可就走不动了。我想先顾好这条路。');
     await click('submit');
     await page.waitForFunction(()=>JSON.parse(localStorage.getItem('jieting-camp-session-v4')).state.history.length===1,null,{timeout:110000});
     assert.ok((await saved()).c.keys[0].includes('judge'));await f.locator('#mode').selectOption('guided');
   }else await speak([id]);
 }
 await click('settle');const first=await saved();
 for(const [i,id] of people.entries()){
   if(route==='low'&&i>=4)break;
   await place(zones[i]);await choose(id);const dialog=f.locator('.camp-confirm[open]');
   if(route==='low')await dialog.getByText('听他不签，留下空行',{exact:true}).click();
   else{await dialog.locator('button').first().click();await dialog.locator('button').last().click();}
   await read();
 }
 await click('talk');
 if(route==='low'){for(let i=0;i<5;i++)await speak(['blank']);}
 else{
   await speak(people.slice(0,4).map(id=>'roll-'+id));await speak(people.slice(4).map(id=>'roll-'+id));
   await speak(['scope']);await speak(['why-prints','terms-prints']);await speak(['blank']);
 }
 await click('settle');const second=await saved();
 for(const [id,z] of [['grain','clerk'],['grain-for-lodging','water'],['rope','cook'],['well','water'],['beds','water'],['muster','clerk'],['reserve','cook']])await visit(id,z);
 await click('talk');await speak(['grain','water']);await speak(['beds','rent']);await speak(['low','signed-low'].includes(route)?['muster','reserve']:['muster','reserve','stay','prior']);
 await speak(['capacity','plan','morning'],['limited','first-only'].includes(route)?800:undefined);
 const orderText=await f.locator('.order h2').innerText();
 const expectedCap={limited:800,full:3500,low:1000,'signed-low':3000,'first-only':800}[route];assert.equal(orderText,'今夜准点 '+expectedCap+' 人');
 await click('settle');const dispatch=await saved();assert.equal(dispatch.c.arrived,0);
 await page.reload({waitUntil:'domcontentloaded'});await click('settle');const end=await saved();
 assert.equal(end.phase,'ending');assert.deepEqual(end.results.map(r=>r.turns.length),[4,5,4]);
 assert.deepEqual([first.c.prior,second.results[1].amount,end.c.signedOrder,end.c.arrived],route==='low'?[100,0,1000,998]:route==='signed-low'?[100,1304,2000,1998]:route==='first-only'?[100,1304,800,798]:route==='limited'?[300,1304,800,798]:[300,1304,2000,1998]);
 assert.match(await f.locator('.ending').innerText(),new RegExp((5000+end.c.prior+end.c.arrived).toLocaleString('en-US')));
 assert.deepEqual(errors,[]);console.log(JSON.stringify({route,rounds:end.results.map(({trust,reliability,amount,arrived})=>({trust,reliability,amount,arrived})),total:5000+end.c.prior+end.c.arrived}));
 }finally{await context.close();}
}
try{for(const route of (process.argv.slice(2).length?process.argv.slice(2):['limited','full','low','signed-low','first-only']))await run(route);}finally{await browser.close();server.closeAllConnections();await new Promise(ok=>server.close(ok));}

