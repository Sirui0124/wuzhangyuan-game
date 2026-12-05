// The panorama supplies colour. Its Cycles distance pass puts the pixels back into
// the same metre-based coordinate system as the actors, terrain and investigation spots.
import {YardSurfaces,readSurfaces} from './walk-surfaces.js';
const tau = Math.PI * 2;
const limit = (value, low, high) => Math.max(low, Math.min(high, value));
const cache = new Map();
async function loadImage(url) {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}
async function readYard(zone) {
  const [metadata, colour, range] = await Promise.all([
    fetch('./walk-views.json').then(r => { if (!r.ok) throw Error('walk views'); return r.json(); }),
    loadImage('./walk-' + zone + '.webp'), loadImage('./walk-' + zone + '-range.webp')
  ]);
  return {...metadata[zone], colour, range};
}
async function readClearance(zone){
  const mask=await loadImage('./walk-'+zone+'-clearance.webp');
  const buffer=document.createElement('canvas');buffer.width=mask.width;buffer.height=mask.height;
  const ctx=buffer.getContext('2d',{willReadFrequently:true});ctx.drawImage(mask,0,0);
  return ctx.getImageData(0,0,mask.width,mask.height).data;
}
function shader(gl, type, source) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, source);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(sh));
  return sh;
}
const vertex = `attribute vec3 point;
uniform vec3 eye, origin, right, up, forward; uniform vec2 scale;
varying vec3 direction;
void main(){
  vec3 delta=point+origin-eye;
  float depth=dot(delta,forward);
  gl_Position=vec4(dot(delta,right)*scale.x,dot(delta,up)*scale.y,depth*1.00005-.06,depth);
  direction=point;
}`;
const fragment = `precision highp float; varying vec3 direction; uniform sampler2D photo;
void main(){
  vec3 ray=normalize(direction);
  vec2 uv=vec2(.5+atan(ray.x,ray.y)/6.2831853,.5-asin(clamp(ray.z,-1.,1.))/3.14159265);
  gl_FragColor=texture2D(photo,uv);
}`;

function terrainAt(grid, x, y) {
  const south = grid.worldY;
  let row = 0;
  while (row < south.length-2 && south[row+1] < -y) row++;
  const fy = limit((-y-south[row])/(south[row+1]-south[row]),0,1);
  const gx = limit((x-grid.x0)/grid.step,0,grid.columns-1);
  const col = Math.min(grid.columns-2,Math.floor(gx)), fx = gx-col;
  const sample = r => grid.values[r*grid.columns+col]*(1-fx)+grid.values[r*grid.columns+col+1]*fx;
  return sample(row)*(1-fy)+sample(row+1)*fy;
}
export function toWorld(grid, p) {
  const gy = limit((p[2]-grid.y0)/grid.step,0,grid.rows-1);
  const row = Math.min(grid.rows-2,Math.floor(gy)), t = gy-row;
  const y = -(grid.worldY[row]*(1-t)+grid.worldY[row+1]*t);
  return [p[0],y,terrainAt(grid,p[0],y)+p[1]];
}

