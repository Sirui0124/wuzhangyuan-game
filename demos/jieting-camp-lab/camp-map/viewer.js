import {campRoutes,visitingRoute,onTerrainReady,drawMiniMap,drawRouteMap} from './ridge-paths.js';
import {basis,panoramaRenderer} from './ridge-renderer.js';
const profile = {
  '掌书记':['字还湿着，替我按住这一角。好，松手吧。','stone','棋子小，别又落在袖口里。'],
  '帐中军吏':['借过一下，我得把这几卷搁平。'],
  '亲随':['手别搁棋盘上，方才才摆回来的。','board','这下齐了。你坐旁边，别压着棋盒。'],
  '老驮夫':['你从里边过吧，我这条缰绳长，别绊着。','driver','那是当年的雨。今天的路，你问今早走过的人。'],
  '贺丰':['帮我把大勺递过来。小的那把烫手。','prints','帖给你了，我还得看着这锅。'],
  '陈茂':['劳你让半步，我把脚搁高些。坐一会儿就好。','porter','跑这一趟有劳了。走得慢那句，也捎上。'],
  '孟安':['门帘留条缝，屋里好透口气。','sick','轻点关帘子，人还歇着。'],
  '田骥':['靠我这边过。它耳朵一动，你那边就得让路了。','mules','我自己想留宿那句，别漏了。'],
  '梁禾':['你要添饭？碗给我，我替你刮刮锅边。'],
  '阿全':['绳头在你脚边，往我这儿踢一点就成。'],
  '石满':['你坐门槛那头吧。鞋上的泥在外头蹭一蹭。'],
  '罗午':['那条腰带先放我手上，挂在鞍边容易蹭泥。'],
  '收筐人':['破了一角的放我左边，我得另外捆。'],
  '医工':['洗过的布搁这边，好让我晾开。'],
  '炊卒':['绳子往钩上搭，落地一会儿就沾满泥。','rope','架子上那盘旧的我还要用。'],
  '汲水卒':['桶搁井沿外头，免得谁一伸腿把它碰下去。','well','这回够长。你瞧，桶底都湿了。'],
  '粮吏':['麻烦把秤盘托一下，我把底下那粒粟捡出来。','grain','牌在你那儿，拿稳了。'],
  '管铺卒':['席卷靠着干墙放，贴地那头容易返潮。','beds','旧仓你同我看过了。那边潮地还得另收拾。'],
  '管草料的军士':['上头那层苫布压实些，风一掀开，半车草都得重晒。','straw','车把在这头，慢慢推。'],
  '仓吏':['这边让一让，我要把门闩抽出来。','stock','点过的粮扎上绳，省得混回仓里。'],
  '脚户头领':['鞋底在门槛上蹭一蹭，席子刚掸过。','grain-for-lodging','今夜你们用。明早我来收席。'],
  '点名军吏':['坐这儿吧，把册子那头给我留着。']
};
const activeNames = {stone:'拾案脚棋子',board:'还棋',driver:'问旧事',prints:'问灶帖',
  herb:'敷脚药',porter:'问脚伤',sick:'问药帐',mules:'问驮队',
  rope:'取井绳',well:'试井',grain:'领牌',stock:'领粮',
  'grain-for-lodging':'问棚',beds:'旧仓干铺',shed:'西棚铺草',straw:'借干草车'};
const atPerson = {board:'亲随',driver:'老驮夫',prints:'贺丰',porter:'陈茂',sick:'孟安',mules:'田骥',stock:'仓吏',grain:'粮吏','grain-for-lodging':'脚户头领'};
function lineFor(name){
  const [line,id,after]=profile[name];
  if(name==='掌书记'&&done.has('board'))return '这里还有几行要誊，你忙你的。';
  if(name==='管铺卒'&&done.has('shed'))return '进棚把鞋底蹭一蹭，草才铺好。';
  if(name==='仓吏'&&done.has('grain-for-lodging'))return '分给两边的已经各自点清。';
  if(name==='脚户头领'&&done.has('stock'))return '那我把棚留给自家伙计了。';
  if(name==='粮吏'&&(done.has('stock')||done.has('grain-for-lodging')))return '牌既交过，这边的存根我收好。';
  if(name==='管草料的军士'&&done.has('shed'))return '车已经拉走了，这边我来扫。';
  return id&&done.has(id)?after:line;
}

