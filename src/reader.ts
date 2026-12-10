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
  scene.attachReader();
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
 const themeButton=document.querySelector<HTMLButtonElement>('.theme-toggle');
 const applyTheme=()=>{let theme='dark';try{theme=localStorage.getItem('journal-theme')==='light'?'light':'dark';}catch{} document.documentElement.dataset.theme=theme;themeButton?.setAttribute('aria-pressed',String(theme==='dark'));document.querySelector('.tablet-screen')?.dispatchEvent(new Event('reader:paint'));};
 applyTheme();
 themeButton?.addEventListener('click',()=>{const theme=document.documentElement.dataset.theme==='dark'?'light':'dark';try{localStorage.setItem('journal-theme',theme);}catch{}document.documentElement.dataset.theme=theme;themeButton.setAttribute('aria-pressed',String(theme==='dark'));document.querySelector('.tablet-screen')?.dispatchEvent(new Event('reader:paint'));},{signal});
 scroller.querySelector('.back-top')?.addEventListener('click',()=>scroller.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'}),{signal});
 const updateClock=()=>{
  const now=new Date();
  const clock=document.querySelector('[data-tablet-clock]');
  const date=document.querySelector('[data-tablet-date]');
  if(clock)clock.textContent=now.toLocaleTimeString([], {hour:'numeric',minute:'2-digit'});
  if(date)date.textContent=now.toLocaleDateString([], {weekday:'short',month:'short',day:'numeric'});
 };
 updateClock();
 const clockInterval=window.setInterval(updateClock,30_000);
 const toc=document.querySelector<HTMLDetailsElement>('.toc');
 const screen=document.querySelector<HTMLElement>('.tablet-screen')!;
 const sidebar=document.querySelector<HTMLElement>('.journal-sidebar')!;
 const toggles=Array.from(document.querySelectorAll<HTMLButtonElement>('.sidebar-toggle'));
 const toggle=document.querySelector<HTMLButtonElement>('.sidebar-reopen')!;
 const focus=document.querySelector<HTMLButtonElement>('.focus-toggle');
 let collapsed=false;try{collapsed=localStorage.getItem('journal-sidebar')==='closed';screen.classList.toggle('focus-mode',sessionStorage.getItem('journal-focus')==='true'&&!!focus);}catch{}
 const layout=()=>{
  const wide=screen.clientWidth>=900;
  const visible=!screen.classList.contains('focus-mode')&&(wide?!collapsed:screen.classList.contains('drawer-open'));
  screen.classList.toggle('sidebar-closed',!visible);sidebar.inert=!visible;for(const button of toggles){button.setAttribute('aria-expanded',String(visible));button.setAttribute('aria-label',wide?(visible?'Collapse sidebar':'Expand sidebar'):(visible?'Close navigation':'Open navigation'));}
  focus?.setAttribute('aria-pressed',String(screen.classList.contains('focus-mode')));if(focus)focus.textContent=screen.classList.contains('focus-mode')?'Exit focus':'Focus';
  const destination=document.querySelector(visible&&wide?'.sidebar-contents':'.compact-contents');
  if(toc&&destination&&toc.parentElement!==destination){destination.append(toc);toc.open=visible&&wide;}
 };
 const toggleSidebar=()=>{if(screen.clientWidth>=900){collapsed=!collapsed;try{localStorage.setItem('journal-sidebar',collapsed?'closed':'open');}catch{}}else screen.classList.toggle('drawer-open');screen.classList.remove('focus-mode');layout();if(screen.classList.contains('drawer-open'))sidebar.querySelector<HTMLElement>('a')?.focus();};
 toggles.forEach(button=>button.addEventListener('click',toggleSidebar,{signal}));
 const close=()=>{screen.classList.remove('drawer-open');layout();toggle.focus();};
 document.querySelector('.sidebar-backdrop')?.addEventListener('click',close,{signal});
 screen.addEventListener('keydown',e=>{if(!screen.classList.contains('drawer-open'))return;if(e.key==='Escape'){e.stopPropagation();e.preventDefault();close();}if(e.key==='Tab'){const items=Array.from(sidebar.querySelectorAll<HTMLElement>('a,button,summary'));const first=items[0],last=items.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}},{signal});
 focus?.addEventListener('click',()=>{const top=scroller.scrollTop;screen.classList.toggle('focus-mode');try{sessionStorage.setItem('journal-focus',String(screen.classList.contains('focus-mode')));}catch{}layout();scroller.scrollTop=top;},{signal});
 const shellResize=new ResizeObserver(layout);shellResize.observe(screen);layout();
 const search=document.querySelector<HTMLInputElement>('#post-search');
 if(search){document.querySelector<HTMLElement>('.journal-search')!.hidden=false;const status=document.querySelector<HTMLElement>('.search-status')!;const rows=Array.from(scroller.querySelectorAll<HTMLElement>('[data-search]'));const filter=()=>{const terms=search.value.toLowerCase().trim().split(/\s+/).filter(Boolean);let count=0;for(const row of rows){row.hidden=!terms.every(t=>row.dataset.search!.includes(t));if(!row.hidden)count++;}status.hidden=!terms.length;status.textContent=count?`${count} ${count===1?'post':'posts'}`:'No posts found. Try another search.';};search.addEventListener('input',filter,{signal});document.querySelector('.clear-search')?.addEventListener('click',()=>{search.value='';filter();search.focus();},{signal});}
 const links=Array.from(document.querySelectorAll<HTMLAnchorElement>('.toc a[href^="#"]'));
 const entries=links.map(link=>({link,heading:document.getElementById(decodeURIComponent(link.hash.slice(1)))})).filter(entry=>entry.heading!==null);
 let scheduled=0;
 const update=()=>{
  scheduled=0;
  const article=scroller.querySelector<HTMLElement>('article');
  const start=article?article.getBoundingClientRect().top-scroller.getBoundingClientRect().top+scroller.scrollTop:0;
  const total=article?article.offsetHeight-scroller.clientHeight:scroller.scrollHeight-scroller.clientHeight;
  const progress=Math.max(0,Math.min(100,total>0?(scroller.scrollTop-start)/total*100:100));
  document.querySelector<HTMLElement>('.shell-progress')?.style.setProperty('--progress',`${progress}%`);
  const topButton=scroller.querySelector<HTMLElement>('.back-top');if(topButton)topButton.hidden=scroller.scrollTop<300;
  const meter=scroller.querySelector<HTMLElement>('.article-progress');meter?.style.setProperty('--progress',`${progress}%`);meter?.setAttribute('aria-valuenow',String(Math.round(progress)));
  toc?.style.setProperty('--progress',`${total>0?scroller.scrollTop/total*100:0}%`);
  const top=scroller.getBoundingClientRect().top+90;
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
  if(toc)toc.open=(document.querySelector('.tablet-screen')?.clientWidth??0)>=900;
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
 cleanupReader=()=>{clearInterval(clockInterval);controller.abort();shellResize.disconnect();resize.disconnect();if(scheduled)cancelAnimationFrame(scheduled);};
}

document.addEventListener('astro:before-preparation',event=>{
 const e=event as TransitionBeforePreparationEvent;
 if(root())positions.set(currentKey,root()!.scrollTop);
 nextIsTraversal=e.navigationType==='traverse';
 navigation++;
});
document.addEventListener('astro:before-swap',event=>{
 const e=event as TransitionBeforeSwapEvent;
 cleanupReader();scene?.detachReader();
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
  scene?.attachReader();
  await scene?.setView(view());
  if(token===navigation)document.documentElement.classList.remove('scene-transition');
 });
});
// Initial event is emitted by ClientRouter; fallback also supports a page without it.
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>{initializeReader();void startScene();},{once:true});
else {initializeReader();void startScene();}

