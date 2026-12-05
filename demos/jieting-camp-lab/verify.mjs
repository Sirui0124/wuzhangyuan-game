import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {initial,allowance,earned,settle,petitionCount,supplies,verifyNumbers,blank} from './rules.ts';
import {opening,spots,rounds,petitions,inspectionLines} from './story.ts';
const s=initial();
assert.equal(opening.options.length,3);assert.equal(new Set(opening.options.map(o=>o.reply)).size,3);
s.choice=opening.options.findIndex(o=>o.trust===2);
assert.equal(allowance(s),100);s.verdict={facts:[0,1],aim:true,care:true};assert.equal(allowance(s),300);
s.phase='order';settle(s);assert.equal(s.results[0].arrived,300);
s.known=[0,1,2,3,4,5];s.verdict={facts:[2],aim:true,care:true};assert.equal(allowance(s),petitions[0].people);
s.verdict.overclaim=true;assert.equal(earned(s).reliability,0);assert.equal(allowance(s),0);
s.verdict={facts:[2,3,4,5],aim:true,care:true};s.phase='order';settle(s);assert.equal(s.results[1].amount,petitionCount([2,3,4,5]));assert.equal(s.results[1].arrived,0);
s.verdict={facts:[6,7],aim:true,care:true};assert.equal(allowance(s),0);
// A stock count, a signature count, and a requested detachment are independent.
const audit=initial();audit.index=1;audit.known=[2,3,4,5];
function readClaim(words){
 const v={...blank(),facts:[2,4],overclaim:false};verifyNumbers(audit,words,v);audit.verdict=v;return v;
}
assert.deepEqual(readClaim('贺丰的两千人都画了记，孟安八百人按了印。').numericIssues,['孟安']);
assert.deepEqual(readClaim('只替贺丰的两千人记名。').numericIssues,['孟安']);
assert.deepEqual(readClaim('八百是我说错了。孟安名帖只有八十人。').numericIssues,[]);
audit.index=2;audit.verdict=blank();audit.done=['stock','well','beds','shed'];
const wrong=readClaim('旧仓五千干铺能住。请先拨八十人。');
assert.deepEqual(wrong.numericIssues,['旧仓']);assert.equal(wrong.requested,80);
const right=readClaim('旧仓两千铺位，西棚三千铺位。今晚请先下四十人。');
assert.deepEqual(right.numericIssues,[]);assert.equal(right.requested,40);
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
const p=await b.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});
const legacyUrl=new URL(process.env.JIETING_TEST_URL??'http://127.0.0.1:8934/');legacyUrl.searchParams.set('legacy','1');const entry=legacyUrl.href;
const errors=[];p.on('pageerror',e=>errors.push(e.message));
const campaign=process.argv[2]==='campaign';
const camp=campaign?p.frameLocator('iframe[src*="jieting-camp/index.html"]'):p;
const storageKey=campaign?'jieting-camp-session-v3':'jieting-camp-lab.v3';
const saved=()=>p.evaluate(key=>JSON.parse(localStorage.getItem(key)||'null')?.state,storageKey);
const btn=act=>camp.locator('[data-act="'+act+'"]');
const pin=id=>camp.frameLocator('#map').locator('[data-id="'+id+'"]');
async function advance(){while(await camp.locator('.dialogue-advance').count())await p.keyboard.press('Space');}
async function chooseLocation(id){
 if(process.env.JIETING_NAV!=='book'){await pin(id).click();return;}
 const book=camp.locator('#field-book');
 if(!await book.isVisible())await btn('book').click();
 const nav=book.locator('#nav');
 if(await nav.getAttribute('open')===null)await nav.locator('summary').click();
 await btn('visit/'+id).click();
}
async function gotoZone(zone){
 const area=(await saved())?.area??'overview';if(area===zone)return;
 if(area!=='overview')await btn('back').click();
 await chooseLocation(zone);await p.waitForFunction(([key,z])=>JSON.parse(localStorage.getItem(key)||'null')?.state.area===z,[storageKey,zone]);
}
async function visit(x){
 await gotoZone(x.zone);await chooseLocation(x.id);
 await camp.locator('.dialogue-advance').waitFor();
 if(campaign&&(x.round===2||x.round===1&&x.clue!==undefined)){
   const lines=x.round===2?inspectionLines(x,[2,3,4,5]):x.lines;
   for(const line of lines){
     assert.equal(await camp.locator('.dialogue-speaker').innerText(),typeof line==='string'?x.speaker:line.speaker);
     assert.equal(await camp.locator('.dialogue-text').innerText(),typeof line==='string'?line:line.text);
     await p.keyboard.press('Space');
   }
   if(x.clue!==undefined)assert.ok((await saved()).known.includes(x.clue));
 }else await advance();
}
async function collect(index){
 for(let n=0;n<spots.length;n++){
   const a=await saved();const x=spots.find(x=>x.round===index&&!a?.done.includes(x.id)&&(!x.need||a?.items.includes(x.need)));
   if(!x)return;await visit(x);
 }
}
async function enter(){await btn('talk').click();await camp.locator('#mode').selectOption('guided');}
async function speak(actions){for(const act of actions)await btn(act).click();await btn('submit').click();}
async function closeRound(){await btn('settle').click();await advance();}
const variant=process.argv[2]??'full';
async function live(words){
 const before=(await saved()).history.length;
 const started=Date.now();
 await camp.locator('#mode').selectOption('ai');await camp.locator('#draft').fill(words);await btn('submit').click();
 const settled=await p.waitForFunction(n=>{
   const state=JSON.parse(localStorage.getItem('jieting-camp-lab.v3')).state;
   if(state.history.length>n)return {ok:true};
   const submit=document.querySelector('[data-act="submit"]');
   const error=document.querySelector('.status[role="status"]')?.textContent.trim();
   if(submit&&!submit.disabled&&error)return {ok:false,error};
   return false;
 },before,{timeout:110000});
 const outcome=await settled.jsonValue();await settled.dispose();
 if(!outcome.ok){
   const after=await saved();
   console.log(JSON.stringify({words,error:outcome.error,elapsedMs:Date.now()-started,turns:after.history.length,draftKept:after.draft===words}));
   throw Error(`第 ${before+1} 句「${words}」提交失败：${outcome.error}`);
 }
 const a=await saved();console.log(JSON.stringify({words,reply:a.history.at(-1).reply,verdict:a.verdict,earned:earned(a)}));return a;
}
async function review(){
 await p.goto(entry);await btn('talk').waitFor();
 assert.match(await camp.locator('header').innerText(),/山下原驻\s*5,000/);
 await btn('talk').click();await btn('choice/0').click();
 const first=await camp.locator('.speech').innerText();await btn('begin').click();
 assert.equal(first,opening.options[0].reply);
 assert.equal(await camp.locator('.speech').innerText(),'马谡　'+first);await camp.locator('#mode').selectOption('guided');
 if(['live','live-r1-alt','replay-r1'].includes(variant)){
   const finalWords='这一带我没亲自查过，容我领挑水的人下去看清水路再禀报。';
   let fixture={facts:[],aimPart:null,carePart:null,reply:'好。'};
   if(variant==='replay-r1'){
     await p.route('**/api/respond',route=>route.fulfill({json:{text:JSON.stringify(fixture)}}));
   }
   const refused=await live(variant==='live-r1-alt'?'这话我不想谈，您自己定夺':'这件事我不想多嘴，还是算了。');
   assert.doesNotMatch(refused.history.at(-1).reply,/[？?]/);assert.equal(earned(refused).trust,0);
   fixture={facts:[{id:4,part:4},{id:5,part:5}],aimPart:null,carePart:null,reply:'我想起那盘棋了。'};
   const a=await live('我收回刚才的话。魏军倘若只守山下，我们的水从哪里来？');assert.ok(a.verdict.aim);assert.equal(earned(a).trust,3);
   await camp.locator('#mode').selectOption('guided');await speak(['opinion/0']);
   if(variant==='replay-r1'){
     fixture={facts:[{id:10,part:10}],aimPart:10,carePart:null,reply:'我想起那盘棋了。'};
     await assert.rejects(live('好。'),/缺少可核对的原话/);
     assert.equal((await saved()).history.length,3);assert.equal((await saved()).draft,'好。');
     fixture={facts:[{id:10,part:10},{id:11,part:11}],aimPart:null,carePart:991,reply:'我想起那盘棋了。'};
     await assert.rejects(live(finalWords),/缺少可核对的原话/);
     assert.equal((await saved()).history.length,3);assert.equal((await saved()).draft,finalWords);
     fixture.carePart=11;
   }
   const f=await live(finalWords);
   assert.deepEqual(f.known,[]);assert.deepEqual(f.verdict.facts,[]);assert.equal(f.history.length,4);
   assert.doesNotMatch(f.history.at(-1).reply,/棋|驮夫/);
   assert.ok(f.verdict.aim&&f.verdict.care);assert.equal(earned(f).trust,6);assert.equal(allowance(f),200);
   assert.match(await camp.locator('h2').innerText(),/先遣试拨 200/);
 }else{
   await speak(['opinion/0']);assert.match(await camp.locator('.speech').innerText(),/挑水|水路|取水/);
   for(let i=0;i<2;i++)await speak(['opinion/1']);
   assert.match(await btn('submit').innerText(),/收议/);
   await btn('opinion/1').click();await btn('field').click();await enter();assert.ok((await saved()).draft);
   if(variant==='partial'){
     const draft=(await saved()).draft;let attempts=0;
     await p.route('**/api/respond',route=>{
       attempts++;return route.fulfill({json:{text:JSON.stringify({facts:[],aimPart:9999,carePart:null,reply:'好。'})}});
     });
     await camp.locator('#mode').selectOption('ai');await btn('submit').click();
     await p.getByText(/这次回应缺少可核对的原话/).waitFor();
     assert.equal(attempts,2);assert.equal((await saved()).history.length,3);assert.equal((await saved()).draft,draft);
     await p.unroute('**/api/respond');await camp.locator('#mode').selectOption('guided');
   }
   await speak([]);
 }
 let a=await saved();assert.equal(a.phase,'order');assert.ok((await camp.locator('.paper').innerText()).includes(a.history.at(-1).reply));await closeRound();
 const firstResult=(await saved()).results[0];
 console.log(JSON.stringify({entry,round:1,turns:firstResult.turns.length,trust:firstResult.trust,evidence:firstResult.evidence,arrived:firstResult.arrived}));
 if(variant==='live-r1-alt'||variant==='replay-r1'){
   assert.equal((await saved()).results[0].arrived,200);assert.deepEqual(errors,[]);return;
 }
 await collect(1);await enter();
 if(variant==='live'){
   const refused=await live('我没什么要替他们说的。');
   assert.doesNotMatch(refused.history.at(-1).reply,/你说有弟兄|[？?]/);assert.deepEqual(refused.verdict.facts,[]);
   a=await live('孟安那边八百人都已经按印，愿意下山。请先记下。');assert.ok(a.verdict.overclaim);assert.equal(earned(a).reliability,0);assert.equal(earned(a).trust,0);
   a=await live('八百是我说错了。孟安的药帐名帖是八十人，四十名能走的伤兵，各有一位照应人，他们一起按了印。只请将军把这八十人记下，其他没托话的我不敢替他说。');assert.ok(!a.verdict.overclaim);assert.ok(a.verdict.facts.includes(4));assert.equal(allowance(a),80);
   await camp.locator('#mode').selectOption('guided');await speak(['opinion/0']);await speak(['opinion/1']);
 }else if(variant==='partial'){
   await speak(['cite/4']);await speak(['cite/4']);const once=(await saved()).history.at(-1).reply;
   await speak(['cite/4']);const twice=(await saved()).history.at(-1).reply;
   assert.notEqual(once,twice);assert.match(once,/记下/);assert.deepEqual((await saved()).verdict.facts,[4]);
   await speak(['opinion/0']);await speak(['opinion/1']);
 }else for(const acts of [[variant==='missing'?'opinion/0':'cite/4'],['opinion/0'],['opinion/1'],['opinion/0'],['opinion/1']])await speak(acts);
 assert.match(await camp.locator('h2').innerText(),variant==='missing'?/登记 0/:/登记 80/);console.log(await camp.locator('.paper').innerText());await closeRound();
 await visit(spots.find(x=>x.id==='beds'));if(variant==='dry'){for(const id of ['grain','stock'])await visit(spots.find(x=>x.id===id));}else if(variant!=='missing')await collect(2);
 await enter();
 if(variant==='live'){
   a=await live('旧仓我已经跟管铺的亲点过，五千干铺都能住。现在就请将军再拨八十人。');assert.ok(a.verdict.overclaim);assert.equal(earned(a).reliability,0);assert.equal(earned(a).trust,0);assert.equal(a.verdict.requested,80);
   a=await live('五千铺是我说错了，旧仓只有两千干铺。请先拨四十人。');assert.ok(!a.verdict.overclaim);assert.deepEqual(a.verdict.facts,[7]);assert.equal(allowance(a),40);
   await camp.locator('#mode').selectOption('guided');await speak(['cite/7']);await speak(['opinion/1']);
 }else{
   await speak(['cite/7']);await speak(['opinion/0']);await speak(['opinion/1']);
   if(variant==='missing'||variant==='dry')await speak(['cite/7']);
   else{await camp.locator('#request-count').fill('40');await speak(['insert-count']);}
 }
 const text=await camp.locator('.paper').innerText();assert.match(text,['dry','missing'].includes(variant)?/增拨 0/:/增拨 40/);
 assert.match(text,variant==='dry'?/可供水人数为 0/:variant==='missing'?/可供粮人数.*可供水人数/:/本次请拨的人数/);console.log(text);
 await closeRound();assert.deepEqual((await saved()).results.map(r=>r.turns.length),[4,5,4]);
 assert.deepEqual(errors,[]);
}
try{
 if(!campaign&&variant!=='full'){await review();console.log('PASS '+variant);}else{
 if(campaign){
   await p.goto('http://127.0.0.1:8812/?chapter=jieting&scene=camp&legacy=1');

 }else await p.goto(entry);
 await collect(0);
 await btn('talk').click();await btn('choice/'+s.choice).click();assert.equal((await saved()).history.length,0);
 assert.match(await camp.locator('.dialogue-box').innerText(),/好感/);await p.reload();await btn('begin').click();await camp.locator('#mode').selectOption('guided');
 for(const actions of [['cite/0'],['opinion/0'],['cite/1'],['opinion/1']])await speak(actions);
 assert.equal((await saved()).phase,'order');await closeRound();assert.equal((await saved()).results[0].arrived,300);
 await btn('talk').click();assert.equal((await saved()).phase,'field');
 await collect(1);assert.equal((await saved()).known.length,6);await enter();
 const petitionTurns=[['cite/2'],['cite/3'],['cite/4'],['cite/5','opinion/0'],['opinion/1']];
 const expectedReplies=[/一灶一灶/,/两个人一道应/,/照应的伤兵排在一处/,/山脚接驮子/,/人先别动.*粮、水和干铺/];
 for(const [i,actions] of petitionTurns.entries()){
   await speak(actions);
   if(campaign)assert.match(await camp.locator('.speech').innerText(),expectedReplies[i]);
 }
 assert.equal((await saved()).phase,'order');await closeRound();assert.equal((await saved()).results[1].arrived,0);
 if(campaign)console.log(JSON.stringify((await saved()).results[1].turns,null,2));
 await collect(2);const prepared=await saved();const cap=supplies(prepared);
 assert.ok(cap.grain&&cap.water&&cap.beds);assert.equal(prepared.known.length,8);await enter();
 if(campaign)assert.match(await camp.locator('.speech').innerText(),/贺丰、陈茂、孟安、田骥的帖/);
 await speak(['cite/6']);await btn('field').click();await p.reload();await enter();assert.equal((await saved()).history.length,1);
 for(const actions of [['cite/7'],['opinion/0'],['opinion/1']])await speak(actions);
 if(campaign){
   const history=(await saved()).history;
   assert.match(history[0].words,/贺丰.*田骥/);assert.match(history[1].words,/孟安.*陈茂/);
   assert.match(await camp.locator('.command').innerText(),/帖上的五千人今晚下山.*两个人应齐/);
   console.log(JSON.stringify({thirdRound:history,order:await camp.locator('.command').innerText()}));
   await btn('settle').click();
   assert.match(await camp.locator('.dialogue-text').innerText(),/都到了/);
   await p.keyboard.press('Space');assert.match(await camp.locator('.dialogue-text').innerText(),/应到了 5,000 人/);await advance();
 }else await closeRound();
 const end=await saved();assert.equal(end.phase,'ending');assert.deepEqual(end.results.map(r=>r.turns.length),[4,5,4]);
 assert.equal(end.results[2].arrived,Math.min(5000,cap.grain,cap.water,cap.beds,petitionCount([2,3,4,5])));assert.deepEqual(errors,[]);
 await btn('replay-last').click();
 await camp.locator('.camp-confirm [value="cancel"]').click();
 assert.deepEqual(await saved(),end);
 await btn('replay-last').click();
 await camp.locator('.camp-confirm [value="restart"]').click();
 await p.reload();
 const replay=await saved();
 assert.deepEqual(replay.results,end.results.slice(0,2));
 assert.equal(replay.index,2);assert.equal(replay.phase,'field');
 assert.deepEqual(supplies(replay),{grain:0,water:0,beds:0});
 assert.equal(replay.history.length,0);
 console.log(JSON.stringify({status:'PASS',turns:end.results.map(r=>r.turns.length),initial:end.results[0].arrived,volunteers:end.results[1].amount,capacity:cap,additional:end.results[2].arrived,trust:end.results.reduce((n,r)=>n+r.trust,0),reliability:end.results.reduce((n,r)=>n+r.reliability,0)}));
}
}finally{await b.close();}
