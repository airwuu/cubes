type SearchPost = {url:string;title:string;description:string;tags:string;text:string};
let index: Promise<SearchPost[]> | undefined;
export function initializePostControls(scroller: HTMLElement, signal: AbortSignal) {
 const workspace = scroller.closest<HTMLElement>('.post-workspace'); if (!workspace) return;
 const controls = workspace.querySelector<HTMLElement>('.glass-controls')!;
 const expand = controls.querySelector<HTMLButtonElement>('.glass-expand')!;
 const actions = controls.querySelector<HTMLElement>('.glass-actions')!;
 const dialog = workspace.querySelector<HTMLElement>('.blog-search-dialog')!;
 const input = dialog.querySelector<HTMLInputElement>('input')!;
 const results = dialog.querySelector<HTMLOListElement>('ol')!;
 const status = dialog.querySelector<HTMLElement>('[role=status]')!;
 const retry = dialog.querySelector<HTMLButtonElement>('.search-retry')!;
 const searchButton = controls.querySelector<HTMLButtonElement>('.glass-search')!;
 let last = scroller.scrollTop, distance = 0, direction = 0, posts: SearchPost[] | undefined;
 const expanded = (value:boolean) => {controls.classList.toggle('collapsed', !value);actions.inert=!value;expand.setAttribute('aria-expanded',String(value));};
 expand.addEventListener('click',()=>expanded(true),{signal});
 scroller.addEventListener('scroll',()=>{
  const delta=scroller.scrollTop-last;last=scroller.scrollTop;
  if (!delta) return;
  const next=Math.sign(delta);distance=next===direction?distance+Math.abs(delta):Math.abs(delta);direction=next;
  if (!dialog.hidden || controls.contains(document.activeElement)) return;
  if(scroller.scrollTop<12) expanded(true);
  else if(distance >= (next>0?16:12)) expanded(next<0);
 },{signal,passive:true});
 controls.querySelector('.glass-theme')!.addEventListener('click',()=>workspace.querySelector<HTMLButtonElement>('.theme-toggle')!.click(),{signal});
 controls.querySelector('.glass-top')!.addEventListener('click',()=>scroller.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'}),{signal});
 function render() {
  if(!posts)return;
  const terms=input.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const matches=posts.map(post=>({post,score:terms.reduce((n,t)=>n+(post.title.toLowerCase().includes(t)?10:0)+(`${post.description} ${post.tags}`.toLowerCase().includes(t)?3:0),0)})).filter(({post})=>terms.every(t=>`${post.title} ${post.description} ${post.tags} ${post.text}`.toLowerCase().includes(t))).sort((a,b)=>b.score-a.score);
  results.replaceChildren();status.textContent=terms.length?`${matches.length} ${matches.length===1?'post':'posts'} found`:'Recent posts';
  for(const {post} of matches.slice(0,terms.length?matches.length:6)) {
   const li=document.createElement('li'),a=document.createElement('a'),title=document.createElement('strong'),excerpt=document.createElement('p');
   a.href=post.url;title.textContent=post.title;
   const at=terms.length?post.text.toLowerCase().indexOf(terms[0]):-1;
   excerpt.textContent=at>=0?`${at>60?'…':''}${post.text.slice(Math.max(0,at-60),at+160)}…`:post.description;
   a.append(title,excerpt);li.append(a);results.append(li);
  }
 }
 async function load() {
  status.textContent='Loading posts…';retry.hidden=true;
  try {index ??= fetch('/search.json').then(r=>{if(!r.ok)throw Error('Search unavailable');return r.json();}).catch(e=>{index=undefined;throw e;});posts=await index;if(!signal.aborted)render();}
  catch {if(!signal.aborted){status.textContent='Search could not load. Please try again.';retry.hidden=false;}}
 }
 const screen=workspace.closest<HTMLElement>('.tablet-screen')!;
 const background=()=>[...screen.querySelectorAll<HTMLElement>('.journal-sidebar,.sidebar-backdrop,.tablet-status-bar,.tablet-home-bar'),...workspace.children].filter((el):el is HTMLElement=>el instanceof HTMLElement && el!==dialog);
 const inertStates=new Map<HTMLElement,boolean>();
 function close(){dialog.hidden=true;for(const [el,state] of inertStates)el.inert=state;inertStates.clear();searchButton.focus();}
 searchButton.addEventListener('click',()=>{expanded(true);dialog.hidden=false;for(const el of background()){inertStates.set(el,el.inert);el.inert=true;}input.focus();void load();},{signal});
 dialog.querySelector('.search-close')!.addEventListener('click',close,{signal});
 retry.addEventListener('click',()=>void load(),{signal});input.addEventListener('input',render,{signal});
 dialog.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();}if(e.key==='Tab'){const items=[...dialog.querySelectorAll<HTMLElement>('button:not([hidden]),input,a')];const first=items[0],last=items.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}},{signal});
 signal.addEventListener('abort',()=>{for(const [el,state] of inertStates)el.inert=state;},{once:true});
}
