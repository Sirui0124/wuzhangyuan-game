import {clues,rounds,opening,petitions,stock,spots} from './story.ts';
import type {ReadingLine} from './story.ts';
export type Mode='ai'|'guided';
export interface Reading {speaker:string;lines:ReadingLine[];page:number;spot?:string;petitionChecked?:number}
export interface Turn {words:string;reply:string}
export interface Verdict {facts:number[];aim:boolean;care:boolean;overclaim?:boolean;requested?:number;numericIssues?:string[]}
export interface Result {round:number;turns:Turn[];trust:number;reliability:number;amount:number;arrived:number;reason?:string;evidence:number[]}
export interface State {
 phase:'field'|'talk'|'order'|'ending';area:string;done:string[];items:string[];known:number[];
 checkedPetitions?:number[];
 choice:number|null;choiceRead:boolean;index:number;history:Turn[];verdict:Verdict;results:Result[];draft:string;mode:Mode;reading:Reading|null;
}
export const limit=[4,5,4];
export const blank=():Verdict=>({facts:[],aim:false,care:false});
export const initial=():State=>({phase:'field',area:'overview',done:[],items:[],known:[],choice:null,choiceRead:false,index:0,history:[],verdict:blank(),results:[],draft:'',mode:'guided',reading:null});
export const originalGarrison=5000;
export const below=(s:State)=>originalGarrison+s.results.reduce((n,r)=>n+r.arrived,0);
export const visits=(s:State)=>s.known.filter(i=>i>=2&&i<=5).length;
export const supplies=(s:State)=>stock(s.done);
export const petitionCount=(facts:number[])=>petitions.filter(p=>facts.includes(p.clue)).reduce((n,p)=>n+p.people,0);
export function earned(s:State,v=s.verdict){
 if(s.index>=3)return {trust:0,reliability:0};
 const evidence=Math.min(2,v.facts.length);
 if(s.index===0)return {trust:(s.choice===null?0:opening.options[s.choice].trust)+evidence+3*Number(v.aim)+3*Number(v.care),reliability:0};
 const trust=evidence*2+3*Number(v.aim)+3*Number(v.care);
 const reliability=evidence*3+(evidence&&v.care?4:0);
 return {trust:Math.max(0,trust-(v.overclaim?3:0)),reliability:v.overclaim?0:reliability};
}
export function totals(s:State,v=s.verdict){
 const earnedNow=earned(s,v);return s.results.reduce((a,r)=>({trust:a.trust+r.trust,reliability:a.reliability+r.reliability}),earnedNow);
}
export function authorization(s:State,v=s.verdict){
 const {trust,reliability}=totals(s,v);
 return trust>=20&&reliability>=14?5000:trust>=12&&reliability>=8?3000:1000;
}
function reinforcementLimits(s:State,v:Verdict){
 const a=supplies(s);const caps=[
   {label:'上轮登记的自愿人数',n:s.results[1]?.amount??0},{label:'可供粮人数',n:a.grain},
   {label:'可供水人数',n:a.water},{label:'可住干铺人数',n:a.beds},{label:'马谡愿批的上限',n:authorization(s,v)}
 ];
 if(v.requested!==undefined)caps.push({label:'你本次请拨的人数',n:v.requested});
 return caps;
}
export function allowance(s:State,v=s.verdict){
 if(s.index===0){const t=earned(s,v).trust;return t>=8?300:t>=4?200:100;}
 if(v.overclaim||!v.aim||!v.facts.length)return 0;
 if(s.index===1)return visits(s)===4?petitionCount(v.facts):0;
 return Math.min(...reinforcementLimits(s,v).map(cap=>cap.n));
}
export const smallRequest=(n:number)=>`今夜我只请再拨${n}人。`;
export const openingAnswer='王将军的人能撑几天，我说不上来。小的没在路口守过，容我去问问挑水的弟兄。';
// A saved guided draft contains the words that were on its buttons when written.
const formerPhrases=new Map<string,string>([['子均能等几日，我没在那条路上守过，不敢乱报。让我去问问挑水的弟兄。',openingAnswer]]);
for(const clue of clues)if('oldText' in clue)formerPhrases.set(clue.oldText,clue.text);
for(const clue of clues)if('previousText' in clue)formerPhrases.set(clue.previousText,clue.text);
for(const r of rounds)if('oldChoices' in r)r.oldChoices.forEach((old,i)=>formerPhrases.set(old,r.choices[i]));
export function reportText(s:State,id:number,includeWest=s.done.includes('shed')){
 if(s.index!==2)return clues[id].text;
 const checked=s.checkedPetitions??[];
 if(id===6){
   const grain=s.done.includes('grain-for-lodging')?'我用粮换了脚户的棚，只借今夜。交割后还剩三千五百份口粮。':'仓吏当面交粮，给新来的人留了五千份。';
   const cook=checked.includes(2)?'贺丰他们可以按灶领。':'';
   const well='井也试了，够五千人喝一天。';
   return grain+cook+well+(checked.includes(5)?'田骥若牵骡子来，牲口的水还得另找。':'');
 }
 if(id===7){
   const west=includeWest?'西棚也垫干了，另有三千个铺。':'';
   const old=checked.includes(4)?'我跟管铺的说过，若点到孟安，让他和伤兵挨着铺。':'';
   const late=includeWest&&checked.includes(3)?'陈茂要是走得慢，到西棚再叫人领铺也来得及。':'';
   return '旧仓的席底我摸过了，两千个干铺。'+old+west+late;
 }
 return clues[id].text;
}
function phrases(words:string,s:State){
 const forms=new Map(formerPhrases);
 if(s.index===2)for(const id of [6,7]){
   forms.set(reportText(s,id),clues[id].text);
   forms.set(reportText(s,id,false),clues[id].text);
 }
 return words.trim().split(/\s+/).map(word=>forms.get(word)??word);
}
function readRequest(text:string){
 const m=/^今夜我只请再拨(0|[1-9]\d{0,4})人。$/.exec(text);
 return m&&Number(m[1])<=25000?Number(m[1]):undefined;
}
export function guided(s:State,words:string):Verdict{
 const r=rounds[s.index],allowed:string[]=[...s.known.map(i=>clues[i].text),...r.choices];
 if(s.index===0&&s.choice===0)allowed.push(openingAnswer);
 const fragments=phrases(words,s);
 if(!fragments.length||fragments.some(f=>!allowed.includes(f)&&(s.index!==2||readRequest(f)===undefined)))throw Error('引导对话可组合见闻与说法。要用自己的措辞，请切换到 AI 自由对话。');
 const v={...s.verdict,facts:[...s.verdict.facts]};
 for(const id of r.ids)if(s.known.includes(id)&&fragments.includes(clues[id].text)&&!v.facts.includes(id))v.facts.push(id);
 if(s.index===2)for(const f of fragments){
   if(f===r.choices[0])delete v.requested;
   const n=readRequest(f);if(n!==undefined){v.requested=n;v.aim=true;}
 }
 if(s.index===0&&fragments.includes(openingAnswer))v.care=true;
 v.aim ||= fragments.includes(r.choices[0]);v.care ||= fragments.includes(r.choices[1]);
 if(v.numericIssues?.length)verifyNumbers(s,words,v);
 return v;
}
const num=(n:number)=>n.toLocaleString('zh-CN');
function petitionNames(ids:number[]){
 return petitions.filter(p=>ids.includes(p.clue)).map(p=>p.name).join('、');
}
export function guidance(s:State,v:Verdict,words:string,modelStatement=''){
 const final=s.history.length+1>=limit[s.index];
 const fragments=phrases(words,s);
 const cited=v.facts.filter(id=>fragments.includes(clues[id].text)||!s.verdict.facts.includes(id));
 const aimNow=v.aim&&(!s.verdict.aim||fragments.includes(rounds[s.index].choices[0]));
 const careNow=v.care&&(!s.verdict.care||fragments.includes(rounds[s.index].choices[1])||fragments.includes(openingAnswer));
 const latest=words.split(/[。！；]/).filter(part=>part.trim()).at(-1)??words;
 const declined=/不想多嘴|还是算了|没什么要替.{0,6}说|没什么想说|不想(?:说|答|谈)|无话可说|不便(?:说|答)|不愿(?:多说|开口)|(?:您|将军)自己定夺/.test(latest);
 if(declined){
   const replies=['好。你不想说，我就不问了。',v.facts.length?'也好。你递来的帖我收着。':'那就先空着。','好，那就先说到这儿。'];
   return replies[s.index];
 }
 const corrected=s.verdict.overclaim&&!v.overclaim;
 const repeated=!corrected&&cited.length&&cited.every(id=>s.verdict.facts.includes(id))&&!aimNow&&!careNow;
 if(repeated&&!v.overclaim){
   const first=s.index===1?`${petitionNames(cited)}的名字，我记下了。`:s.index===0?'这桩旧事你方才说过了。':'这笔数我记下了。';
   const last=s.history.at(-1)?.reply??'';
   const again=last.startsWith(first);
   const ack=again?'好，这笔就照前头说的。':first;
   const follow=['那你自己呢，怎么看？','别帐还有人托你捎话么？','你想让多少人先走？'][s.index];
   return ack+(final||(s.index===1&&s.verdict.care)?'':again?'有别的话，你接着说。':follow);
 }
 let ack:string,follow:string;
 if(s.index===0){
   if(careNow)ack='没看清的地方，等走过了再说。';
   else if(aimNow)ack=fragments.includes(rounds[0].choices[0])?'照你这么看，挑水的人倒要先碰上张郃。':'你的意思我听明白了。';
   else if(cited.includes(1))ack='他还记着呢。我那天坐在马上，真没瞧见底下那几级。';
   else if(cited.includes(0))ack='原来是他告诉你的。那步棋我自己下错了，他倒替我着急。';
   else ack='';
   follow=!v.aim?'你在山下走过，自己怎么看？':!v.care?'你说的那一段，自己走过么？':'山脚的事，你还有什么想告诉我的？';
 }else if(s.index===1){
   const names=petitionNames(cited),all=petitionNames(v.facts);
   if(v.overclaim)ack=v.numericIssues?.length?`你报的数和${v.numericIssues.join('、')}的名帖对不上，我先搁着。`:'这份人数和帖上的画记对不上，我先搁着。';
   else if(names){
     // Reply to details actually spoken. A name alone does not reveal the full visit.
     const details=[
       [2,/同.{0,3}灶|一灶|[原旧]灶|同一锅|原来.{0,4}灶/, '贺丰那口锅还给他掌着。真要点人，就照灶帖一灶一灶叫。'],
       [3,/阿全|约好.{0,3}伴|扶他的人/, '陈茂他们既约好了伴，点名的时候就叫两个人一道应。'],
       [4,/睡|安铺|住在.{0,4}旁边/, '到山下安铺时，也把孟安和他照应的伤兵排在一处。他夜里好照看。'],
       [5,/看棚|空坡|骡子|接驮/, '田骥想留在山脚接驮子，我记下了。就按他帖上画的记算人。'],
     ] as const;
     const reported=details.filter(([id,detail])=>cited.includes(id)&&detail.test(words));
     ack=reported.length?reported.slice(0,2).map(([, ,line])=>line).join(''):`${names}的帖先放在我这儿。`;
     if(reported.length&&cited.length>reported.slice(0,2).length)ack+=`你递来的${names}这几份，我都收下了。`;
     if(reported.length)modelStatement='';
   }
   else if(!all)ack='';
   else if(careNow)ack='好，旁人的名字先空着。';
   else ack=`${all}的帖在我这儿。`;
   follow=v.overclaim?'你把那一行指给我看，究竟几个人？':!all?'这趟可有人托你带话？':
     v.facts.length<petitions.length?(cited.length?(s.history.length===0?'别处还有谁托你带话？':''):'还有哪一帐托你来？'):
     !v.aim?'这四张帖都在这儿了。山下的吃住还没准信，你要我眼下怎么答复他们？':'';
   if(!v.overclaim&&v.aim&&all&&/只替|只请|没托.{0,6}(?:话|捎)|只记/.test(words))
     follow='';
   if(final&&!v.overclaim&&v.aim&&all){
     const decision='这些名字先记下，人先别动。你去看看山下有多少粮、水和干铺，回来再议。';
     ack=cited.length?ack+decision:decision;
     modelStatement='';
   }
   if(corrected&&s.verdict.numericIssues?.includes('孟安')&&v.facts.includes(4)){
     ack='原来是八十人。孟安的帖留下。';
     modelStatement='';
   }
 }else{
   const a=supplies(s);
   if(v.overclaim)ack=v.numericIssues?.length?`${v.numericIssues.join('、')}这笔数目对不上，我不能照这个拨人。`:'你报的数对不上山脚的实数，我不能照这个拨人。';
   else if(v.requested!==undefined&&(v.requested!==s.verdict.requested||fragments.some(f=>readRequest(f)!==undefined)))ack=v.requested?`那就先议这${num(v.requested)}人。`:'也好，今夜先缓一缓。';
   else if(cited.includes(6))ack=words.includes('牲口的水还得另找')?'那就把井水留给人。驮队若下去，先让牵骡子的问清哪儿能饮牲口。':'先遣带去的口粮不用动，后来的人也有饭吃了。';
   else if(cited.includes(7))ack=words.includes('若点到孟安')?'孟安惦记的就是夜里那一声招呼。若点到他，让他跟他照应的人一道去认铺。':'旧仓那两千个干铺，我记下了。';
   else if(careNow)ack='好。山上今晚照旧开饭。';
   else if(aimNow)ack='好，我照你点过的粮、水和铺子斟酌。';
   else ack='';
   if(corrected&&s.verdict.numericIssues?.includes('旧仓')&&v.facts.includes(7)){
     ack='好，旧仓照两千铺记。';
     modelStatement='';
   }
   if(v.overclaim)follow='你再想想，哪一笔报错了？';
   else if(!a.grain)follow='新来的弟兄吃什么，仓里有信么？';
   else if(!a.water)follow='井试过么，桶提不提得上来？';
   else if(!a.beds)follow='他们今夜把铺盖往哪儿放？';
   else if(!v.facts.length)follow='说说你在山脚亲手办的事。';
   else if(v.facts.includes(6)&&!v.facts.includes(7)&&s.known.includes(7))follow='吃喝有了着落。夜里人到了，铺盖往哪儿摊？';
   else if(!v.aim)follow='那你请我拨多少人？';
   else if(!v.care)follow='留在山上的弟兄，今晚在哪儿吃饭？';
   else follow='还有什么事得趁人没走先说？';
 }
 const response=(modelStatement||ack||(final?'好，先说到这儿。':''))+(final?'':follow);
 if(!final&&s.history.at(-1)?.reply===response){
   return ['好。你慢慢想，我听着。',v.facts.length?'帖放这儿。还有口信么？':'没有帖子也无妨。可有人肯跟你说说缘故？','先前报给我的数，可有哪一处要改？'][s.index];
 }
 return response;
}
export function retainedRolls(s:State){
 const result=s.results.find(r=>r.round===1);
 return result?.amount?result.evidence??[]:[];
}
export function thirdOpening(s:State){
 const names=petitionNames(retainedRolls(s));
 if(names)return `${names}的帖还压在我案上。你去时我叫他们先等着。山脚的粮，可曾交到你手上？`;
 return s.results[1]?.amount?'先前记下的人还在山上等信。你这一趟，粮领到了么？':'上回没定下谁去。山脚你还是去看了，仓里怎么说？';
}
export function thirdCommand(s:State){
 const n=allowance(s);
 if(!n){
   if(s.verdict.overclaim)return '先别点人。你把报错的那笔数核清，再来见我。';
   if(!s.results[1]?.amount)return '山下的情形我知道了。手里没有愿走的名册，今晚各帐照旧开饭。';
   if(s.verdict.requested===0)return '就依你，今夜先缓一缓。回去跟候信的人说一声，别让他们抱着铺盖干等。';
   const a=supplies(s);
   if(!a.water)return '水还没个准信。让山上的人先吃饭，谁也别催他们收铺盖。';
   if(!a.grain)return '粮还没交到手，今晚先不点人。各帐照常开伙。';
   if(!a.beds)return '天黑到了，总得有地方睡。铺没点妥，今晚留在山上。';
   return '今夜先不下令。山上照旧开饭，等你把要请我办的事说准了再动。';
 }
 const lodging=s.history.some(turn=>turn.words.includes('让他和伤兵挨着铺'))&&retainedRolls(s).includes(4);
 const all=n===s.results[1].amount;
 const instruction=lodging?(all?'点药帐的时候，把伤兵和照应他的那个人挨着叫。两个人应齐了，一道去认铺。':'药帐若有人在这一拨，叫他和同行的人一道应名，别把人拆开。'):'点过名的带上铺盖。没点到的，留在山上吃饭。';
 const count=new Map([[5000,'五千'],[3500,'三千五百'],[3000,'三千'],[2000,'两千'],[1000,'一千']]).get(n)??String(n);
 return all?`传我的令，帖上的${count}人今晚下山。${instruction}`:`传我的令，照帖先点${count}人，今晚下山。${instruction}`;
}
export function orderDecision(s:State){
 const v=s.verdict,n=allowance(s);
 if(s.index===0){
   const reason=n===300?'马谡听进了你的进言，让三百人先走。':n===200?'马谡肯让两百人先下山试住，等你查清再议。':'马谡还要再听听营里的实情，眼下只准一百人先走。';
   return {title:`先遣试拨 ${num(n)} 人`,reason:reason+'先遣自带口粮和铺盖。',next:'等先遣报了平安，再去问各帐的人。'};
 }
 if(s.index===1){
   const names=petitionNames(v.facts);
   const reason=n?`本次呈报${names}的帖子，登记${num(n)}人愿意移驻。其余各帐的名字不添进来。`:v.overclaim?'你最后报的人数与帖子不符，这回没有记名。':!names?'你走过四处，回帐时还没说起谁托你捎话。':`你提到了${names}的帖子，还没有请马谡据此记名。`;
   return {title:`本次登记 ${num(n)} 人`,reason,next:'各帐仍在山上。你可以去山脚验粮、试井、点铺。'};
 }
 const caps=reinforcementLimits(s,v);
 const lowest=Math.min(...caps.map(cl=>cl.n));
 const tied=caps.filter(c=>c.n===lowest).map(c=>c.label).join('、');
 const why:string[]=[];
 if(v.overclaim)why.push('末次回报仍有虚报');
 if(!v.facts.length)why.push('没有报出可核实的山下见闻');
 if(!v.aim)why.push('还没有提出增拨或暂缓的请求');
 if(!why.length||lowest===0)why.push(`${tied}为 ${num(lowest)} 人`);
 return {title:`本次增拨 ${num(n)} 人`,reason:why.join('，')+'。',next:n?'等山脚点完名，就知道这批人到了多少。':'山上照旧开饭，先遣在山下过夜。'};
}
export function settle(s:State){
 if(s.phase!=='order')return;
 const amount=allowance(s),arrived=s.index===1?0:amount;
 s.results.push({round:s.index,turns:[...s.history],...earned(s),amount,arrived,reason:orderDecision(s).reason,evidence:[...s.verdict.facts]});
 s.index++;s.history=[];s.verdict=blank();s.draft='';s.area='overview';s.phase=s.index===3?'ending':'field';
}
export function replayLastRound(s:State){
 if(s.phase!=='ending'||s.results.length!==3)return;
 const fieldwork=spots.filter(spot=>spot.round===2);
 const tasks=new Set(fieldwork.map(spot=>spot.id));
 const deliveries=new Set(fieldwork.map(spot=>spot.give));
 s.done=s.done.filter(id=>!tasks.has(id));
 s.items=s.items.filter(item=>!deliveries.has(item));
 const finalClues:readonly number[]=rounds[2].ids;
 s.known=s.known.filter(id=>!finalClues.includes(id));
 s.checkedPetitions=[];
 s.results=s.results.slice(0,2);
 s.index=2;
 s.area='overview';
 s.phase='field';
 s.history=[];
 s.draft='';
 s.verdict=blank();
 s.reading=null;
}
export function ending(s:State){
 const n=s.results[2]?.arrived??0;
 if(!n)return ['先遣留宿','夜里，先遣在山脚歇下。山上的弟兄还睡在各自帐里。'];
 if(n>=5000)return ['山下添灶','入夜，两处棚里都点起了灯。伙夫敲了敲锅沿，刚放下铺盖的人听见了，循声来盛第一碗热饭。'];
 return ['先行的一批','天黑下来，晚到的弟兄也在灶边排上了队。山上还有一营灯火。'];
}

