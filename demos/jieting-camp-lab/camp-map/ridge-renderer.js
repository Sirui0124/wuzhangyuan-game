const vertex = `attribute vec2 position;
varying vec2 screen;
void main(){screen=position;gl_Position=vec4(position,0.,1.);}`;
const fragment = `precision highp float;
varying vec2 screen;
uniform sampler2D panorama;
uniform vec2 scale;
uniform vec3 forward,right,up;
void main(){
  vec3 ray=normalize(forward+right*screen.x*scale.x+up*screen.y*scale.y);
  vec2 uv=vec2(fract(.5+atan(ray.x,ray.y)/6.28318530718),.5-asin(clamp(ray.z,-1.,1.))/3.14159265359);
  gl_FragColor=texture2D(panorama,uv);
}`;
export function panoramaRenderer(canvas){
  const gl=canvas.getContext('webgl',{alpha:false,antialias:false,depth:false});
  if(!gl)throw Error('当前浏览器无法显示全景');
  const program=gl.createProgram();
  for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program,shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const attribute=gl.getAttribLocation(program,'position');
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(attribute);gl.vertexAttribPointer(attribute,2,gl.FLOAT,false,0,0);
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,axis,gl.CLAMP_TO_EDGE);
  for(const filter of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,filter,gl.LINEAR);
  const uniforms=Object.fromEntries(['scale','right','up','forward'].map(k=>[k,gl.getUniformLocation(program,k)]));
  return {
    setImage(image){
      const limit=gl.getParameter(gl.MAX_TEXTURE_SIZE);
      if(image.width>limit){
        const scaled=document.createElement('canvas');
        scaled.width=limit;scaled.height=Math.round(image.height*limit/image.width);
        scaled.getContext('2d').drawImage(image,0,0,scaled.width,scaled.height);
        image=scaled;
      }
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,image);
    },
    draw(camera){
      const ratio=Math.min(devicePixelRatio,2);
      const width=Math.round(canvas.clientWidth*ratio),height=Math.round(canvas.clientHeight*ratio);
      if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
      gl.viewport(0,0,width,height);
      gl.uniform2fv(uniforms.scale,camera.scale);
      for(const key of ['forward','right','up'])gl.uniform3fv(uniforms[key],camera[key]);
      gl.drawArrays(gl.TRIANGLES,0,3);
    }
  };
}
export function basis(yaw,pitch,aspect){
  const sy=Math.sin(yaw),cy=Math.cos(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch);
  const halfHeight=Math.tan(Math.PI/6);
  return {scale:[halfHeight*aspect,halfHeight],right:[cy,-sy,0],up:[-sy*sp,-cy*sp,cp],forward:[sy*cp,cy*cp,sp]};
}