const $=id=>document.getElementById(id);
const embedded=parent!==window;
const twoRound=new URLSearchParams(location.search).get('story')==='two';
const storyStops={
  water:{id:'04b',person:'陈茂',label:'山脚水棚'},
  cook:{id:'09',person:'贺丰',label:'半山灶棚'},
  medical:{id:'15',person:'孟安',label:'帐前药帐'},
  tent:{id:'16',person:'马谡',label:'入帐见马谡'}
};
const entry={overview:'01',water:'04',cook:'09',clerk:'16'};
const post=data=>parent.postMessage(data,location.origin);
let data,scene,stations=[],index=-1,yaw=0,pitch=0,round=0,done=new Set(),excluded=new Set();
let spots=[],cast={},buttons=[],revision=0,desired='',ready=false,raf=0,gesture=null;
let pendingArea=[],focusSource=null;
const current=()=>stations[index];
const pose=()=>({station:current().id,yaw,pitch});
const note=message=>{$('status').textContent=message;};
const savePose=()=>{if(embedded&&!twoRound&&current())post({type:'jieting-view',area:current().zone,view:pose()});};
function stage(){
  if(round!==2)return 0;
  const grain=done.has('stock')||done.has('grain-for-lodging');
  const beds=done.has('beds')||done.has('shed')||done.has('grain-for-lodging');
  return done.has('well')&&grain&&beds?2:1;
}
// The visiting route is one bidirectional trail. Between any two retained
// stops its contiguous segment is the unique shortest walk.
let destination=-1,returnStop=0,travelTimer=0;
function updateTravel(){
  if(!twoRound||index<0)return;
  $('to-tent').disabled=destination===stations.length-1 || (destination<0 && index===stations.length-1);
  $('to-origin').disabled=destination===returnStop || (destination<0 && index===returnStop);
  $('to-origin').title='返回'+stations[returnStop].name;
  $('station').textContent=destination<0?(current().id==='04'?'井台':current().name):
    current().name+' · 前往'+stations[destination].name;
  draw();paintMap();
}
function stopTravel(){
  clearTimeout(travelTimer);
  destination=-1;
  updateTravel();
}
function scheduleTravel(){
  clearTimeout(travelTimer);
  if(destination<0 || !ready)return;
  travelTimer=setTimeout(()=>{
    if(index===destination){stopTravel();return;}
    selectStation(index+Math.sign(destination-index),true,null,true);
  },850);
}
function travelTo(target){
  if(!current()||target===destination)return;
  destination=target;updateTravel();scheduleTravel();
}
$('to-tent').onclick=()=>{
  if(destination<0) returnStop=index;
  travelTo(stations.length-1);
};
$('to-origin').onclick=()=>travelTo(returnStop);
function selectStation(next,notify=false,restore=null,automatic=false){
  if(next<0||next>=stations.length)return;
  if(twoRound && !automatic && index>=0 && next!==index){stopTravel();returnStop=index;}
  const oldZone=current()?.zone;
  index=next;
  const s=current();
  yaw=restore?.yaw??s.yaw;pitch=restore?.pitch??s.pitch;
  const stop=twoRound&&Object.values(storyStops).find(stop=>stop.id===s.id);
  if(stop&&!restore){
    const [dx,dy,dz]=data.actors[stop.person].map((value,i)=>value-s.eye[i]);
    yaw=Math.atan2(dx,dy);pitch=Math.atan2(dz,Math.hypot(dx,dy));
  }
  $('station').dataset.id=s.id;
  $('station').textContent=twoRound?(s.id==='04'?'井台':s.name):(s.secondView?'04 上 · 井边':s.id==='04b'?'04 下 · '+s.name:s.id+' · '+s.name);
  setGroundPaths();
  $('zone').value=twoRound?(s.id==='16'?'tent':s.zone==='clerk'?'medical':s.zone):s.zone;
  if(embedded&&!twoRound&&notify&&oldZone!==s.zone){
    pendingArea.push(s.zone);
    post({type:'jieting-area',id:s.zone});
  }
  if(notify)savePose();
  refresh();
  updateTravel();scheduleTravel();
}
const imageCache=new Map();
function readImage(file){
  let pending=imageCache.get(file);
  if(!pending){
    const img=new Image();img.src=file;
    pending=img.decode().then(()=>img);
    pending.catch(()=>{if(imageCache.get(file)===pending)imageCache.delete(file);});
  }
  imageCache.delete(file);imageCache.set(file,pending);
  while(imageCache.size>3)imageCache.delete(imageCache.keys().next().value);
  return pending;
}
const imageFor=s=>twoRound?(s.twoRoundImage||s.variants?.[1]||s.image):(s.variants?.[stage()]||s.image);
function reportReady(gl){if(embedded)post({type:twoRound?'two-map-ready':'map-ready',gl});}
function refresh(){
  const s=current();
  if(!s)return;
  const file=imageFor(s);
  if(file!==desired){
    desired=file;ready=false;const request=++revision;
    note('载入'+s.name+'…');
    readImage(file).then(image=>{
      if(request!==revision)return;
      scene.setImage(image);ready=true;note('');scheduleTravel();
      $('panorama').dataset.image=file;draw();
      for(const neighbor of [stations[index-1],stations[index+1]]){
        if(neighbor)readImage(imageFor(neighbor)).catch(()=>{});
      }
    }).catch(()=>{if(request===revision){stopTravel();note('全景载入失败，请刷新重试。');reportReady(false);}});
  }
  $('road').hidden=!['07','12'].includes(s.id);
  $('ready').hidden=twoRound||embedded||round!==2;
  buildPins();draw();
}
function setArea(zone,hidden=[],ctx={}){
  if(!current()||!Object.hasOwn(entry,zone))return;
  $('zone').disabled=false;
  round=ctx.round??round;done=new Set(ctx.done||[]);excluded=new Set(hidden);
  const restore=ctx.view;
  const saved=restore&&stations.findIndex(s=>s.id===restore.station&&s.zone===zone);
  if(Number.isInteger(saved)&&saved>=0&&[restore.yaw,restore.pitch].every(Number.isFinite)){
    selectStation(saved,false,restore);return;
  }
  if(pendingArea.length&&pendingArea[0]===zone){pendingArea.shift();refresh();return;}
  if(zone!==current().zone)selectStation(stations.findIndex(s=>s.id===entry[zone]));
  else refresh();
}
window.setArea=setArea;
window.setCampSpots=entries=>{spots=entries;refresh();};
function speak(name,button){
  const line=lineFor(name);
  if(embedded){post({type:'jieting-chat',speaker:name,line});return;}
  showReading(name,line,button);
}
function showReading(name,line,button){
  focusSource=button;$('speaker').textContent=name;$('line').textContent=line;
  $('speech').hidden=false;$('speech').focus();
}
function closeSpeech(){
  if(previewLines.length){
    const next=previewLines.shift();$('speaker').textContent=next.speaker;$('line').textContent=next.text;return;
  }
  $('speech').hidden=true;focusSource?.focus();focusSource=null;}
