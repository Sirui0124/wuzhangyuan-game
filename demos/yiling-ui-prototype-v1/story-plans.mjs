/** Chapter-four testimony and errands. These records never enter the crisis or RNG inputs. */
const topics = {
 ma: ['ask_last_seen', 'find_party', 'escort_party','bring_back_news','ma_self_report'],
 camp: ['front_word', 'check_witnesses','bring_back_news','camp_roll','camp_signal','camp_guide'],
 fu: ['bear_witness', 'tell_in_person','bring_back_news','remember_names','commemorate'],
};
const fieldPlaces={ma:'驿卒带路找到马良的地方',camp:'接应队同旧营守军会合的地方',fu:'傅肜最后坚守的阵地'};
const maHomeReport='马良回营，亲自向军侯报了沿途的见闻。说到那处岔路，他又问了一句：“下回大营再迁，能不能留个人在那里接信？”';
const fuHomeReport='傅肜回到营里，亲口讲了旧部留在后阵的经过。军侯问谁先跟他留下。傅肜说：“我那时正面朝陛下。等我回过头，他们都在了。”';
for(const kinds of Object.values(topics))kinds.push('mark_place');

export const storyClassification = '若authority提供story，另给storyIntents数组，无托付时为[]，与outcome并列，每项{kind,quote}，quote逐字引用这次玩家自己的原文。根据意思理解新比喻、同义、托谁转述或先后安排，可以组合。只收实际请求、提出的可行办法或直接询问目击情况，假称已办、否定、单纯引用或远期假设不用。马良：ask_last_seen询问驿卒最后见闻，find_party小队找人送撤令核路、让本人自行撤，escort_party随驿卒实际护送。旧营：camp_roll约前后队谁先归营谁先点报自己带回来的人，双方都归营再核对，包括合册、清点或各报伤员的自由说法。此类明确提前交代可在尚未归营时约定。分批撤离、用火把等联络不等于点人，不要据此填camp_roll；约定信号填camp_signal。约好前队实际在岔路等候并带后队认路填camp_guide。请马良本人回来再报用ma_self_report，不能另托旁人。front_word托援队让冯习知道前队平安，check_witnesses向回来的张南或同行人核对分开时的见闻。傅肜：bear_witness托别人把旧部的事带回，tell_in_person请傅肜自己回去讲述，remember_names请求核对并记下阵亡旧部的姓名或当日见闻，commemorate相约祭奠旧部；日后的祭奠先记相约。不知道的名字和地点留白，不能把日后收殓当作已经安排。可表达条件，不能据此执行未来军令。三路通用bring_back_news：玩家要求实际到过现场的人查验、记录、回营复报人员处境，可以与其他安排合并。mark_place用于请到场者在确认的位置留下辨认记号，单纯询问先前是否留过记号不算新的要求。不得借此改变原有outcome或放宽说服条件。';
export const storyResponse = '若authority提供story，已经记下的回报与人物是否知情以story为准。可以回应托付，但以storyAnswer所列能做的部分、当前缺的条件作答。不要声称已经派人、送到、归营，或让身在不同地点的人提前知道。旧部未给具体人名、最后位置和是否收殓，不得补写土坡等地形、人数或保证日后寻回。';

export function storyContext(s, front) {
 if (!s.fieldStory || !topics[front]) return undefined;
 return s.fieldStory.notes.filter(n => n.front === front).map(n => n.text);
}

