import {renderCampPage,campPortrait,returnLink,showCast,e} from './camp-ui.ts';
import {attachments,freshCouncil,points,decision,valleyReceipt,fileReceipt,firstOrder,people,councilSpots,options,applyClaims,recordDispute,type Camp} from './council.ts';
import {classify,petitionAnswer} from './council-speech.ts';
import {zones,spots as legacySpots,clues,rounds,opening,orderLine,resourceEvidence,inspectionLines,roadChats,type Zone} from './story.ts';
import {initial,replayLastRound,below,earned,allowance,guidance,guided,ending,supplies,visits,settle,totals,authorization,limit,originalGarrison,orderDecision,thirdCommand,reportText,retainedRolls,openingAnswer,smallRequest} from './rules.ts';
import {assess,polish,question} from './ai.ts';
import {art,campaign,campPortraits,saveKey} from './runtime.ts';
import {bindDialogueScreenInput} from '../../GameStarter/web-demo/src/game/dialogue-screen-input.ts';
const root=document.querySelector<HTMLElement>('#game-root')!;
// An already-running local workbench can still have the previous static file table.
if(!campaign && location.hostname==='127.0.0.1'){
 root.addEventListener('error',event=>{
   const img=event.target;
   if(img instanceof HTMLImageElement && img.matches('.camp-actor img,.cast-view img') && new URL(img.src).origin===location.origin){
     img.src=new URL(img.getAttribute('src')!,'http://127.0.0.1:8812/jieting-camp/').href;
   }
 },true);
}
// The two-round entry loads this module only for an explicit v3 or v4 continuation.
const modern=new URLSearchParams(location.search).get('legacy')==='4';
const KEY=modern?saveKey.replace('v3','v4'):saveKey;
const spots=modern?councilSpots:legacySpots;
const fresh=():Camp=>({...initial(),c:freshCouncil()});
type CampView={station:string;yaw:number;pitch:number};
let s:Camp&{campView?:CampView}=fresh(),resumed=false;
try{const saved=JSON.parse(localStorage.getItem(KEY)||'null');if(saved&&saved.version===(modern?4:3)&&saved.state){s=saved.state;resumed=true;}}catch{}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify({version:modern?4:3,state:s}));}catch{}};
const num=(v:number)=>v.toLocaleString('zh-CN');
const btn=(act:string,label:string,cls='',attrs='')=>`<button data-act="${e(act)}" class="${cls}" ${attrs}>${e(label)}</button>`;
let message='',busy:AbortController|null=null,original:string|null=null,gl=true;
const stop=()=>{busy?.abort();busy=null;};
const commit=(syncField=true)=>{save();draw(syncField);};
const scene=(name:keyof typeof art)=>`<div class="scene-image" style="background-image:url('${art[name]}')"></div><div class="scene-shade"></div>`;
const portrait=()=>campPortrait(art.masu,'马谡','masu','masu');
const locationName=()=>zones[s.area as Zone]?.name||'山麓诸营';
function counts(){if(modern){const p=points(s);return `<div class="counts"><span>信任 ${p.trust} / 100</span><span>可靠度 ${p.reliability} / 100</span><span>先遣已到 ${s.c.prior} 人</span></div>`;}return `<div class="counts"><span>山下原驻 <b>${num(originalGarrison)}</b> 人</span><span>先遣已到 <b>${num(s.results[0]?.arrived??0)}</b> 人</span>${s.results[2]?`<span>后续到营 <b>${num(s.results[2].arrived)}</b> 人</span>`:''}<span>信任 <b>${totals(s).trust}</b> / 30</span>${s.index>0?`<span>可靠 <b>${totals(s).reliability}</b> / 20</span>`:''}</div>`;}
function header(place:string){return `<header class="camp-hud"><div class="place"><small>第二章　街亭</small><h1>${e(place)}</h1></div>${counts()}${returnLink()}</header>`;}
function notes(){return `<details><summary>见闻　${s.known.length} / ${clues.length}</summary><dl>${s.known.length?s.known.map(i=>`<dt>${clues[i].title}</dt><dd>${e(reportText(s,i))}</dd>`).join(''):'亲自走一处，听听经手的人怎么说。'}</dl></details>`;}
function briefReading(){return s.phase==="field" && !!s.reading && s.reading.lines.length<=2 && s.reading.lines.every(line=>(typeof line==="string"?line:line.text).length<=85);}
function reading(){
 const x=s.reading!,zone=zones[s.area as Zone];
 const line=x.lines[x.page];
 const {speaker,text}=typeof line==='string'?{speaker:x.speaker,text:line}:line;
 const counterpart=speaker==='我'?x.speaker:speaker;
 const face=campPortraits.get(counterpart);
 const castModel=face?'camp-'+face.split('/').pop()!.replace(/\.webp$/,''):'';
 if(briefReading()){
   const image=face ? campPortrait(face,counterpart,'aside-actor',castModel) : '';
   return `<main class="game-scene camp-aside" data-phase="dialogue">${image}<section class="dialogue-box dialogue-advance" tabindex="0"><span class="dialogue-speaker">${e(speaker)}</span><span class="dialogue-reading"><span class="dialogue-text">${e(text)}</span></span></section></main>`;
 }
 const actor=face?`<div class="portrait-stage camp-actor" data-composition="conversation">${campPortrait(face,counterpart,'character-art',castModel)}</div>`:'';
 return `<main class="game-scene" data-phase="dialogue">${scene(zone?.image||'cook')}${actor}${header(zone?.name||'营中')}<section class="dialogue-box dialogue-advance" tabindex="0"><span class="dialogue-speaker">${e(speaker)}</span><span class="dialogue-reading"><span class="dialogue-text">${e(text)}</span></span></section><p class="dialogue-key-hint">点击画面 · 空格</p></main>`;
}
const tasks=['去营务帐、灶棚和水站走走，问问跟过马谡的人。进帐时，你得选一句自己的开场白。','分别找到四名托话的人，听清他们为什么愿意下山，以及谁跟他们一起走。','替山下筹好第一日的粮、水和铺位。先问管事的人手里缺什么，再把物资送到用得上的地方。'];
const sealLabels=['先遣试拨','已确认自愿','本次可增派'];
function progress(){
 if(modern){const p=points(s);return s.index===1?`<p>四册经手人已答 ${people.slice(0,4).filter(([id])=>s.c.signed[id]).length} / 4　已呈署名 ${p.signatures} 人</p>`:s.index===2?`<p>已呈署名 ${p.signatures} 人　山脚实备　粮 ${supplies(s).grain} · 水 ${supplies(s).water} · 铺 ${supplies(s).beds}</p>`:'';}
 if(s.index===0)return '';
 if(s.index===1)return `<p>先遣已到 ${num(s.results[0].arrived)} 人　·　已访 ${visits(s)} / 4 处</p>`;
 const a=supplies(s);return `<p>先遣已到 ${num(s.results[0].arrived)} 人　·　自愿 ${num(s.results[1].amount)} 人</p><p>山下能接待的人数　粮 ${num(a.grain)} · 水 ${num(a.water)} · 干铺 ${num(a.beds)}</p><p>马谡按当前信任与可靠度愿增拨至多 ${num(authorization(s))} 人</p>`;
}
function fieldControls(){
 const overview=s.area==='overview';
 const entries=overview?Object.entries(zones).map(([id,z])=>btn('visit/'+id,z.name)):spots.filter(x=>x.zone===s.area&&x.round===s.index&&!s.done.includes(x.id)).map(x=>btn('visit/'+x.id,x.name));
 return `<header class="field-hud">
 <div class="field-place"><small>第二章　街亭</small><h1>${e(locationName())}</h1></div>
 <nav class="field-routes" aria-label="营中行止">${overview?'':btn('back','返回全营','camp-back')}${btn('talk',s.history.length||s.results.length?'回帐接着说':'入帐见马谡','camp-enter')}</nav>
 <nav class="field-tools" aria-label="驻营手册与章节">${btn('book','走访簿','','aria-haspopup="dialog" aria-controls="field-book"')}${btn('models','人物造型','','aria-haspopup="dialog"')}${returnLink()}</nav>
 </header>
 <dialog id="field-book" class="field-guide" aria-label="走访簿"><header><h2>第${'一二三'[s.index]}轮 · ${['营中走访','四人请愿','山下粮水'][s.index]}</h2><form method="dialog"><button autofocus aria-label="合上走访簿">合上</button></form></header><p>${tasks[s.index]}</p>
 ${counts()}
 ${progress()}${s.items.length?`<p><b>随身差物</b>　${s.items.map(e).join('、')}</p>`:''}
 ${modern&&s.index>0?'':notes()}<details id="nav" ${!gl?'open':''}><summary>${gl?'地点与调查点':'地点与调查点（平面导航）'}</summary><div class="options">${entries.join('')||'这一带已经走遍了。'}</div></details></dialog>
 ${message?`<p class="toast" role="status">${e(message)}</p>`:''}`;
}
function field(){
 return `<main class="field"><iframe src="./camp-map/index.html" title="街亭营地地图" id="map"></iframe><div class="field-controls">${fieldControls()}</div></main>`;
}
function firstMeeting(){
 const selected=s.choice===null?null:opening.options[s.choice];
 const who=selected?'马谡':opening.speaker;
 return `<main class="game-scene meeting" data-phase="${selected?'dialogue':'choice'}">${scene('tent')}${header('初见马谡')}${portrait()}
 <section class="dialogue-box ${selected?'dialogue-advance':'scout-choice'}" ${selected?'tabindex="0" data-act="begin"':''}>
 <span class="dialogue-speaker">${e(who)}</span><span class="dialogue-reading"><span class="dialogue-text speech">${e(selected?selected.reply:opening.text)}</span></span>
 ${selected?`<p role="status">马谡好感 ${selected.trust>0?'+':''}${selected.trust*(modern?5:1)}　·　当前信任 ${modern?points(s).trust:totals(s).trust}</p>`:opening.options.map((o,i)=>btn('choice/'+i,o.text)).join('')}</section>${selected?'<p class="dialogue-key-hint">点击画面 · 空格</p>':''}</main>`;
}
function councilQuestion(){
 if(s.index===0)return s.history.length?rounds[0].follow[Math.min(s.history.length-1,2)]:opening.options[s.choice??0].reply;
 const qs=s.index===1?['把你手里那张给我。谁肯让我看他的名字？','照你读给他们的，把帖头也读我一遍。','那他自己今晚怎么打算？','这事是他告诉你的，还是你在场？','山下住不住得开，我还在等信。你今天来，想替他们求什么？']:['仓里给新来的人留了多少粮？','山脚那口井，今天提得上水吗？','要是今晚就到，弟兄们能往哪里铺被褥？','你来请我拨几个人？眼下还缺东西，也照实讲。'];
 return qs[Math.min(s.history.length,qs.length-1)];
}
function talk(){
 if(s.index===0&&!s.choiceRead)return firstMeeting();
 const r=rounds[s.index],ai=s.mode==='ai',disabled=busy?'disabled':'',last=s.history.length===limit[s.index]-1;
 return `<main class="talk">${scene('tent')}${header('马谡帐前')}${portrait()}
 <section class="paper reply-paper"><div class="meta"><span>第${'一二三'[s.index]}次议事　·　余 ${limit[s.index]-s.history.length} 次发言</span>${btn('field','回营调查')}</div><h2>${r.title}</h2>${progress()}
 ${s.history.length?`<details><summary>本轮已说过的话 · ${s.history.length}</summary>${s.history.map(t=>`<p>我　${e(t.words)}</p><p>马谡　${e(t.reply)}</p>`).join('')}</details>`:''}
 <p class="speech"><b>马谡</b>　${e(modern?(s.history.at(-1)?.reply||councilQuestion()):question(s))}</p>
 <div class="meta"><label for="draft">我的回话</label><label><select id="mode" aria-label="对话方式"><option value="guided" ${ai?'':'selected'}>引导对话</option><option value="ai" ${ai?'selected':''}>AI 自由对话</option></select></label></div>
 <textarea id="draft" maxlength="800" placeholder="${ai?'引用见闻，写下你自己的判断……':'点选见闻与说法，可以分几次回答。'}">${e(s.draft)}</textarea>
 ${modern?`<div class="tokens">${Object.entries(options(s)).map(([id,line])=>btn('claim/'+id,line,'token')).join('')}</div>${s.index===2?`<label>只请 <input id="request-count" type="number" min="0" max="25000"> 人</label> ${btn('insert-count','写入回话')}`:''}`:` <div class="tokens">${s.known.map(i=>btn('cite/'+i,clues[i].title,'token')).join('')||'尚无见闻，可回营调查。'}</div>
 ${ai?'':`<div class="options">${s.index===0&&s.choice===0&&s.history.length===0?btn('opening-answer',openingAnswer):''}${r.choices.map((v,i)=>btn('opinion/'+i,v)).join('')}${s.index===2?`<label>这次只请 <input aria-label="请拨人数" type="number" id="request-count" min="0" max="25000" step="1"> 人</label> ${btn('insert-count','写入回话')}`:''}</div>`}
`}
 ${last?'<p>这是本轮最后一句，送出后马谡即作决定。现在仍可改稿或回营补查。</p>':''}
 <div class="reply-foot"><div class="status" role="status">${e(message)}</div><div class="actions">${ai?btn('polish','AI 润色','',disabled):''}${original!==null?btn('undo','还原原话'):''}${busy?btn('cancel','取消等待'):''}${btn('submit',busy?'等待回应…':last?'送出并收议':'向马谡回话','primary',disabled)}</div></div></section></main>`;
}
function councilReply(s:Camp){
 const last=s.history.length>=limit[s.index];if(last)return ['先让一小队下山。我还要听听营里的人怎么想。','人我还没点，先去看他们今晚住哪儿。','把回单放下，我照着点。'][s.index];
 if(s.c.disputed)return '你刚报的那笔跟回单对不上。你要改的是哪一句？';
 if(s.index===1&&s.history.length===3){
   const checked=people.find(([id])=>s.c.keys[1].includes('check-'+id)||s.c.keys[1].includes('terms-'+id));
   if(checked)return checked[1]+'这件事，是他告诉你的，还是你在场？';
 }
 return councilQuestion();
}
function newOrder(){
 const p=points(s),d=decision(s);
 const title=s.index===0?'先遣试拨 '+firstOrder(s)+' 人':s.index===1?'呈验署名 '+p.signatures+' 人':'今夜准点 '+d.cap+' 人';
 const text=s.index===0?orderLine:s.index===1?'先去看他们今晚住哪儿。人我还没点，别叫谁空着肚子在坡底等。':`按分数至多可点 ${d.tier} 人。依已报粮水、铺位和所请人数，准点 ${d.cap} 人。已核实可同批签令 ${d.order} 人。${d.reason}${d.order?d.carrier+'。':''}`;
 const action=s.index===0?'接先遣到营回单':s.index===1?'去山下查粮水':s.c.stage==='receipt'?'收取山脚实到回单':d.order?'核名发令':'确认本夜安排';
 return `<main class="talk order">${scene('tent')}${header('帐前回令')}<section class="paper short"><h2>${title}</h2><p>${text}</p>${s.index===2&&s.c.stage==='receipt'?`<p>军令已出 · ${s.c.signedOrder} 人，山脚待回报。</p>`:''}${btn('settle',action,'primary')}</section></main>`;
}
function order(){if(modern)return newOrder();
 const decision=orderDecision(s),last=s.history.at(-1);
 return `<main class="talk order">${scene('tent')}${header('帐前回令')}<section class="paper short"><small>第${'一二三'[s.index]}次议事</small><h2>${e(decision.title)}</h2>
 ${last?`<p><b>我</b>　${e(last.words)}</p><p class="speech"><b>马谡</b>　${e(last.reply)}</p>`:''}
 ${s.index===0?`<p><b>马谡</b>　${e(orderLine)}</p>`:''}
 ${s.index===2?`<p class="command"><b>马谡</b>　${e(thirdCommand(s))}</p>`: ''}
 <p>${e(decision.reason)}</p><p>${e(decision.next)}</p>
 ${btn('settle',['接先遣队回报','去山下备资源',allowance(s)?'收取到营回报':'查看驻营结果'][s.index],'primary')}</section></main>`;
}
function end(){if(modern){const p=points(s),d=decision(s);return `<main class="talk ending">${scene('dawn')}${header('次日清晨')}<section class="paper short"><h2>山脚到营回单</h2><p>原驻 5,000 人，先遣 ${s.c.prior} 人，后续实到 ${s.c.arrived} 人。山下共 ${num(5000+s.c.prior+s.c.arrived)} 人。</p><p>署名 ${p.signatures} 人 · 准点 ${d.cap} 人 · 已签令 ${s.c.signedOrder} 人 · 待到 ${s.c.signedOrder-s.c.arrived} 人</p>${d.morning?'<p>明早带实到册回帐，核清余下的人再议。</p>':''}<details><summary>回看三轮议事</summary>${s.results.map((r,i)=>`<p>第${'一二三'[i]}轮 · 信任 ${r.trust}，可靠度 ${r.reliability} · ${['先遣','呈验署名','签令'][i]} ${r.amount} 人</p>`).join('')}<p>${d.reason}</p></details>${btn('replay-last','重办山下粮铺')}${btn('restart','重新走一趟')}${returnLink()}</section></main>`; }

 const [title,copy]=ending(s);
 return `<main class="talk ending">${scene('dawn')}${header('次日清晨')}<section class="paper short"><small>街亭 · 驻营结果</small><h2>${title}</h2><p>${copy}</p><div class="ledger">${s.results.map(r=>`<p>第${'一二三'[r.round]}次　${r.turns.length} 次发言　信任 +${r.trust}${r.round?`　可靠 +${r.reliability}`:''}　${sealLabels[r.round]} ${num(r.amount)} 人</p>`).join('')}</div>${s.results[2]?.reason?`<details><summary>查看增拨依据</summary><p>${e(s.results[2].reason)}</p></details>`:''}${btn('replay-last','重办山下粮铺')}${btn('restart','重新走一趟')}${returnLink()}</section></main>`;
}
function draw(syncField=true){
 const mapField=root.querySelector<HTMLElement>('.field');
 if(mapField&&s.phase==='field'){
   const overlay=root.querySelector<HTMLElement>('.field-reading');
   if(s.reading){
     mapField.querySelector<HTMLDialogElement>('dialog[open]')?.close();
     mapField.inert=true;
     const layer=overlay||document.createElement('div');
     layer.className=briefReading()?'field-reading brief':'field-reading';
     renderCampPage(layer,reading());
     if(!overlay)root.append(layer);
     layer.querySelector<HTMLElement>('.dialogue-advance')?.focus({preventScroll:true});
     return;
   }
   if(overlay){
     overlay.inert=true;
     overlay.classList.remove('field-reading');
     overlay.classList.add('field-reading-exit');
     const fade=overlay.animate([{opacity:1},{opacity:0}],{duration:matchMedia('(prefers-reduced-motion: reduce)').matches?0:180});
     fade.finished.then(()=>overlay.remove(),()=>overlay.remove());
   }
   mapField.inert=false;
   mapField.querySelector<HTMLElement>('.field-controls')!.innerHTML=fieldControls();
   const frame=mapField.querySelector<HTMLIFrameElement>('#map')!;
   if(syncField)syncMap(frame);
   if(overlay)frame.focus({preventScroll:true});
   return;
 }
 if(s.phase==='field'&&s.reading){root.innerHTML=field();draw();return;}
 renderCampPage(root,s.reading?reading():s.phase==='field'?field():s.phase==='talk'?talk():s.phase==='order'?order():end());
 if(s.reading)root.querySelector<HTMLElement>('.dialogue-advance')?.focus();
}
function petitionVisit(id:string){
 const person=people.find(row=>row[0]===id);if(!person||s.c.signed[id])return;
 const [,name,,count,line,reply,condition,check]=person;
 root.querySelector<HTMLDialogElement>('#field-book')?.close();
 const dialog=document.createElement('dialog');dialog.className='camp-confirm';root.append(dialog);
 const show=(prompt:string,choices:[string,()=>void][])=>{
   dialog.replaceChildren();const heading=document.createElement('h2');heading.textContent=name;dialog.append(heading);
   const body=document.createElement('p');body.textContent=prompt;dialog.append(body);
   for(const [label,act] of choices){const b=document.createElement('button');b.textContent=label;b.onclick=act;dialog.append(b);}
 };
 const finish=(result:Camp['c']['signed'][string])=>{s.c.signed[id]=result;s.done.push(id);dialog.close();s.reading={speaker:name,lines:[result==='refused'?'这份帖先留我这里。':result==='signed'?'你照帖头的意思带上去。':{speaker:'我',text:result==='checked'?attachments[id]:condition}],page:0};commit();};
 const follow=()=>show(count===1?'这行我自己写。':'我把这一册交给你。', [['收帖告辞',()=>finish('signed')],['问他今晚的打算',()=>finish('heard')],[check,()=>finish('checked')]]);
 let clarification=false;
 const own=()=>{const prompt=dialog.querySelector('p')!.textContent??line;
   const form=document.createElement('form');const input=document.createElement('input');input.maxLength=400;input.setAttribute('aria-label','当面回话');
   const send=document.createElement('button');send.type='submit';send.textContent='把原话告诉他';const status=document.createElement('p');status.setAttribute('role','status');
   form.append(input,send,status);dialog.replaceChildren(form);input.focus();
   const controller=new AbortController();dialog.addEventListener('close',()=>controller.abort(),{once:true});
   form.onsubmit=async ev=>{ev.preventDefault();if(send.disabled||!input.value.trim())return;send.disabled=true;input.readOnly=true;
     try{const intent=await petitionAnswer(name,prompt,reply,input.value.trim(),controller.signal);if(!dialog.open)return;
       if(intent==='agree')follow();else if(intent==='leave'||clarification)finish('refused');
       else{clarification=true;show('这笔是他自己的，你进帐打算怎么说？',[[reply,follow],['照刚才的意思递',()=>finish('refused')],['自己回话',own]]);}
     }catch(err){status.textContent=err instanceof Error?err.message:'原话保留，可重试。';send.disabled=false;input.readOnly=false;}
   };const back=document.createElement('button');back.type='button';back.textContent='选现成说法';back.onclick=()=>show(line,[[reply,follow],['留下空行',()=>finish('refused')]]);form.append(back);
 };
 show(line,[[reply,follow],['自己回话',own],['听他不签，留下空行',()=>finish('refused')],['请他连旁人一起按印',()=>show('他们自己的名字，也要我替他们应？',[[reply,follow],['仍请他代签',()=>finish('refused')]])]]);
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});dialog.showModal();
}
function visit(id:string){
 if(s.phase!=='field'||s.reading)return;
 message='';
 if(Object.hasOwn(zones,id)&&s.area==='overview'){s.area=id;commit();return;}
 const spot=spots.find(x=>x.id===id&&x.zone===s.area&&x.round===s.index);
 if(!spot||s.done.includes(id))return;
 if(modern&&s.index===1){petitionVisit(id);return;}
 if(modern&&id==='blank-row'&&Object.values(supplies(s)).some(n=>n<=0)){message='先核过能用的粮、水和铺，再来对册。';commit();return;}
 if(modern&&id==='morning-roll'){
   if(!s.done.includes('blank-row')){message='先问问册上空着的一行。';commit();return;}
   const rent=s.done.includes('grain-for-lodging');
   s.reading={speaker:'点名军吏',spot:id,page:0,lines:[{speaker:'我',text:rent?'脚户明早就收棚。我回来找人，上哪儿找？':'要是有人下值晚，半夜才赶到呢？'},rent?'你还来这儿。借棚的我单记一页，明早咱俩照着找。':'晚来也给他记。你明早上山前来一趟，咱俩再对对名字。']};commit();return;
 }
 const missing=spot.need&&!s.items.includes(spot.need);
 const lines=missing?[spot.missing!]:!modern&&spot.round===2?inspectionLines(spot,retainedRolls(s)):spot.lines;
 s.reading={speaker:spot.speaker,lines,page:0,spot:missing?undefined:id,
   petitionChecked:!missing&&lines!==spot.lines?spot.checksPetition:undefined};commit();
}
function advance(){
 const x=s.reading;if(!x)return;
 if(++x.page>=x.lines.length){
  const spot=spots.find(p=>p.id===x.spot);
  if(spot&&!s.done.includes(spot.id)){
    s.done.push(spot.id);
    if(x.petitionChecked!==undefined)s.checkedPetitions=[...new Set([...(s.checkedPetitions??[]),x.petitionChecked])];
    if(spot.need)s.items=s.items.filter(v=>v!==spot.need);
    if(spot.give){s.items.push(spot.give);message='带上了'+spot.give;}
    const learned=[...(spot.clue===undefined?[]:[spot.clue]),...(s.index===2?resourceEvidence(s.done):[])];
    for(const id of learned)if(!s.known.includes(id)){s.known.push(id);message='记下见闻 · '+clues[id].title;}
  }
  s.reading=null;
  if(!spot){commit(false);return;}
 }commit();
}
function readingAction(){
 if(s.reading)return advance;
 if(s.phase==='talk'&&s.index===0&&s.choice!==null&&!s.choiceRead)return ()=>{s.choiceRead=true;commit();};
}
bindDialogueScreenInput(root,readingAction);
window.addEventListener('keydown',ev=>{
 if(ev.code!=='Space'||ev.repeat||ev.isComposing||(ev.target as Element)?.closest('button,a,input,textarea,select,summary,dialog'))return;
 const next=readingAction();if(next){ev.preventDefault();next();}
});
function syncMap(frame:HTMLIFrameElement,initialize=false){
 if(!gl){
   frame.style.visibility='hidden';
   frame.closest<HTMLElement>('main')!.style.backgroundImage=`linear-gradient(#24221ee0,#24221ea0),url('${art[zones[s.area as Zone]?.image||'cook']}')`;
   root.querySelector('#nav')?.setAttribute('open','');
   const book=root.querySelector<HTMLDialogElement>('#field-book');
   if(book&&!book.open)book.showModal();
   return;
 }
 const map=frame.contentWindow as (Window & {
   setCampSpots?:(entries:typeof spots)=>void;
   setArea?:(area:string,excluded:string[],context:{round:number;done:string[];view?:CampView})=>void;
 })|null;
 if(initialize)map?.setCampSpots?.(spots);
 map?.setArea?.(s.area,[...s.done,...spots.filter(p=>p.round!==s.index).map(p=>p.id)],{round:s.index,done:[...s.done],view:initialize?s.campView:undefined});
}
window.addEventListener('message',ev=>{
 const frame=document.querySelector<HTMLIFrameElement>('#map');
 if(ev.origin!==location.origin||!frame||ev.source!==frame.contentWindow)return;
 if(ev.data?.type==='jieting-road-chat'){
   const station:unknown=ev.data.station;
   if(s.phase!=='field'||s.reading||(station!=='07'&&station!=='12'))return;
   const chat=roadChats[station];
   if(chat.zone!==s.area||s.campView?.station!==station)return;
   s.reading={speaker:chat.speaker,lines:chat.lines,page:0};commit();
   return;
 }
 if(ev.data?.type==='jieting-view'&&s.phase==='field'&&!s.reading&&ev.data.area===s.area){
   const view=ev.data.view;
   if(view&&/^(0[1-9]|04b|1[0-6])$/.test(view.station)&&[view.yaw,view.pitch].every(Number.isFinite)){
     s.campView={station:view.station,yaw:view.yaw,pitch:view.pitch};save();
   }
   return;
 }
 if(ev.data?.type==='jieting-area'&&s.phase==='field'&&!s.reading){
   const id=ev.data.id;
   if(id==='overview'||Object.hasOwn(zones,id)){s.area=id;message='';commit();}
   return;
 }
 if(ev.data?.type==='jieting-chat'&&s.phase==='field'&&!s.reading){
   const {speaker,line}=ev.data;
   if(typeof speaker==='string'&&typeof line==='string'&&speaker.trim()&&line.trim()){
     s.reading={speaker,lines:[line],page:0};commit();
   }
   return;
 }
 if(ev.data?.type==='jieting-spot')visit(ev.data.id);
 if(ev.data?.type==='map-ready'){
   gl=ev.data.gl;
   syncMap(frame,true);
 }
});
function append(words:string){
 const next=(s.draft.trim()+' '+words).trim();if(next.length>800){message='回话最多 800 字。';draw();return;}
 stop();original=null;s.draft=next;message='';commit();
}
async function submit(rewrite:boolean){
 if(busy||s.phase!=='talk')return;
 const words=s.draft.trim();if(!words){message='先写一句话，或选一条亲历的见闻。';draw();return;}
 const token=new AbortController();busy=token;message='';draw();
 try{
   if(modern&&!rewrite){
     const v=await classify(s,words,token.signal);if(token.signal.aborted)return;
     applyClaims(s,v.add,v.remove,v.requested);
     recordDispute(s,v);
     s.history.push({words,reply:''});s.history.at(-1)!.reply=councilReply(s);
     s.draft='';original=null;if(s.history.length===limit[s.index])s.phase='order';
   }else if(rewrite){
     const result=await polish(s,words,token.signal,modern?(s.history.at(-1)?.reply||councilQuestion()):undefined);if(token.signal.aborted)return;
     original=words;s.draft=result;message='润色稿可继续修改。';
   }else{
     const v=s.mode==='ai'?await assess(s,words,token.signal):null;
     if(token.signal.aborted)return;
     const next=v?.verdict??guided(s,words),previous=earned(s);
     const reply=v?.reply??guidance(s,next,words);s.verdict=next;
     s.history.push({words,reply});s.draft='';original=null;
     const now=earned(s),delta=(n:number)=>n>0?'+'+n:String(n);
     message='本次信任 '+delta(now.trust-previous.trust)+(s.index?'　可靠度 '+delta(now.reliability-previous.reliability):'');
     if(s.history.length>=limit[s.index])s.phase='order';
   }
 }catch(err){if(!token.signal.aborted)message=err instanceof Error?err.message:'本次连接中断，请重试。';}
 finally{if(busy===token){busy=null;commit();}}
}
root.addEventListener('input',ev=>{
 const target=ev.target;if(!(target instanceof HTMLTextAreaElement))return;
 const waiting=!!busy;stop();original=null;s.draft=target.value;save();
 if(waiting){const pos=target.selectionStart;draw();const el=document.querySelector<HTMLTextAreaElement>('#draft');el?.focus();el?.setSelectionRange(pos,pos);}
});
root.addEventListener('change',ev=>{
 const el=ev.target;if(!(el instanceof HTMLSelectElement)||el.id!=='mode')return;
 stop();s.mode=el.value==='ai'?'ai':'guided';message='';commit();
});
root.addEventListener('click',async ev=>{
 const b=(ev.target as Element).closest<HTMLButtonElement>('button[data-act]');if(!b)return;
 const [act,arg]=b.dataset.act!.split('/');
 if(act==='claim'){const line=options(s)[arg];if(line)append(line);return;}
 if(act==='book'){root.querySelector<HTMLDialogElement>('#field-book')?.showModal();return;}
 if(act==='models'){showCast(root,s.area);return;}
 if(act==='visit'){visit(arg);return;}
 if(act==='submit'||act==='polish'){await submit(act==='polish');return;}
 if(act==='cite'){append(reportText(s,Number(arg)));return;}
 if(act==='opening-answer'){append(openingAnswer);return;}
 if(act==='insert-count'){
   const count=root.querySelector<HTMLInputElement>('#request-count')?.valueAsNumber;
   if(count===undefined||!Number.isInteger(count)||count<0||count>25000){message='请填 0 至 25,000 的整数。';draw();return;}
   append(smallRequest(count));return;
 }
 if(act==='opinion'){append(rounds[s.index].choices[Number(arg)]);return;}
 stop();message='';
 if(act==='cancel')message='已取消，原话保留。';
 if(act==='undo'&&original!==null){s.draft=original;original=null;}
 if(act==='back')s.area='overview';
 if(act==='field'){s.phase='field';s.area='overview';}
 if(act==='talk'){
   if(modern&&s.index===1&&people.slice(0,4).some(([id])=>!s.c.signed[id]))message='还有经手人没问过。拒签也算答复。';
   else if(!modern&&s.index===1&&visits(s)<4)message=`还有 ${4-visits(s)} 位没有问过。四份口信齐了再回帐。`;
   else if(s.index===2&&!Object.values(supplies(s)).some(n=>n>0))message='先查一样山下实有的粮、水或铺位，再回来禀报。';
   else s.phase='talk';
 }
 if(act==='choice'&&s.index===0&&s.choice===null&&opening.options[Number(arg)])s.choice=Number(arg);
 if(act==='begin'&&s.choice!==null)s.choiceRead=true;

 if(act==='settle'&&modern){
   if(s.phase!=='order')return;
   const d=decision(s),p=points(s);
   if(s.index===2&&s.c.stage!=='receipt'){s.c.signedOrder=d.order;s.c.orderIds=d.orderIds;s.c.orderId=crypto.randomUUID();s.c.stage='receipt';commit();return;}
   const amount=s.index===0?firstOrder(s):s.index===1?p.signatures:s.c.signedOrder;
   // The paired couriers appear on the mountain roll, but their valley receipt is still pending.
   if(s.index===2){
     s.c.orderId??=crypto.randomUUID();
     if(!fileReceipt(s,{orderId:s.c.orderId,ids:valleyReceipt(s.c.orderIds??[])}))return;
   }
   const arrived=s.index===0?amount:s.index===1?0:s.c.arrived;
   if(s.index===0)s.c.prior=arrived;
   s.results.push({round:s.index,turns:[...s.history],trust:p.trust,reliability:p.reliability,amount,arrived,evidence:[]});
   if(s.index<2){(s.c.loss??=[])[s.index]=s.c.disputed?10:s.c.corrected?5:s.c.lostTrust?10:0;s.c.issues=[];s.c.lostTrust=false;s.c.disputed=false;s.c.corrected=false;delete s.c.disputedId;}
   s.index++;s.phase=s.index===3?'ending':'field';s.area='overview';s.history=[];s.draft='';commit();return;
 }
 if(act==='settle'){
   const n=s.index===1?0:allowance(s);settle(s);
   if(n){
     s.area='water';
     const lines=s.index===3?[
       {speaker:'我',text:'我拿来的那份是山上点过的。你这册上的人，都到了？'},
       `都到了。我在这里一个个喊的名，应到了 ${num(n)} 人。这张你带回去，山上就知道人到了。`
     ]:[`这一拨到了 ${num(n)} 人。给，你把名册带回帐去。`];
     s.reading={speaker:'点名军吏',lines,page:0};
   }
 }
 if(act==='restart'||act==='replay-last'){
   const last=act==='replay-last';
   const dialog=document.createElement('dialog');
   dialog.className='camp-confirm';dialog.setAttribute('aria-label','重走山麓驻营');
   dialog.innerHTML='<form method="dialog"><h2>'+ (last?'重办山下粮铺？':'重走山麓驻营？') +'</h2><p>'+ (last?'保留先遣人数和第二轮登记的口信，从第三轮走访重新开始。':'本次驻营将从第一轮重新开始。') +'</p><div class="actions"><button value="cancel" autofocus>返回</button><button class="primary" value="restart">重新开始</button></div></form>';
   root.append(dialog);dialog.addEventListener('close',()=>{if(dialog.returnValue==='restart'){const mode=s.mode;if(last){if(modern){s.c.keys[2]=[];s.c.issues=[];s.c.lostTrust=false;s.c.disputed=false;s.c.corrected=false;delete s.c.disputedId;delete s.c.request;s.c.signedOrder=0;s.c.arrived=0;s.c.received=false;s.c.stage="council";delete s.c.orderIds;delete s.c.orderId;delete s.c.arrivalReceipt;delete s.c.onlyMedical;s.done=s.done.filter(id=>!["muster","reserve","pair","blank-row","morning-roll"].includes(id));}replayLastRound(s);delete s.campView;}else{s=fresh();}s.mode=mode;original=null;commit();}dialog.remove();},{once:true});
   dialog.showModal();return;
 }
 commit();
});
if(campaign&&(!resumed||new URLSearchParams(location.search).get('mode')==='offline')){
 s.mode=new URLSearchParams(location.search).get('mode')==='ai'?'ai':'guided';
}
draw();
if(!campaign&&!resumed)fetch('/api/status').then(r=>r.json()).then(v=>{
 if(v.configured&&s.phase==='field'&&!s.results.length&&!s.history.length){s.mode='ai';save();}
}).catch(()=>{});
