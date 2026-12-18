import type { AstroIntegration } from 'astro';
import { canSavePost, samePost } from './save-conflict.mjs';
// Resolve filesystem imports while Astro loads its config; its Vite runner closes afterward.
import { readdir, readFile, mkdir, writeFile, rename, lstat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import * as yaml from 'js-yaml';
export default function editor(): AstroIntegration {
 let renderer: any;
 const root=resolve('src/content/blog');
 const revision=(s:string)=>createHash('sha256').update(s).digest('hex');
 return {name:'local-editor',hooks:{
 'astro:config:setup':async({command,injectRoute,config})=>{if(command==='dev'){injectRoute({pattern:'/__editor/',entrypoint:'./src/editor/Page.astro'});renderer=await config.markdown.processor!.createRenderer(config.markdown);}},
 'astro:server:setup':({server})=>{server.middlewares.use('/__editor/api',async(req,res)=>{
 res.setHeader('Content-Type','application/json');
 try {
 if(req.method==='GET'){const posts=await Promise.all((await readdir(root)).map(async slug=>{try{const raw=await readFile(resolve(root,slug,'index.md'),'utf8');const match=raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/)!;return {slug,meta:yaml.load(match[1]),body:raw.slice(match[0].length),revision:revision(raw)};}catch{return null;}}));res.end(JSON.stringify(posts.filter(Boolean)));return;}
 if(req.method!=='POST'||req.headers.origin!==`http://${req.headers.host}`){res.statusCode=403;res.end('{}');return;}
 let body='';let tooLarge=false;for await(const chunk of req){if(!tooLarge){body+=chunk;if(body.length>16000000){tooLarge=true;body='';}}}if(tooLarge)throw Error('Upload too large (16 MB maximum)');
 const p=JSON.parse(body);if(req.url?.split('?')[0]==='/preview'){if(typeof p.body!=='string')throw Error('Markdown is required');const result=await renderer.render(p.body,{frontmatter:p.meta ?? {title:"Untitled post"}});res.end(JSON.stringify({html:result.code}));return;}if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(p.slug))throw Error('Invalid slug');
 if(!p.meta.title?.trim()||!p.meta.description?.trim()||!Number.isFinite(Date.parse(p.meta.date)))throw Error('Title, description and date are required');
 const dir=resolve(root,p.slug);try{if((await lstat(dir)).isSymbolicLink())throw Error('Invalid directory');}catch(e:any){if(e.code!=='ENOENT')throw e;}
 const file=resolve(dir,'index.md');let old='';try{old=await readFile(file,'utf8');}catch(e:any){if(e.code!=='ENOENT')throw e;}
 const match=old.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
 const disk=match?{meta:yaml.load(match[1]),body:old.slice(match[0].length)}:null;
 if(!canSavePost({exists:!!old,revisionMatches:revision(old)===p.revision,disk,base:p.base,incoming:p})){
 res.statusCode=409;res.end(JSON.stringify({error:p.revision?'This post changed on disk. Your edits are still here; compare the disk version before saving.':'A post already uses this slug. Choose a different slug to save this draft.'}));return;
 }
 // A previous save may have completed before the page received its response.
 if(old&&samePost(disk,p)){res.end(JSON.stringify({revision:revision(old)}));return;}

 await mkdir(dir,{recursive:true});
 for(const upload of p.uploads||[]){if(!/^[a-zA-Z0-9-]+\.(png|jpg|jpeg|webp|gif|avif)$/.test(upload.name))throw Error('Invalid image');await writeFile(resolve(dir,upload.name),Buffer.from(upload.data,'base64'),{flag:'wx'});}
 const raw=`---\n${yaml.dump(p.meta)}---\n${p.body}`;const tmp=file+'.tmp';await writeFile(tmp,raw);await rename(tmp,file);res.end(JSON.stringify({revision:revision(raw)}));
 }catch(e:any){res.statusCode=400;res.end(JSON.stringify({error:e.message}));}
 });}
 }};
}