function proposesMemorial(text){
 return /(?:日后|来日|回营|回去|脱险|将来|以后|一起|同你|替你|为他们|给.*弟兄|想|请|咱们).{0,24}(?:祭(?:他们|奠|告|拜|祀)|致祭|设祭)/.test(text)
  && !/已经祭|祭过|不用祭|不要祭|不必祭/.test(text);
}
function asksPersonalAccount(text){
 return /(?:亲自|亲口|你自己|你回去|回去|回营|回来).{0,32}(?:说|报|告诉|禀|讲|陈明|陈述)/.test(text);
}
export function promisedTestimony(text,reply,outcome){
 return outcome==='ACCEPT_CONTINUED_SERVICE'&&asksPersonalAccount(text)
  && /(?:我|亲口|自己|回去|回营).{0,35}(?:讲|说|告诉|禀|回报|报明)/.test(reply);
}
function requestedClauses(text){
 return text.split(/[，。；！？,;!?]+/).filter(clause=>!/别(?:替|让|去|叫)|不要|不必|不用|已经(?:传到|带到|派过)|假装/.test(clause));
}
function asksForRoll(text){
 return /点清|点[一了]?遍|清点|点名|报数|对数|对[一过]?册|名册|名单|名簿|花名|核.{0,5}(?:名字|人数)|对[一对]*人数|登[记录]|点.{0,4}人头|各报.{0,7}(?:姓名|名姓|人数)|名字.{0,8}对一遍|报上.*人/.test(text);
}
function signalIn(text){
 const words=requestedClauses(text).join('，');
 if(!/约|商量|联络|相认|照应|看.{0,5}(?:信号|火把|旗)|为(?:号|记)/.test(words))return '';
 return words.match(/火把|灯号|旗号|口令/)?.[0]||'';
}
function guidingPlace(text){
 const words=requestedClauses(text).join('，');
 if(!/(?:留|派|等|候|接).{0,12}(?:人|后队)|(?:引|领|指|带).{0,6}(?:路|后队)/.test(words)||!/引|认路|指路|领路|带路|接后队/.test(words))return '';
 return words.match(/岔路口|岔路|路口|会合处/)?.[0]||'';
}
function maSpeaksForHimself(text){
 return /(?:请你|你们|你和|你带|带着联络人员|带着随员|跟着认路的驿卒).{0,21}(?:撤|归营|回来|回营|走)/.test(text)&&
  /(?:军情|消息|所见|经过|亲眼).{0,13}(?:带回|回营|亲口)|(?:回营|回来|撤回).{0,10}(?:再说|再讲|亲口|再报)/.test(text)&&
  !/(?:另派|托|交给|请|让)(?:去现场的人|接应的人|援队|传令兵|驿卒|来人).{0,22}(?:转告|回报|复报|带回|捎回)/.test(text);
}
export function localRequests(front, text) {
 if (!topics[front]) return [];
 // A later objection can concern a different action from the one just requested.
 text=requestedClauses(text).join('，');
 if(!text)return [];
 const intent = [];
 if (/(?:留(?:下|个)?|做(?:下|个)?|作(?:个)?|立(?:个)?|刻(?:个)?|画(?:个)?|设(?:个)?|插(?:个)?).{0,5}(?:标记|记号|路标|标识)|标出.{0,10}(?:去向|位置|阵地|会合处)/.test(text)) intent.push('mark_place');
 if (front === 'ma') {
  if (/上回|最后.*见|分开时|上次|当时.*一起/.test(text)) intent.push('ask_last_seen');
  if (/找人|送撤令|送达撤令|探路|查[清明].*归路|自己(?:走|撤)|自行撤|驿卒.*(?:探|找|寻|看看|认路)/.test(text)) intent.push('find_party');
  else if (/驿卒.*护送|随.*驿卒.*接回|护送.*马良/.test(text)) intent.push('escort_party');
 }
 if (front === 'camp') {
  if (asksForRoll(text)&&/先到|先回|进营|回来|回营|到营|抵营|前后|两队|各自|各带|各报/.test(text)) intent.push('camp_roll');
  if(signalIn(text))intent.push('camp_signal');
  if(guidingPlace(text))intent.push('camp_guide');
  if (/(?:捎|托|带|转|送|报|告诉|知会|传|告知).{0,24}(?:平安|前队.{0,5}(?:回|安|到))|(?:前队|张南).{0,14}(?:平安|已归).{0,12}(?:信|告|话)/.test(text)) intent.push('front_word');
  if (/(?:问问|问遍|问清|核对|打听|查问|盘问|清点|点名|找.*问).{0,30}(?:前队|回来|同行|见过|看见|伤[员兵])|(?:前队|张南).{0,28}(?:亲眼|最后见|看见了谁|分开时|问一问|核对)/.test(text)) intent.push('check_witnesses');
 }
 if (front === 'fu') {
  if(proposesMemorial(text))intent.push('commemorate');
  if (/旧部|死守|牺牲|死战|战死|弟兄|兄弟|袍泽|阵亡/.test(text)) {
   if (/名(?:字|姓|册)|姓名|花名|名录/.test(text)&&/留下|录|核对|记|写|收集|抄|查/.test(text)) intent.push('remember_names');
   if (/(?:我(?:们)?|接应(?:队|的人|将士)|援军|来人|来接|传令兵|信使|旁人|替你)[^，。；？]{0,18}(?:带回|转告|传回|上报|禀报|告诉|捎|讲述)|(?:托|让|叫|请)(?:人|接你的人|来接的人|他们|援兵|回营的人).{0,30}(?:带回|报|说|讲|转述)|代为|代报/.test(text)) intent.push('bear_witness');
   if (asksPersonalAccount(text)) intent.push('tell_in_person');
  }
 }
 if(/回来|回营|回头|带回|捎回|报回来|回报|复报|回禀/.test(text) &&
    /清点|查验|核对|亲眼|看清|见到|当面|点清|记下|弄清|伤员.*下落|查清.*下落/.test(text))intent.push('bring_back_news');
 return intent;
}

