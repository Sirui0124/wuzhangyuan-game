import assert from 'node:assert/strict';
import test from 'node:test';
import {fresh,orders,settle} from '../campaign-engine.mjs';
import {readRequests,requestStory} from '../story-plans.mjs';
import {validateRouteClassification} from '../route-ai.mjs';
import {resolveCampaignOrders} from '../.build/campaign-intent.js';
import {endingMarkup} from '../.build/ending-report.js';
const makeOrder=(target,action='scout',unit='new')=>({unit,target,action,via:'normal',...(unit==='new'?{men:100}:{})});
const has=(s,key)=>s.fieldStory.notes.some(n=>n.key===key);
const partialOldCamp=()=>{
 const s=fresh({seed:91});
 s.fronts.camp.stages[0].status='home';
 return s;
};

test('旧营消息必须由从营里出发的队伍带到，改派不会隔空送到',()=>{
 const s=partialOldCamp();
 requestStory(s,'camp',['front_word','check_witnesses']);
 orders(s,[makeOrder('camp','rescue')]);settle(s);
 assert.ok(has(s,'camp_accounts'));assert.ok(!has(s,'front_word_received'));
 orders(s,[makeOrder('fu','rescue','2')]);settle(s);
 assert.ok(has(s,'front_word_missed'));assert.ok(!has(s,'front_word_received'));
 orders(s,[makeOrder('camp')]);settle(s);
 for(const key of ['front_word_received','check_witnesses_received'])assert.ok(has(s,key));
 const count=s.fieldStory.notes.length;requestStory(s,'camp',['check_witnesses']);
 assert.equal(s.fieldStory.notes.length,count);assert.match(endingMarkup(s),/这才得知张南平安/);
});

test('未归的张南不得传话；傅肜未答应时不会亲陈，但可托接应者转告',()=>{
 const s=fresh();
 assert.match(requestStory(s,'camp',['front_word'])[0],/还没回营/);
 requestStory(s,'fu',['tell_in_person','bear_witness','bring_back_news']);
 assert.ok(!has(s,'tell_in_person'));assert.ok(has(s,'bear_witness'));
 orders(s,[makeOrder('fu','verify')]);settle(s);
 assert.ok(!has(s,'fu_reported'));assert.ok(!has(s,'fu_news_received'));
 settle(s);assert.ok(has(s,'fu_reported'));assert.ok(has(s,'fu_news_received'));
 assert.match(endingMarkup(s),/回营，替傅肜报上了旧部/);
 s.facts.withdrawalAccepted=true;requestStory(s,'fu',['tell_in_person']);
 assert.ok(!has(s,'fu_told'));
 s.fronts.fu.status='safe';settle(s);assert.ok(has(s,'fu_told'));
 assert.match(endingMarkup(s),/等我回过头，他们都在了/);
});

test('马良的眼见、撤令送达、各批撤离分别留在原局；条件后续不会自动派兵',()=>{
 const s=fresh({seed:11});settle(s);settle(s);
 const address={unit:'auto',target:'auto'};
 const items=resolveCampaignOrders('派100人跟随驿卒找马良，若他们能自己走，大队留给程畿',address,s.units,true);
 assert.equal(items.length,1);assert.equal(items[0].action,'scout');assert.equal(items[0].target,'ma');
 requestStory(s,'ma',['ask_last_seen','find_party']);orders(s,items);
 assert.ok(!has(s,'ma_scout'));settle(s);assert.ok(has(s,'ma_scout'));
 assert.ok(s.fronts.ma.notified);assert.match(endingMarkup(s),/撤令已送到/);
 for(const st of s.fronts.ma.stages)if(st.status==='holding')assert.ok(!has(s,'ma_safe_'+st.id));
 assert.equal(Object.values(s.units).some(u=>u.target==='cheng'),false);
});

test('语义解释接受同义提议和组合，以本轮原话作证，仅本路已支持的事可落实',()=>{
 const s=fresh(),text='可有见过他的驿使？顺路问明随行人的去向，回来再告诉我。';
 assert.deepEqual(readRequests(s,'ma',text,{storyIntents:[
  {kind:'ask_last_seen',quote:'见过他的驿使'},{kind:'bring_back_news',quote:'回来再告诉我'},
  {kind:'bear_witness',quote:'回来再告诉我'},{kind:'escort_party',quote:'编造的字'}]}),['ask_last_seen','bring_back_news']);
 const old=fresh({rules:'eight-v3'});assert.deepEqual(readRequests(old,'ma',text),[]);
 assert.deepEqual(readRequests(s,'camp','不要替张南向冯习报平安。'),[]);
});