export class WalkScene {
  constructor(canvas, actor, grid) {
    const gl = canvas.getContext('webgl', {alpha:false,antialias:false,powerPreference:'low-power'});
    if (!gl) throw Error('WebGL unavailable');
    this.gl=gl; this.canvas=canvas; this.actor=actor; this.grid=grid;
    const program=gl.createProgram();
    gl.attachShader(program,shader(gl,gl.VERTEX_SHADER,vertex));
    gl.attachShader(program,shader(gl,gl.FRAGMENT_SHADER,fragment));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    this.program=program;
    this.uniform=Object.fromEntries(['eye','origin','right','up','forward','scale'].map(name=>[name,gl.getUniformLocation(program,name)]));
    this.point=gl.getAttribLocation(program,'point');
    gl.enableVertexAttribArray(this.point);
    this.surfaces=new YardSurfaces(gl,shader);
    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(.45,.48,.46,1);
  }
  async load(zone, valid) {
    const names=[zone,zone+'-west',zone+'-east'];
    for(const name of cache.keys())if(!names.includes(name))cache.delete(name);
    const [data,horizon,clearance,yards]=await Promise.all([readSurfaces(zone),loadImage('./walk-'+zone+'-horizon.webp'),readClearance(zone),Promise.all(names.map(name=>{
      if(!cache.has(name))cache.set(name,readYard(name).catch(e=>{cache.delete(name);throw e;}));
      return cache.get(name);
    }))]);
    if(!valid())return;
    const gl=this.gl;
    for(const mesh of this.meshes||[]){
      gl.deleteTexture(mesh.texture);gl.deleteTexture(mesh.range);
    }
    this.yard=yards[0];
    this.clearance=clearance;
    this.meshes=yards.map(yard=>({origin:yard.eye.map((v,i)=>v-this.yard.eye[i]),
      texture:this.upload(yard.colour,gl.LINEAR),range:this.upload(yard.range,gl.NEAREST)}));
    if(this.horizon)gl.deleteTexture(this.horizon);
    this.horizon=this.upload(horizon,gl.LINEAR);
    this.surfaces.set(data);
    if(!this.dome)this.dome=this.makeDome();
    this.reset();
  }
  makeDome(){
    const gl=this.gl,columns=64,rows=32,verts=[],indices=[];
    for(let j=0;j<=rows;j++){
      const v=j/rows, pitch=(.5-v)*Math.PI;
      for(let i=0;i<=columns;i++){
        const u=i/columns, yaw=(u-.5)*tau;
        const range=380;
        const hor=range*Math.cos(pitch);
        verts.push(Math.sin(yaw)*hor,Math.cos(yaw)*hor,Math.sin(pitch)*range);
        if(i&&j){
          const d=j*(columns+1)+i, b=d-columns-1;
          indices.push(b-1,d-1,b,b,d-1,d);
        }
      }
    }
    function buffer(target,data){
      const result=gl.createBuffer();gl.bindBuffer(target,result);gl.bufferData(target,data,gl.STATIC_DRAW);return result;
    }
    return {vertices:buffer(gl.ARRAY_BUFFER,new Float32Array(verts)),
      indices:buffer(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices)),count:indices.length};
  }
  upload(image,filter){
    const gl=this.gl,tex=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,filter);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,filter);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,image);
    return tex;
  }
  reset() {
    this.yaw=this.yard.yaw; this.pitch=-.22; this.boom=2.35; this.stride=0;
    this.x=0;this.y=0;
    const x=Math.sin(this.yaw), y=Math.cos(this.yaw);
    let placed=false;
    for(let radius=0;radius<=3&&!placed;radius+=.15){
      for(let i=0;i<12;i++){
        const angle=i*tau/12;
        const px=x*this.boom+radius*Math.sin(angle),py=y*this.boom+radius*Math.cos(angle);
        if(this.clear(px,py)){this.x=px;this.y=py;placed=true;break;}
      }
    }
    this.actor.style.backgroundPosition='0% 0%';
    this.draw();
  }
  ground(x,y){
    const [cx,cy]=this.yard.eye;
    return terrainAt(this.grid,cx+x,cy+y)-terrainAt(this.grid,cx,cy)-1.75;
  }
  clear(x,y,band=0){
    if(Math.hypot(x,y)>(band?15.5:13.5))return false;
    return this.clearance[4*(Math.round(y*8+128)*257+Math.round(x*8+128))+band]<128;
  }
  move(across,ahead,dt){
    const length=Math.hypot(across,ahead);
    if(!length){this.actor.style.backgroundPosition='0% 0%';return;}
    const step=1.75*dt/Math.max(1,length);
    const dx=(across*Math.cos(this.yaw)+ahead*Math.sin(this.yaw))*step;
    const dy=(ahead*Math.cos(this.yaw)-across*Math.sin(this.yaw))*step;
    const x=this.x,y=this.y;
    if(this.clear(x+dx,y+dy)){this.x+=dx;this.y+=dy;}
    else if(this.clear(x+dx,y))this.x+=dx;
    else if(this.clear(x,y+dy))this.y+=dy;
    const moved=Math.hypot(this.x-x,this.y-y);
    this.stride+=moved*(ahead<0?-5:5);
    const frame=moved?1+((Math.floor(this.stride)%8)+8)%8:0;
    this.actor.style.backgroundPosition=(frame*12.5)+'% '+(across<-.2?50:across>.2?100:0)+'%';
    this.draw();
  }
  look(dx,dy){
    this.yaw=(this.yaw+dx*.0032)%tau;
    this.pitch=limit(this.pitch-dy*.0025,-.48,.26);
    this.draw();
  }
  distance(change){
    this.boom=limit(this.boom+change,1.45,3.25);
    this.draw();
  }
  draw(){
    if(!this.meshes?.length)return;
    const {canvas,gl,yaw,pitch,uniform}=this;
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const pixel=Math.min(devicePixelRatio,1.5,1600/w);
    const width=Math.round(w*pixel),height=Math.round(h*pixel);
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
    const s=Math.sin(yaw),c=Math.cos(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch);
    let arm=.5;
    for(let d=.55;d<=this.boom+.10;d+=.10){
      if(!this.clear(this.x-s*d,this.y-c*d,1))break;
      arm=Math.min(this.boom,d);
    }
    const floor=this.ground(this.x,this.y);
    const cameraX=this.x-s*arm,cameraY=this.y-c*arm;
    this.eye=[cameraX,cameraY,this.ground(cameraX,cameraY)+1.75];
    this.right=[c,-s,0];this.up=[-s*sp,-c*sp,cp];this.forward=[s*cp,c*cp,sp];
    this.focal=1/Math.tan(Math.PI*.185);
    gl.viewport(0,0,width,height);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.program);
    for(const name of ['eye','right','up','forward'])gl.uniform3fv(uniform[name],this[name]);
    gl.uniform2f(uniform.scale,this.focal*h/w,this.focal);
    gl.bindBuffer(gl.ARRAY_BUFFER,this.dome.vertices);gl.vertexAttribPointer(this.point,3,gl.FLOAT,false,0,0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,this.dome.indices);
    gl.bindTexture(gl.TEXTURE_2D,this.horizon);
    gl.uniform3fv(uniform.origin,this.eye);
    gl.drawElements(gl.TRIANGLES,this.dome.count,gl.UNSIGNED_SHORT,0);
    this.surfaces.draw(this);
    const top=this.project([this.x,this.y,floor+1.72]),foot=this.project([this.x,this.y,floor]);
    const spriteHeight=(foot.y-top.y)*h*640/584;
    Object.assign(this.actor.style,{height:spriteHeight+'px',left:(foot.x*w)+'px',top:(foot.y*h+spriteHeight*23/640)+'px'});
    canvas.dataset.position=[this.x,this.y].map(n=>n.toFixed(3)).join(',');
    canvas.dataset.yaw=this.yaw.toFixed(4);
  }
  project(local){
    const d=local.map((n,i)=>n-this.eye[i]);
    const dot=b=>b[0]*d[0]+b[1]*d[1]+b[2]*d[2];
    const z=dot(this.forward);
    return {x:.5+.5*dot(this.right)*this.focal*this.canvas.clientHeight/this.canvas.clientWidth/z,
            y:.5-.5*dot(this.up)*this.focal/z, depth:z};
  }
  locate(world){
    const local=world.map((n,i)=>n-this.yard.eye[i]);
    return {...this.project(local),distance:Math.hypot(local[0]-this.x,local[1]-this.y)};
  }
}