export function readRequests(s, front, text, classified) {
 if (!s.fieldStory || !topics[front]) return [];
 const local=localRequests(front,text);
 const semantic=(Array.isArray(classified?.storyIntents)?classified.storyIntents:[]).filter(item=>{
  if(!item||!topics[front].includes(item.kind)||typeof item.quote!=='string'||item.quote.trim().length<2||!text.includes(item.quote))return false;
  if(!requestedClauses(text).some(clause=>clause.includes(item.quote)||item.quote.includes(clause)&&clause.trim().length>=2))return false;
  if(item.kind==='camp_roll'&&!asksForRoll(requestedClauses(text).join('，')))return false;
  if(item.kind==='camp_guide'&&!guidingPlace(text))return false;
  if(item.kind==='camp_signal'&&!signalIn(text))return false;
  if(item.kind==='ma_self_report'&&(!s.fronts.ma.located||!maSpeaksForHimself(text)))return false;
  if(item.kind==='front_word'&&/核对|对一对|对一遍/.test(item.quote)&&!/平安|安好|报安|回来|归营/.test(item.quote))return false;
  return true;
 }).map(item=>item.kind);
 const intents=[...new Set([...local,...semantic])];
 if(front==='ma'&&s.fronts.ma.located&&maSpeaksForHimself(text))return [...new Set([...intents.filter(k=>k!=='bring_back_news'),'ma_self_report'])];
 if(front==='camp'&&intents.includes('camp_roll')&&!/去旧营|去现场|亲眼|派人查|带回.{0,6}见闻|回报.{0,6}所见|回来告诉我/.test(text))
  return intents.filter(kind=>kind!=='bring_back_news');
 return intents;
}

function note(s, front, key, text, round = s.round) {
 if (!s.fieldStory.notes.some(n => n.key === key)) s.fieldStory.notes.push({front,key,text,round});
}
const stage = (s,id) => s.fronts.camp.stages.find(st => st.id === id)?.status;

