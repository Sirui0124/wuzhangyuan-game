import {WalkScene} from './walk-scene.js';

const keys = new Set(['KeyW','KeyA','KeyS','KeyQ','KeyD']);
export function walkControls({grid,area,go,targets,arrivals,activate,say,refresh}) {
  const id=s=>document.getElementById(s);
  const layer=id('walk-layer'),canvas=id('walk-canvas'),button=id('walk-mode'),interact=id('interact');
  const held=new Set(), fingers=new Map();
  let scene,active=false,zone='',loaded=false,version=0,frame=0,time=0,nearest=null;
  let stickX=0,stickY=0,lastMouse=null;
  function blocked(){
    return document.hidden||!id('speech').hidden||window.frameElement?.closest('[inert]')||
      (window.parent!==window&&window.parent.document.querySelector('dialog[open]'));
  }
  function release(){
    if(document.pointerLockElement===canvas)document.exitPointerLock();
    lastMouse=null;
  }
  function stop(){
    held.clear();stickX=stickY=0;fingers.clear();
    cancelAnimationFrame(frame);frame=0;time=0;
    id('stick').firstElementChild.style.transform='';
    if(loaded)scene.move(0,0,0);
  }
  function overlays(){
    if(!loaded)return;
    nearest=null;
    for(const target of targets()){
      const p=scene.locate(target.world);
      if(p.distance>2.45||p.depth<=0||p.x<.06||p.x>.94||p.y<.02||p.y>1)continue;
      const score=p.distance+Math.abs(.5-p.x)*1.3;
      if(!nearest||score<nearest.score)nearest={...target,score};
    }
    interact.hidden=!nearest;
    if(nearest)interact.textContent=nearest.label+'　E';
    const people=id('walk-actors'),entries=arrivals();
    if(people.dataset.cast!==entries.map(p=>p.name).join('/')){
      people.dataset.cast=entries.map(p=>p.name).join('/');
      people.replaceChildren(...entries.map(p=>{
        const img=document.createElement('img');img.src='../art/models/'+encodeURIComponent(p.name)+'.webp';img.alt=p.name;return img;
      }));
    }
    entries.forEach((p,i)=>{
      const base=scene.locate(p.world),top=scene.locate([p.world[0],p.world[1],p.world[2]+1.7]);
      const img=people.children[i];img.hidden=base.depth<.35||base.x<-.1||base.x>1.1;
      if(!img.hidden)Object.assign(img.style,{left:base.x*100+'%',top:base.y*100+'%',height:(base.y-top.y)*120+'%'});
    });
  }
  function tick(now){
    frame=0;
    if(!loaded||blocked()){stop();release();return;}
    const dt=time?Math.min((now-time)/1000,.075):0;
    time=now;
    const right=Number(held.has('KeyQ')||held.has('KeyD'))-Number(held.has('KeyA'))+stickX;
    const forward=Number(held.has('KeyW'))-Number(held.has('KeyS'))+stickY;
    scene.move(right,forward,dt);overlays();
    if(held.size||stickX||stickY)frame=requestAnimationFrame(tick);
    else time=0;
  }
  function pump(){if(loaded&&!frame)frame=requestAnimationFrame(tick);}
  function leave(){
    version++;active=loaded=false;zone='';stop();release();
    layer.hidden=true;interact.hidden=true;id('aperture').hidden=false;
    button.textContent='步行';button.setAttribute('aria-pressed','false');refresh();say('');
  }
  async function enter(next){
    if(!next||next==='overview'){go('water');return;}
    if(zone===next){overlays();return;}
    const token=++version;
    if(loaded)stop();
    loaded=false;zone=next;
    say('正在进入营地…');
    try{
      scene??=new WalkScene(canvas,id('walk-actor'),grid());
      await scene.load(next,()=>token===version);
      if(token!==version)return;
      layer.hidden=false;id('aperture').hidden=true;loaded=true;
      canvas.dataset.zone=next;
      scene.draw();overlays();pump();say('');
    }catch(error){
      if(token!==version)return;
      console.error('Camp walk',error);leave();say('步行视野载入失败，可继续用地图走访。');
    }
  }
  function start(){
    if(active)return;
    active=true;button.textContent='看地图';button.setAttribute('aria-pressed','true');id('depth').hidden=true;
    enter(area());
  }
  button.onclick=()=>{if(active)leave();else start();id('view').focus({preventScroll:true});};
  function use(){
    if(blocked()||!nearest)return;
    stop();release();activate(nearest,interact);
  }
  interact.onclick=use;
  function distance(delta){if(loaded){scene.distance(delta);overlays();}}
  function keyDown(e){
    if(blocked())return false;
    if(keys.has(e.code)){
      e.preventDefault();start();held.add(e.code);pump();return true;
    }
    if(!active)return false;
    if(e.code==='KeyE'){e.preventDefault();if(!e.repeat)use();return true;}
    if(e.code==='Escape'){release();stop();return true;}
    if(e.code==='KeyR'){e.preventDefault();if(!e.repeat&&loaded)distance(scene.boom>2?-1:1);return true;}
    return false;
  }
  function turn(dx,dy){
    if(!loaded||blocked())return;
    scene.look(dx,dy);overlays();
  }
  canvas.addEventListener('pointerdown',e=>{
    e.stopPropagation();if(!loaded||blocked()||e.button!==0)return;
    id('help').open=false;id('view').focus({preventScroll:true});
    if(e.pointerType==='mouse'){
      lastMouse=[e.clientX,e.clientY];
      try{canvas.requestPointerLock?.()?.catch(()=>{});}catch{}
    }else{
      const rect=canvas.getBoundingClientRect();
      fingers.set(e.pointerId,{x:e.clientX,y:e.clientY,stick:e.clientX-rect.left<rect.width*.40});
      canvas.setPointerCapture(e.pointerId);
    }
  });
  canvas.addEventListener('pointermove',e=>{
    if(e.pointerType==='mouse'){
      if(document.pointerLockElement===canvas)return;
      if(lastMouse)turn(e.clientX-lastMouse[0],e.clientY-lastMouse[1]);
      lastMouse=[e.clientX,e.clientY];return;
    }
    const finger=fingers.get(e.pointerId);if(!finger)return;
    const dx=e.clientX-finger.x,dy=e.clientY-finger.y;
    if(finger.stick){
      const scale=Math.max(35,Math.hypot(dx,dy));stickX=dx/scale;stickY=-dy/scale;
      id('stick').firstElementChild.style.transform='translate('+stickX*20+'px,'+(-stickY*20)+'px)';
      pump();
    }else{turn(dx*1.6,dy*1.6);finger.x=e.clientX;finger.y=e.clientY;}
  });
  canvas.addEventListener('pointerleave',()=>{lastMouse=null;});
  function lift(e){
    if(fingers.get(e.pointerId)?.stick){stickX=stickY=0;id('stick').firstElementChild.style.transform='';pump();}
    fingers.delete(e.pointerId);
  }
  for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,lift);
  document.addEventListener('mousemove',e=>{
    if(document.pointerLockElement===canvas)turn(e.movementX,e.movementY);
  });
  document.addEventListener('pointerlockchange',()=>{lastMouse=null;if(!document.pointerLockElement)stop();});
  canvas.addEventListener('wheel',e=>{e.preventDefault();e.stopPropagation();distance(Math.sign(e.deltaY)*.25);},{passive:false});
  window.addEventListener('resize',()=>{if(loaded){scene.draw();overlays();}});
  return {get active(){return active;},keyDown,keyUp(code){held.delete(code);pump();},stop,release,distance,
    reset(){if(loaded){scene.reset();overlays();}},
    sync(next){if(!active)return;if(next==='overview'){leave();return;}enter(next);}
  };
}
