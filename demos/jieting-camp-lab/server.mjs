import http from 'node:http';
import {spawn} from 'node:child_process';
import {readFile,readdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import ts from 'typescript';
import {mapPage} from './map.mjs';
import {campModules} from './modules.mjs';
const at=(file)=>new URL(file,import.meta.url);
const publicDir='../../GameStarter/web-demo/public/';
const scenes='../../source-art/visuals/runtime/scenes/jieting/jieting_';
const files={
 '/art/viewer/model-viewer.min.js':['art/viewer/model-viewer.min.js','text/javascript'],
 '/art/viewer/dialogue-portrait.js':['art/viewer/dialogue-portrait.js','text/javascript'],
 ...Object.fromEntries((await readdir(at('art/dialogue/'))).filter(name=>name.endsWith('.glb')).map(name=>['/art/dialogue/'+name,['art/dialogue/'+name,'model/gltf-binary']])),
 ...Object.fromEntries((await readdir(at('art/models/'))).filter(name=>name.endsWith('.glb')).map(name=>['/art/models/'+encodeURIComponent(name),['art/models/'+name,'model/gltf-binary']])),
 ...Object.fromEntries((await readdir(at('art/models/'))).filter(name=>name.endsWith('.webp')&&!name.endsWith('.working.webp')).map(name=>['/art/models/'+encodeURIComponent(name),['art/models/'+name,'image/webp']])),
 ...Object.fromEntries((await readdir(at('art/people/'))).filter(name=>name.endsWith('.webp')).map(name=>['/art/people/'+name,['art/people/'+name,'image/webp']])),
 '/':['index.html','text/html'], '/style.css':['style.css','text/css'],
 '/camp-map/index.html':['camp-map/index.html','text/html'],
 '/camp-map/viewer.js':['camp-map/viewer.js','text/javascript'],
 ...Object.fromEntries((await readdir(at('camp-map/'))).filter(name=>/^walk-[\w-]+\.(?:js|json|webp)$/.test(name)).map(name=>['/camp-map/'+name,['camp-map/'+name,name.endsWith('.webp')?'image/webp':name.endsWith('.js')?'text/javascript':'application/json']])),
 '/camp-map/anchors.json':['camp-map/anchors.json','application/json'],
 ...Object.fromEntries(['water','cook','clerk'].map(z=>['/camp-map/walk-'+z+'.mesh.gz',['camp-map/walk-'+z+'.mesh.gz','application/octet-stream']])),
 '/camp-map/guard-stride.webp':['camp-map/guard-stride.webp','image/webp'],
 ...Object.fromEntries(['overview','water','cook','clerk'].map(area=>[`/camp-map/${area}.webp`,[`camp-map/${area}.webp`,'image/webp']])),
 '/dialogue-ink.css':[publicDir+'dialogue-ink.css','text/css'], '/portrait-staging.css':[publicDir+'portrait-staging.css','text/css'],
 '/ui/dialogue-ink-wash-v1.png':[publicDir+'ui/dialogue-ink-wash-v1.png','image/png'],
 ...Object.fromEntries(campModules.map(x=>['/'+x+'.ts',[x+'.ts','ts']])),
 '/story.js':['story.ts','ts'],
 ...Object.fromEntries(['campaign-art.css','ui/campaign/material-atlas-v1.png','ui/campaign/ledger-frame.svg','ui/evidence-paper-v1.png','fonts/ending-brush.woff2'].map(name=>['/'+name,[publicDir+name,name.endsWith('.css')?'text/css':name.endsWith('.svg')?'image/svg+xml':name.endsWith('.woff2')?'font/woff2':'image/png']])),
 ...Object.fromEntries(['cook','water','clerk','dawn'].map(name=>['/art/'+name+'.webp',['art/'+name+'.webp','image/webp']])),
 '/media/scenes-jieting_masu_tent.png':[scenes+'masu_tent-v2.png','image/png'],
 '/media/characters-masu.png':['../../source-art/visuals/runtime/characters/masu/neutral-v1.png','image/png'],
 '/GameStarter/web-demo/src/game/dialogue-screen-input.ts':['../../GameStarter/web-demo/src/game/dialogue-screen-input.ts','ts'],
 ...Object.fromEntries(Object.entries({water:'water_path-v1',cook:'camp-v1',clerk:'wangping_camp-v1',tent:'masu_tent-v2',evening:'evening_camp-v1'}).map(([k,v])=>['/art/'+k,[scenes+v+'.png','image/png']])),
 '/art/masu':['../../source-art/visuals/runtime/characters/masu/neutral-v1.png','image/png']
};
let child,api;
async function apiAddress(){
 if(!api)api=(async()=>{
   try{const r=await fetch('http://127.0.0.1:8787/health',{signal:AbortSignal.timeout(800)});if((await r.json()).ok)return 'http://127.0.0.1:8787';}catch{}
   return await new Promise((resolve,reject)=>{
     child=spawn(process.execPath,[fileURLToPath(at('../../GameStarter/server/server.mjs'))],{env:{...process.env,PORT:'0'},windowsHide:true,stdio:['ignore','pipe','ignore']});
     const timer=setTimeout(()=>{child?.kill();reject(Error('代理启动超时'));},5000);
     let banner='';
     child.stdout.on('data',chunk=>{banner+=chunk.toString();const url=banner.match(/Game API: (http:\/\/127\.0\.0\.1:\d+)/);if(url){clearTimeout(timer);resolve(url[1]);}});
     child.once('error',err=>{clearTimeout(timer);api=undefined;reject(err);});
     child.once('exit',()=>{clearTimeout(timer);api=undefined;reject(Error('代理已退出'));});
   });
 })().catch(err=>{api=undefined;throw err;});
 return api;
}
process.on('exit',()=>child?.kill());
process.on('SIGTERM',()=>process.exit());
const map=mapPage();
const server=http.createServer(async(req,res)=>{
 const url=req.url.split('?')[0],send=(status,type,data)=>{if(!res.destroyed){res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-cache'});res.end(data);}};
 try{
   if(!['127.0.0.1','localhost'].includes((req.headers.host||'').split(':')[0]))return send(403,'text/plain','Local only');
   if(url==='/api/status'||url==='/api/respond'){
     const status=url==='/api/status';
     if(req.method!==(status?'GET':'POST'))return send(405,'text/plain','Method');
     if(!status&&(req.headers.origin!=='http://'+req.headers.host||!req.headers['content-type']?.startsWith('application/json')))return send(403,'text/plain','Origin');
     let bytes=0,chunks=[];for await(const c of req){bytes+=c.length;if(bytes>32768)return send(413,'text/plain','Size');chunks.push(c);}
     const abort=new AbortController();res.on('close',()=>abort.abort());
     const r=await fetch(await apiAddress()+(status?'/health':'/api/game/respond'),{method:req.method,headers:status?{}:{'Content-Type':'application/json'},body:status?undefined:Buffer.concat(chunks),signal:AbortSignal.any([abort.signal,AbortSignal.timeout(50000)])});
     return send(r.status,'application/json',status?JSON.stringify({configured:(await r.json()).configured===true}):await r.text());
   }
   if(req.method!=='GET')return send(405,'text/plain','Method');
   if(url==='/health')return send(200,'application/json','{"chapter":"jieting-camp-lab","campMap":true}');
   if(url==='/map')return send(200,'text/html;charset=utf-8',map);
   // New station renders can arrive while the standalone preview is open.
   if(/^\/camp-map\/ridge-[a-z0-9-]+\.(webp|json|js|css)$/.test(url)){
     const type={webp:'image/webp',json:'application/json',js:'text/javascript',css:'text/css'}[url.split('.').at(-1)];
     try{return send(200,type,await readFile(at(url.slice(1))));}
     catch(error){if(error.code==='ENOENT')return send(404,'text/plain','Not found');throw error;}
   }
   if(!Object.hasOwn(files,url))return send(404,'text/plain','Not found');
   const [file,type]=files[url],data=await readFile(at(file));
   if(type==='ts')return send(200,'text/javascript;charset=utf-8',ts.transpileModule(data.toString(),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText);
   send(200,type+(type.startsWith('text/')?';charset=utf-8':''),data);
 }catch{send(503,'application/json',JSON.stringify({error:'本地服务暂不可用'}));}
});
const port=Number(process.env.JIETING_PORT || 8934);
server.listen(port,'127.0.0.1',()=>console.log('街亭独立试玩 http://127.0.0.1:'+port+'/'));
