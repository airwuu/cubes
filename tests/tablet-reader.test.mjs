import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import ts from 'typescript';
import * as T from 'three';
async function moduleURL(file,replacements={}){
  let js=ts.transpileModule(await readFile(new URL(file,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext}}).outputText;
  for(const [from,to] of Object.entries({'three':import.meta.resolve('three'),...replacements}))js=js.replace(`from '${from}'`,`from '${to}'`);
  return `data:text/javascript;base64,${Buffer.from(js).toString('base64')}`;
}
const transform=await moduleURL('../src/tablet-reader-transform.ts');
const {createTabletReader}=await import(await moduleURL('../src/tablet-reader.ts',{'./tablet-reader-transform':transform}));

class Node extends EventTarget {
  children=[];parentNode=null;dataset={};inert=false;attributes=new Map();
  style={removeProperty(name){delete this[name.replace(/-([a-z])/g,(_,c)=>c.toUpperCase())];}};
  classes=new Set();classList={add:(...names)=>names.forEach(n=>this.classes.add(n)),remove:(...names)=>names.forEach(n=>this.classes.delete(n))};
  get parentElement(){return this.parentNode;}
  get offsetWidth(){return parseFloat(this.style.width)||1024;}
  get offsetHeight(){return parseFloat(this.style.height)||784;}
  clientWidth=1440;clientHeight=900;
  append(node){node.remove();this.children.push(node);node.parentNode=this;}
  before(node){const parent=this.parentNode;node.remove();parent.children.splice(parent.children.indexOf(this),0,node);node.parentNode=parent;}
  replaceWith(node){const parent=this.parentNode;node.remove();parent.children.splice(parent.children.indexOf(this),1,node);node.parentNode=parent;this.parentNode=null;}
  remove(){if(this.parentNode){this.parentNode.children.splice(this.parentNode.children.indexOf(this),1);this.parentNode=null;}}
  contains(node){return this===node||this.children.some(child=>child.contains(node));}
  setAttribute(name,value){this.attributes.set(name,value);}
  removeAttribute(name){this.attributes.delete(name);}
}
function setup(native=false){
  const original=new Map();
  const container=new Node(),canvas=new Node(),page=new Node(),screen=new Node();
  page.append(screen);container.append(canvas);
  if(native)Object.assign(canvas,{
    requestPaint(){},captureElementImage(){throw new Error('Unsupported capture');},
    updateElementGeometry(){},clearElementGeometry(){},
  });
  const globals={
    location:{hostname:'example.test',search:''},innerWidth:1440,innerHeight:900,
    document:{documentElement:{dataset:{}},activeElement:null,fonts:{ready:Promise.resolve()},
      createElement:()=>new Node(),createComment:()=>new Node(),querySelector:()=>page.children.includes(screen)?screen:null},
    MutationObserver:class {observe(){} disconnect(){}},ResizeObserver:class {observe(){} disconnect(){}},
  };
  for(const [key,value] of Object.entries(globals)){original.set(key,globalThis[key]);globalThis[key]=value;}
  const gl={pixelStorei(){},texElementSubImage2D:native?()=>{}:undefined};
  const reader=createTabletReader({domElement:canvas,getContext:()=>gl,resetState(){}},container,()=>{});
  return {reader,container,canvas,page,screen,restore(){reader.dispose();for(const [key,value] of original){if(value===undefined)delete globalThis[key];else globalThis[key]=value;}}};
}

test('unsupported browsers mount the real reader in a projected plane and restore it on navigation',()=>{
  const env=setup();try {
    const {reader,screen,page,canvas}=env;
    reader.attach();
    assert.equal(document.documentElement.dataset.blogDisplay,'projected');
    assert.notEqual(screen.parentNode,page);assert.notEqual(screen.parentNode,canvas);
    assert.equal(reader.ready,false,'projection must not select the native texture');
    const camera=new T.PerspectiveCamera(32,1440/900,.1,100);camera.position.z=15;
    reader.updateGeometry(new T.Mesh(),camera,true);
    assert.equal(screen.style.visibility,'visible');assert.match(screen.style.transform,/^matrix3d\(/);
    assert.equal(screen.inert,false);
    reader.updateGeometry(new T.Mesh(),camera,false);
    assert.equal(screen.style.visibility,'hidden');assert.equal(screen.inert,true);
    reader.detach();
    assert.equal(screen.parentNode,page);assert.equal(screen.inert,false);assert.equal(screen.style.transform,undefined);
    assert.equal(document.documentElement.dataset.blogDisplay,undefined);
    reader.attach();assert.equal(document.documentElement.dataset.blogDisplay,'projected');
    reader.contextLost();assert.equal(screen.parentNode,page);
  }finally{env.restore();}
});

test('native capture failure switches to the projected reader instead of a flat page',()=>{
  const env=setup(true),warn=console.warn;console.warn=()=>{};
  try {
    env.reader.attach();assert.equal(document.documentElement.dataset.blogDisplay,'canvas');
    for(let i=0;i<3;i++)env.canvas.dispatchEvent(new Event('paint'));
    assert.equal(document.documentElement.dataset.blogDisplay,'projected');
    assert.notEqual(env.screen.parentNode,env.page);assert.notEqual(env.screen.parentNode,env.canvas);
  }finally{console.warn=warn;env.restore();}
});
