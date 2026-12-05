import {opening,rounds,spots,type Spot} from './story.ts';
import {clues as firstMemories} from './round-1.ts';
import {stock} from './round-3.ts';
import type {State} from './rules.ts';

export const people=[
 ['prints','贺丰','cook',600,'我这灶八个人，就这一口锅。走几个，留几个，叫哪头做饭？','留下的人还要开伙，我把这句话带到。','后营留下的人仍按灶领饭。','翻看分饭页'],
 ['porter','陈茂','water',400,'这个“同”字，隔着两行，进了帐谁还认得出是谁跟谁？','请你把同伴写在旁边，我照原帖呈。','陈茂愿和阿全同行，要等阿全交班。','对看两行画记'],
 ['sick','孟安','clerk',200,'里头那个好容易睡着，他的名字先空着，成么？','他睡着，就先空着。我只带醒着的人托的话。','孟安要等病人能动才陪他走。','查昨夜换值简'],
 ['mules','田骥','water',100,'你拿的是哪本，送货的还是问我们住哪儿的？','只问换宿。送完还想回来的，照旧回来。','田骥愿在山脚过夜，送货的人还可回山。','对照去回运单'],
 ['liang','梁禾','cook',1,'我跟锅走。他回来没见着锅，该上哪儿找饭？','缺口这只先盛上，放原处等他。','梁禾随灶走，仍给值夜的人留饭。','等下值的人来取碗'],
 ['aquan','阿全','water',1,'我在他名儿边上画过记。你这张又要我应什么？','先前应的是陪他走。这张请你另拿主意。','阿全愿扶陈茂，须等接班。','查看空白接班栏'],
 ['shi','石满','clerk',1,'我今晚不走。这张帖，我也能签么？','你只替想走的人求个方便。今晚还守药帐，我也会带到。','石满署名请议，今晚仍守药帐。','问另一半席的主人'],
 ['luo','罗午','water',1,'我送筐下去，送完还回来。这也算搬营？','一趟差事算一趟。你住哪儿，我另问。','罗午送筐后回山，送货不算移住。','对看交筐回条']
] as const;
export const rolls:Record<string,{covered:number;reason:string}>={
 prints:{covered:800,reason:'贺丰肯签，是想让愿走的人仍能搭原来的灶。'},
 porter:{covered:600,reason:'陈茂签这张帖，是怕脚伤的人被催着独自上路。'},
 sick:{covered:400,reason:'孟安肯签，是想给不能动的人留个选择。'},
 mules:{covered:200,reason:'田骥同意另问住处，免得把驮运的差事当作移营。'},
 liang:{covered:0,reason:'梁禾肯写自己的名字，还惦记下值的人回来有没有饭吃。'},
 aquan:{covered:0,reason:'阿全弄清这回是另请议，才肯给这张帖画记。'},
 shi:{covered:0,reason:'石满给愿走的人求个方便，自己要守药帐。'},
 luo:{covered:0,reason:'罗午愿替想留宿的人署名，他怕送货的也被算在里头。'}
};
export const attachments:Record<string,string>={
 prints:'我看过分饭页，先遣下山后，留下的两人照旧领了饭。',
 porter:'陈茂指给我看过，两人各有画记，其中一行改过时辰。',
 sick:'昨夜的换值简上，接替的人画到，上一班才走。',
 mules:'我对过运单，去、回各有一记。卸完货还有人回山。',
 liang:'我等到值夜的回来，他端的是梁禾留下的缺口碗，今晚仍当值。',
 aquan:'阿全把木牍摊给我看，末班接替的那一栏还空着。',
 shi:'病人自己说，今夜想睡原处，明早再想。',
 luo:'我见过交筐回条，罗午的铺盖还没卸。他今夜回山。'
};
export const councilSpots:Spot[]=[...spots.filter(p=>p.round!==1),...people.map(([id,speaker,zone])=>({id,speaker,zone,round:1,name:'问'+speaker,p:[0,1,0] as [number,number,number],lines:[]})),{id:'muster',round:2,zone:'clerk',speaker:'帐中军吏',name:'核对今晚可动的回单',p:[0,1,0],lines:['各帐逐名问过。今晚八百人答应走，接班也已交割。末两人结伴，须同批点。先遣另册。']},{id:'reserve',round:2,zone:'cook',speaker:'掌书记',name:'查后营接班回单',p:[0,1,0],lines:['这是后营另点的一千二百人。都亲口答应了，交班的人也到齐了。与前册逐名对过，没有重名。']},
 {id:'pair',round:2,zone:'water',speaker:'阿全',name:'核阿全的接班和同行回单',p:[0,1,0],lines:['换班的人到了，两根扁担都交清了。我问过老陈，他愿跟我一道走。这两行是我俩刚刚画的。']},
 {id:'blank-row',round:2,zone:'water',speaker:'点名军吏',name:'问册上空着的一行',p:[0,1,0],lines:[{speaker:'我',text:'这行怎么空着？'},'后头要是再来人，名字就接着写在这儿。']},
 {id:'morning-roll',round:2,zone:'water',speaker:'点名军吏',name:'约好明早对册',p:[0,1,0],lines:[]}
];
// Each entry stands for a distinct name on one of the two authored mountain returns.
const generalRoll=Array.from({length:2000},(_,i)=>({
 id:'营册-'+(i+1),batch:i<800?'muster':'reserve',group:i<200?'药帐':'各营',
 together:i===798||i===799?'末班两人':String(i),reported:i!==798&&i!==799
}));
const mountainRoll=[...generalRoll,...['陈茂','阿全'].map(id=>({id,batch:'pair',group:'前营',together:'陈茂阿全',reported:true}))];
export interface Council {signed:Record<string,'refused'|'signed'|'heard'|'checked'>; keys:string[][]; request?:number; prior:number; signedOrder:number;orderIds?:string[];orderId?:string;arrivalReceipt?:{orderId:string;ids:string[]};onlyMedical?:boolean; arrived:number; received:boolean; stage:'council'|'dispatch'|'receipt'; disputed?:boolean; corrected?:boolean;loss?:number[]; disputedId?:string;issues?:string[]; lostTrust?:boolean}
export const freshCouncil=():Council=>({signed:{},keys:[[],[],[]],prior:0,signedOrder:0,arrived:0,received:false,stage:'council'});
export type Camp=State&{c:Council};
export function options(s:Camp):Record<string,string>{
 const out:Record<string,string>={};
 if(s.index===0){
   for(const id of s.known){if(id===0||id===1)out['memory-'+id]=firstMemories[id].text;}
   out.judge=rounds[0].choices[0];out.doubt=rounds[0].choices[1];
 }else if(s.index===1){
   for(const [id,name,,n,,,condition] of people){
     const response=s.c.signed[id];if(!response)continue;
     if(response!=='refused')out['roll-'+id]=name+'托我呈'+(n===1?'他自己的署名':rolls[id].covered+'人中'+n+'人的署名')+'。';
     else out['refuse-'+id]=name+'没有交帖，他不肯让我替旁人定下行期。';
     if(response==='heard'||response==='checked'){out['terms-'+id]=condition;out['why-'+id]=rolls[id].reason;}
     if(response==='checked')out['check-'+id]=attachments[id];
   }
   if(people.some(([id])=>s.c.signed[id]&&s.c.signed[id]!=='refused'))out.scope='帖上只求愿走的人能结伴移住，何日动身还要等将军定。';
   out.blank='没答应的人，名字先空着。';
 }else{
   const a=stock(s.done);
   if(a.grain)out.grain='仓粮点过，留给后来的人有'+a.grain+'份。';
   if(a.water)out.water='井绳试过，水够五千人一天。';
   if(s.done.includes('beds'))out.beds='旧仓实点两千个干铺。';
   if(s.done.includes('shed'))out.shed='西棚已经垫干，另有三千铺。';
   if(s.done.includes('grain-for-lodging'))out.rent='脚户借了一千五百铺，只够今夜。';
   if(s.done.includes('muster'))out.muster='军吏逐名核过八百人，都愿意今晚走，末两人须同批。';
   if(s.done.includes('reserve'))out.reserve='后营另核一千二百人，已经交班，与前册无重名。';
   if(s.done.includes('pair'))out.pair='陈茂和阿全的回单在这里，已经交班，两人同批走。';
   out.medical='今晚只请药帐已点清的人。';
   out.all='今晚请各营按已核的名字点。';
   const lacking=Object.entries(a).filter(([,n])=>!n).map(([k])=>({grain:'粮',water:'水',beds:'干铺'})[k]).join('、');
   // Keep the words stable once spoken, even if the player later prepares more beds.
   out.capacity=lacking?'山下的'+lacking+'还没查齐，眼下不能叫人动身。':'粮水铺合起来，山脚现在最多能接'+Math.min(a.grain,a.water,a.beds)+'人。';
   out.plan='请按已报的粮、水、铺三样里最少的一样点人，缺一样就先等。';
   out.stay='留下的弟兄照旧在山上吃住，今夜别撤灶。';
   out.prior='先遣自带的口粮铺盖另算。';
   out.hold='今夜请缓拨。';
   out.morning='今晚先走点齐的，明早我带山脚实到册回来，核过未到的人再请将军另议。';
 }
 out.pass='这一处我还说不准。';return out;
}
export function points(s:Camp){
 const [a,b,c]=s.c.keys.map(r=>new Set(r));
 const rolls=people.filter(([id])=>b.has('roll-'+id));
 const term=people.some(([id])=>b.has('terms-'+id)||b.has('check-'+id));
 const reason=people.some(([id])=>b.has('refuse-'+id)||b.has('why-'+id));
 const bed=c.has('beds')||c.has('shed')||c.has('rent');
 const supply=Number(c.has('grain'))+Number(c.has('water'))+Number(bed);
 const trust=20+(s.choice===null?0:opening.options[s.choice].trust*5)+10*(+a.has('judge') + +a.has('doubt'))+10*(+reason + +term)+5*Number(b.has('blank'))+10*(+c.has('capacity') + +c.has('stay'))+5*Number(c.has('prior'))-(s.c.loss??[]).reduce((n,x)=>n+x,0)-(s.c.disputed?10:s.c.corrected?5:s.c.lostTrust?10:0);
 const reliability=15*Number(rolls.length>0)*(1+Number(b.has('scope')))+10*Number(term)+15*(supply+Number(supply===3&&c.has('plan')));
 return {trust:Math.max(0,Math.min(100,trust)),reliability,signatures:rolls.reduce((sum,p)=>sum+p[3],0)};
}
export function tierFor(trust:number,reliability:number){return trust>=70&&reliability>=75?5000:trust>=45&&reliability>=50?3000:1000;}
export function decision(s:Camp){
 const {trust,reliability}=points(s),k=new Set(s.c.keys[2]),a=stock(s.done);
 const tier=tierFor(trust,reliability);
 const beds=(k.has('beds')?2000:0)+(k.has('shed')?3000:0)+(k.has('rent')?1500:0);
 const missing=[!k.has('grain')?'粮':null,!k.has('water')?'水':null,!beds?'铺':null].filter(Boolean).join('、');
 const cap=!k.has('hold')&&!s.c.disputed&&(k.has('plan')||k.has('all')||k.has('medical')||s.c.request!==undefined)?Math.min(tier,k.has('grain')?a.grain:0,k.has('water')?a.water:0,beds,s.c.request??25000):0;
 const candidates=mountainRoll.filter(r=>k.has(r.batch)&&s.done.includes(r.batch)&&(!s.c.onlyMedical||r.group==='药帐'));
 const orderIds:string[]=[];
 for(let i=0;i<candidates.length;){
   const start=i++;while(i<candidates.length&&candidates[i].together===candidates[start].together)i++;
   if(i-start<=cap-orderIds.length)orderIds.push(...candidates.slice(start,i).map(r=>r.id));
 }
 const reason=s.c.disputed?'帐前报数还有矛盾，今晚暂缓。':k.has('hold')?'已请缓拨。':!k.has('plan')&&!k.has('all')&&!k.has('medical')&&s.c.request===undefined?'只报了见闻，还没请增拨。':missing?'缺可用于签令的回报：'+missing+'。':cap===0?'本次请拨零人。':!candidates.length?'山下能接人，山上尚无已呈的可动回单。':orderIds.length<cap?'只给已核且能同批的人签令。':'按所请人数及已报供给签令。';
 return {tier,cap,reason,order:orderIds.length,orderIds,carrier:trust>=70?'我持令':trust>=45?'与军吏复点后同去':'军吏持令，我随行',morning:k.has('morning')&&cap>0};
}
export function valleyReceipt(ids:readonly string[]){const ordered=new Set(ids);return mountainRoll.filter(r=>r.reported&&ordered.has(r.id)).map(r=>r.id);}
export function fileReceipt(s:Camp,receipt:{orderId:string;ids:string[]}){
 if(s.c.received||s.c.stage!=='receipt'||!s.c.orderId||receipt.orderId!==s.c.orderId)return false;
 const ordered=new Set(s.c.orderIds);
 const ids=[...new Set(receipt.ids)].filter(id=>ordered.has(id));
 s.c.arrivalReceipt={orderId:receipt.orderId,ids};
 s.c.arrived=ids.length;s.c.received=true;return true;
}
export function firstOrder(s:Camp){const t=points(s).trust;return t>=40?300:t>=30?200:100;}
export function recordDispute(s:Camp,change:{conflictId?:string;add:string[];remove:string[];correct:boolean}){
 const issues=new Set(s.c.issues??[]);
 if(change.conflictId){issues.add(change.conflictId);s.c.lostTrust=true;s.c.corrected=false;
   s.c.keys[s.index]=s.c.keys[s.index].filter(id=>id!==change.conflictId);
 }
 for(const id of change.remove)issues.delete(id);
 if(change.correct){for(const id of change.add)issues.delete(id);if(!issues.size)s.c.corrected=true;}
 s.c.issues=[...issues];s.c.disputed=!!issues.size;s.c.disputedId=s.c.issues.at(-1);
}
export function applyClaims(s:Camp,add:string[],remove:string[],requested?:number){
 const keys=new Set(s.c.keys[s.index]);
 for(const id of remove){keys.delete(id);if(id==='medical')delete s.c.onlyMedical;if(id==='request')delete s.c.request;}
 for(const id of add){if(id==='medical'||id==='all'){s.c.onlyMedical=id==='medical';keys.delete(id==='medical'?'all':'medical');keys.delete('hold');}if(id==='plan')keys.delete('hold');if(id==='hold'){keys.delete('plan');keys.delete('all');keys.delete('medical');delete s.c.onlyMedical;delete s.c.request;}keys.add(id);}
 if(requested!==undefined){s.c.request=requested;keys.add('request');keys.delete('hold');}
 s.c.keys[s.index]=[...keys];
}