test('登记旧部名姓要等当面核对、回营；有条件的代报不会抢在收兵前',()=>{
 const s=fresh();
 const text='将军，若你最后没能回营，就托接你的人，把弟兄们留在后阵死守的事带回来。先把知道的姓名记下。';
 const kinds=readRequests(s,'fu',text,{storyIntents:[]});assert.ok(kinds.includes('bear_witness'));assert.ok(kinds.includes('remember_names'));
 requestStory(s,'fu',kinds,text);assert.ok(s.fieldStory.requests.bear_witness.ifMissing);
 orders(s,[makeOrder('fu','verify')]);settle(s);assert.ok(has(s,'roll_heard'));assert.ok(!has(s,'roll_returned'));
 settle(s);assert.ok(has(s,'roll_returned'));assert.ok(!has(s,'fu_reported'));
 while(!s.ended)settle(s);assert.ok(has(s,'fu_reported'));assert.match(endingMarkup(s),/名册上仍空着/);
});
test('对两边见闻不能误记成张南报平安，明确指定捎信的队伍才领走口信',()=>{
 const s=partialOldCamp();
 const text='问问进营的那批人，他们同后队分开时亲眼看到了谁？让下次回旧营的人把两头说的事对一对。';
 const kinds=readRequests(s,'camp',text,{storyIntents:[{kind:'front_word',quote:'让下次回旧营的人把两头说的事对一对。'}]});
 assert.ok(!kinds.includes('front_word'));
 orders(s,[makeOrder('camp','rescue'),{...makeOrder('camp','rescue'),errand:'front_word'}]);settle(s);
 assert.equal(s.fieldStory.requests.front_word.carrier,'3');
});

test('旧版三路试玩记录可按当时的应允和真实归营时间重建，普通应允不能冒充亲述',async()=>{
 const {publicSession}=await import('../campaign-engine.mjs');
 const s=fresh();s.round=6;s.fronts.fu.status='home';Object.assign(s.fronts.fu.stages[0],{status:'home',homeRound:3});
 s.messages.push({id:'q',kind:'question',front:'fu',round:1});
 s.turns.push({playerId:'q',player:'回去把他们死守的事告诉陛下，好吗？',reply:'好，我回去见陛下，亲口告诉他。',outcomeId:'ACCEPT_CONTINUED_SERVICE'});
 const snap=publicSession(s);
 assert.deepEqual(snap.fieldStory.notes.map(n=>[n.key,n.round]),[['tell_in_person',2],['fu_told',3]]);
 assert.deepEqual(s.fieldStory.notes,[]);assert.match(endingMarkup(snap),/亲口讲了旧部/);
 s.turns[0].outcomeId='NEEDS_DETAIL';assert.deepEqual(publicSession(s).fieldStory.notes,[]);
 s.turns[0].player='先随接应队撤出，日后再祭他们。';
 assert.deepEqual(publicSession(s).fieldStory.notes.map(n=>n.key),['commemorate']);assert.match(endingMarkup(publicSession(s)),/等有了机会/);
});

test('能辨认的位置由现场的人留记号，回营才报明地点，已经撤离的阵地不补写',()=>{
 const s=fresh();
 const words='接应的人到了，请核对阵亡弟兄的姓名，能辨认的做下标记。别让这一仗只剩吴军的喊话。';
 const intents=readRequests(s,'fu',words);assert.ok(intents.includes('remember_names')&&intents.includes('mark_place'));
 requestStory(s,'fu',intents,words);settle(s);assert.ok(!has(s,'fu_mark_returned'));
 orders(s,[makeOrder('fu','verify')]);settle(s);assert.ok(!has(s,'fu_mark_returned'));
 settle(s);assert.ok(has(s,'fu_mark_returned'));
 const book=endingMarkup(s);assert.equal(book.split('傅肜最后坚守的阵地留了记号').length-1,1);
 assert.match(book,/接应将士报明了记号的位置/);
 const late=fresh();late.fronts.fu.status='home';
 assert.match(requestStory(late,'fu',['mark_place'])[0],/已经离开/);assert.equal(late.fieldStory.notes.length,0);
 assert.match(requestStory(late,'fu',['tell_in_person'])[0],/军侯听他/);assert.ok(has(late,'fu_told'));
 assert.deepEqual(readRequests(s,'camp','不要替张南报平安。',{storyIntents:[{kind:'front_word',quote:'替张南报平安'}]}),[]);
});

test('旧营提前托付按两队真实到营先后兑现，直接问话仍须见到张南',()=>{
 const words='两队谁先到营谁先点清自己带回来的人。张南回来后若冯习还在旧营，请人捎个平安。';
 const s=fresh(),kinds=readRequests(s,'camp',words);
 assert.ok(kinds.includes('camp_roll')&&kinds.includes('front_word'));
 requestStory(s,'camp',kinds,words);
 orders(s,[makeOrder('camp')]);settle(s);
 assert.ok(!has(s,'front_word_received'));assert.ok(!has(s,'camp_roll_front'));
 Object.assign(s.fronts.camp.stages[0],{status:'safe',safeRound:s.round});settle(s);assert.ok(has(s,'camp_roll_front'));
 assert.doesNotMatch(endingMarkup(s),/担架上那人自己应了一声/);
 Object.assign(s.fronts.camp.stages[1],{status:'safe',safeRound:s.round});settle(s);
 assert.ok(has(s,'camp_roll_both'));assert.ok(has(s,'front_word_reunion'));
 assert.match(endingMarkup(s),/担架上那人自己应了一声/);
 assert.doesNotMatch(endingMarkup(s),/尚无送到冯习/);
 const together=fresh();requestStory(together,'camp',['camp_roll'],words);
 for(const st of together.fronts.camp.stages)Object.assign(st,{status:'safe',safeRound:together.round});
 settle(together);assert.ok(has(together,'camp_roll_both'));assert.ok(!has(together,'camp_roll_front'));
 const never=fresh();requestStory(never,'camp',['camp_roll'],words);while(!never.ended)settle(never);
 assert.ok(has(never,'camp_roll_wait'));assert.ok(!has(never,'camp_roll_both'));
});