// The scene journey owns input only outside the readable screen, or at its top edge.
let journeyFrame=0;
let scrollTarget:number|undefined;
let routePending=false;
let upwardIntent=0;
let lastInput=0;
let openedAt=0;
let sceneAvailable=true;
window.addEventListener('tablet:unavailable',()=>{sceneAvailable=false;cancelAnimationFrame(journeyFrame);scrollTarget=undefined;});
window.addEventListener('tablet:available',()=>{sceneAvailable=true;void scene?.setView(view(),false);});
async function finishJourney(){
 if(!scene||routePending)return;
 const progress=scene.getProgress();
 const destination=progress===1&&view()==='home'?'/blog/':progress===0&&view()==='blog'?'/':null;
 if(!destination)return;
 routePending=true;
 try {const {navigate}=await import('astro:transitions/client');await navigate(destination);}
 catch {location.assign(destination);}
 finally {routePending=false;openedAt=performance.now();}
}
function scrub(delta:number){
 if(!scene||!sceneAvailable||routePending||delta===0)return false;
 const current=scene.getProgress();
 if(current===0&&delta<0)return false;
 if(current===1){
  if(delta>=0||(root()?.scrollTop??0)>1||performance.now()-openedAt<600){upwardIntent=0;return false;}
  const now=performance.now();if(now-lastInput>220)upwardIntent=0;lastInput=now;
  upwardIntent+=-delta;if(upwardIntent<65)return false;
 }
 const alreadyScrolling=scrollTarget!==undefined;
 if(!alreadyScrolling)cancelAnimationFrame(journeyFrame);
 if(matchMedia('(prefers-reduced-motion: reduce)').matches){
  cancelAnimationFrame(journeyFrame);
  scrollTarget=undefined;scene.setProgress(delta>0?1:0);void finishJourney();return true;
 }
 scrollTarget=Math.max(0,Math.min(1,(scrollTarget??current)+delta/1200));
 if(alreadyScrolling)return true;
 let previous=performance.now();
 const step=(now:number)=>{
  if(!scene||scrollTarget===undefined)return;
  const remaining=scrollTarget-scene.getProgress();
  // Time-based damping keeps wheels and trackpads equally smooth at any refresh rate.
  const alpha=1-Math.exp(-Math.min(now-previous,64)/90);previous=now;
  if(Math.abs(remaining)<.0005){
   scene.setProgress(scrollTarget);scrollTarget=undefined;void finishJourney();
  }else{
   scene.setProgress(scene.getProgress()+remaining*alpha);
   journeyFrame=requestAnimationFrame(step);
  }
 };
 journeyFrame=requestAnimationFrame(step);return true;
}

