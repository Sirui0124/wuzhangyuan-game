/* XY coordinates use the Blender ridge scene, north positive. Intermediate
   points follow the road controls in build_ridge.py, in travel order. */
const segments=[
  ['01','02',[[-12,10]]], ['02','03',[[-3,20],[-3.6,24.4]]],
  ['03','04',[[-8.6,26]]], ['04','04b',[]], ['04b','05',[[-6.4,28],[-4.5,32]]],
  ['03','05',[[-3.7,30]]], ['03','04b',[]],
  ['05','06',[[17,43],[47,49]]], ['06','07',[[28,67],[-12,75]]],
  ['07','08',[[-23,93],[16,104]]], ['08','09',[[33,122],[25,126]]],
  ['09','10',[[25,132]]], ['08','10',[[41,124],[39,132]]],
  ['10','11',[[20,149],[-21,157]]], ['11','12',[[-30,178],[8,186]]],
  ['12','13',[[30,205],[-7,213]]], ['13','14',[[-20,232]]],
  ['14','15',[]], ['15','16',[]]
];
export function campRoutes(stations){
  const byId=new Map(stations.map(s=>[s.id,s]));
  const active=byId.has('04b')?segments:[...segments,['04','05',[]]];
  return active.filter(([a,b])=>byId.has(a)&&byId.has(b)).map(([a,b,via])=>({
    a,b,points:[byId.get(a).eye.slice(0,2),...via,byId.get(b).eye.slice(0,2)]
  }));
}

// Keep stops with a destination or encounter. The road between them still follows
// the surveyed turns rather than cutting straight across the mountainside.
export function visitingRoute(stations,routes){
  const stops=new Set(['01','04','04b','07','09','12','15','16']);
  const legs=[];
  let start=stations[0].id, points=[];
  for(let i=1;i<stations.length;i++){
    const previous=stations[i-1].id, id=stations[i].id;
    const segment=routes.find(r=>r.a===previous && r.b===id);
    points.push(...(points.length?segment.points.slice(1):segment.points));
    if(stops.has(id)){legs.push({a:start,b:id,points});start=id;points=[];}
  }
  return {stations:stations.filter(s=>stops.has(s.id)),routes:legs};
}

