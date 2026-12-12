import {zones} from './story.ts';
import {campaign} from './runtime.ts';

export const e=(v:unknown)=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
export function campPortrait(photo:string,name:string,cls:string,model:string){
 const library='./art/viewer/dialogue-portrait.js';
 if(!customElements.get('camp-portrait'))void import(library).catch(()=>{});
 return `<camp-portrait data-model="${e(model)}"><img class="${cls}" src="${e(photo)}" alt="${e(name)}"></camp-portrait>`;
}
// Keep the live WebGL canvas connected while the dialogue and its controls change.
export function renderCampPage(host:HTMLElement,markup:string){
 const template=document.createElement('template');
 template.innerHTML=markup;
 const next=template.content.firstElementChild;
 const current=host.firstElementChild;
 const portrait=current?.querySelector('camp-portrait');
 const nextPortrait=next?.querySelector('camp-portrait');
 if(current&&next&&portrait&&nextPortrait&&current.tagName===next.tagName
     &&portrait.getAttribute('data-model')===nextPortrait.getAttribute('data-model')
     &&portrait.querySelector('img')?.className===nextPortrait.querySelector('img')?.className){
   const stage=portrait.closest('.portrait-stage')??portrait;
   const nextStage=nextPortrait.closest('.portrait-stage')??nextPortrait;
   if(stage.parentNode===current&&nextStage.parentNode===next){
     for(const attr of Array.from(current.attributes))if(!next.hasAttribute(attr.name))current.removeAttribute(attr.name);
     for(const attr of Array.from(next.attributes))current.setAttribute(attr.name,attr.value);
     for(const node of Array.from(current.childNodes))if(node!==stage)node.remove();
     while(next.firstChild!==nextStage)current.insertBefore(next.firstChild!,stage);
     nextStage.remove();
     current.append(...Array.from(next.childNodes));
     return;
   }
 }
 host.replaceChildren(template.content);
}
export function returnLink(){
 if(!campaign)return '';
 const back=new URL(window.parent.location.href);back.searchParams.delete('scene');back.searchParams.delete('legacy');
 return `<a class="chapter-return" href="${e(back.pathname+back.search)}" target="_top">返回街亭主线</a>`;
}

export async function showCast(root:HTMLElement, area:string){
 const dialog=document.createElement('dialog');
 dialog.className='cast-view';
 dialog.setAttribute('aria-labelledby','cast-title');
 dialog.innerHTML=`<form method="dialog"><header><h2 id="cast-title">人物造型</h2><button type="button" class="cast-detail" disabled>看面部</button><button aria-label="关闭人物造型" autofocus>关闭</button></header></form>
 <div class="cast-figure"><img alt=""><model-viewer camera-controls disable-pan touch-action="pan-y"
   camera-orbit="0deg 90deg auto" min-camera-orbit="-15deg 85deg auto" max-camera-orbit="15deg 95deg auto"
   min-field-of-view="8deg" max-field-of-view="30deg" interaction-prompt="none" shadow-intensity="0"></model-viewer></div>
 <div class="cast-picker"><button type="button" aria-label="上一位" disabled>‹</button>
 <select aria-label="查看人物" disabled><option>载入人物…</option></select><button type="button" aria-label="下一位" disabled>›</button></div>`;
 const pick=dialog.querySelector('select')!, img=dialog.querySelector('img')!;
 const figure=dialog.querySelector('model-viewer') as HTMLElement & {getDimensions():{y:number}};
 const detail=dialog.querySelector<HTMLButtonElement>('.cast-detail')!;
 figure.addEventListener('load',()=>{figure.classList.add('ready');detail.disabled=false;});
 figure.addEventListener('error',()=>{figure.classList.remove('ready');detail.disabled=true;});
 detail.addEventListener('click',()=>{
   const zoom=detail.getAttribute('aria-pressed')!=='true';
   detail.setAttribute('aria-pressed',String(zoom));
   detail.textContent=zoom?'看全身':'看面部';
   figure.setAttribute('camera-target',zoom?`0m ${figure.getDimensions().y*.87}m 0m`:'auto auto auto');
   figure.setAttribute('field-of-view',zoom?'9deg':'30deg');
 });
 // Load the local renderer only when a player opens the cast. The poster also works without WebGL.
 const library='./art/viewer/model-viewer.min.js';
 void import(library).catch(()=>figure.classList.remove('ready'));
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 root.append(dialog);dialog.showModal();
 // The map export includes the named collections for background and conditional actors too.
 try{
   const response=await fetch('./camp-map/anchors.json');
   if(!response.ok)throw Error();
   const cast:Record<string,{zone:string}>=(await response.json())._cast;
   if(!dialog.open)return;
   pick.replaceChildren();
   for(const [area,zone] of Object.entries(zones)){
     const group=document.createElement('optgroup');
     group.label=zone.name;
     for(const [name,actor] of Object.entries(cast)){
       if(actor.zone===area)group.append(new Option(name,name));
     }
     pick.append(group);
   }
   if(!pick.length)throw Error();
 }catch{
   pick.replaceChildren(new Option('人物未载入，请关闭后重试'));
   return;
 }
 pick.disabled=false;
 const show=()=>{
   img.alt=pick.value;
   img.src=`./art/models/${pick.value}.webp`;
   detail.disabled=true;
   detail.textContent='看面部';
   detail.setAttribute('aria-pressed','false');
   figure.setAttribute('camera-target','auto auto auto');
   figure.classList.remove('ready');
   figure.setAttribute('alt',pick.value+'，可拖动查看左右侧面');
   figure.setAttribute('camera-orbit','0deg 90deg auto');
   figure.setAttribute('field-of-view','30deg');
   figure.setAttribute('src',`./art/models/${encodeURIComponent(pick.value)}.glb`);
 };
 pick.value=area==='clerk'?'掌书记':area==='cook'?'贺丰':'阿全';
 pick.addEventListener('change',show);
 const arrows=dialog.querySelectorAll<HTMLButtonElement>('.cast-picker button');
 arrows.forEach((button,index)=>{
   const direction=index===0?-1:1;
   button.disabled=false;
   button.addEventListener('click',()=>{
     pick.selectedIndex=(pick.selectedIndex+direction+pick.length)%pick.length;
     show();
   });
 });
 show();
}