export function requestStory(s, front, intents, text='') {
 const answers=[];
 const book=s.fieldStory;
 if (!book) return answers;
 for (const kind of new Set(intents)) {
  if (!topics[front]?.includes(kind)) continue;
  const advance=/(?:若|要是|等|一旦|到时|谁先|先.*(?:回|到)|(?:回来|进营|回营|到营|归营|回到营里)(?:时|以后|就|再)|一到营|回来后|归营后|提前|到营后|回营后)/.test(text);
  if (['front_word','check_witnesses'].includes(kind)) {
   if (stage(s,'front')!=='home'&&!advance) { answers.push('张南和前队还没回营，眼下问不到他们。');continue; }
   if (kind==='front_word' && stage(s,'rear')!=='holding') { answers.push('冯习已经脱险，往旧营捎信的队伍会与他错过。');continue; }
  }
  if(kind==='camp_guide'&&(stage(s,'front')!=='holding'||stage(s,'rear')!=='holding')){answers.push('两队已有一队先撤了，这趟赶不上在分开前留人引路。');continue;}
  if(kind==='camp_signal'&&(stage(s,'front')!=='holding'||stage(s,'rear')!=='holding')){answers.push(stage(s,'front')!=='holding'&&stage(s,'rear')!=='holding'?'两队都已撤出旧营，这趟用不上营口的信号了。':'有一队已经撤出旧营了，这时候再约营口的信号，赶不上了。');continue;}
  if (kind==='tell_in_person' && !s.facts.withdrawalAccepted && s.fronts.fu.status!=='home') { answers.push('傅肜还没答应回去亲口讲这件事。');continue; }
  const key=kind==='bring_back_news'?front+'_news':kind==='mark_place'?front+'_mark':kind;
  if(kind==='mark_place'&&!book.requests[key]&&s.fronts[front].status!=='holding'){
   answers.push('人已经离开了原处，这一趟没法替你留下记号。');continue;
  }
  if(kind==='tell_in_person'&&s.fronts.fu.status==='home'&&!book.requests[key]?.done){
   const reply='傅肜已在营里，军侯听他亲口讲了旧部怎样守到最后。';
   book.requests[key]={round:s.round,done:true,reply};
   note(s,'fu','fu_told',fuHomeReport,s.round+1);answers.push(reply);continue;
  }
  if (book.requests[key]) { answers.push(book.requests[key].reply);continue; }
  let reply;
  switch (kind) {
   case 'ma_self_report':reply='这话交给马良自己。等他回营，再听他讲一路亲见的事。';break;
   case 'camp_guide':reply='张南记下了。前队出来时，他会留人在'+guidingPlace(text)+'认后队。';break;
   case 'camp_signal':reply='先把'+signalIn(text)+'联络的意思说定。营口接应、掩护的人到了，两队才有机会在撤出前对上信号。';break;
   case 'camp_roll':reply='两边各认自己带的人。谁先进营，军侯就先听谁报，等另一队回来再把两边对上。';break;
   case 'mark_place':reply='等接应的人和当地的人碰了面，才能在认得准的地方留记号。回营时再说记在了哪里。';break;
   case 'bring_back_news': reply='这件事托给去现场的人。等有人亲眼见过、回到营里，再把当时的情形报给你。';break;
   case 'commemorate':reply='营中记下了这份心意：等有了机会，祭一祭留在后阵的弟兄。';break;
   case 'remember_names':reply=s.fronts.fu.status==='home'?'傅肜已在营里，军侯可以当面听他核对旧部名姓；记不准的先空着。':'接应的人会向傅肜核对旧部的名姓，只记他能确认的。能不能回去收殓，还没有消息。';break;
   case 'ask_last_seen': reply='驿卒回忆，上回与马良分开时，随行的人还跟着他；后来的去向，他没亲眼看见。';break;
   case 'find_party': reply=s.fronts.ma.located?'撤令已经送达。马良和随员能否自己走出险处，要等各自的回报。':'驿卒愿意领路，正在营里等随行的人。探路的人可以带上撤令，护送的人也能跟他去。';break;
   case 'escort_party':reply=s.fronts.ma.located?'马良一行的位置已有确报，护送仍要等队伍实际到场。':'驿卒愿给护送队领路。营里还要点定随他出发的人。';break;
   case 'front_word':reply=stage(s,'front')==='home'?'张南托下一支从营里去旧营的队伍告诉冯习，前队已经平安到营。':'话先定下。等张南带前队进了营，若冯习还在旧营，就请下一趟去的人给他捎信。';break;
   case 'check_witnesses':reply=stage(s,'front')==='home'?'张南去问一同回来的前队，等他们把分开时的见闻对一遍。':'等前队进营，张南会问问同行的人，分开时各自看见了谁。';break;
   case 'bear_witness':reply='接应的人到了后阵，会替傅肜记下弟兄们死守的事，回到营里再报。';break;
   case 'tell_in_person':reply='傅肜答应了，若能回营，他会亲口讲弟兄们怎样守到最后。';break;
  }
  const req=book.requests[key]={round:s.round,reply};
  if(kind==='camp_guide')req.place=guidingPlace(text);
  if(kind==='camp_signal')req.signal=signalIn(text);
  if(kind==='bear_witness'&&/(?:只有|要是|万一|如果|若)[^，。；]{0,12}(?:回不来|不能回|没能回|未能回|回不了)/.test(text)&&!/即使|即便|哪怕|纵然/.test(text)){
   req.ifMissing=true;
   req.reply=reply='这话先托给去后阵的人。收兵时若还没有傅肜归营的消息，再请回来的将士代他禀报。';
  }
  note(s,front,key,reply,s.round+1);
  answers.push(reply);
 }
 return answers;
}

