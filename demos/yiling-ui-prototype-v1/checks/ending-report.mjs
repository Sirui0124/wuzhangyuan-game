import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile,mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve,join} from 'node:path';
import {publishCommandMap} from '../publish.mjs';
import {fresh,settle,publicSession} from '../campaign-engine.mjs';
import {createStaticServer} from '../../../GameStarter/web-demo/serve.mjs';

publishCommandMap(resolve('GameStarter/web-demo/.build'));
const {endingModel,endingMarkup}=await import('../.build/ending-report.js');
const out=resolve('outputs/chapter-four-ending-20261118');await mkdir(out,{recursive:true});
const none=fresh({seed:17431});while(!none.ended)settle(none);
const draft=await readFile('docs/design/chapter-four-ai-library-20261117/归人录-结局文案一改-20261119.md','utf8');
for(const [id,heading] of Object.entries({sha:'沙摩柯',camp:'冯习、张南',fu:'傅肜',ma:'马良',cheng:'程畿',du:'杜路、刘宁',wang:'王甫',huang:'黄权'})){
 const section=draft.split('## '+heading+' · ')[1].split('\n## ')[0];
 const endings=Array.from(section.matchAll(/^\*\*.+?\*\*　(.+)$/gm),match=>match[1].trim());
 const cases=endings.length===4?[[1,1],[1,0],[0,1],[0,0]]:[[1],[0]];
 for(const [i,flags] of cases.entries()){
  const state=structuredClone(none),route=state.fronts[id];
  for(const [j,stage] of route.stages.entries())stage.status=flags[j]?'safe':'holding';
  route.status=flags.every(Boolean)?'safe':'holding';
  const panel=endingMarkup(state).split('id="ending-panel-'+id+'"')[1].split('</section>')[0];
  assert.ok(panel.includes(section.trim().split(/\r?\n\r?\n/)[1]),id+' opening');
  assert.ok(panel.includes('<h3>此役结局</h3><p>'+endings[i]+'</p>'),id+' ending '+i);
 }
}
const partial=structuredClone(none);partial.dead=37;partial.wounded=68;
for(const id of ['sha','camp','fu','cheng']){partial.fronts[id].status='safe';for(const st of partial.fronts[id].stages)st.status='safe';}
partial.fronts.ma.stages[0].status='home';
const all=structuredClone(partial);for(const r of Object.values(all.fronts)){r.status='safe';for(const st of r.stages)st.status='safe';}
const m=endingModel(partial);assert.equal(m.complete,4);assert.ok(m.saved.some(x=>x.name==='马良'));assert.ok(m.waiting.some(x=>x.name==='随行联络人员'));assert.equal(m.fallen.length,0);
assert.equal(endingModel(all).complete,8);assert.equal(endingModel(none).saved.length,0);
assert.match(endingMarkup(partial),/<b>37<\/b><span>阵亡<\/span>.*<b>68<\/b><span>负伤/);
assert.match(endingMarkup(none),/<b>0<\/b><span>阵亡<\/span>.*<b>0<\/b><span>负伤/);
assert.doesNotMatch(endingMarkup(partial),/不能作为|不意味着|作为.*证据|阵亡者姓名尚缺/);
assert.doesNotMatch(endingMarkup(none),/此次接应，无人阵亡/);
const snapshot=JSON.stringify(partial);endingMarkup(partial);assert.equal(JSON.stringify(partial),snapshot);
const historical=fresh({seed:17431,rules:'three'});historical.ended=true;assert.equal(endingModel(historical).total,3);
const fixture=structuredClone(partial);fixture.fronts.wang.stages[0].status='dead';assert.equal(endingModel(fixture).fallen.length,1);assert.ok(!endingModel(fixture).waiting.some(x=>x.name.includes('王甫')));

