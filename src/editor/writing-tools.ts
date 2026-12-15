import {classHighlighter} from '@lezer/highlight';
import {EditorView, keymap, Decoration, ViewPlugin} from '@codemirror/view';
import {EditorState} from '@codemirror/state';
import {markdown, markdownKeymap} from '@codemirror/lang-markdown';
import {defaultKeymap, history, historyKeymap, indentWithTab} from '@codemirror/commands';
import {searchKeymap} from '@codemirror/search';
import {syntaxHighlighting, bracketMatching, syntaxTree} from '@codemirror/language';
const codeBlocks = ViewPlugin.fromClass(class {
 decorations;
 constructor(view: EditorView) { this.decorations = this.build(view); }
 update(update: import('@codemirror/view').ViewUpdate) {
  if (update.docChanged || update.viewportChanged || syntaxTree(update.startState) !== syntaxTree(update.state)) this.decorations = this.build(update.view);
 }
 build(view: EditorView) {
  const lines = new Set<number>();
  syntaxTree(view.state).iterate({enter(node) {
   if (node.name !== 'FencedCode' && node.name !== 'CodeBlock') return;
   for (let n = view.state.doc.lineAt(node.from).number; n <= view.state.doc.lineAt(node.to).number; n++) lines.add(view.state.doc.line(n).from);
  }});
  return Decoration.set([...lines].sort((a,b)=>a-b).map(from=>Decoration.line({class:'cm-code-block'}).range(from)));
 }
}, {decorations: plugin => plugin.decorations});
export function writingTools(form:HTMLFormElement){
 const source=form.elements.namedItem('body') as HTMLTextAreaElement;
 const mount=document.createElement('div');mount.className='writing-surface';source.after(mount);source.hidden=true;
 let syncing=false;
 const toolbar=document.createElement('div');toolbar.className='writing-toolbar';mount.before(toolbar);
 const stats=document.createElement('span');stats.className='writing-stats';stats.textContent='0 words · 1 min read';mount.after(stats);
 const insert=(before:string,after='')=>{const {from,to}=view.state.selection.main;const selected=view.state.sliceDoc(from,to);view.dispatch({changes:{from,to,insert:before+selected+after},selection:{anchor:from+before.length,head:from+before.length+selected.length}});view.focus();};
 const commands:[string,string,string][]=[['Heading','## ',''],['Bold','**','**'],['Italic','*','*'],['Link','[','](https://)'],['Code','`','`'],['Quote','> ',''],['List','- ',''],['Table','\n| Column | Column |\n| --- | --- |\n| Text | Text |\n',''],['Code block','\n```js\n','\n```\n'],['Diagram','\n```mermaid\nflowchart LR\n    A[Start] --> B[Finish]\n```\n',''],['Callout','\n:::note\n','\n:::\n']];
 for(const [label,before,after] of commands){const b=document.createElement('button');b.type='button';b.setAttribute('aria-label',label);b.title=label;
 const paths:Record<string,string>={Diagram:'M3 3h6v6H3zM15 15h6v6h-6zM6 9v9h9',Heading:'M4 5v14M14 5v14M4 12h10M18 16h3m-1-2v6',Bold:'M6 12h7a4 4 0 0 0 0-8H6v16h8a4 4 0 0 0 0-8',Italic:'M10 4h8M6 20h8M14 4l-4 16',Link:'M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2',Code:'m8 6-6 6 6 6m8-12 6 6-6 6',Quote:'M4 6h6v7H4v-7m6 7c0 4-2 5-4 5M14 6h6v7h-6v-7m6 7c0 4-2 5-4 5',List:'M9 6h12M9 12h12M9 18h12M3 6h1M3 12h1M3 18h1',Table:'M3 3h18v18H3zM3 9h18M9 3v18', 'Code block':'M3 3h18v18H3zM3 8h18m-11 4-3 3 3 3m6-6 3 3-3 3',Callout:'M3 3h18v14H8l-5 4V3m9 4v4m0 3h.01'};
 b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[label]+'"/></svg>';b.onclick=()=>insert(before,after);toolbar.append(b);}
 const upload=form.querySelector('.upload-button');if(upload)toolbar.append(upload);
 const draftSwitch=form.querySelector('.draft-switch');if(draftSwitch)toolbar.append(draftSwitch);
 const menu=document.createElement('select');menu.setAttribute('aria-label','Insert block');menu.hidden=true;menu.append(new Option('Insert a block…',''),...commands.map(([label],i)=>new Option(label,String(i))));toolbar.after(menu);
 menu.onchange=()=>{if(menu.value==='')return;const command=commands[Number(menu.value)];const pos=view.state.selection.main.head;view.dispatch({changes:{from:pos-1,to:pos,insert:''}});insert(command[1],command[2]);menu.hidden=true;menu.value='';};
 const view=new EditorView({parent:mount,state:EditorState.create({doc:source.value,extensions:[markdown(),history(),bracketMatching(),syntaxHighlighting(classHighlighter),codeBlocks,EditorView.lineWrapping,keymap.of([{key:'Mod-b',run:()=>{insert('**','**');return true;}},{key:'Mod-i',run:()=>{insert('*','*');return true;}},{key:'Mod-k',run:()=>{insert('[','](https://)');return true;}},...defaultKeymap,...historyKeymap,...searchKeymap,...markdownKeymap,indentWithTab]),EditorView.updateListener.of(update=>{if(!update.docChanged)return;source.value=update.state.doc.toString();const line=update.state.doc.lineAt(update.state.selection.main.head);menu.hidden=line.text.trim()!=='/';if(!syncing)source.dispatchEvent(new Event('input',{bubbles:true}));stats.textContent=`${source.value.trim().split(/\s+/).filter(Boolean).length} words · ${Math.max(1,Math.ceil(source.value.trim().split(/\s+/).length/220))} min read`;})]})});
 mount.addEventListener('keydown',e=>{if(e.key==='ArrowDown'&&!menu.hidden){e.preventDefault();menu.focus();}});
 const media=(files:FileList|null)=>{if(!files?.length)return;const input=document.querySelector<HTMLInputElement>('#upload')!;const transfer=new DataTransfer();transfer.items.add(files[0]);input.files=transfer.files;input.dispatchEvent(new Event('change'));};
 mount.addEventListener('paste',e=>{if(e.clipboardData?.files.length){e.preventDefault();media(e.clipboardData.files);}});mount.addEventListener('dragover',e=>e.preventDefault());mount.addEventListener('drop',e=>{if(e.dataTransfer?.files.length){e.preventDefault();media(e.dataTransfer.files);}});
 const sync=()=>{syncing=true;if(view.state.doc.toString()!==source.value)view.dispatch({changes:{from:0,to:view.state.doc.length,insert:source.value}});syncing=false;};
 form.addEventListener('editor:sync',sync);form.addEventListener('editor:insert',event=>insert((event as CustomEvent).detail));
 const database=new Promise<IDBDatabase>((resolve,reject)=>{const req=indexedDB.open('blog-editor',1);req.onupgradeneeded=()=>req.result.createObjectStore('drafts');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
 let dirty=false,timer:ReturnType<typeof setTimeout>;
 const snapshot=()=>{const data:any={fields:Object.fromEntries(new FormData(form)),draft:(form.elements.namedItem('draft') as HTMLInputElement).checked};form.dispatchEvent(new CustomEvent('editor:snapshot',{detail:data}));return data;};
 form.addEventListener('input',()=>{dirty=true;clearTimeout(timer);timer=setTimeout(()=>{void database.then(db=>{db.transaction('drafts','readwrite').objectStore('drafts').put(snapshot(),'working');}).catch(()=>{});},500);});
 void database.then(db=>{const r=db.transaction('drafts').objectStore('drafts').get('working');r.onsuccess=()=>{if(!r.result)return;const banner=document.createElement('div');banner.className='draft-recovery';banner.setAttribute('role','status');
const message=document.createElement('div');message.className='draft-recovery-message';
const title=document.createElement('strong');title.textContent='Unsaved draft';
const description=document.createElement('span');description.textContent='Restore your previous work or discard it.';
message.append(title,description);const actions=document.createElement('div');actions.className='draft-recovery-actions';banner.append(message,actions);for(const action of ['Restore','Discard']){const b=document.createElement('button');b.type='button';b.textContent=action;b.onclick=()=>{if(action==='Restore'){for(const [name,value] of Object.entries(r.result.fields||{})){const input=form.elements.namedItem(name) as HTMLInputElement;if(input)input.value=String(value);}(form.elements.namedItem('draft') as HTMLInputElement).checked=r.result.draft;form.dispatchEvent(new CustomEvent('editor:restore',{detail:r.result}));sync();source.dispatchEvent(new Event('input',{bubbles:true}));}else db.transaction('drafts','readwrite').objectStore('drafts').delete('working');banner.remove();};actions.append(b);}toolbar.before(banner);};}).catch(()=>{});
 const beforeUnload=(e:BeforeUnloadEvent)=>{if(dirty){e.preventDefault();}};window.addEventListener('beforeunload',beforeUnload);
 document.querySelector('#posts')!.addEventListener('change',e=>{if(dirty&&!confirm('Discard unsaved changes and switch posts?')){const picker=e.currentTarget as HTMLSelectElement;picker.value=picker.dataset.documentSlug||'';e.stopImmediatePropagation();return;}dirty=false;},{capture:true});
 form.addEventListener('editor:saved',()=>{dirty=false;clearTimeout(timer);void database.then(db=>db.transaction('drafts','readwrite').objectStore('drafts').delete('working'));});
 document.addEventListener('astro:before-swap',()=>{view.destroy();document.body.classList.remove('editor-preview');document.documentElement.style.removeProperty('--editor-width');window.removeEventListener('beforeunload',beforeUnload);},{once:true});
}
