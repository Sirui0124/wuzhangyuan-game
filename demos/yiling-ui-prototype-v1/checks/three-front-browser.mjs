import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir,writeFile,mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {createStaticServer} from '../../../GameStarter/web-demo/serve.mjs';
const out=resolve('outputs/three-front-browser-20261118');await mkdir(out,{recursive:true});
const directory=await mkdtemp(join(tmpdir(),'wzy-three-ui-'));
const routeModel=async({input})=>input.classification?{replies:[{speaker:input.authority.front==='sha'?'沙摩柯':'冯习',text:'后队有人接，营口有人守，我就照这个安排。'}],claims:{status:input.authority.status,searchVerified:input.authority.searchVerified,planAccepted:input.authority.planAccepted,stages:input.authority.stages.map(({id,status})=>({id,status})),...(input.authority.crisis?{crisis:structuredClone(input.authority.crisis)}:{})},factRefs:['status']}:{outcome:input.authority.front==='camp'?'ARRANGE_RELAY':'DIALOGUE_ONLY',checks:{waitForVerifiedSearch:false,rearEscort:true,keepCover:true},quotes:[{messageId:'current',text:input.current.text}]};
const model=async({input})=>input.classification?{reply:'陛下还在，我回去把弟兄们守到最后的事告诉他。',claims:{liubei:input.authority.liubei,comrades:'dead',furong:input.authority.furong,...(input.authority.crisis?{crisis:structuredClone(input.authority.crisis)}:{})},factRefs:['liubeiAliveVerified']}:{outcomeId:'ACCEPT_CONTINUED_SERVICE',checks:{requestsWithdrawal:true,acknowledgesLoss:true,continuedDuty:true},quotes:[{messageId:'current',text:input.current.text}]};
const server=createStaticServer({commandOptions:{directory,routeModel,model,reportModel:false}});await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({channel:'msedge',headless:true}),checks=[],errors=[];
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}});page.on('pageerror',e=>errors.push(e.message));
 await page.goto(`http://127.0.0.1:${server.address().port}/yiling-command/index.html?campaign=1`);await page.locator('#skip-info').click();await page.locator('.roster-row').waitFor();
 assert.doesNotMatch(await page.locator('#suggestions').innerText(),/东沟|西沟/);assert.match(await page.locator('#suggestions').innerText(),/核实/);
 await page.locator('#contacts [data-front=camp]').click();await page.locator('#draft').fill('前队走后，后队另有护送，掩护守住营口接替。');await page.locator('#send').click();await page.locator('#log .entry').last().filter({hasText:'照这个安排'}).waitFor();
 async function dispatch(text){if(await page.locator('#mode-toggle').getAttribute('aria-pressed')==='false')await page.locator('#mode-toggle').click();await page.locator('#order-unit').selectOption('auto');await page.locator('#order-target').selectOption('auto');await page.locator('#draft').fill(text);await page.locator('#send').click();await page.locator('#preview').waitFor({state:'visible'});await page.locator('#send').click();await page.locator('#preview').waitFor({state:'hidden'});}
 async function end(n){await page.locator('#fu-end-round').click();await page.locator('#round-report').waitFor({state:'visible'});assert.match(await page.locator('#round-report-title').innerText(),new RegExp(`第${n}轮`));await page.locator('#round-report button').click();}
 await dispatch('甲队接应旧营，急行军；派400人给旧营断后，急行军；派600人接应沙摩柯，急行军；派100人搜索沙摩柯部众；派100人核实刘备消息');await end(1);
 await page.locator('#contacts [data-front=fu]').click();await page.locator('#draft').fill('你替陛下挡住了追兵，弟兄们战死的事要由你回去亲口告诉他。活着回去，继续护陛下。');await page.locator('#send').click();await page.locator('#log .entry').last().filter({hasText:'守到最后'}).waitFor();await end(2);
 await dispatch('派300人给沙摩柯断后，急行军；派100人探查傅肜撤路，绕行南侧路');await end(3);
 await page.locator('#review-round').click();assert.match(await page.locator('.report-fronts').innerText(),/张南与前队|冯习与后队/);await page.screenshot({path:join(out,'stage-report.png')});await page.locator('#round-report button').click();
 for(const [width,height] of [[1440,900],[1280,600],[800,450],[390,667]]){await page.setViewportSize({width,height});await page.waitForTimeout(80);for(const id of ['#draft','#send','#fu-end-round']){const r=await page.locator(id).boundingBox();assert.ok(r&&r.y>=0&&r.y+r.height<=height+1,`${width}x${height} clips ${id}`);}assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await page.screenshot({path:join(out,`layout-${width}.png`)});checks.push(`${width}x${height} 输入与结束本轮可见`);}
 await page.setViewportSize({width:1440,height:900});await end(4);await dispatch('派400人护送傅肜，急行军；派400人给傅肜断后，急行军；派100人给傅肜传撤离信号；派400人给傅肜压制追兵，急行军');await end(5);await end(6);assert.equal(await page.locator('#fu-end-round').isDisabled(),true);await page.locator('#review-round').click();await page.screenshot({path:join(out,'final-report.png')});assert.doesNotMatch(await page.locator('.report-fronts').innerText(),/仍受困|尚未撤出|返程中/);checks.push('真实浏览器六轮全救，分段结果显示正确');assert.deepEqual(errors,[]);
 await writeFile(join(out,'checks.json'),JSON.stringify({scope:'isolated runtime with controlled AI; no player saves',checks,errors},null,2));console.log(checks);
}finally{await browser.close();await new Promise(r=>server.close(r));}
