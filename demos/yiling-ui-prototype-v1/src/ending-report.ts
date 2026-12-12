import type {Session, RouteStage} from './campaign-client.js';
import {batchName,type Front} from './campaign-intent.js';

// Stories are authored; outcomes come only from the saved campaign.
export const ENDING_STORIES: Record<Front, {name:string; title:string; image:string; caption:string; before:string; saved:string; waiting:string; partial?:Record<string,string>}> = {
 sha:{name:'沙摩柯',title:'火夜寻人',image:'shamoke',caption:'沙摩柯',
  before:'沙摩柯带着族人随刘备东征。陆逊火攻蜀营，各营的兵马争相撤退，沙摩柯也和部众失散了。他在营口认出了一个蜀军小卒，又听说有人逃进了山谷。沙摩柯不知道谷里有没有自己的族人，便独自骑马去找。',
  saved:'沙摩柯和谷里寻见的那批族人都走了出来。出了谷口，他又向众人打听，还有谁见过别的同伴。',
  waiting:'沙摩柯入谷寻人，最终战死于夷陵。随他出征的族人四散，这一路也无人撤出。',
  partial:{
   chief:'沙摩柯出了谷口。有人问他，同来的族人走到哪里了。他回头望了一眼山路，自己也说不准。收兵时，那些人仍未撤出。',
   clans:'谷中寻见的族人走了出来。沙摩柯没能跟上他们，在夷陵败军中战死。'
  }
 },
 camp:{name:'冯习 · 张南',title:'最后一队',image:'camp',caption:'旧营',
  before:'刘备东征，冯习统领各军，张南领前部。吴军火攻得手时，张南还在围攻夷陵城。冯习赶来报信，两人当即撤围，回救刘备。守城的孙桓从后面追了上来。退到旧营时，伤兵已经跟不上队伍，张南带前队寻路，冯习留下收拢伤兵。',
  saved:'张南的前队撤出了旧营，冯习带着后队也走了出来。先前走不动的伤兵，一路有人扶着、抬着，又跟上了自己的队伍。',
  waiting:'张南率前队突围，冯习带后队伤兵撤离，两队都没能走出旧营。冯习、张南一同死在乱军之中。',
  partial:{
   front:'张南带着前队撤出旧营。冯习留下收拢伤兵，没能带后队突围，死在乱军之中。',
   rear:'冯习带着后队的伤兵撤了出来。张南领前队在前面寻路，却在突围时战死，前队也没能撤出。'
  }
 },
 fu:{name:'傅肜',title:'后阵孤军',image:'furong',caption:'断后时的傅肜',
  before:'刘备被围在马鞍山，撤军时问谁肯断后。傅肜领命守住山口，让刘备先走。吴军追到后阵，跟傅肜留下的将士全部战死。吴将见只剩傅肜一人，便喊话说刘备已经遇害，叫他投降。傅肜当面骂了回去，仍在后阵抵抗。',
  saved:'傅肜从后阵撤了出来。路上有人问，断后的弟兄还有几个。他告诉来人，守山口的那一队，只剩他了。',
  waiting:'吴军再度围上来，傅肜始终不肯降，独自战死在后阵。马鞍山上领命留下的那一队人，到此全军覆没。'
 },
 ma:{name:'马良',title:'迟到的军令',image:'valley',caption:'联络山路',
  before:'刘备派侍中马良到武陵联络五溪各部。当地首领接受了蜀汉授予的官号，愿意跟随刘备。夷陵兵败时，马良和随员仍在外奔走。大军已经西撤，撤军的消息却还没有送到他们手里。',
  saved:'马良和随员一道踏上归路。路上，他们把见过的五溪首领逐一数了数。等见到刘备，这趟武陵之行可以当面回禀了。',
  waiting:'马良奉命出使五溪，各部首领都受了印号。夷陵兵败，马良遇害，随行的人也没能撤回来向刘备复命。',
  partial:{
   messenger:'马良踏上归路，随他奔走武陵的人却没能同行。回头说起这趟差事，他还得向陛下交代，哪些人仍在外面。',
   party:'随员从武陵撤了出来，五溪各部受印的经过，还有他们能回去禀报。马良在夷陵兵败时遇害，没能和他们一同回来。'
  }
 },
 cheng:{name:'程畿',title:'末船',image:'river',caption:'江上撤路',
  before:'夷陵兵败，程畿乘船沿江往上游撤退。有人劝他，吴军已经追来了，趁现在轻装离开，还来得及。程畿说，他从军以来，从没在敌人面前逃过，这次跟随陛下出征，更不能临危逃走。吴军追上了程畿的船，他亲自持戟迎战。交战中有吴船倾覆，随后大批吴军赶到，一同围攻程畿。',
  saved:'伤员都换过了船。方才站不起来的那人刚坐稳，船身一晃，他反手一把拉住了扶他的人。程畿的末船也甩开了追兵，跟着船队往上游去了。',
  waiting:'吴船从四面围上来，程畿持戟迎战，死在船上。末船没能冲出去，同行的伤员也没能转走。',
  partial:{
   wounded:'伤员都换过了船。有人腾出身边的空处，问程祭酒坐哪儿。程畿还在末船上，吴船越围越多，他最终战死在船上。',
   rear:'程畿和末船上的人甩开了追兵，得以继续西行。同行的伤员却还困在江上，靠他们自己，很难追上船队。'
  }
 },
 du:{name:'杜路 · 刘宁',title:'围中来信',image:'camp',caption:'被围营地',
  before:'吴军攻破蜀军连营，杜路、刘宁所部被围，和大军断了联系。两人想带部众突围，营中却有伤兵不能自己走，留下的粮食也快吃完了。一名士卒从围中逃出，向大营报信，说营外还有一条窄道可以通行。',
  saved:'刘宁回到帐口，才叫了一声，里头就有个伤卒应他：“我没睡。”两只鞋他早穿好了。杜路、刘宁带着部众穿过窄道，等最后一副担架出了包围，才叫大伙儿歇脚。',
  waiting:'报信的士卒走出了包围。帐里，伤卒把两只鞋摆在脚边，鞋尖朝着门，等刘宁来叫他。直到粮食将尽，杜路、刘宁也没能带部众突围，最终向吴军请降。'
 },
 wang:{name:'王甫',title:'退军之中',image:'valley',caption:'秭归方向',
  before:'王甫曾任荆州议曹从事，此次随刘备东征。夷陵兵败，他和同行的伤员随军往秭归撤退。各营退下来的兵马挤在一条路上，王甫的亲随被人群隔开，再回头时，已看不见王甫一行。此后大营也没有收到这一队人撤出的消息。',
  saved:'王甫和同行的伤员从乱军中撤了出来。路上他们按走得最慢的伤员的脚程往秭归走，谁落下几步，前头的人便停下来等一等。',
  waiting:'王甫随败军退往秭归，在那里遇害。与他同行的伤员也掉在了后面，没能随大军撤走。'
 },
 huang:{name:'黄权',title:'江北归路',image:'river',caption:'江北渡口',
  before:'东征前，黄权曾提醒刘备，蜀军顺流而下，进兵容易，一旦兵败，想逆水退回来就难了。他请命领兵先行，刘备却亲率大军走江南，命黄权统领江北诸军。南岸兵败后，吴军截断了黄权的归路。黄权派人过江求船，安排部众分批渡江，自己留在北岸，和最后一批将士一同掩护。',
  saved:'黄权和江北的两批将士都渡到了南岸。能靠船的地方窄，先上岸的下到浅水里，一条船一条船地接。人都上了岸，黄权才领着他们往西走。',
  waiting:'江北诸军没能渡江，归蜀的路也已断绝。黄权率部降魏。蜀中有司请收拿他的妻儿，刘备说，是自己负了黄权，仍照旧对待黄家。',
  partial:{
   first:'先渡江的将士照黄权的吩咐，守在南岸招呼来船。他们一直没等到黄权。归路断绝，黄权率留在江北的余部降魏，从此与先渡江的部下分属两国。',
   rear:'黄权和掩护渡口的将士过了江。到南岸点人，原先安排先渡的那一批却不在。黄权自己有了归路，部众仍分在两岸。'
  }
 }
};
const ORDER:Front[]=['sha','camp','fu','ma','cheng','du','wang','huang'];
const safe=(status:string)=>status==='safe'||status==='home';
const dead=(status:string)=>status==='dead'||status==='killed';
const esc=(v:string)=>v.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
export function endingModel(s:Session){
 const routes=ORDER.filter(id=>s.fronts[id]).map(id=>{
  const r=s.fronts[id],story=ENDING_STORIES[id];
  const stages:RouteStage[]=r.stages?.length?r.stages.map(st=>({...st,name:batchName(id,st,s.routeInfo?.sha?.searchVerified)})):[{id:'person',name:story.name,status:r.status}];
  const saved=stages.filter(x=>safe(x.status)),fallen=stages.filter(x=>dead(x.status)),waiting=stages.filter(x=>!safe(x.status)&&!dead(x.status));
  const notes=s.fieldStory?.notes.filter(n=>n.front===id)||[];
  const closing:Record<string,[string,string]>={
   front_word:['front_word_received','张南托带的平安口信，尚无送到冯习手里的回报。'],
   check_witnesses:['camp_accounts','前队的见闻尚待核对。'],
   tell_in_person:['fu_told','傅肜应下了亲口禀报的事，营里还在等他。'],
   bear_witness:['fu_reported','替旧部捎回的见证，营里还没收到。'],
   find_party:['ma_scout','约好的探路尚无回报。'],escort_party:['ma_rescue','约好的护送尚无到场回报。']
  };
  const place=notes.find(n=>n.key==='camp_guide')?.text.match(/岔路口|岔路|路口|会合处/)?.[0]||'路口';
  closing.camp_guide=['camp_guide_posted','张南应下了在'+place+'留人引路的事。营里还没有收到引路人的回信。'];
  const signal=notes.find(n=>n.key==='camp_signal')?.text.match(/火把|灯号|旗号|口令/)?.[0];
  closing.camp_signal=['camp_signal_met','两队谈过'+(signal?'用'+signal+'联络':'联络信号')+'。收兵时，营里还没收到两边对上信号的回报。'];
  closing.ma_self_report=['ma_self_report_home','军侯等马良回营亲口讲一路见闻。收兵时，还没有等到他本人。'];
  closing.remember_names=['roll_returned','营里还没收到核实过的旧部名姓。'];
  closing[id+'_mark']=[id+'_mark_returned','曾托接应的人在认得的地方留记号，营里还没有人回来报明地点。'];
  closing[id+'_news']=[id+'_news_received','所托的见闻，尚无人回营复报。'];
  const echoes=notes.filter(n=>!closing[n.key]&&!n.key.endsWith('_missed')&&
   !['commemorate','camp_roll','roll_heard'].includes(n.key)).map(n=>{
   if(n.key==='roll_returned')return n.text.includes('把向傅肜核对过')?'接应的人来到后阵，傅肜把还能认得的弟兄逐一说给他们听。':'回营后，傅肜坐在军侯跟前，一个一个地说起他认得的弟兄。';
   if(n.key.startsWith('ma_scout_return'))return '第'+n.round+'轮，'+n.text;
   return n.text;
  });
  if(notes.some(n=>n.key==='roll_heard')&&!notes.some(n=>n.key==='roll_returned'))echoes.push('后阵有人来问，傅肜说了他能认得的几个名字。');
  for(const n of notes){
   if(n.key==='front_word'&&notes.some(o=>o.key==='front_word_reunion'))continue;
   if(n.key==='bear_witness'&&notes.some(o=>o.key==='fu_person_returned'))continue;
   const entry=closing[n.key];if(!entry||notes.some(o=>o.key===entry[0]))continue;
   if(['find_party','escort_party'].includes(n.key)&&s.fronts.ma.localOrganization)continue;
   echoes.push(entry[1]);
  }
  return {id,story,stages,saved,fallen,waiting,echoes,complete:saved.length===stages.length};
 });
 return {routes,complete:routes.filter(r=>r.complete).length,total:routes.length,
  saved:routes.flatMap(r=>r.saved),waiting:routes.flatMap(r=>r.waiting),fallen:routes.flatMap(r=>r.fallen)};
}
function memorialAccount(s:Session){
 const keys=new Set(s.fieldStory?.notes.filter(n=>n.front==='fu').map(n=>n.key));
 const lines:string[]=[];
 if(keys.has('roll_returned'))lines.push('军侯收到了核过的旧部名姓。没能辨认的，名册上仍空着。');
 if(keys.has('fu_told'))lines.push('后阵那一仗，如今有了傅肜自己的见证。');
 if(keys.has('fu_reported'))lines.push('守在后阵的弟兄虽无一人归来，营里收到了接应将士替他们带回的口信。');
 if(keys.has('fu_mark_returned'))lines.push('后阵也留下了一个可辨认的地方。回来的接应将士报明了记号的位置。');
 if(keys.has('commemorate'))lines.push('营里还记着当时的约定：等有了机会，再祭一祭后阵的弟兄。');
 return lines.map(line=>`<p>${esc(line)}</p>`).join('');
}
function stageLine(st:RouteStage){return `<li><span>${esc(st.name)}</span><small class="${safe(st.status)?'is-safe':dead(st.status)?'is-dead':'is-waiting'}">${st.status==='home'?'已归营':st.status==='safe'?'脱险 · 归途中':dead(st.status)?'牺牲':st.status==='locked'?'未联络':'尚未脱险'}</small></li>`;}
type Route=ReturnType<typeof endingModel>['routes'][number];
const routeTag=(r:Route)=>r.complete?'已脱险':r.saved.length?'部分脱险':r.fallen.length?'有牺牲':'未脱险';
function resultCopy(r:Route){
 if(r.fallen.length)return `${r.fallen.map(x=>x.name).join('、')}已确认牺牲。`;
 if(r.complete)return r.story.saved;
 if(r.saved.length===1){
  const partial=r.story.partial?.[r.saved[0].id];
  if(partial)return partial;
 }
 if(r.saved.length)return `${r.saved.map(x=>x.name).join('、')}已脱险。${r.waiting.map(x=>x.name).join('、')}尚未撤出。`;
 return r.story.waiting;
}
function routePage(r:Route,index:number){
 return `<section id="ending-panel-${r.id}" class="ending-page" role="tabpanel" aria-labelledby="ending-tab-${r.id}" ${index?'hidden':''}>
 <div class="folio-scene"><img src="./art/ending/${r.story.image}.png" alt="${r.story.caption}"><div class="folio-intro"><strong>${r.story.name}</strong><h2>${r.story.title}</h2><p>${r.story.before}</p></div></div>
 <article class="ending-prose folio-result"><div><h3>收兵时的军报</h3>${r.echoes.map(text=>`<p class="field-account">${esc(text)}</p>`).join('')}<ul class="ending-stage-list">${r.stages.map(stageLine).join('')}</ul></div><div><h3>此役结局</h3><p>${esc(resultCopy(r))}</p></div></article></section>`;
}
export function endingMarkup(s:Session){
 const m=endingModel(s);
 return `<div class="ending-topbar"><div><span class="ending-chapter">肆</span><span>夷陵 · 战后军报</span></div><div class="ending-brief"><span>历时 <b>${s.round*2}</b> 时辰</span><span>脱险 <b>${m.complete}</b> / ${m.total} 路</span><button type="button" data-ending-close aria-label="关闭结局军报">合卷 <span aria-hidden="true">×</span></button></div></div>
 <div class="ending-book"><aside class="ending-roster"><div class="ending-book-title"><h1 id="ending-heading">归人录</h1><p>${m.complete===m.total?(m.total===8?'八路人马都已脱险。':'各路俱已脱险。'):m.saved.length?'已有将士脱险。还有些人，营里没等到他们撤出的消息。':'直到收兵，营里也没等到一路脱险的消息。'}</p></div><nav class="ending-tabs" role="tablist" aria-label="人物与祭告" aria-orientation="vertical">${m.routes.map((r,i)=>`<button type="button" role="tab" id="ending-tab-${r.id}" aria-controls="ending-panel-${r.id}" aria-selected="${i===0}" tabindex="${i===0?0:-1}" data-ending-select="${r.id}"><span>${r.story.name}</span><small class="${r.complete?'is-safe':'is-waiting'}">${routeTag(r)}</small></button>`).join('')}<button type="button" role="tab" id="ending-tab-memorial" aria-controls="ending-panel-memorial" aria-selected="false" tabindex="-1" data-ending-select="memorial" class="ending-memorial-tab"><span>记取牺牲</span></button></nav></aside>
 <div class="ending-pages">${m.routes.map(routePage).join('')}<section id="ending-panel-memorial" class="ending-page" role="tabpanel" aria-labelledby="ending-tab-memorial" hidden><figure class="ending-art art-memorial"><img src="./art/ending/camp.png" alt="军帐中的灯火"><figcaption>后阵 · 旧部</figcaption></figure><article class="ending-prose ending-memorial"><div class="ending-page-label"><span>夷陵 · 祭告</span></div><p class="ending-name">留在这一夜的人</p><h2>记取牺牲</h2>${s.fronts.fu?'<h3>傅肜旧部</h3><p>帐里点了灯，祭告夷陵这一夜的死者。后阵的消息传到营里时，随傅肜留下断后的弟兄已经全数战死。</p>':''}${m.fallen.length?`<ul class="ending-stage-list">${m.fallen.map(stageLine).join('')}</ul>`:''}${memorialAccount(s)}<h3>接应将士</h3><div class="ending-losses"><div><b>${s.dead}</b><span>阵亡</span></div><div><b>${s.wounded}</b><span>负伤</span></div></div><div class="ending-page-foot"><span>接应营录</span><span class="ending-seal" aria-hidden="true">祭</span></div></article></section>
 <div class="ending-pagination"><button type="button" data-ending-step="-1" aria-label="上一页">← 上一页</button><span data-ending-count>01 / ${String(m.total+1).padStart(2,'0')}</span><button type="button" data-ending-step="1" aria-label="下一页">下一页 →</button></div></div></div>`;
}
export function bindEnding(root:HTMLElement){
 const tabs=Array.from(root.querySelectorAll<HTMLButtonElement>('[data-ending-select]'));
 function select(index:number,focus=false){
  const current=Math.max(0,Math.min(tabs.length-1,index));
  tabs.forEach((tab,i)=>{
   const active=i===current;
   tab.setAttribute('aria-selected',String(active));
   tab.tabIndex=active?0:-1;
   const panel=root.querySelector<HTMLElement>('#'+tab.getAttribute('aria-controls'))!;
   panel.hidden=!active;
   if(active){
    panel.scrollTop=0;
    panel.querySelector<HTMLElement>('.ending-prose')!.scrollTop=0;
   }
  });
  root.querySelector('[data-ending-count]')!.textContent=`${String(current+1).padStart(2,'0')} / ${String(tabs.length).padStart(2,'0')}`;
  root.querySelector<HTMLButtonElement>('[data-ending-step="-1"]')!.disabled=current===0;
  root.querySelector<HTMLButtonElement>('[data-ending-step="1"]')!.disabled=current===tabs.length-1;
  if(focus)tabs[current].focus();
 }
 root.onclick=e=>{const target=(e.target as Element).closest<HTMLElement>('button');if(!target)return;if(target.hasAttribute('data-ending-select'))select(tabs.indexOf(target as HTMLButtonElement));if(target.dataset.endingStep)select(tabs.findIndex(t=>t.getAttribute('aria-selected')==='true')+Number(target.dataset.endingStep));if(target.hasAttribute('data-ending-close')&&root instanceof HTMLDialogElement)root.close();};
 root.onkeydown=e=>{if(!(e.target as Element).matches('[role="tab"]'))return;const index=tabs.indexOf(e.target as HTMLButtonElement);if(['ArrowUp','ArrowDown','Home','End'].includes(e.key)){e.preventDefault();select(e.key==='Home'?0:e.key==='End'?tabs.length-1:index+(e.key==='ArrowDown'?1:-1),true);}};
 select(0);
}
export function showEnding(s:Session){
 if(!s.ended)return;
 let dialog=document.getElementById('ending-report') as HTMLDialogElement|null;
 if(!dialog){dialog=document.createElement('dialog');dialog.id='ending-report';dialog.className='ending-report';dialog.setAttribute('aria-labelledby','ending-heading');document.body.append(dialog);}
 dialog.innerHTML=endingMarkup(s);bindEnding(dialog);if(!dialog.open)dialog.showModal();
 dialog.querySelector<HTMLButtonElement>('[data-ending-select]')!.focus({preventScroll:true});
}