test('点过人再对册不能获得军阵交接收益；同一句真的安排护送和掩护时保留原收益',()=>{
 const s=fresh(),words='两队谁先到营谁先点清人，等另一队回来再核对。';
 const classify=text=>validateRouteClassification({outcome:'ARRANGE_RELAY',checks:{waitForVerifiedSearch:false,rearEscort:true,keepCover:true},quotes:[{messageId:'current',text}],storyIntents:[{kind:'camp_roll',quote:'点清人'}]},s,'camp',text,[]);
 assert.equal(classify(words).outcome,'DIALOGUE_ONLY');
 assert.equal(classify(words+'后队另派人护送，营口有人接替断后。').outcome,'ARRANGE_RELAY');
 assert.deepEqual(readRequests(s,'camp',words),['camp_roll']);
});

test('马良探路须实际回营才有分批回信，后续护送须另行下令',()=>{
 const s=fresh({seed:11});settle(s);settle(s);orders(s,[makeOrder('ma')]);settle(s);
 assert.ok(has(s,'ma_scout'));assert.ok(!has(s,'ma_scout_return'));
 settle(s);const letter=s.fieldStory.notes.find(n=>n.key==='ma_scout_return');
 assert.match(letter.text,/马良.*随行联络人员/);assert.equal(letter.round,4);
 assert.ok(!has(s,'ma_followup'));
 if(s.fronts.ma.status==='holding'){orders(s,[makeOrder('ma','rescue')]);settle(s);assert.ok(has(s,'ma_followup'));}
});
test('火把联络不能写成点名，须营口真实到位才有联络回报；马良本人回报不另找见证人',()=>{
 const s=fresh(),signal='张南先领能走的人出营，冯习照看伤兵，我另派人守住营口，你们约好火把信号分批撤。';
 const intents=readRequests(s,'camp',signal,{storyIntents:[{kind:'camp_roll',quote:signal}]});
 assert.deepEqual(intents,['camp_signal']);requestStory(s,'camp',intents,signal);
 orders(s,[{...makeOrder('camp','rescue'),men:600},{...makeOrder('camp','relieve'),men:400}]);
 settle(s);assert.ok(!has(s,'camp_signal_met'));settle(s);
 assert.ok(has(s,'camp_signal_met'));assert.ok(!has(s,'camp_roll'));
 s.fronts.ma.located=true;
 const text='撤军的消息已经由接应的人送到，随员请跟着认路的驿卒走，能确认的军情带回营中再说，不必为了找齐消息继续滞留。请你带着联络人员一起撤回来。';
 const personal=readRequests(s,'ma',text,{storyIntents:[{kind:'bring_back_news',quote:'能确认的军情带回营中再说'}]});
 assert.deepEqual(personal,['ma_self_report']);requestStory(s,'ma',personal,text);settle(s);
 assert.ok(!has(s,'ma_news'));assert.ok(!has(s,'ma_self_report_home'));
 Object.assign(s.fronts.ma.stages[0],{status:'safe',safeRound:s.round});settle(s);assert.ok(has(s,'ma_self_report_home'));
 assert.match(endingMarkup(s),/留个人在那里接信/);
});
test('岔路留人要等前队真正离营，后队也实际撤出后才有会合；归营在前的后队不能倒写',()=>{
 const words='前队到了岔路留个人引后队，等伤兵出来再一起走。';
 const s=fresh({seed:11});assert.ok(readRequests(s,'camp',words).includes('camp_guide'));
 requestStory(s,'camp',['camp_guide'],words);settle(s);assert.ok(!has(s,'camp_guide_posted'));
 const f=s.fronts.camp.stages;Object.assign(f[0],{status:'safe',safeRound:s.round+1});settle(s);
 assert.ok(has(s,'camp_guide_posted'));assert.ok(!has(s,'camp_guide_met'));
 Object.assign(f[1],{status:'safe',safeRound:s.round+1});settle(s);assert.ok(has(s,'camp_guide_met'));
 const late=fresh();late.fronts.camp.stages[1].status='home';
 assert.match(requestStory(late,'camp',['camp_guide'],words)[0],/赶不上/);assert.ok(!has(late,'camp_guide_met'));
});