function fin(s,kind,front,key,text) {
 const req=s.fieldStory.requests[kind];
 req.reply=text;
 note(s,front,key,text);
}
export function storyDeparture(s,u,order) {
 if(order.target==='ma'&&order.action==='rescue'&&s.fieldStory?.notes.some(n=>n.key==='ma_scout_return')){
  note(s,'ma','ma_followup','探路队捎回消息以后，营里又下了一道护送马良一行的军令。');
 }
 if (!s.fieldStory || u.state!=='queued' || u.at!=='camp' || order.target!=='camp' || !['rescue','relieve','suppress','scout'].includes(order.action)) return;
 for (const kind of ['front_word','check_witnesses']) {
  const req=s.fieldStory.requests[kind];
  if (!req || (req.designated&&req.designated!==u.id) || req.done || req.carrier || stage(s,'front')!=='home'||(kind==='check_witnesses'&&!req.checked) || stage(s,'rear')!=='holding') continue;
  req.carrier=u.id;
 }
}
function takeAccount(s,u,requests=s.fieldStory.requests){
 const front=u.target;
 if(!fieldPlaces[front]||!u.at||['camp','cross'].includes(u.at)||s.fronts[front].status!=='holding')return;
 const mark=requests[front+'_mark'];
 if(mark&&!mark.carrier&&(front!=='ma'||s.fronts.ma.located))mark.carrier=u.id;
 const req=requests[front+'_news'];
 if(!req||req.done)return;
 req.accounts??={};
 if(req.accounts[u.id])return;
 const waiting=s.fronts[front].stages.filter(st=>st.status==='holding').map(st=>st.name);
 if(waiting.length)req.accounts[u.id]='见面时，'+waiting.join('、')+'还在等接应。';
}
export function storyArrival(s,u) {
 const b=s.fieldStory;
 if (!b) return;
 takeAccount(s,u);
 const roll=b.requests.remember_names;
 if(roll&&!roll.heard&&u.target==='fu'&&s.fronts.fu.status==='holding'){
  roll.heard=true;roll.carrier=u.id;
  fin(s,'remember_names','fu','roll_heard','来人当面请傅肜核对旧部的名姓。能确认的才记，余下的仍空着。');
 }
 const witness=b.requests.bear_witness;
 if(witness&&!witness.done&&(!witness.designated||witness.designated===u.id)&&u.target==='fu'&&s.fronts.fu.status==='holding'){
  witness.carriers??=[];if(!witness.carriers.includes(u.id))witness.carriers.push(u.id);
 }
 if (u.target==='ma' && ['scout','rescue'].includes(u.task)) {
  const text=u.task==='scout'?'驿卒带探路的人找到了马良一行，撤令已送到，回路也已核实。':'护送队跟着驿卒找到了马良一行，接应的人已经到场。';
  note(s,'ma','ma_'+u.task,text);
  const req=b.requests[u.task==='scout'?'find_party':'escort_party'];if(req)req.reply=text;
 }
 if(u.target==='camp' && stage(s,'rear')==='holding'){
  for(const kind of ['front_word','check_witnesses']){
   const req=b.requests[kind];
   if (!req || req.done || req.carrier!==u.id)continue;
   req.done=true;
   fin(s,kind,'camp',kind+'_received',kind==='front_word'?'来人把前队归营的消息带到了旧营，冯习这才得知张南平安。':'来人把前队的见闻带到旧营核对。分开时由冯习照看的那批伤兵，如今仍由后队接应。');
  }
 }
}
// Rebuild only evidenced narrative entries from this edition's saved conversation.
export function recoverFuRecord(s){
 const book=s.fieldStory;
 if(!book)return;
 const fu=s.fronts.fu.stages[0];
 for(const turn of s.turns||[]){
  if(turn.transitionCarry)continue;
  const spoken=s.messages.find(m=>m.id===turn.playerId&&m.kind==='question');
  if(!spoken||spoken.front!=='fu')continue;
  const round=spoken.round+1;
  if(proposesMemorial(turn.player)&&!book.requests.commemorate){
   const reply='营中记下了这份心意：等有了机会，祭一祭留在后阵的弟兄。';
   book.requests.commemorate={round:spoken.round,reply};
   note(s,'fu','commemorate',reply,round);
  }
  if(!book.requests.remember_names&&localRequests('fu',turn.player).includes('remember_names')&&/(?:我会|我来|替.*记|能辨认|我记|尽力核对)/.test(turn.reply)){
   const reply='傅肜应下了辨认旧部名姓的事，只记得准的。';
   book.requests.remember_names={round:spoken.round,reply};
   note(s,'fu','remember_names',reply,round);
  }
  const inCamp=Number.isInteger(fu.homeRound)&&fu.homeRound<=spoken.round;
  const agreedInCamp=inCamp&&asksPersonalAccount(turn.player)&&/(?:我愿|我会|我来|我自己|我亲口|愿意|亲口.{0,10}(?:陈|说|讲|报|告诉))/.test(turn.reply);
  if(!book.requests.tell_in_person&&(agreedInCamp||promisedTestimony(turn.player,turn.reply,turn.outcomeId))){
   const reply=inCamp?'傅肜已在营里，愿把自己亲见的事情讲给军侯听。':'傅肜答应了，回去以后，亲口禀明旧部怎样守到最后。';
   book.requests.tell_in_person={round:spoken.round,reply};
   note(s,'fu','tell_in_person',reply,round);
  }
 }
 const roll=book.requests.remember_names;
 if(roll&&!roll.done&&fu.status==='home'){
  roll.done=true;roll.reply='傅肜已亲自回营，军侯按他的见闻登记旧部名姓。未能确认的，名册上仍空着。';
  note(s,'fu','roll_returned',roll.reply,Math.max(roll.round+1,fu.homeRound??s.round));
 }
 const promise=book.requests.tell_in_person;
 if(promise&&!promise.done&&fu.status==='home'){
  promise.done=true;promise.reply=fuHomeReport;
  note(s,'fu','fu_told',promise.reply,Math.max(promise.round+1,fu.homeRound??s.round));
 }
}
// Earlier sessions kept both the classifier and the player's exact words. Repair only
// a demonstrably misattributed request; later distinct instructions keep their own record.
export function recoverRouteRequests(s){
 const book=s.fieldStory;
 if(!book||!s.routeTurns?.length)return;
 const original=(front,key,request)=>{
  if(!request)return;
  return s.routeTurns.find(t=>t.front===front&&t.classification?.storyIntents?.some(i=>i.kind===key)
   &&s.messages.some(m=>m.id===t.playerId&&m.round===request.round));
 };
 const roll=book.requests.camp_roll,wrongRoll=original('camp','camp_roll',roll);
 if(wrongRoll&&!s.routeTurns.some(t=>t.front==='camp'&&asksForRoll(requestedClauses(t.player).join('，')))){
  delete book.requests.camp_roll;
  book.notes=book.notes.filter(n=>!n.key.startsWith('camp_roll'));
  const signal=signalIn(wrongRoll.player);
  if(signal&&!book.requests.camp_signal){
   const reply='两队先前谈过用'+signal+'联络，尚待营口的回信。';
   book.requests.camp_signal={round:roll.round,signal,reply};
   note(s,'camp','camp_signal',reply,roll.round+1);
  }
 }
 if(!book.requests.camp_guide){
  const turn=s.routeTurns.find(t=>t.front==='camp'&&guidingPlace(t.player)&&t.replies?.some(r=>r.speaker==='张南'&&/我.{0,4}留个?人|我.{0,5}等后队/.test(r.text)));
  const spoken=turn&&s.messages.find(m=>m.id===turn.playerId);
  if(spoken){
   const place=guidingPlace(turn.player),reply='张南应下了在'+place+'留人给后队引路的托付。';
   book.requests.camp_guide={round:spoken.round,place,reply};
   note(s,'camp','camp_guide',reply,spoken.round+1);
  }
 }
 const news=book.requests.ma_news,wrongCarrier=original('ma','bring_back_news',news);
 if(wrongCarrier&&maSpeaksForHimself(wrongCarrier.player)&&!s.routeTurns.some(t=>t.front==='ma'&&!maSpeaksForHimself(t.player)&&
  (localRequests('ma',t.player).includes('bring_back_news')||t.classification?.storyIntents?.some(i=>i.kind==='bring_back_news')))){
  delete book.requests.ma_news;
  book.notes=book.notes.filter(n=>!['ma_news','ma_news_received'].includes(n.key));
  const reply='军侯等的是马良亲口回报一路见闻。';
  book.requests.ma_self_report??={round:news.round,reply};
  note(s,'ma','ma_self_report',reply,news.round+1);
  const ma=s.fronts.ma.stages[0];
  if(ma.status==='home'){
   book.requests.ma_self_report.done=true;
   note(s,'ma','ma_self_report_home',maHomeReport,Math.max(ma.homeRound??s.round,news.round+1));
  }
 }
}
export function storyRound(s,before) {
 const b=s.fieldStory;if (!b)return;
 recoverFuRecord(s);
 const r=b.requests;
 const personal=r.ma_self_report;
 if(personal&&!personal.done&&s.fronts.ma.stages[0].status==='home'){
  personal.done=true;fin(s,'ma_self_report','ma','ma_self_report_home',maHomeReport);
 }
 const signal=r.camp_signal,frontBatch=s.fronts.camp.stages[0];
 if(signal&&!signal.done&&before.fronts.camp.stages.every(st=>st.status==='holding')&&
  frontBatch.lastResolution?.round===s.round&&frontBatch.lastResolution.components.escort<0&&frontBatch.lastResolution.components.cover<0){
  signal.done=true;fin(s,'camp_signal','camp','camp_signal_met','营口接应和掩护的人都到了。张南和冯习两边认出了说好的'+signal.signal+'，知道对方已经接上。');
 }
 const guide=r.camp_guide,rearBatch=s.fronts.camp.stages[1];
 if(guide&&!guide.done){
  if(frontBatch.safeRound===s.round&&before.fronts.camp.stages[1].status==='holding'){
   guide.posted=true;
   fin(s,'camp_guide','camp','camp_guide_posted','前队撤出旧营，照先前的约定，在'+guide.place+'留下了给伤兵引路的人。');
  }
  if(guide.posted&&rearBatch.safeRound===s.round){
   guide.done=true;
   fin(s,'camp_guide','camp','camp_guide_met','后队的伤兵撤到'+guide.place+'，前队留下的人在那里接上了他们。');
  }
 }
 const rollCall=r.camp_roll;
 if(rollCall&&!rollCall.done){
  const frontHome=stage(s,'front')==='home',rearHome=stage(s,'rear')==='home';
  if(frontHome&&rearHome){
   rollCall.done=true;
   fin(s,'camp_roll','camp','camp_roll_both','点到一名伤兵，抬担架的替他应了声“到”。冯习叫军吏先别往下念。等了片刻，担架上那人自己应了一声。点完最后一人，张南和冯习把两队的名册对过了。');
  }else if(frontHome||rearHome){
   const key=frontHome?'camp_roll_front':'camp_roll_rear';
   const text=frontHome?'张南先到，在营里点过自己带回的人。后队那一栏给冯习留着。':'冯习先报了跟他回来的伤兵。前队那一栏留给张南，营里还没替他填。';
   fin(s,'camp_roll','camp',key,text);
  }else if(s.ended){
   fin(s,'camp_roll','camp','camp_roll_wait','收兵时，两队的名单都还没有交到军侯手里。');
  }
 }
 if(r.front_word&&!r.front_word.done&&stage(s,'front')==='home'&&stage(s,'rear')==='home'){
  r.front_word.done=true;
  fin(s,'front_word','camp','front_word_reunion','张南和冯习在营里见了面。前队平安的消息，张南自己说给了他。');
 }
 const scout=s.archive.find(u=>u.closedRound===s.round&&u.reason==='回营'&&u.target==='ma'&&u.task==='scout');
 if(scout){
  const batches=s.fronts.ma.stages.map(st=>st.name+(st.status==='home'?'已回到营中':st.status==='safe'?'已撤出，正在回营':'尚无脱险回报'));
  const key=b.notes.some(n=>n.key==='ma_scout_return')?'ma_scout_return_'+s.round:'ma_scout_return';
  note(s,'ma',key,'探路队回营复命，已把撤令送到马良手里。对过营里刚到的消息，'+batches.join('；')+'。');
 }
 for(const u of Object.values(before.units))if(u.state==='active')takeAccount(before,u,r);
 for(const front of ['ma','camp','fu']){
  const markKey=front+'_mark',mark=r[markKey];
  if(mark?.carrier&&!mark.done){
   const returned=s.archive.find(u=>u.id===mark.carrier&&u.reason==='回营'&&u.closedRound===s.round);
   if(returned){
    mark.done=true;
    fin(s,markKey,front,markKey+'_returned',(returned.name||'第'+returned.id+'队')+'回报，在'+fieldPlaces[front]+'留了记号。');
   }
  }
  const key=front+'_news',req=r[key];if(!req||req.done||!req.accounts)continue;
  const courier=s.archive.find(u=>u.closedRound===s.round&&u.reason==='回营'&&req.accounts[u.id]);
  if(courier){req.done=true;fin(s,key,front,key+'_received','回营的'+(courier.name||'第'+courier.id+'队')+'带回了当时的见闻：'+req.accounts[courier.id]);}
 }
 if(stage(s,'front')==='home' && stage(s,'rear')==='holding' && before.fronts.camp.stages.find(st=>st.id==='front')?.status!=='home'){
  note(s,'camp','camp_front_home','张南扶着前队的人进了营。问到冯习，他只知道分开时伤兵还在后队，后来怎样，营里还没等到回信。');
 }
 for(const kind of ['front_word','check_witnesses']){
  const req=r[kind]; if(!req?.carrier||req.done)continue;
  const courier=s.units[req.carrier];
  if(!courier||courier.target!=='camp'||courier.state!=='marching'||stage(s,'rear')!=='holding'){
   delete req.carrier;
   delete req.designated;
   fin(s,kind,'camp',kind+'_missed',stage(s,'rear')==='holding'?'这一趟没有把口信送到冯习手里，口信还留在接应营。':'冯习已经离开旧营，来人没能在原地与他碰面。');
  }
 }
 if(r.check_witnesses&&!r.check_witnesses.checked&&stage(s,'front')==='home'){
  r.check_witnesses.checked=true;
  fin(s,'check_witnesses','camp','camp_accounts','张南问过一同归营的人。分开时，他们亲眼看见冯习还在收拢伤兵。再往后的事，前队无人亲见。');
 }
 if(before.fronts.camp.planAccepted && before.fronts.camp.stages.some(st=>st.id==='front'&&st.status==='holding')
    && s.fronts.camp.stages.some(st=>st.id==='front'&&st.status==='safe') && s.fronts.camp.stages[0].lastResolution?.components.cover<0){
  note(s,'camp','camp_relay','张南带前队撤出时，营口已有接替掩护的人，先前约好的交接赶上了。');
 }
 for(const st of s.fronts.ma.stages){
  if(st.lastResolution?.outcome!=='safe'||st.safeRound!==s.round)continue;
  note(s,'ma','ma_safe_'+st.id,st.name+(st.lastResolution.mode==='autonomous'?'沿驿卒核实的归路自行撤出。':'随在场的护送队撤出。'));
 }
 const fu=s.fronts.fu;
 const roll=r.remember_names;
 if(roll&&!roll.done){
  const present=Object.values(before.units).find(u=>u.at==='rear'&&u.state==='active'&&u.target==='fu');
  if(!roll.heard&&present&&before.fronts.fu.status==='holding'){
   roll.heard=true;roll.carrier=present.id;
   fin(s,'remember_names','fu','roll_heard','后阵接应的人当面向傅肜核对旧部名姓，未能确认的仍空着。');
  }
  const returned=roll.heard&&s.archive.some(u=>u.id===roll.carrier&&u.closedRound===s.round&&u.reason==='回营');
  if(returned||fu.status==='home'){
   roll.done=true;
   fin(s,'remember_names','fu','roll_returned',returned?'接应的人回营，把向傅肜核对过的旧部名姓交给军侯。未能确认的，名册上仍空着。':'傅肜已亲自回营，军侯按他的见闻登记旧部名姓。未能确认的，名册上仍空着。');
  }
 }
 if(r.tell_in_person&&fu.status==='home'&&!r.tell_in_person.done){
  r.tell_in_person.done=true;
  fin(s,'tell_in_person','fu','fu_told',fuHomeReport);
 }
 if(r.bear_witness&&!r.bear_witness.done){
  const req=r.bear_witness;
  req.carriers??=[];
  for(const u of Object.values(before.units)){
   if((!req.designated||req.designated===u.id)&&before.fronts.fu.status==='holding'&&u.target==='fu'&&u.at==='rear'&&u.state==='active'&&!req.carriers.includes(u.id))req.carriers.push(u.id);
  }
  const arrived=s.archive.find(u=>u.closedRound===s.round&&u.reason==='回营'&&req.carriers.includes(u.id));
  if(arrived)req.returned=true;
  if(req.ifMissing&&fu.status==='home'){req.done=true;fin(s,'bear_witness','fu','fu_person_returned','傅肜已亲自回营，先前托人代报的口信没有用上。');}
  else if(req.returned&&(!req.ifMissing||s.ended)){req.done=true;fin(s,'bear_witness','fu','fu_reported','去过后阵的接应将士回营，替傅肜报上了旧部死守的经过。');}
 }
}