const directory=await mkdtemp(join(tmpdir(),'wzy-ending-'));
await writeFile(join(directory,partial.scenarioId+'.json'),JSON.stringify(partial));
const server=createStaticServer({commandOptions:{directory,routeModel:false,reportModel:false,eventModel:false}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin=`http://127.0.0.1:${server.address().port}`;
const browser=await chromium.launch({channel:'msedge',headless:true});const errors=[];
try{
 const host=await browser.newPage({viewport:{width:1440,height:1000}});host.on('pageerror',e=>errors.push(e.message));
 await host.addInitScript(id=>{localStorage.setItem('yiling-command-chapter-v1-visited-'+id+'-sha','true');localStorage.setItem('yiling-command-chapter-v1',JSON.stringify({id,history:[id]}));localStorage.setItem('yiling-command-chapter-v1-ui',JSON.stringify({front:'sha',mode:'front',filter:'current',address:{unit:'auto',target:'auto'},drafts:{},expanded:false,mapHeight:null,seen:true,guide:-1}));},partial.scenarioId);
 await host.route(origin+'/ending-fixture',route=>route.fulfill({contentType:'text/html',body:'<style>*{margin:0}iframe{border:0;width:100vw;height:100vh}</style><iframe src="/yiling-command/index.html?campaign=1&chapter=yiling"></iframe>'}));
 await host.goto(origin+'/ending-fixture');const page=host.frames().find(frame=>frame.url().includes('/yiling-command/'));assert.ok(page);
 await page.locator('#round-report[open]').waitFor();await page.locator('#round-report form button').click();await page.locator('#ending-report[open]').waitFor();
 assert.equal(await page.locator('[role="tab"]').count(),9);
 for(const id of ['sha','camp','fu','ma','cheng','du','wang','huang','memorial']){
  await page.locator('[data-ending-select='+id+']').click();
  await page.waitForFunction(id=>{const img=document.querySelector('#ending-panel-'+id+' img');return img.complete&&img.naturalWidth>0;},id);
  assert.equal(await page.locator('.ending-page:visible').count(),1);
 }
 await page.locator('[data-ending-select=ma]').click();
 assert.match(await page.locator('#ending-panel-ma').innerText(),/马良踏上归路，随他奔走武陵的人却没能同行/);
 await host.screenshot({path:join(out,'ma-v3.png')});
 await page.locator('[data-ending-select=memorial]').click();await host.screenshot({path:join(out,'memorial-v3.png')});
 await page.locator('[data-ending-select=fu]').click();await host.screenshot({path:join(out,'fu-v3.png')});
 for(const [width,height]of [[1440,1000],[1280,720],[1920,1080]]){
  await host.setViewportSize({width,height});await page.locator('[data-ending-select=sha]').click();
  assert.ok(await page.locator('#ending-report').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
  for(const selector of ['[data-ending-close]','[data-ending-step="1"]','[data-ending-select=memorial]']){const box=await page.locator(selector).boundingBox();assert.ok(box&&box.y>=0&&box.y+box.height<=height);}
  await host.screenshot({path:join(out,`desktop-v3-${width}.png`)});
 }
 await page.locator('[data-ending-select=sha]').focus();await host.keyboard.press('ArrowDown');assert.equal(await page.locator('[data-ending-select=camp]').getAttribute('aria-selected'),'true');
 await page.locator('[data-ending-close]').click();await page.locator('#review-ending').click();await page.locator('#ending-report[open]').waitFor();
 await host.keyboard.press('Escape');assert.equal(await page.locator('#ending-report').evaluate(e=>e.open),false);
 assert.deepEqual(errors,[]);assert.equal(await readFile(join(directory,partial.scenarioId+'.json'),'utf8'),snapshot);
 // Standalone review: explicit synthetic cases, no API or player-save access.
 const review=resolve('source-art/chapter-four-ending-review-20261118');await mkdir(review,{recursive:true});
 const css=await readFile('demos/yiling-ui-prototype-v1/public/ending-report.css','utf8');
 const examples=[['部分获救示例',partial],['八路全救示例',all],['无脱险确报示例',none]].map(([label,s])=>({label,html:endingMarkup(s).replaceAll('./art/ending/','../../demos/yiling-ui-prototype-v1/public/art/ending/')}));
 const runtime=(await readFile('demos/yiling-ui-prototype-v1/.build/ending-report.js','utf8')).split('export function bindEnding(')[1].split('export function showEnding(')[0];
 await writeFile(join(review,'review.html'),`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>夷陵归人录 · 第三版</title><style>body{margin:0;background:#142221}#cases{height:48px;padding:8px 24px;font:12px sans-serif;color:#a8b5a8;display:flex;gap:12px;align-items:center}#cases button{padding:6px 12px;color:#c6caba;background:transparent;border:1px solid #485b4f;cursor:pointer} ${css} .ending-report[open]{position:relative;margin:8px auto;height:calc(100dvh - 80px)}</style><nav id="cases"><span>审阅示例</span>${examples.map((x,i)=>`<button data-example="${i}">${x.label}</button>`).join('')}</nav><dialog open class="ending-report" id="preview"></dialog><script type="module">function bindEnding(${runtime}
 const examples=${JSON.stringify(examples).replaceAll('<','\\u003c')};
 function show(i){const root=document.getElementById('preview');root.innerHTML=examples[i].html;bindEnding(root);root.querySelector('[data-ending-close]').onclick=e=>{e.stopPropagation();show(i);};}document.querySelectorAll('[data-example]').forEach(b=>b.onclick=()=>show(Number(b.dataset.example)));show(0);</script></html>`);
 const previewPage=await browser.newPage({viewport:{width:1440,height:1000}});previewPage.on('pageerror',e=>errors.push(e.message));
 await previewPage.goto(new URL('file:///'+join(review,'review.html').replaceAll('\\','/')).href);
 await previewPage.locator('[data-ending-select=fu]').click();assert.equal(await previewPage.locator('#ending-panel-fu').isVisible(),true);
 await previewPage.locator('[data-example="1"]').click();assert.match(await previewPage.locator('.ending-brief').innerText(),/8.*8/);await previewPage.close();
 assert.deepEqual(errors,[]);
 await writeFile(join(out,'checks.json'),JSON.stringify({passed:true,scope:'isolated outcome fixtures plus actual no-action deadline; not a full gameplay playthrough',cases:['partial stages','all safe including returning','no rescue','three-route legacy','explicit dead status fixture','no mutation','automatic open after final report','reopen and escape','desktop 1280/1440/1920; no phone layout' ,'all images loaded','keyboard tabs','standalone preview cases'],errors},null,2));
 console.log('Ending report checks passed; preview: '+join(review,'review.html'));
}finally{await browser.close();await new Promise(r=>server.close(r));}
