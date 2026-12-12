import {bindDialogueScreenInput} from '../../GameStarter/web-demo/src/game/dialogue-screen-input.ts';
import {art,campaign,campPortraits,saveKey} from './runtime.ts';
import {campPortrait,renderCampPage,e,returnLink,showCast} from './camp-ui.ts';
import {assessFirstReply,polishReply} from './ai.ts';
import {roadChats} from './story.ts';
import {opening,stances,firstAnswers,commission,visits,waterFollow,waterShort,clueTexts,closing,type Line} from './two-round-lines.ts';
import {startHearing,hearingView,answerGuided,answerFree,type Evidence,type Hearing} from './two-round-council.ts';

type Place = keyof typeof visits;
type Area = Place | 'overview' | 'tent';
type Phase = 'read'|'stance'|'first'|'field'|'waterChoice'|'council'|'ending';
type After = Exclude<Phase,'read'> | 'close';
interface Reading {
  lines: Line[]; page: number; area: Area; listener: string; next: After; award?: Evidence; visit?: Place;
}
interface Session {
  phase: Phase; stance: number; trust: number; area: Area; known: Evidence[];
  read: Reading | null; resumedVisits: Partial<Record<Place,Reading|'waterChoice'>>;
  draft: string; hearing: Hearing | null;
}
const places: Record<Place,{label:string;who:string}> = {
  water:{label:'山脚水棚',who:'陈茂'},cook:{label:'半山灶棚',who:'贺丰'},medical:{label:'帐前药帐',who:'孟安'}
};
const titles:Record<Evidence,string> = {waterShort:'陈茂的托付',water:'陈茂要等阿全',cook:'灶边的缺口碗',medical:'药帐里两床铺'};
const bg:Record<Area,keyof typeof art> = {water:'water',cook:'cook',medical:'clerk',overview:'dawn',tent:'tent'};
const root=document.querySelector<HTMLElement>('#game-root')!;
const key=saveKey.replace('v3','v5');
const queue=(lines:Line[],area:Area,listener:string,next:After):Reading=>({lines,page:0,area,listener,next});
function fresh():Session {
  return {phase:'read',stance:-1,trust:20,area:'overview',known:[],draft:'',hearing:null,resumedVisits:{},
    read:queue(opening.slice(0,-1),'tent','马谡','stance')};
}
let s=fresh();
try {
  const data=JSON.parse(localStorage.getItem(key)||'null');
  if(data?.version===5 && data.state && Array.isArray(data.state.known) && data.state.resumedVisits
      && ['read','stance','first','field','waterChoice','council','ending'].includes(data.state.phase)
      && (data.state.phase!=='read'||data.state.read?.lines?.[data.state.read.page])) s=data.state;
} catch {}
const save=()=>{try{localStorage.setItem(key,JSON.stringify({version:5,state:s}));}catch{}};
let request:AbortController|null=null, error='', undo:string|null=null;
let map:HTMLIFrameElement|null=null, mapReady=false, mapFailed=false;
root.innerHTML='<div id="camp-field" hidden></div><div id="camp-story"></div>';
const fieldHost=root.querySelector<HTMLElement>('#camp-field')!;
const view=root.querySelector<HTMLElement>('#camp-story')!;
const btn=(action:string,text:string,cls='')=>`<button type="button" data-action="${e(action)}" class="${cls}">${e(text)}</button>`;
const take=(act:string,idx:number)=>`${act}/${idx}`;
const placeName=(area:Area)=>area==='tent'?'马谡帐前':area==='overview'?'山麓驻营':places[area].label;
function clearRequest(){request?.abort();request=null;error='';undo=null;}
function update(){save();render();}
function read(r:Reading){s.phase='read';s.read=r;update();}
function actor(name:string) {
  const photo=name==='马谡'?art.masu:campPortraits.get(name);
  if(!photo)return '';
  const mesh=name==='马谡'?'masu':'camp-'+photo.split('/').pop()!.replace(/\.webp$/,'');
  return `<div class="portrait-stage camp-actor" data-composition="conversation">${campPortrait(photo,name,'character-art',mesh)}</div>`;
}
const background=(area:Area)=>`<div class="scene-image" style="background-image:url('${art[bg[area]]}')"></div><div class="scene-shade"></div>`;
function hud(title:string,tools=''){
  const last=s.read?.next==='ending' && s.read.page===s.read.lines.length-1;
  return `<header class="camp-hud"><div class="place"><small>第二章　街亭</small><h1>${e(title)}</h1></div>${tools}${last?'':returnLink()}</header>`;
}
function screen(area:Area,listener:string,line:Line,options='',tools=''){
  const choice=!!options;
  return `<main class="game-scene${choice?' meeting':''}" data-phase="${choice?'choice':'dialogue'}">${background(area)}${actor(line.speaker==='我'?listener:line.speaker)}${hud(placeName(area),tools)}
  <section class="dialogue-box ${choice?'scout-choice':'dialogue-advance'}" tabindex="0">
  <span class="dialogue-speaker">${e(line.speaker)}</span><span class="dialogue-reading"><span class="dialogue-text">${e(line.text)}</span></span>${options}</section>
  ${choice?'':`<p class="dialogue-key-hint">${s.read?.next==='ending' && s.read.page===s.read.lines.length-1?'返回街亭主线':'点击画面'} · 空格</p>`}</main>`;
}
function enterField(){
  clearRequest();s.phase='field';s.read=null;update();
}
function showVisit(place:Place){
  if(s.phase!=='field')return;
  s.area=place;
  const partial=s.resumedVisits[place];
  if(partial==='waterChoice'){s.phase='waterChoice';update();return;}
  if(partial){read(partial);return;}
  if(s.known.includes(place)){openBook(place);return;}
  if(place==='water' && s.known.includes('waterShort')){waterPath(true);return;}
  const r=queue(place==='water'?visits.water.slice(0,-1):visits[place],place,places[place].who,place==='water'?'waterChoice':'field');
  r.visit=place;
  if(place!=='water')r.award=place;
  read(r);
}
function waterPath(full:boolean){
  const r=queue(full?waterFollow:waterShort,'water',full?'阿全':'陈茂','field');
  r.award=full?'water':'waterShort';r.visit='water';read(r);
}
function goCouncil(){
  clearRequest();s.hearing??=startHearing(s.trust);s.phase='council';update();
}
function showClosing(lastLine=false){
  const last=s.hearing?.decisions.at(-1)??'hold';
  const area=last==='hold'?'tent':last==='waterShort'?'water':last;
  const lines=closing[last];
  const listener=lines.find(line=>line.speaker!=='我')!.speaker;
  const tail=queue(lines,area,listener,'ending');
  if(lastLine)tail.page=lines.length-1;
  read(tail);
}
function advance(){
  const r=s.read;
  if(s.phase!=='read'||!r||root.querySelector('dialog[open]'))return;
  if(++r.page<r.lines.length){update();return;}
  if(r.visit) delete s.resumedVisits[r.visit];
  if(r.award){
    if(r.award==='water')s.known=s.known.filter(x=>x!=='waterShort');
    if(!s.known.includes(r.award))s.known.push(r.award);
  }
  s.read=null;
  if(r.next==='close'){showClosing();return;}
  if(r.next==='ending'){
    s.phase='ending';save();
    const back=campaign?new URL(window.parent.location.href):new URL('http://127.0.0.1:8812/?chapter=jieting');
    back.searchParams.delete('scene');back.searchParams.delete('legacy');
    window.parent.location.replace(back.href);
    return;
  }
  s.phase=r.next;update();
}
function showMap(){
  if(map)return;
  fieldHost.innerHTML=`<main class="field"><header class="field-hud"><div class="field-place"><small>第二章　街亭</small><h1>营中走访</h1></div>
    <nav class="field-routes" hidden>${btn('council','入帐见马谡','camp-enter')}</nav><nav class="field-tools">${btn('book','走访簿')}${btn('cast','人物造型')}${returnLink()}</nav></header>
    <iframe id="map" title="街亭营地地图" src="./camp-map/index.html?story=two"></iframe></main>`;
  map=fieldHost.querySelector('iframe');
}
function locate(area:Area){
  s.area=area;save();
  if(mapReady && !mapFailed)map?.contentWindow?.postMessage({type:'two-map-go',place:area},location.origin);
}
function openBook(focus?:Place){
  const dialog=document.createElement('dialog');dialog.className='field-guide';
  dialog.setAttribute('aria-label','走访簿');
  const destinations=Object.entries(places).map(([id,p])=>{
    const heard=s.known.includes(id as Place);
    const status=heard?'（已听口信）':id==='water'&&s.known.includes('waterShort')?'（只问过陈茂）':'';
    return btn('place/'+id,`${p.label} · ${p.who}${status}`);
  }).join('');
  const lines=s.known.map(id=>`<dt>${e(titles[id])}</dt><dd>${e(clueTexts[id])}</dd>`).join('');
  const canTravel=s.phase==='field';
  dialog.innerHTML=`<header><h2>走访簿</h2><form method="dialog"><button autofocus>合上</button></form></header>
  ${canTravel?`<p>谁愿意下山，谁还得留下？听到想带的话，便可回帐。</p><div class="options">${destinations}</div>`:''}
  ${lines?`<dl>${lines}</dl>`:'<p>还没有人托我带话。</p>'}
  ${focus?`<p>${e(places[focus].who)}的话已记在这里。</p>`:''}`;
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  root.append(dialog);dialog.showModal();
}
let editing=Boolean(s.draft);
function compose(){
  const first=s.phase==='first';
  const audience=!first?hearingView(s.hearing!,s.known):null;
  const prompt=first?stances[s.stance].reply:audience!.question;
  const options=first?firstAnswers[s.stance].map((v,i)=>({id:String(i),text:v.text})):audience!.options;
  const spoken=!first && s.hearing!.history.length?`<details><summary>回看刚才的问答</summary>${s.hearing!.history.map(h=>`<p>我　${e(h.player)}</p><p>马谡　${e(h.reply)}</p>`).join('')}</details>`:'';
  const choices=options.map(o=>btn('say/'+o.id,o.text)).join('');
  const actions=request?btn('cancel','取消等待'):btn('polish','AI 润色')+(undo!==null?btn('undo','还原原话'):'')+btn('submit','向马谡回话');
  const editor=`<div class="camp-replies" data-editing="${editing}">
    <div class="fixed-replies">${choices}</div>
    <textarea id="draft" aria-label="自己的回话" rows="1" maxlength="800" placeholder="写下自己的回话…">${e(s.draft)}</textarea>
    <div class="custom-tools">${!first&&s.known.length?`<details><summary>引用线索</summary><div class="tokens">${s.known.map(id=>btn('cite/'+id,titles[id],'token')).join('')}</div></details>`:''}
    <span role="status">${e(error)}</span><div class="reply-actions">${btn('presets','返回选项')}${actions}</div></div></div>`;
  return screen('tent','马谡',{speaker:'马谡',text:prompt},editor+spoken,first?'':btn('field','回营补问'));
}
function render(){
  fieldHost.hidden=s.phase!=='field';view.hidden=s.phase==='field';
  if(s.phase==='field'){showMap();view.replaceChildren();return;}
  if(s.phase==='read' && s.read){
    const r=s.read;
    // When I speak, keep the last person addressed in the shot.
    const previous=r.lines.slice(0,r.page).reverse().find(l=>l.speaker!=='我');
    renderCampPage(view,screen(r.area,previous?.speaker??r.listener,r.lines[r.page],'',r.visit?btn('field','回到营图'):''));
    // On entry and after leaving the camp map, Space would otherwise reach the outer frame.
    view.querySelector<HTMLElement>('.dialogue-advance')?.focus({preventScroll:true});
  }else if(s.phase==='stance'){
    renderCampPage(view,screen('tent','马谡',opening.at(-1)!,stances.map((v,i)=>btn(take('stance',i),v.text)).join('')));
  }else if(s.phase==='waterChoice'){
    renderCampPage(view,screen('water','陈茂',visits.water.at(-1)!,btn('water-follow','问问阿全')+btn('water-short','先替陈茂带话'),btn('field','回到营图')));
  }else if(s.phase==='first'||s.phase==='council'){
    renderCampPage(view,compose());
  }
}
function firstResult(reply:string,judge:boolean,doubt:boolean){
  s.trust+=Number(judge)*10+Number(doubt)*10;
  s.draft='';editing=false;
  read(queue([{speaker:'马谡',text:reply},...commission(s.trust)],'tent','马谡','field'));
}
function councilResult(next:Hearing){
  s.hearing=next;s.draft='';editing=false;
  if(next.response){
    const pages=next.response.split('\n');
    read(queue(pages.map(text=>({speaker:'马谡',text})),'tent','马谡',next.done?'close':'council'));
  }else if(next.done)showClosing();
  else update();
}
async function submitFree(polishing:boolean){
  const words=s.draft.trim();
  if(!words||request){if(!words){error='先写下想说的话。';render();}return;}
  const token=new AbortController();request=token;error=polishing?'正在润色…':'正在等马谡回话…';render();
  try{
    const first=s.phase==='first';
    const prompt=first?stances[s.stance].reply:hearingView(s.hearing!,s.known).question;
    if(polishing){
      const result=await polishReply(prompt,words,token.signal);
      if(request!==token)return;
      undo=s.draft;s.draft=result;request=null;error='';update();return;
    }
    if(first){
      const fixed=firstAnswers[s.stance].find(a=>a.text===words);
      if(fixed){clearRequest();firstResult(fixed.reply,fixed.judge,fixed.doubt);return;}
      const v=await assessFirstReply(stances[s.stance].text,prompt,words,token.signal);
      if(request!==token)return;
      clearRequest();firstResult(v.reply,v.judge,v.doubt);return;
    }
    const next=await answerFree(s.hearing!,s.known,words,token.signal);
    if(request===token){clearRequest();councilResult(next);}
  }catch(ex){
    if(request!==token)return;
    request=null;error=ex instanceof Error && /[\u3400-\u9fff]/.test(ex.message)?ex.message:'没有收到回话，草稿还在，可以重试。';render();
  }
}
bindDialogueScreenInput(root,()=>s.phase==='read' && !root.querySelector('dialog[open]')?advance:undefined);
window.addEventListener('keydown',event=>{
  if(event.code==='Space'&&!event.repeat&&!event.isComposing && s.phase==='read'
    && !(event.target as Element)?.closest('button,a,input,textarea,select,summary,dialog')){
    event.preventDefault();advance();
  }
});
window.addEventListener('message',event=>{
  if(!map || event.origin!==location.origin || event.source!==map.contentWindow)return;
  const msg=event.data;
  if(msg?.type==='two-map-ready'){
    mapReady=true;mapFailed=msg.gl===false;
    fieldHost.querySelector<HTMLElement>('.field-routes')!.hidden=!mapFailed;
    if(mapFailed && s.phase==='field'&&!root.querySelector('dialog[open]'))openBook();
    else if(!mapFailed && s.area!=='overview')locate(s.area);
  }
  if(s.phase!=='field'||root.querySelector('dialog[open]'))return;
  if(msg?.type==='two-map-visit'){
    map.contentWindow?.postMessage({type:'two-map-pause'},location.origin);
    if(msg.place==='tent')goCouncil();
    else if(typeof msg.place==='string' && Object.hasOwn(places,msg.place))showVisit(msg.place as Place);
  }
  if(msg?.type==='two-map-chat' && (msg.station==='07'||msg.station==='12')){
    map.contentWindow?.postMessage({type:'two-map-pause'},location.origin);
    const chat=roadChats[msg.station as '07'|'12'];
    read(queue(chat.lines,msg.station==='07'?'water':'cook',chat.speaker,'field'));
  }
});
root.addEventListener('focusin',event=>{
  if((event.target as HTMLElement).id!=='draft')return;
  editing=true;
  view.querySelector<HTMLElement>('.camp-replies')!.dataset.editing='true';
});
root.addEventListener('input',event=>{
  const input=event.target as HTMLTextAreaElement;
  if(input.id!=='draft')return;
  const pending=!!request;
  clearRequest();s.draft=input.value;save();
  if(pending){const cursor=input.selectionStart;render();const next=view.querySelector('textarea')!;next.focus();next.setSelectionRange(cursor,cursor);}
});
root.addEventListener('click',event=>{
  const button=(event.target as Element).closest<HTMLElement>('[data-action]');
  if(!button)return;
  const [action,arg]=button.dataset.action!.split('/');
  if(action==='book'){map?.contentWindow?.postMessage({type:'two-map-pause'},location.origin);openBook();return;}
  if(action==='cast'){map?.contentWindow?.postMessage({type:'two-map-pause'},location.origin);void showCast(root,s.area==='medical'?'clerk':s.area);return;}
  if(action==='place' && s.phase==='field' && Object.hasOwn(places,arg)){
    root.querySelector<HTMLDialogElement>('dialog[open]')?.close();
    const place=arg as Place;locate(place);showVisit(place);return;
  }
  if(action==='field'){
    if(s.read?.visit)s.resumedVisits[s.read.visit]=s.read;
    if(s.phase==='waterChoice')s.resumedVisits.water='waterChoice';
    enterField();return;
  }
  if(action==='council'&&s.phase==='field'){goCouncil();return;}
  if(s.phase==='stance' && action==='stance' && stances[Number(arg)]){
    s.stance=Number(arg);s.trust=20+[0,10,5][s.stance];s.phase='first';update();return;
  }
  if(s.phase==='waterChoice'){
    if(action==='water-follow'||action==='water-short')waterPath(action==='water-follow');
    return;
  }
  if(s.phase!=='first' && s.phase!=='council')return;
  if(action==='cancel'){clearRequest();render();return;}
  if(action==='cite' && s.known.includes(arg as Evidence)){
    clearRequest();s.draft=[s.draft.trim(),clueTexts[arg as Evidence]].filter(Boolean).join(' ');update();return;
  }
  if(action==='undo' && undo!==null){s.draft=undo;clearRequest();update();return;}
  if(action==='polish'||action==='submit'){void submitFree(action==='polish');return;}
  if(action==='presets'){clearRequest();editing=false;render();view.querySelector<HTMLElement>('.fixed-replies button')?.focus();return;}
  if(action==='say'){
    clearRequest();
    if(s.phase==='first'){
      const answer=firstAnswers[s.stance][Number(arg)];
      if(answer)firstResult(answer.reply,answer.judge,answer.doubt);
    }else councilResult(answerGuided(s.hearing!,s.known,arg));
  }
});
window.addEventListener('pagehide',clearRequest);
if(s.phase==='ending')showClosing(true);
else render();
