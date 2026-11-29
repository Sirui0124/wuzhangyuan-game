import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createStaticServer} from '../../GameStarter/web-demo/serve.mjs';
const build=resolve(process.env.GAME_BUILD||'GameStarter/web-demo/.build');
const {JietingSession}=await import(pathToFileURL(resolve(build,'GameStarter/web-demo/src/chapters/chapter-three/session.js')));
const story=JSON.parse(readFileSync(resolve(build,'story/chapter-three.story.json')));
const oldThird=new JietingSession(story,undefined,{aiEnabled:false}).state;
const out=resolve('outputs/chapter-restart-20261028');mkdirSync(out,{recursive:true});
const server=createStaticServer({root:build});await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({channel:'chrome',headless:true}),base=`http://127.0.0.1:${server.address().port}`;
const errors=[],checks=[];
async function context(seed={}){
 const c=await browser.newContext({viewport:{width:1440,height:900},reducedMotion:'reduce'});
 await c.route('http://127.0.0.1:8787/**',r=>r.fulfill({headers:{'Access-Control-Allow-Origin':'*'},json:{configured:false}}));
 await c.addInitScript(seed=>{if(!sessionStorage.getItem('sequence-test-seeded')){for(const [key,value]of Object.entries(seed))localStorage.setItem(key,value);sessionStorage.setItem('sequence-test-seeded','1');}localStorage.setItem('wuzhang-runtime-mode-v1','offline');},seed);
 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));return{c,p};
}
try{
 const {c,p}=await context({'grain-chapter-two-films-v1':'archived'});
 await p.goto(base+'/?view=chapters');
 const second=p.locator('[data-map-node=jieting]');
 assert.match(await second.innerText(),/第二章/);
 assert.equal(await p.locator('[data-map-node=chapter-three] a, [data-map-node=chapter-three] button, [data-map-node=grain]').count(),0);
 assert.equal(await p.locator('[data-map-node=yiling] a').count(),1);
 await second.locator('a').click();
 await p.locator('.game-hud').waitFor();
 const saveKey='jieting-chapter-three-v1';
 const saved=await p.evaluate(key=>JSON.parse(localStorage.getItem(key)),saveKey);
 assert.equal(saved.node,story.start);
 await p.reload();await p.locator('.game-hud').waitFor();
 assert.equal(await p.evaluate(key=>JSON.parse(localStorage.getItem(key)).run,saveKey),saved.run);
 for(const retired of ['grain','chapter-three']){
  await p.goto(base+'/?chapter='+retired);
  await p.locator('.chapter-map').waitFor();
  assert.equal(new URL(p.url()).searchParams.get('locked'),retired);
 }
 assert.equal(await p.evaluate(()=>localStorage.getItem('grain-chapter-two-films-v1')),'archived');
 await c.close();
 const old=await context({[saveKey]:JSON.stringify(oldThird)});
 await old.p.goto(base+'/?chapter=masu');await old.p.locator('.game-hud').waitFor();
 assert.equal(await old.p.evaluate(key=>JSON.parse(localStorage.getItem(key)).run,saveKey),oldThird.run);
 await old.c.close();assert.deepEqual(errors,[]);
 console.log('街亭入口、旧档、空白第三章、夷陵入口和旧祁山链接验证通过');
}finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