let roadChats,previewLines=[];
$('road').onclick=()=>{
  const station=current().id;
  if(embedded){post({type:twoRound?'two-map-chat':'jieting-road-chat',station});return;}
  const chat=roadChats?.[station];
  if(chat){const first=chat.lines[0];previewLines=chat.lines.slice(1);showReading(first.speaker||chat.speaker,first.text||first,$('road'));}
};
function buildPins(){
  const s=current(),pins=$('pins');
  pins.replaceChildren();buttons=[];
  function add(id,label,world,task,activate){
    if(!world)return;
    // At the well the awning blocks the yard. Its people are reached from the next eye.
    if(s.secondView && world!==data.actors['汲水卒'] && world!==data.spots.well)return;
    const el=document.createElement('button');el.className='pin'+(task?' task':'');el.dataset.id=id;
    const caption=document.createElement('span');caption.textContent=label;
    el.setAttribute('aria-label',label);el.append(document.createElement('i'),caption);
    el.onclick=()=>activate(el);pins.append(el);
    const person=Object.keys(data.actors).find(name=>data.actors[name]===world);
    buttons.push({el,world,person});
  }
  if(s.zone==='overview'&&!twoRound){
    const zoneNames={water:twoRound?storyStops.water.label:'山脚水站',cook:'半山灶棚',clerk:twoRound?storyStops.medical.label:'山上营务帐'};
    for(const [zone,world] of Object.entries(data.landmarks))
      add(zone,zoneNames[zone],world,true,()=>jump(twoRound&&zone==='clerk'?'medical':zone));
    return;
  }
  const roadName={'07':'抬水卒','12':'山道挑夫'}[s.id];
  if(roadName)add('road-'+s.id,roadName,data.actors[roadName],false,()=>$('road').click());
  if(twoRound){
    for(const [place,stop] of Object.entries(storyStops)){
      if(stop.id!==s.id)continue;
      const name=place==='tent'?stop.label:stop.person;
      add(place,name,data.actors[stop.person],true,()=>{
        if(embedded)post({type:'two-map-visit',place});
        else note(name);
      });
    }
    return;
  }
  const activeActors=new Set();
  for(const spot of spots){
    if(spot.zone!==s.zone||spot.round!==round||done.has(spot.id)||excluded.has(spot.id))continue;
    const person=atPerson[spot.id]||(data.actors[spot.speaker]?spot.speaker:null)||(spot.id==='well'?'汲水卒':null);
    if(person)activeActors.add(person);
    const closed=(spot.id==='stock'&&done.has('grain-for-lodging'))||(spot.id==='grain-for-lodging'&&done.has('stock'));
    add(spot.id,closed?person:[person,activeNames[spot.id]||spot.name].filter(Boolean).join(' · '),
      (person&&data.actors[person])||data.spots[spot.id],!closed,button=>{
        if(closed)speak(person,button);
        else if(embedded)post({type:'jieting-spot',id:spot.id});
        else note(spot.name);
      });
  }
  // Give the current errand priority. Scenery actors do not all open conversations.
  if(activeActors.size||roadName)return;
  const localSpeaker={
    '03':'老驮夫','04':'汲水卒','04b':'陈茂','05':'收筐人',
    '09':'贺丰','10':'炊卒','15':'孟安','16':'掌书记'
  }[s.id];
  if(localSpeaker)add('npc-'+localSpeaker,localSpeaker,data.actors[localSpeaker],false,button=>speak(localSpeaker,button));
}
let groundPaths=[],routes=[],localMap=false;
const mapDialog=$('route-map');
function paintMap(){
  if(!mapDialog.open)return;
  const s=current(),name=s.secondView?'井边':s.name;
  $('route-title').textContent=localMap?({water:'水站小图',cook:'灶棚小图',clerk:'帐前小图'})[s.zone]:'街亭山营路线';
  $('route-scope').hidden=s.zone==='overview';
  $('route-scope').textContent=localMap?'看全营':'看分营';
  const caption='当前位置 · '+name+'　相邻道路 · '+groundPaths.map(p=>p.name).join('、');
  $('route-caption').textContent=caption;
  $('route-drawing').setAttribute('aria-label',caption);
  drawRouteMap($('route-drawing'),stations,routes,s,localMap,yaw,destination);
}
$('route-open').onclick=()=>{localMap=false;mapDialog.showModal();paintMap();};
$('route-close').onclick=()=>mapDialog.close();
$('route-scope').onclick=()=>{localMap=!localMap;paintMap();};
window.addEventListener('resize',paintMap);
function setGroundPaths(){
  const from=current(),paths=new Map();
  for(const {a,b,points} of routes){
    if(a===from.id)paths.set(b,points[1]);
    if(b===from.id)paths.set(a,points.at(-2));
  }
  const endpoints=[stations[index-1]?.id,stations[index+1]?.id];
  const sides=[...paths.keys()].filter(id=>!endpoints.includes(id));
  groundPaths=[];
  $('route-open').hidden=false;
  $('route-open').setAttribute('aria-label','打开营地地图，当前位置：'+(from.secondView?'井边':from.name));
  for(const [i,id] of ['prev','next','branch','crossing'].entries()){
    const target=[...endpoints,...sides][i];
    const destination=paths.has(target)?stations.findIndex(s=>s.id===target):-1;
    const el=$(id),to=stations[destination];
    el.disabled=!to;el.hidden=!to;
    if(!to)continue;
    const forward=destination>index;
    const onward=twoRound&&({'07':forward?'半山灶棚':'山脚水棚','12':forward?'帐前药帐':'半山灶棚'}[to.id]);
    const name=onward?'往'+onward:to.secondView?'井台':to.name;
    el.setAttribute('aria-label',onward?'经'+to.name+'去'+onward:'走到'+name);
    const label=document.createElement('span');label.textContent=twoRound?(forward?'上山 · ':'下山 · ')+name.replace(/^往/,''):name;
    el.replaceChildren(document.createElement('i'),label);
    el.onclick=()=>{selectStation(destination,true);$('view').focus({preventScroll:true});};
    const [x,y]=paths.get(target);
    const bearing=Math.atan2(x-from.eye[0],y-from.eye[1]);
    groundPaths.push({el,bearing,name});
  }
}
function drawGroundPaths(h){
  // Arrange footprints in perspective below the horizon. If two paths leave in
  // similar directions, separate their hit areas while retaining each arrow's bearing.
  const used=[];
  const vertical=Math.min(53,h*.09);
  for(const {el,bearing} of groundPaths){
    const angle=bearing-yaw;
    const slot=Math.round(angle/(Math.PI/4));
    const options=[0,-1,1,-2,2,-3,3,4];
    const positions=options.map(delta=>{
      const a=(slot+delta)*Math.PI/4;
      return {x:Math.round(Math.sin(a)*Math.min(165,h*.31)),y:16+vertical*(1+Math.cos(a))};
    });
    const chosen=positions.find(p=>used.every(q=>Math.abs(p.x-q.x)>=74||Math.abs(p.y-q.y)>=56));
    const point=chosen??positions[0];
    used.push(point);
    el.style.left='calc(50% + '+point.x+'px)';
    el.style.bottom=point.y+'px';
    el.style.setProperty('--bearing',angle+'rad');
    el.classList.toggle('on-route',destination>=0 && ((destination>index && el.id==='next')||(destination<index && el.id==='prev')));
    el.hidden=!ready||pitch>.52;
  }
}
function draw(){
  if(raf)return;
  raf=requestAnimationFrame(()=>{
    raf=0;const s=current();if(!s)return;
    const w=$('view').clientWidth,h=$('view').clientHeight;
    if(!w||!h)return;
    const camera=basis(yaw,pitch,w/h);
    if(ready)scene.draw(camera);
    drawGroundPaths(h);
    drawMiniMap($('mini-map'),stations,routes,s,yaw,destination);
    for(const item of buttons){
      const {el,world,person}=item;
      item.hit=null;
      const offset=world.map((v,i)=>v-s.eye[i]);
      const dot=v=>offset.reduce((sum,x,i)=>sum+x*v[i],0);
      const z=dot(camera.forward),x=(1+dot(camera.right)/z/camera.scale[0])/2,y=(1-dot(camera.up)/z/camera.scale[1])/2;
      el.hidden=!ready||z<=0||x<.015||x>.985||y<.025||y>.975||(s.zone!=='overview'&&Math.hypot(...offset)>36);
      if(!el.hidden){
        el.style.left=x*100+'%';el.style.top=y*100+'%';
      }
      if(ready&&person&&z>0&&Math.hypot(...offset)<=36){
        // The actor anchor sits near the face. Project head and feet separately
        // so pitching the camera also moves the body's hit area correctly.
        const projectHeight=dz=>{
          const depth=z+dz*camera.forward[2];
          return [(1+(dot(camera.right)+dz*camera.right[2])/depth/camera.scale[0])*w/2,
            (1-(dot(camera.up)+dz*camera.up[2])/depth/camera.scale[1])*h/2];
        };
        if(z<.5)continue;
        const head=projectHeight(.24),feet=projectHeight(person==='陈茂'?-.92:-1.40);
        const radius=Math.max(22,h*.37/(z*camera.scale[1])+8);
        item.hit={head,feet,radius};
      }
    }
  });
}
function jump(zone){
  const id=twoRound?(zone==='overview'?'01':storyStops[zone]?.id):entry[zone];
  if(id)selectStation(stations.findIndex(s=>s.id===id),true);
}
if(twoRound){
  document.body.classList.add('two-round');
  $('zone').hidden=true;$('help').hidden=true;
  $('to-tent').hidden=false;$('to-origin').hidden=false;
  const menu=$('zone');
  menu.replaceChildren(new Option('街亭全营','overview'));
  for(const [place,stop] of Object.entries(storyStops))menu.add(new Option(stop.label,place));
  window.addEventListener('message',event=>{
    if(event.origin!==location.origin||event.source!==parent)return;
    if(event.data?.type==='two-map-go')jump(event.data.place);
    if(event.data?.type==='two-map-pause')stopTravel();
  });
}
function look(dx,dy){
  yaw=Math.atan2(Math.sin(yaw+dx),Math.cos(yaw+dx));
  pitch=Math.max(-Math.PI/2+.001,Math.min(Math.PI/2-.001,pitch+dy));draw();
}
function blocked(){
  for(let host=window;host;host=host.parent){
    if(host.document.querySelector('dialog[open]')||host.frameElement?.closest('[inert],[hidden]'))return true;
    if(host===host.parent)break;
  }
  return false;
}
function onKey(e){
  if(!current()||e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||e.isComposing||blocked()||
    e.target.closest?.('select,input,textarea,dialog,[contenteditable]:not([contenteditable="false"])'))return;
  if(!$('speech').hidden){
    if([' ','Escape','Enter'].includes(e.key)){e.preventDefault();closeSpeech();}return;
  }
  if(e.code==='KeyE'&&ready){
    const view=$('view');
    let nearest=null,reach=Math.min(view.clientWidth,view.clientHeight)*.18;
    for(const {el} of buttons){
      if(el.hidden)continue;
      const distance=Math.hypot(el.offsetLeft-view.clientWidth/2,el.offsetTop-view.clientHeight/2);
      if(distance<reach){nearest=el;reach=distance;}
    }
    if(!nearest&&!$('road').hidden)nearest=$('road');
    if(nearest){e.preventDefault();if(!e.repeat)nearest.click();}
    return;
  }
  if(['KeyA','KeyD','KeyQ'].includes(e.code)){
    e.preventDefault();if(!e.repeat)selectStation(index+(e.code==='KeyA'?-1:1),true);return;
  }
  const direction={ArrowLeft:[-.09,0],ArrowRight:[.09,0],ArrowUp:[0,.075],ArrowDown:[0,-.075]}[e.key];
  if(direction){e.preventDefault();look(...direction);savePose();}
}
const hostField=window.frameElement?.closest('.field');
const markReading=()=>document.body.classList.toggle('reading',Boolean(hostField?.inert)||!$('speech').hidden);
const readingObserver=new MutationObserver(markReading);
if(hostField)readingObserver.observe(hostField,{attributes:true,attributeFilter:['inert']});
readingObserver.observe($('speech'),{attributes:true,attributeFilter:['hidden']});
markReading();
const listeners=new AbortController();
for(let host=window;host;host=host.parent){
  host.document.addEventListener('keydown',onKey,{signal:listeners.signal});
  if(host===host.parent)break;
}
window.addEventListener('pagehide',e=>{if(!e.persisted)listeners.abort();});
$('view').onpointerdown=e=>{
  if(!current()||e.button!==0||gesture||e.target.closest('button'))return;
  $('view').setPointerCapture(e.pointerId);gesture={id:e.pointerId,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,dragged:false};
};
$('view').onpointermove=e=>{
  if(gesture?.id!==e.pointerId)return;
  if(!gesture.dragged&&Math.hypot(e.clientX-gesture.startX,e.clientY-gesture.startY)<6)return;
  gesture.dragged=true;
  const gain=1.1/$('view').clientHeight;
  look((gesture.x-e.clientX)*gain,(e.clientY-gesture.y)*gain);
  gesture.x=e.clientX;gesture.y=e.clientY;
};
$('view').onpointerup=e=>{
  if(gesture?.id!==e.pointerId||gesture.dragged||blocked())return;
  const rect=$('view').getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top;
  let best=null,bestDistance=Infinity;
  for(const item of buttons){
    if(!item.hit)continue;
    const {head,feet,radius}=item.hit,dx=feet[0]-head[0],dy=feet[1]-head[1];
    const t=Math.max(0,Math.min(1,((x-head[0])*dx+(y-head[1])*dy)/(dx*dx+dy*dy||1)));
    const distance=Math.hypot(x-head[0]-t*dx,(y-head[1]-t*dy)*1.65);
    if(distance<=radius&&distance<bestDistance){best=item;bestDistance=distance;}
  }
  if(best){gesture=null;best.el.click();}
};
$('view').onlostpointercapture=()=>{if(gesture){gesture=null;savePose();}};
// Chromium can suppress the next synthesized click just after a captured touch drag.
for(const button of [$('prev'),$('next'),$('branch'),$('crossing'),$('road')]){
  button.addEventListener('touchend',event=>{
    if(event.touches.length)return;
    const touch=event.changedTouches[0];
    if(!button.contains(document.elementFromPoint(touch.clientX,touch.clientY)))return;
    event.preventDefault();button.click();
  },{passive:false});
}
$('speech').onclick=closeSpeech;
$('zone').onchange=e=>{jump(e.target.value);$('view').focus();};
$('round').onchange=$('supplied').onchange=()=>{
  round=Number($('round').value);done=new Set(round===2&&$('supplied').checked?['stock','well','beds']:[]);refresh();
};
window.addEventListener('resize',draw);
try{
  const json=async url=>{const r=await fetch(url);if(!r.ok)throw Error(url);return r.json();};
  const [manifest,anchors]=await Promise.all([json('./ridge-views.json'),json('./anchors.json')]);
  data=manifest;stations=data.stations;cast=anchors._cast;
  if(stations.length!==16||stations.some((s,i)=>s.id!==String(i+1).padStart(2,'0')))throw Error('山路机位不完整');
  stations=stations.flatMap(s=>s.secondView?[s,s.secondView]:[s]);
  if(twoRound){
    stations.find(s=>s.id==='16').name='马谡军帐';
    for(const stop of [storyStops.water,storyStops.cook,storyStops.medical]){
      stations.find(s=>s.id===stop.id).name=stop.label;
    }
  }
  routes=campRoutes(stations);
  if(twoRound)({stations,routes}=visitingRoute(stations,routes));
  scene=panoramaRenderer($('panorama'));
  if(!embedded){
    const story=await import('../story.js');
    spots=story.spots;roadChats=story.roadChats;
  }
  $('preview').hidden=twoRound||embedded;selectStation(0);
  if(twoRound||!embedded)$('zone').disabled=false;
  reportReady(true);
  onTerrainReady(()=>{draw();paintMap();});
}catch(error){console.error(error);note('营地全景载入失败，请刷新重试。');reportReady(false);}