function openTablet(){
 if(!scene||!sceneAvailable){location.assign('/blog/');return;}
 if(routePending)return;
 cancelAnimationFrame(journeyFrame);scrollTarget=undefined;
 const from=scene.getProgress(),start=performance.now();
 const step=(now:number)=>{
  const t=Math.min(1,(now-start)/2200),ease=t*t*(3-2*t);
  scene!.setProgress(from+(1-from)*ease);
  if(t<1&&!matchMedia('(prefers-reduced-motion: reduce)').matches)journeyFrame=requestAnimationFrame(step);
  else {scene!.setProgress(1);void finishJourney();}
 };
 journeyFrame=requestAnimationFrame(step);
}
window.addEventListener('tablet:open',openTablet);
document.addEventListener('click',event=>{
 const target=(event.target as Element).closest('a[data-open-tablet]');
 if(!target||!scene||!sceneAvailable||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
 event.preventDefault();openTablet();
});
window.addEventListener('wheel',event=>{
 if(event.ctrlKey||event.target instanceof Element&&event.target.closest('pre, .toc[open]'))return;
 const delta=event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?innerHeight:1);
 if(scrub(delta))event.preventDefault();
},{passive:false});
let touchY:number|undefined;
window.addEventListener('touchstart',event=>{touchY=event.touches.length===1?event.touches[0].clientY:undefined;},{passive:true});
window.addEventListener('touchmove',event=>{
 if(touchY===undefined||event.touches.length!==1)return;
 const next=event.touches[0].clientY,delta=touchY-next;touchY=next;
 // A pointer captured by a cube retains its drag interaction.
 if(document.querySelector<HTMLCanvasElement>('#scene canvas')?.style.cursor==='grabbing')return;
 if(scrub(delta*1.8))event.preventDefault();
},{passive:false});
window.addEventListener('touchend',()=>{touchY=undefined;},{passive:true});
document.addEventListener('keydown',event=>{
 if(event.target instanceof Element&&event.target.closest('input,textarea,select,button,a,[contenteditable]'))return;
 if(event.key==='Escape'&&document.querySelector<HTMLDetailsElement>('.toc[open]')){document.querySelector<HTMLDetailsElement>('.toc')!.open=false;event.preventDefault();return;}
 if(event.key==='Escape'&&scene&&scene.getProgress()>0){cancelAnimationFrame(journeyFrame);scrollTarget=undefined;void scene.setView('home').then(finishJourney);event.preventDefault();}
 else if(['ArrowDown','PageDown','ArrowUp','PageUp',' '].includes(event.key)){
  if(scrub(event.key==='ArrowUp'||event.key==='PageUp'||event.shiftKey?-120:120))event.preventDefault();
 }
});
document.addEventListener('astro:before-preparation',()=>{cancelAnimationFrame(journeyFrame);scrollTarget=undefined;upwardIntent=0;});

window.addEventListener('beforeprint',()=>scene?.detachReader());
window.addEventListener('afterprint',()=>scene?.attachReader());
