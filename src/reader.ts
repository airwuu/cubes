import type { SceneView } from './main';
import type { TransitionBeforePreparationEvent, TransitionBeforeSwapEvent } from 'astro:transitions/client';

type SceneController = Awaited<ReturnType<typeof import('./main').createScene>>;
let scene:SceneController|undefined;
let scenePromise:Promise<void>|undefined;
let cleanupReader=()=>{};
let navigation=0;
let nextIsTraversal=false;
const positions=new Map<string,number>();
let currentKey=location.pathname+location.search;
const view=():SceneView=>document.documentElement.dataset.view==='home'?'home':'blog';
const root=()=>document.querySelector<HTMLElement>('.reader-scroll');

function startScene(){
 if(scenePromise)return scenePromise;
 scenePromise=(async()=>{
  // Let the static page paint before compiling the renderer and physics modules.
  await new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));
  const {createScene}=await import('./main');
  const container=document.querySelector<HTMLElement>('#scene');
  if(!container)return;
  scene=await createScene(container,view());
  await scene.setView(view(),false);
  container.dataset.ready='true';
 })().catch(error=>{
  console.error('The interactive scene is unavailable; the static site remains usable.',error);
  document.querySelector('#scene canvas')?.remove();
  document.documentElement.classList.remove('scene-transition');
 });
 return scenePromise;
}

function scrollToHash(){
 if(!location.hash)return false;
 let id:string;try{id=decodeURIComponent(location.hash.slice(1));}catch{return false;}
 const element=document.getElementById(id);
 if(!element||!root()?.contains(element))return false;
 element.scrollIntoView({block:'start',behavior:'instant'});
 return true;
}

function initializeReader(){
 cleanupReader();
 const scroller=root();if(!scroller){cleanupReader=()=>{};return;}
 const controller=new AbortController();const signal=controller.signal;
 const toc=scroller.querySelector<HTMLDetailsElement>('.toc');
 const links=Array.from(scroller.querySelectorAll<HTMLAnchorElement>('.toc a[href^="#"]'));
 const entries=links.map(link=>({link,heading:document.getElementById(decodeURIComponent(link.hash.slice(1)))})).filter(entry=>entry.heading!==null);
 let scheduled=0;
 const update=()=>{
  scheduled=0;
  const total=scroller.scrollHeight-scroller.clientHeight;
  toc?.style.setProperty('--progress',`${total>0?scroller.scrollTop/total*100:0}%`);
  const top=scroller.getBoundingClientRect().top+50;
  let active=entries[0];
  for(const entry of entries){if(entry.heading!.getBoundingClientRect().top<=top)active=entry;else break;}
  for(const entry of entries){if(entry===active)entry.link.setAttribute('aria-current','location');else entry.link.removeAttribute('aria-current');}
  const label=toc?.querySelector('.toc-current');if(label)label.textContent=active?.link.textContent??'';
 };
 scroller.addEventListener('scroll',()=>{positions.set(currentKey,scroller.scrollTop);if(!scheduled)scheduled=requestAnimationFrame(update);},{passive:true,signal});
 const resize=new ResizeObserver(()=>{if(!scheduled)scheduled=requestAnimationFrame(update);});
 resize.observe(scroller);const inner=scroller.querySelector('.reader-inner');if(inner)resize.observe(inner);
 toc?.addEventListener('click',event=>{
  const link=(event.target as Element).closest<HTMLAnchorElement>('a[href^="#"]');if(!link)return;
  event.preventDefault();
  history.pushState(history.state,'',link.hash);
  if(toc)toc.open=false;
  scrollToHash();update();
 },{signal});
 window.addEventListener('hashchange',()=>{scrollToHash();update();},{signal});
 // An unavailable remote image should retain a readable caption rather than a broken icon.
 scroller.querySelectorAll<HTMLImageElement>('img').forEach(img=>{
  const unavailable=()=>{const note=document.createElement('p');note.className='media-unavailable';note.textContent=img.alt||'This image is currently unavailable.';img.replaceWith(note);};
  img.addEventListener('error',unavailable,{signal,once:true});
  if(img.complete&&!img.naturalWidth)unavailable();
 });
 if(!scrollToHash())scroller.scrollTop=nextIsTraversal?(positions.get(currentKey)??0):0;
 update();
 cleanupReader=()=>{controller.abort();resize.disconnect();if(scheduled)cancelAnimationFrame(scheduled);};
}

document.addEventListener('astro:before-preparation',event=>{
 const e=event as TransitionBeforePreparationEvent;
 if(root())positions.set(currentKey,root()!.scrollTop);
 nextIsTraversal=e.navigationType==='traverse';
 navigation++;
});
document.addEventListener('astro:before-swap',event=>{
 const e=event as TransitionBeforeSwapEvent;
 cleanupReader();
 if(scene&&e.newDocument.documentElement.dataset.view!==document.documentElement.dataset.view&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
  e.newDocument.documentElement.classList.add('scene-transition');
 }
});
document.addEventListener('astro:page-load',()=>{
 const token=navigation;
 currentKey=location.pathname+location.search;
 initializeReader();
 if(navigation>0&&!location.hash)document.querySelector<HTMLElement>('h1[tabindex]')?.focus({preventScroll:true});
 void startScene().then(async()=>{
  await scene?.setView(view());
  if(token===navigation)document.documentElement.classList.remove('scene-transition');
 });
});
// Initial event is emitted by ClientRouter; fallback also supports a page without it.
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>{initializeReader();void startScene();},{once:true});
else {initializeReader();void startScene();}
