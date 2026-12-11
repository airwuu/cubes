import { initializeHomeBar } from './home-bar';
import { TabletExitState } from './tablet-exit-state';
import { prefetch } from 'astro:prefetch';
import { initializeReaderControls } from './post-controls';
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
  // Let the loading indicator paint before compiling the scene modules.
  await new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));
  const {createScene}=await import('./main');
  const container=document.querySelector<HTMLElement>('#scene');
  if(!container)return;
  scene=await createScene(container,view());
  scene.attachReader();
  await scene.setView(view(),false);
  await scene.ready;
  container.dataset.ready='true';
 })().catch(error=>{
  console.error('The interactive scene is unavailable; the static site remains usable.',error);
  document.querySelector('#scene canvas')?.remove();
  document.documentElement.classList.remove('scene-transition');
 }).finally(()=>document.documentElement.classList.remove('scene-loading'));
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
 initializeReaderControls(scroller, signal);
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
 initializeHomeBar(screen, signal, () => {
  resetExit(); cancelAnimationFrame(journeyFrame); scrollTarget=undefined;
  prefetch('/',{ignoreSlowConnection:true}); scene?.prepareHome();
 }, async () => {
  if(signal.aborted)return;
  if(scene&&sceneAvailable){await scene.closeToHome();if(!signal.aborted)await finishJourney();}
  else {const {navigate}=await import('astro:transitions/client');await navigate('/');}
 });
 const sidebar=document.querySelector<HTMLElement>('.journal-sidebar')!;
 const toggles=Array.from(document.querySelectorAll<HTMLButtonElement>('.sidebar-toggle'));
 const toggle=document.querySelector<HTMLButtonElement>('.sidebar-reopen')!;
 let collapsed=false;try{collapsed=localStorage.getItem('journal-sidebar')==='closed';}catch{}
 const layout=()=>{
  const wide=screen.clientWidth>=900;
  const visible=wide?!collapsed:screen.classList.contains('drawer-open');
  screen.classList.toggle('sidebar-closed',!visible);sidebar.inert=!visible;for(const button of toggles){button.setAttribute('aria-expanded',String(visible));button.setAttribute('aria-label',wide?(visible?'Collapse sidebar':'Expand sidebar'):(visible?'Close navigation':'Open navigation'));}
  const destination=document.querySelector(visible&&wide||document.querySelector('.glass-workspace')?'.sidebar-contents':'.compact-contents');
  if(toc&&destination&&toc.parentElement!==destination){destination.append(toc);toc.open=visible&&wide;}
 };
 const toggleSidebar=()=>{if(screen.clientWidth>=900){collapsed=!collapsed;try{localStorage.setItem('journal-sidebar',collapsed?'closed':'open');}catch{}}else screen.classList.toggle('drawer-open');layout();if(screen.classList.contains('drawer-open'))sidebar.querySelector<HTMLElement>('a')?.focus();};
 toggles.forEach(button=>button.addEventListener('click',toggleSidebar,{signal}));
 const close=()=>{screen.classList.remove('drawer-open');layout();toggle.focus();};
 document.querySelector('.sidebar-backdrop')?.addEventListener('click',close,{signal});
 screen.addEventListener('keydown',e=>{if(!screen.classList.contains('drawer-open'))return;if(e.key==='Escape'){e.stopPropagation();e.preventDefault();close();}if(e.key==='Tab'){const items=Array.from(sidebar.querySelectorAll<HTMLElement>('a,button,summary'));const first=items[0],last=items.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}},{signal});
 const shellResize=new ResizeObserver(layout);shellResize.observe(screen);layout();
 const search=document.querySelector<HTMLInputElement>('#post-search');
 if(search){document.querySelector<HTMLElement>('.journal-search')!.hidden=false;const status=document.querySelector<HTMLElement>('.search-status')!;const rows=Array.from(scroller.querySelectorAll<HTMLElement>('[data-search]'));const clear=document.querySelector<HTMLButtonElement>('.clear-search')!;const filter=()=>{clear.hidden=!search.value.length;const terms=search.value.toLowerCase().trim().split(/\s+/).filter(Boolean);let count=0;for(const row of rows){row.hidden=!terms.every(t=>row.dataset.search!.includes(t));if(!row.hidden)count++;}status.hidden=!terms.length;status.textContent=count?`${count} ${count===1?'post':'posts'}`:'No posts found. Try another search.';};filter();search.addEventListener('input',filter,{signal});document.querySelector('.clear-search')?.addEventListener('click',()=>{search.value='';filter();search.focus();},{signal});}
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
const exitGesture=new TabletExitState();
let exitFrame=0;
let closeTimer=0;
let exitGeneration=0;
function paintExit(){
 const indicator=document.querySelector<HTMLElement>('.tablet-exit');
 if(!indicator)return;
 indicator.hidden=exitGesture.phase==='idle';
 const ring=indicator.querySelector<SVGCircleElement>('.tablet-exit-fill');
 if(ring){
  const circumference=2*Math.PI*ring.r.baseVal.value;
  ring.style.strokeDasharray=`${circumference}px ${circumference}px`;
  ring.style.strokeDashoffset=`${circumference*(1-exitGesture.progress)}px`;
 }
 indicator.setAttribute('aria-valuenow',String(Math.round(exitGesture.progress*100)));
 indicator.closest('.tablet-screen')?.dispatchEvent(new Event('reader:paint'));
}
function resetExit(){
 exitGeneration++;clearTimeout(closeTimer);cancelAnimationFrame(exitFrame);exitFrame=0;
 exitGesture.reset();paintExit();
}
function chargeExit(delta:number){
 if(exitGesture.phase==='idle'){
  // Start the route request while the user is still confirming the exit.
  prefetch('/',{ignoreSlowConnection:true});
  scene?.prepareHome();
 }
 exitGesture.input(delta,performance.now());paintExit();
 cancelAnimationFrame(exitFrame);
 if(exitGesture.phase==='closing'){
  const generation=exitGeneration;
  closeTimer=window.setTimeout(async()=>{
   await scene?.closeToHome();
   if(generation===exitGeneration&&sceneAvailable)await finishJourney();
  },matchMedia('(prefers-reduced-motion: reduce)').matches?0:120);
 }else{
  const tick=()=>{exitGesture.advance(performance.now());paintExit();if(exitGesture.phase!=='idle')exitFrame=requestAnimationFrame(tick);};
  exitFrame=requestAnimationFrame(tick);
 }
}
let openedAt=0;
let sceneAvailable=true;
window.addEventListener('tablet:unavailable',()=>{sceneAvailable=false;resetExit();cancelAnimationFrame(journeyFrame);scrollTarget=undefined;});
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
 if(exitGesture.phase==='closing')return true;
 const current=scene.getProgress();
 if(current===0&&delta<0)return false;
 if(current===1){
  if(delta>=0||(root()?.scrollTop??0)>1||performance.now()-openedAt<600){resetExit();return false;}
  chargeExit(delta);return true;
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
 if(routePending||exitGesture.phase==='closing')return;
 resetExit();cancelAnimationFrame(journeyFrame);scrollTarget=undefined;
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
function excludesExit(target:EventTarget|null){
 return target instanceof Element&&Boolean(target.closest('pre, .toc[open], .blog-search-dialog, .journal-sidebar, input,textarea,select,[contenteditable]'));
}
window.addEventListener('wheel',event=>{
 if(event.ctrlKey||excludesExit(event.target)){if(exitGesture.phase!=='closing')resetExit();return;}
 const delta=event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?innerHeight:1);
 if(scrub(delta))event.preventDefault();
},{passive:false});
let touchY:number|undefined;
window.addEventListener('touchstart',event=>{touchY=event.touches.length===1&&!excludesExit(event.target)?event.touches[0].clientY:undefined;},{passive:true});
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
 if(exitGesture.phase==='closing'){event.preventDefault();return;}
 if(event.key==='Escape'&&scene&&scene.getProgress()>0){resetExit();cancelAnimationFrame(journeyFrame);scrollTarget=undefined;void scene.setView('home').then(finishJourney);event.preventDefault();}
 else if(['ArrowDown','PageDown','ArrowUp','PageUp',' '].includes(event.key)){
  if(scrub(event.key==='ArrowUp'||event.key==='PageUp'||event.shiftKey?-120:120))event.preventDefault();
 }
});
document.addEventListener('astro:before-preparation',()=>{cancelAnimationFrame(journeyFrame);scrollTarget=undefined;resetExit();});

window.addEventListener('beforeprint',()=>scene?.detachReader());
window.addEventListener('afterprint',()=>scene?.attachReader());

document.addEventListener('visibilitychange',()=>{if(document.hidden&&exitGesture.phase!=='closing')resetExit();});