const relief=new Image();
relief.src=new URL('./ridge-relief.png',import.meta.url).href;
export function onTerrainReady(redraw){
  if(relief.complete && relief.naturalWidth)redraw();
  else relief.addEventListener('load',redraw,{once:true});
}
const names={'01':'谷口','04':'井台','04b':'水棚','07':'歇肩处','09':'灶棚','12':'让路处','15':'药帐','16':'军帐'};
function chart(canvas,stations,routes,current,local,mini,yaw,destination){
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!h)return;
  const dpi=Math.min(2,devicePixelRatio),width=Math.round(w*dpi),height=Math.round(h*dpi);
  if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
  const c=canvas.getContext('2d');c.setTransform(width/w,0,0,height/h,0,0);
  const visible=local?stations.filter(s=>s.zone===current.zone):stations;
  const xs=visible.map(s=>s.eye[0]),ys=visible.map(s=>s.eye[1]);
  const west=local?Math.min(...xs)-18:-86,east=local?Math.max(...xs)+18:67;
  const south=local?Math.min(...ys)-12:-7,north=local?Math.max(...ys)+12:265;
  const k=Math.min((w-(mini?27:80))/(east-west),(h-(mini?17:37))/(north-south));
  const xy=([x,y])=>[w/2+(x-(west+east)/2)*k,h/2-(y-(south+north)/2)*k];
  c.fillStyle='#c1c6a8';c.fillRect(0,0,w,h);
  if(relief.complete&&relief.naturalWidth)c.drawImage(relief,...xy([-340,320]),680*k,385*k);
  c.lineCap='round';c.lineJoin='round';
  for(const [ink,weight] of [['#eee3bf',mini?3:7],['#8a6640',mini?1.25:2.6]]){
    c.strokeStyle=ink;c.lineWidth=weight;
    for(const route of routes){c.beginPath();route.points.forEach((p,i)=>c[i?'lineTo':'moveTo'](...xy(p)));c.stroke();}
  }
  if(destination>=0){
    const here=stations.indexOf(current),low=Math.min(here,destination),high=Math.max(here,destination);
    c.strokeStyle='#a34727';c.lineWidth=mini?2.5:4;
    for(const leg of routes.slice(low,high)){
      c.beginPath();leg.points.forEach((point,i)=>c[i?'lineTo':'moveTo'](...xy(point)));c.stroke();
    }
    const [x,y]=xy(stations[destination].eye);
    c.beginPath();c.arc(x,y,mini?4:6,0,Math.PI*2);c.fillStyle='#f9e4af';c.fill();c.stroke();
  }
  // Mark the three occupied terraces at their scene landmarks, independent of the camera stops.
  for(const [east,north] of [[-16,29],[21.3,129],[.2,256]]){
    const [x,y]=xy([east,north]),size=mini?2.8:5;
    c.save();c.translate(x,y);c.scale(size,size);
    for(const [dx,dy] of [[-1.6,-.8],[0,-1.8],[1.6,-.6]]){
      c.fillStyle='#785d41';c.strokeStyle='#eeddba';c.lineWidth=.22;c.beginPath();
      c.moveTo(dx-.85,dy+.3);c.lineTo(dx,dy-.8);c.lineTo(dx+.9,dy+.3);c.closePath();c.fill();c.stroke();
    }
    c.restore();
  }
  if(!mini && !local){
    c.font='14px KaiTi,serif';c.textBaseline='middle';c.fillStyle='#436666';
    c.fillText('山溪',...xy([-98,91]));
    c.fillStyle='#62694d';c.fillText('西侧林坡',...xy([-119,170]));
  }
  // Names sit on opposite sides where the well, shelters and upper tents adjoin.
  const positions={'01':[-1,4],'04':[-1,0],'04b':[1,0],'07':[-1,0],'09':[1,0],'12':[1,0],'15':[1,5],'16':[-1,-2]};
  const used=[];
  const label=(text,x,y,side,dy)=>{
    c.font=(mini?'bold 11px':'bold 14px')+' KaiTi,serif';c.textBaseline='middle';
    const len=c.measureText(text).width;
    const left=Math.max(3,Math.min(w-len-3,side>0?x+7:x-7-len));
    for(const offset of [dy,dy+15,dy-15,dy+30,dy-30]){
      const top=Math.max(9,Math.min(h-9,y+offset));
      if(used.some(([l,t,r])=>left<r+2&&left+len>l-2&&Math.abs(top-t)<14))continue;
      c.lineWidth=3;c.strokeStyle='#ede7cf';c.strokeText(text,left,top);c.fillStyle='#352f22';c.fillText(text,left,top);
      used.push([left,top,left+len]);return;
    }
  };
  for(const s of visible){
    const [x,y]=xy(s.eye),id=s.id;
    if(['04b','09','15','16'].includes(id)){
      c.fillStyle='#65513a';c.beginPath();c.moveTo(x-4,y+2);c.lineTo(x,y-4);c.lineTo(x+4,y+2);c.closePath();c.fill();
    }else if(!mini){c.fillStyle='#74664e';c.beginPath();c.arc(x,y,2.4,0,7);c.fill();}
  }
  const labelled=mini?['16','15','09','04b','01']:['16','15','09','04b','01','04','07','12'];
  for(const id of labelled){
    const s=visible.find(s=>s.id===id);if(!s)continue;
    const name=mini?names[id]:({'04b':'山脚水棚','09':'半山灶棚','15':'帐前药帐','16':'山顶军帐'}[id]??names[id]);
    label(name,...xy(s.eye),...positions[id]);
  }
  if(!mini && !labelled.includes(current.id))label(current.name,...xy(current.eye),1,0);
  const [px,py]=xy(current.eye);
  c.save();c.translate(px,py);c.rotate(yaw);
  c.beginPath();c.moveTo(0,-7);c.lineTo(5,5);c.lineTo(0,3);c.lineTo(-5,5);c.closePath();
  c.fillStyle='#a43c28';c.fill();c.strokeStyle='#fff6d8';c.lineWidth=1.4;c.stroke();c.restore();
}
export function drawRouteMap(canvas,stations,routes,current,local,yaw=current.yaw,destination=-1){chart(canvas,stations,routes,current,local,false,yaw,destination);}
export function drawMiniMap(canvas,stations,routes,current,yaw,destination=-1){chart(canvas,stations,routes,current,false,true,yaw,destination);}
