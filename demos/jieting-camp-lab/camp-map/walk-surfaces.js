// Shade the original Blender triangles with the three yard photographs. A photograph
// contributes only where its range agrees with this surface (e.g. behind a tent flap).
const vs=`attribute vec3 point,colour;
uniform vec3 eye,right,up,forward;uniform vec2 scale;
varying vec3 world,base;
void main(){world=point*.002;base=colour;vec3 d=world-eye;float z=dot(d,forward);
gl_Position=vec4(dot(d,right)*scale.x,dot(d,up)*scale.y,z*1.00005-.06,z);}`;
const fs=`precision highp float;
uniform vec3 eye,origin0,origin1,origin2,actor;
uniform sampler2D photo0,photo1,photo2,range0,range1,range2;
varying vec3 world,base;
vec4 sampleView(vec3 origin,sampler2D photo,sampler2D range){
  vec3 delta=world-origin;float d=length(delta);vec3 ray=delta/max(d,.001);
  vec2 uv=vec2(.5+atan(ray.x,ray.y)/6.2831853,.5-asin(clamp(ray.z,-1.,1.))/3.14159265);
  vec2 packedRange=texture2D(range,uv+vec2(.5/512.,.5/256.)).rg;
  float observed=dot(packedRange,vec2(652.8,2.55));
  float tolerance=.075+.019*d;
  float visible=1.-smoothstep(tolerance,tolerance*2.8,abs(d-observed));
  float angle=max(.01,dot(normalize(world-eye),ray));
  float weight=visible*pow(angle,6.)/(.26+dot(eye-origin,eye-origin));
  return vec4(texture2D(photo,uv).rgb*weight,weight);
}
void main(){
  vec4 lit=sampleView(origin0,photo0,range0)+sampleView(origin1,photo1,range1)+sampleView(origin2,photo2,range2);
  vec3 colour=mix(base,lit.rgb/max(lit.a,.000001),smoothstep(0.,.001,lit.a));
  vec2 foot=(world.xy-actor.xy)/vec2(.30,.23);
  float shadow=exp(-dot(foot,foot))*exp(-10.*abs(world.z-actor.z));
  gl_FragColor=vec4(colour*(1.-.36*shadow),1.);
}`;
export async function readSurfaces(zone){
  const response=await fetch('./walk-'+zone+'.mesh.gz');
  if(!response.ok)throw Error('yard surfaces');
  const raw=await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  if(!raw.byteLength||raw.byteLength%30!==0)throw Error('incomplete yard surfaces');
  return raw;
}
export class YardSurfaces{
  constructor(gl,compile){
    this.gl=gl;
    const program=gl.createProgram();this.program=program;
    gl.attachShader(program,compile(gl,gl.VERTEX_SHADER,vs));
    gl.attachShader(program,compile(gl,gl.FRAGMENT_SHADER,fs));
    gl.bindAttribLocation(program,0,'point');gl.bindAttribLocation(program,1,'colour');gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    this.uniform=Object.fromEntries(['eye','right','up','forward','scale','actor',...[0,1,2].flatMap(i=>['origin'+i,'photo'+i,'range'+i])].map(n=>[n,gl.getUniformLocation(program,n)]));
    this.buffer=gl.createBuffer();
  }
  set(data){
    this.count=data.byteLength/10;this.gl.bindBuffer(this.gl.ARRAY_BUFFER,this.buffer);
    this.gl.bufferData(this.gl.ARRAY_BUFFER,data,this.gl.STATIC_DRAW);
  }
  draw(scene){
    const gl=this.gl,u=this.uniform;
    gl.useProgram(this.program);
    gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);
    gl.enableVertexAttribArray(0);gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(0,3,gl.SHORT,false,10,0);gl.vertexAttribPointer(1,3,gl.UNSIGNED_BYTE,true,10,6);
    for(const name of ['eye','right','up','forward'])gl.uniform3fv(u[name],scene[name]);
    gl.uniform2f(u.scale,scene.focal*scene.canvas.clientHeight/scene.canvas.clientWidth,scene.focal);
    gl.uniform3f(u.actor,scene.x,scene.y,scene.ground(scene.x,scene.y));
    scene.meshes.forEach((mesh,i)=>{
      gl.uniform3fv(u['origin'+i],mesh.origin);
      gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,mesh.texture);gl.uniform1i(u['photo'+i],i);
      gl.activeTexture(gl.TEXTURE0+i+3);gl.bindTexture(gl.TEXTURE_2D,mesh.range);gl.uniform1i(u['range'+i],i+3);
    });
    gl.drawArrays(gl.TRIANGLES,0,this.count);
    gl.disableVertexAttribArray(1);gl.activeTexture(gl.TEXTURE0);
  }
}
