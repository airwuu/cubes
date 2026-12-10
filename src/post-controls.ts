type SearchPost = {url:string;title:string;description:string;tags:string;text:string};
let index: Promise<SearchPost[]> | undefined;
export function initializeReaderControls(scroller: HTMLElement, signal: AbortSignal) {
 const workspace = scroller.closest<HTMLElement>('.glass-workspace'); if (!workspace) return;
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
 function highlight(element: HTMLElement, text: string, terms: string[]) {
  const lower=text.toLowerCase();let cursor=0;
  while(cursor<text.length) {
   let start=text.length,end=text.length;
   for(const term of terms){const at=lower.indexOf(term,cursor);if(at>=0&&(at<start||(at===start&&at+term.length>end))){start=at;end=at+term.length;}}
   element.append(document.createTextNode(text.slice(cursor,start)));
   if(start===text.length)break;
   const mark=document.createElement('mark');mark.textContent=text.slice(start,end);element.append(mark);cursor=end;
  }
 }
 function render() {
  if(!posts)return;
  const terms=input.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const matches=posts.map(post=>({post,score:terms.reduce((n,t)=>n+(post.title.toLowerCase().includes(t)?10:0)+(`${post.description} ${post.tags}`.toLowerCase().includes(t)?3:0),0)})).filter(({post})=>terms.every(t=>`${post.title} ${post.description} ${post.tags} ${post.text}`.toLowerCase().includes(t))).sort((a,b)=>b.score-a.score);
  results.replaceChildren();status.textContent=terms.length?`${matches.length} ${matches.length===1?'post':'posts'} found`:'Recent posts';
  for(const {post} of matches.slice(0,terms.length?matches.length:6)) {
   const li=document.createElement('li'),a=document.createElement('a'),title=document.createElement('strong'),excerpt=document.createElement('p');
   a.href=post.url;highlight(title,post.title,terms);
   const bodyMatches=terms.map(term=>post.text.toLowerCase().indexOf(term)).filter(at=>at>=0);
   const at=bodyMatches.length?Math.min(...bodyMatches):-1;
   const snippet=at>=0?`${at>60?'…':''}${post.text.slice(Math.max(0,at-60),at+160)}…`:post.description;
   highlight(excerpt,snippet,terms);
   if(terms.some(term=>post.tags.toLowerCase().includes(term))){const tags=document.createElement('p');tags.className='search-result-tags';highlight(tags,post.tags,terms);a.append(tags);}
   a.append(title,excerpt);li.append(a);results.append(li);
  }
 }
 async function load() {
  status.textContent='Loading posts…';retry.hidden=true;
  try {index ??= fetch('/search.json').then(r=>{if(!r.ok)throw Error('Search unavailable');return r.json();}).catch(e=>{index=undefined;throw e;});posts=await index;if(!signal.aborted)render();}
  catch {if(!signal.aborted){status.textContent='Search could not load. Please try again.';retry.hidden=false;}}
 }
 function close(restoreFocus = true) {
  dialog.hidden = true;
  if (restoreFocus) searchButton.focus();
  else if (dialog.contains(document.activeElement)) scroller.focus({preventScroll:true});
 }
 searchButton.addEventListener('click',()=>{expanded(true);dialog.hidden=false;input.focus();void load();},{signal});
 dialog.querySelector('.search-close')!.addEventListener('click',()=>close(),{signal});
 retry.addEventListener('click',()=>void load(),{signal});input.addEventListener('input',render,{signal});
 document.addEventListener('click',event=>{
  if(dialog.hidden)return;
  const path=event.composedPath();
  if(path.includes(dialog)||path.some(node=>node instanceof Element && node.matches('.glass-controls,.sidebar-toggle,.theme-toggle')))return;
  close(false);
 },{signal});
 document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&!dialog.hidden){event.preventDefault();event.stopImmediatePropagation();close();}
 },{signal,capture:true});
}