// Numeric checks cover explicit ledger statements. Questions, quotes being withdrawn,
// requests and subgroup counts have different meanings from an asserted roll total.
const numeral='[0-9零〇一二两三四五六七八九十百千万]+';
function readNumber(value:string){
 if(/^\d+$/.test(value))return Number(value);
 const digits='零一二三四五六七八九';
 let total=0,section=0,digit=0;
 for(const ch of value.replaceAll('两','二').replaceAll('〇','零')){
   if(digits.includes(ch)){digit=digits.indexOf(ch);continue;}
   if(ch==='万'){total+=(section+digit)*10000;section=0;digit=0;continue;}
   const unit=({十:10,百:100,千:1000} as Record<string,number>)[ch];
   if(!unit)return NaN;
   section+=(digit||1)*unit;digit=0;
 }
 return total+section+digit;
}
export function verifyNumbers(s:State,words:string,v:Verdict){
 if(s.index===0)return;
 const known=petitions.filter(p=>s.known.includes(p.clue));
 const old=new Set(s.verdict.numericIssues??[]),issues=new Set(old);
 const verified=new Set<number>();let corrected=false;
 const ledger=supplies(s);
 const stocks:Record<string,number>={'旧仓':s.done.includes('beds')?2000:0,'西棚':s.done.includes('shed')?3000:0,'脚户棚':s.done.includes('grain-for-lodging')?1500:0,'干铺':ledger.beds,'粮':ledger.grain,'水':ledger.water};
 const amountRx=new RegExp('('+numeral+')(?:个|张|名|份)?(?:干铺|铺位|铺|人|口粮|粮|床|伤兵)','g');
 const sentences=words.replace(/(\d)[,，](?=\d{3}(?:\D|$))/g,'$1').match(/[^。！!；;\n？?]+[？?]?/g)??[];
 for(const sentence of sentences){
   if(/[？?]/.test(sentence))continue;
   let subject='';
   for(let part of sentence.split(/[，,]/)){
     // Keep the owner of a retracted number for “孟安不是八百，是八十人”.
     const mentioned=known.filter(p=>part.includes(p.name));
     if(s.index===1&&mentioned.length===1)subject=mentioned[0].name;
     if(s.index===2){const place=part.match(/旧仓|西棚|脚户棚/);if(place)subject=place[0];}
     part=part.replace(/^.*?(?:说错了|报错了|作废|改口为|应当是|改为)[，、：:]?/,'');
     if(!part||/^(?:若|假如|如果|倘若)|(?:撤回|并非|不能算|不是|并没有|估摸|大概|兴许|说不准)/.test(part))continue;
     if(s.index===2){
       const request=part.match(new RegExp('(?:我只请|请(?:求)?(?:将军)?|我想请|我只想|今晚先)(?:今夜|今晚|这回|将军|先|只|再|增|额外|把|让|下|拨|派|接|药帐的|这|其中的|来|走)*('+numeral+')(?:个)?人?'));
       if(request){v.requested=readNumber(request[1]);v.aim=true;subject='';continue;}
       if(/收回.{0,12}请求|暂缓增派|先别增拨/.test(part)){v.requested=0;subject='';continue;}
     }
     if(/请将军|请先|只请|求将军|先带|先挑|还缺|还差|其余|剩下|只带|不够|至少|至多/.test(part)){subject='';continue;}
     if(s.index===1){
       const mentions=known.filter(p=>part.includes(p.name)||part.includes(['后营','前营','药帐','驮队'][p.clue-2]));
       if(mentions.length>1||/合计各|四册|两册|几册|合起来|加在一起/.test(part)){subject='';continue;}
       if(mentions.length)subject=mentions[0].name;
       if(!subject)continue;
       if(/(?:没|未|不)(?:有|曾|肯|愿意)?(?:签|按印|按了印|画记|画过|署名)|尚待(?:签|按印)/.test(part))continue;
       const p=known.find(x=>x.name===subject)!;
       const count=Array.from(part.matchAll(amountRx)).find(m=>!/(?:伤兵|照应|搭档|个能走|名能走)/.test(part.slice(m.index!,m.index!+m[0].length+5)));
       if(!count)continue;
       if(readNumber(count[1])===p.people){
         corrected=issues.delete(subject)||corrected;
         if(/帖|名册|按印|画记|署名|愿意下山/.test(sentence)&&!/(?:未|没|不)(?:曾|肯|愿|签|按印|画记|署名)/.test(sentence))verified.add(p.clue);
       }
       else {issues.add(subject);verified.delete(p.clue);}
     }else{
       const place=part.match(/旧仓|西棚|脚户棚/);
       if(place)subject=place[0];
       else if(/干铺|铺位/.test(part)){if(!['旧仓','西棚','脚户棚'].includes(subject))subject='干铺';}
       else if(/粮水|水粮/.test(part)){subject='粮水';}
       else if(/水|井/.test(part))subject='水';
       else if(/粮|口粮/.test(part))subject='粮';
       if(!subject)continue;
       const m=amountRx.exec(part);amountRx.lastIndex=0;if(!m)continue;
       const keys=subject==='粮水'?['粮','水']:[subject];
       for(const k of keys){
         if(readNumber(m[1])===stocks[k]){
           corrected=issues.delete(k)||corrected;
           if(k==='旧仓'&&s.known.includes(7)&&stocks[k]>0)verified.add(7);
         }
         else issues.add(k);
       }
     }
   }
 }
 v.numericIssues=[...issues];
 if(corrected&&!issues.size)v.overclaim=false;
 for(const id of verified)if(!v.facts.includes(id))v.facts.push(id);
 if(issues.size){
   v.overclaim=true;
   v.facts=v.facts.filter(id=>s.verdict.facts.includes(id)||verified.has(id)||(id===6?/粮/.test(words)&&/[水井]/.test(words):id===7?/旧仓/.test(words):known.some(p=>p.clue===id&&words.includes(p.name))));
   v.facts=v.facts.filter(id=>id<6?!issues.has(petitions.find(p=>p.clue===id)?.name??''):id===6?!issues.has('粮')&&!issues.has('水'):!['旧仓','西棚','脚户棚','干铺'].some(k=>issues.has(k)));
 }
}
