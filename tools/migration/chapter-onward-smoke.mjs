import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createStaticServer } from '../../GameStarter/web-demo/serve.mjs';
const build=resolve('GameStarter/web-demo/.build');
const mod=path=>import(pathToFileURL(resolve(build,'GameStarter/web-demo/src',path)));
const read=name=>JSON.parse(readFileSync(resolve(build,'story',name),'utf8'));
const {chapterOnward}=await mod('game/chapter-onward.js');
const {JietingSession,createJietingPlaytest}=await mod('chapters/chapter-three/session.js');
const third=read('chapter-three.story.json');
const cases=[];
const defaults={'JT-Q1':'JT-O018','JT-Q2':'JT-O031','JT-Q3':'JT-O093','JT-Q4':'JT-O111','JT-R1-FIXED':'JT-O132','JT-R2-FIXED':'JT-O167','JT-R3-FIXED':'JT-O198','JT-R4-FIXED':'r4-none','JT-R5-FIXED':'r5-none','JT-ROUTE-CHOICE':'JT-O228','JT-WITHDRAW-FIXED':'JT-O232','JT-WITHDRAW-REPLY':'withdraw-facts','JT-LAST-TASK':'JT-O251','JT-GUARD-CONFIRM':'guard-go','JT-LURE-METHOD':'JT-O278','JT-LURE-CONFIRM':'JT-O305','JT-LURE-SIGNAL':'lure-wait-signal','JT-RETREAT-CHOICE':'JT-O372'};
for(const mode of ['withdrawal','dead','lure']){
 const s=mode==='dead'?new JietingSession(third,undefined,{aiEnabled:false}):createJietingPlaytest(third,mode,{aiEnabled:false});
 const choices={...defaults,...(mode==='dead'?{'JT-R2-FIXED':'JT-O168','JT-R3-FIXED':'JT-O199'}:{})};
 for(let i=0;i<600&&s.current.kind!=='ending';i++)assert.equal(s.advance(s.current.kind==='choice'?(choices[s.current.id]??s.options[0]?.id):undefined),true,s.current.id);
 assert.equal(s.current.kind,'ending');
 cases.push({chapter:'jieting',ending:s.state.ending,key:'jieting-chapter-three-v1',save:s.snapshot(),next:'yiling'});
}
for(const ending of third.endings.filter(e=>!e.success))assert.equal(chapterOnward('jieting',ending.id),null);
const endingLines = {
 'hold-masu-dies': '马谡的死讯',
 'hold-both': '往后的军报还叫我送',
 'great-victory': '出去接人的弟兄，一个也没落下',
};
assert.deepEqual(cases.map(c=>c.ending).sort(), Object.keys(endingLines).sort());
assert.equal(chapterOnward('yiling','reception-loss'),null);
for(const ending of ['safe'])assert.equal(chapterOnward('wuzhang',ending).href,'/?chapter=jieting');
const out=resolve(process.env.CHAPTER_ONWARD_OUTPUT || 'outputs/chapter-onward-20261028');mkdirSync(out,{recursive:true});
const server=createStaticServer({root:build});await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base=`http://127.0.0.1:${server.address().port}`,browser=await chromium.launch({channel:'chrome',headless:true}),errors=[],checks=[];
try{
 const firstVisit = await browser.newPage();
 await firstVisit.goto(base+'/?view=chapters');
 const streetEntry = firstVisit.locator('[data-map-node="jieting"] .map-chapter-action');
 await streetEntry.getByText('开始这一章',{exact:true}).click();
 await firstVisit.getByRole('button',{name:'山麓驻营',exact:true}).waitFor();
 await firstVisit.locator('.dialogue-advance').click();
 await firstVisit.goto(base+'/?view=chapters');
 assert.equal(await streetEntry.innerText(),'继续这一章');
 await firstVisit.close();
 for(const c of cases){
  const context=await browser.newContext({viewport:{width:1440,height:900},reducedMotion:'reduce'});
  await context.route('http://127.0.0.1:8787/**',r=>r.fulfill({headers:{'Access-Control-Allow-Origin':'*'},json:{configured:false}}));
  await context.addInitScript(c=>{if(!sessionStorage.getItem('seed')){localStorage.setItem(c.key,JSON.stringify(c.save));sessionStorage.setItem('seed','1');}localStorage.setItem('wuzhang-runtime-mode-v1','offline');},c);
  const p=await context.newPage();p.on('pageerror',e=>errors.push(e.message));
  await p.goto(base+'/?chapter='+c.chapter);
  if(c.ending==='hold-masu-dies'){
   await p.getByRole('button',{name:'回看驻营往事'}).click();
   await p.frameLocator('iframe[title="街亭 · 山麓驻营"]').getByRole('link',{name:'返回街亭主线'}).click();
   await p.getByRole('heading',{name:'街亭守住，马谡战死'}).waitFor();
  }
  await p.locator('[data-action=onward]').click();
  await p.locator('[data-chapter-onward]').waitFor();const copy=await p.locator('.chapter-onward-copy').innerText();
  assert.equal(await p.locator('[data-chapter-onward]').getAttribute('href'),'/?chapter='+c.next);
  assert.ok(copy.includes(endingLines[c.ending]), c.ending);
  assert.match(copy,/北伐能走多远/);
  assert.match(copy,/夷陵/);
  await p.screenshot({path:resolve(out,c.chapter+'-'+c.ending+'.png')});
  await p.locator('[data-action=close-modal]').click();assert.equal(await p.locator('[data-chapter-onward]').count(),0);
  await p.reload();await p.locator('[data-action=onward]').click();assert.equal(await p.locator('.chapter-onward-copy').innerText(),copy);
  await p.setViewportSize({width:844,height:390});await p.locator('[data-chapter-onward]').scrollIntoViewIfNeeded();
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await p.screenshot({path:resolve(out,c.chapter+'-'+c.ending+'-mobile.png')});
  await p.locator('[data-chapter-onward]').click();await p.waitForURL('**/?chapter='+c.next);
  await p.waitForFunction(()=>!document.querySelector('[data-chapter-onward]')&&document.querySelector('#game-root')?.children.length>0);
  assert.equal(new URL(p.url()).searchParams.get('chapter'),c.next);
  checks.push(`${c.chapter}/${c.ending}: copy, close, refresh, mobile and next chapter passed`);await context.close();
 }
 assert.deepEqual(errors,[]);writeFileSync(resolve(out,'verification.json'),JSON.stringify({passed:true,checks,errors},null,2));console.log(JSON.stringify({passed:true,checks,errors}));
}finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
