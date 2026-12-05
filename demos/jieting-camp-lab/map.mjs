// Chapter-specific geometry, in metres. The camp viewer supplies the WebGL renderer.
import { readFileSync } from 'node:fs';
import { zones, spots } from './story.ts';
const materials={earth:'968469',slope:'93815e',grass:'99936b',water:'779fa1',foam:'afc0b4',rock:'857969',far:'777f79',road:'bb9c72',wood:'72543a',lightwood:'b69462',cloth:'c5ad87',edge:'857257',red:'874e40',iron:'504c43',skin:'c09c77',coat:'717767',leaf:'748251',jar:'996f53',white:'d9caa7'};
const height=(x,z)=>Math.max(0,Math.min(9,(x+13)*.28+(28-z)*.055));
const objects=[];
function mesh(name,material,vertices,faces){objects.push({name,material,vertices,faces,layer:'landscape'});}
function post(name,x,y,z,r,h,material,r2=r,n=9){
 const vertices=[],faces=[];
 for(const [dy,rad] of [[0,r],[h,r2]])for(let i=0;i<n;i++){let a=i*2*Math.PI/n;vertices.push([x+Math.cos(a)*rad,y+dy,z+Math.sin(a)*rad]);}
 for(let i=0;i<n;i++){let j=(i+1)%n;faces.push([i,j,j+n,i+n]);}
 faces.push(Array.from({length:n},(_,i)=>i+n));mesh(name,material,vertices,faces);
}
function board(name,x,y,z,w,h,d,mat){
 const v=[[-1,0,-1],[1,0,-1],[1,0,1],[-1,0,1],[-1,1,-1],[1,1,-1],[1,1,1],[-1,1,1]].map(([a,b,c])=>[x+a*w/2,y+b*h,z+c*d/2]);
 mesh(name,mat,v,[[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7],[4,5,6,7]]);
}
function tent(x,z,w,d){
 const y=height(x,z);board('平整帐基',x,y-.7,z,w+.5,.8,d+.5,'earth');
 const pts=[[-1,0,-1],[1,0,-1],[1,0,1],[-1,0,1],[0,1,-1],[0,1,1]].map(([a,b,c])=>[x+a*w/2,y+.1+b*w*.62,z+c*d/2]);
 mesh('麻布帐', 'cloth',pts,[[0,4,5,3],[1,2,5,4],[0,1,4]]);
 board('帐脊',x,y+.1+w*.62,z,.17,.18,d+.45,'wood');
 post('帐柱',x,y,z+d/2,.1,w*.62,'wood');
}
function person(x,z){const y=height(x,z);post('衣摆',x,y,z,.43,1.1,'coat',.29);post('肩膀',x,y+1,z,.36,.34,'coat',.24);post('头',x,y+1.3,z,.23,.33,'skin');post('发髻',x,y+1.6,z,.22,.13,'iron',.13);}
function band(name,points,width,mat,offset=.08){
 const v=[],f=[];
 for(const [i,[x,z]] of points.entries()){let [px,pz]=points[Math.max(0,i-1)],[nx,nz]=points[Math.min(points.length-1,i+1)];let len=Math.hypot(nx-px,nz-pz)||1,dx=-(nz-pz)*width/len,dz=(nx-px)*width/len;for(const s of [-1,1]){let a=x+s*dx,b=z+s*dz;v.push([a,height(a,b)+offset,b]);}if(i)f.push([i*2-2,i*2-1,i*2+1,i*2]);}mesh(name,mat,v,f);
}
for(let x=-52;x<52;x+=4)for(let z=-40;z<60;z+=4){let p=[[x,z],[x+4,z],[x+4,z+4],[x,z+4]];mesh('坡地','grass',p.map(([a,b])=>[a,height(a,b)-.06,b]),[[0,1,2],[0,2,3]]);}
// Continuous, uneven ridges keep the silhouette connected when the camera turns.
for(const [radius,base,mat] of [[82,7,'slope'],[106,13,'far']]){
 const vertices=[],faces=[];
 for(let i=0;i<=80;i++){
  const a=(i%80)*Math.PI/40;
  const ridge=base+6*Math.sin(3*a+radius)+3*Math.cos(8*a)+2*Math.sin(11*a);
  for(const [r,y] of [[radius-31,-3],[radius-9,ridge*.52],[radius,ridge],[radius+12,ridge*.55]]){
   vertices.push([Math.cos(a)*r,y,Math.sin(a)*r]);
  }
  if(i)for(let j=0;j<3;j++){const k=(i-1)*4+j;faces.push([k,k+4,k+1],[k+1,k+4,k+5]);}
 }
 mesh('山脊',mat,vertices,faces);
}
band('溪水',[[-31,-40],[-28,-8],[-23,11],[-23,28],[-30,45],[-28,60]],3,'water');
band('溪岸小径',[[-14,30],[-10,21],[0,16],[8,19],[13,15],[18,12]],1.05,'road');
band('通往点名帐',[[0,16],[5,8],[1,2],[0,-7]],1.1,'road');
for(const [x,z,w,d] of [[18,5,5,7],[24,6,3,5],[-14,22,4,5],[0,-10,7,8],[-7,-12,4,5],[8,-13,4,5],[13,-9,4,5],[23,-3,4,6]])tent(x,z,w,d);
for(const [x,z] of [[-9,28],[-14,24],[21,10],[2,-1],[-3,1]])person(x,z);
for(const [x,z] of [[16,13],[17.3,13],[-16,29],[-17.2,29],[14,9]]){let y=height(x,z);post('陶缸',x,y,z,.45,.95,'jar',.65);post('缸口',x,y+.95,z,.56,.01,'iron');}
board('灶架',20,height(20,15),15,2.8,.7,1.6,'rock');post('铁锅',20,height(20,15)+.7,15,.75,.36,'iron',.9);
board('木筹',19.4,height(19.4,16)+.1,16,.5,.12,.19,'lightwood');
post('药篓',-4,height(-4,1),1,.46,.6,'lightwood',.6);for(let i=0;i<5;i++)post('草叶',-4+Math.sin(i)*.25,height(-4,1)+.54,1+Math.cos(i)*.25,.14,.46,'leaf',0);
board('案',4,height(4,-5),-5,2.4,.85,1.2,'wood');board('回条',4,height(4,-5)+.85,-5,.7,.03,.42,'white');
for(const [x,z] of [[19,6],[1,-6],[-11,22]]){let y=height(x,z);post('旗杆',x,y,z,.09,5,'wood');mesh('营旗','red',[[x,y+4.95,z],[x+1.7,y+4.7,z+.3],[x+1.55,y+3.65,z+.4],[x,y+3.9,z]],[[0,1,2,3]]);}
for(let i=0;i<29;i++){let x=-26+Math.sin(i*4)*2,z=-25+i*2.7;post('溪石',x,height(x,z),z,.35+(i%3)*.24,.3+(i%4)*.12,'rock',.24,6);}
for(let i=0;i<88;i++){
 const x=-47+((i*37)%93),z=-34+((i*61)%86);
 if(Math.abs(x+24)<5||(x>-19&&x<30&&z>-18&&z<35))continue;
 const y=height(x,z),h=2.3+(i%5)*.54;
 post('树干',x,y,z,.17,h*.65,'wood',.13);
 post('枝叶',x,y+h*.35,z,1+(i%3)*.24,h*.85,'leaf',.1,7);
}
const batches=new Map();
for(const o of objects){
 if(!batches.has(o.material))batches.set(o.material,{...o,vertices:[],faces:[]});
 const batch=batches.get(o.material),offset=batch.vertices.length;
 batch.vertices.push(...o.vertices);batch.faces.push(...o.faces.map(f=>f.map(i=>i+offset)));
}
export function mapPage(){
 const template=readFileSync(new URL('../../source-art/visuals/spatial/camp-v1/viewer-template.html',import.meta.url),'utf8');
 const overview={id:'overview',name:'街亭',mode:'explore',eye:[33,34,57],target:[0,4,12]};
 const model={objects:[...batches.values()],materials,cameras:[overview],routes:[]};
 const script=template.split('<script>')[1].split('</script>')[0].replace('/*__MODEL__*/',JSON.stringify(model)).replace('night?.055:.10,night?.085:.17,night?.11:.19','0.64,0.69,0.66');
 const locations=Object.fromEntries(Object.entries(zones).map(([k,v])=>[k,{...v,eye:[v.eye[0],v.eye[1]+height(v.look[0],v.look[2]),v.eye[2]],target:[v.look[0],v.look[1]+height(v.look[0],v.look[2]),v.look[2]]}]));
 const pins=[...Object.entries(zones).map(([id,x])=>({id,group:'overview',name:x.name,p:x.point})),...spots.map(s=>({id:s.id,group:s.zone,name:s.name,p:s.p}))].map(s=>({...s,p:[s.p[0],s.p[1]+height(s.p[0],s.p[2]),s.p[2]]}));
 return `<!doctype html><html lang="zh"><meta charset="utf-8"><style>*{box-sizing:border-box}body{margin:0;background:#767e70}canvas,#pins{position:absolute;inset:0;width:100%;height:100%;touch-action:none}#labels,#pins{pointer-events:none}button.pin{position:absolute;pointer-events:auto;transform:translate(-50%,-100%);font:16px KaiTi,serif;background:#242c24ed;color:#fff2cf;border:1px solid #bea977;padding:6px 10px;border-radius:3px;cursor:pointer;white-space:nowrap}.pin.local:not(:hover):not(:focus-visible){font-size:0;width:25px;height:25px;border-radius:50%;background:#63492e;}.local::before{content:'◇';font-size:15px}.pin:focus-visible{outline:3px solid white}</style><canvas id="gl"></canvas><canvas id="labels"></canvas><div id="pins"></div><div hidden>${['cameras','cameraName','cameraNote','coords','renderStatus','reset'].map(id=>'<div id="'+id+'"></div>').join('')}<input id="cutaway" type="checkbox"><input id="otherRoofs" type="checkbox" checked><input id="markers" type="checkbox"><select id="light"></select></div><script>${script}
const locations=${JSON.stringify(locations)}, pins=${JSON.stringify(pins)};
let group='overview',done=[];const drawScene=render;
render=function(){drawScene();if(!gl||!lastM)return;for(const b of document.querySelectorAll('.pin')){const pin=pins.find(s=>s.id===b.dataset.id);const xy=project(pin.p);b.hidden=pin.group!==group||done.includes(pin.id)||!xy;if(!b.hidden){b.style.left=xy[0]/glCanvas.width*100+'%';b.style.top=xy[1]/glCanvas.height*100+'%';}}};
for(const p of pins){const b=document.createElement('button');b.className='pin'+(p.group==='overview'?'':' local');b.dataset.id=p.id;b.textContent=p.name;b.title=p.name;b.onclick=()=>parent.postMessage({type:'jieting-spot',id:p.id},location.origin);document.querySelector('#pins').append(b);}
window.setArea=(id,completed)=>{group=id;done=completed;select(id==='overview'?model.cameras[0]:{...locations[id],id,mode:'explore'});render();};
render();window.addEventListener('resize',render);parent.postMessage({type:'map-ready',gl:!!gl},location.origin);
</script></html>`;
}
