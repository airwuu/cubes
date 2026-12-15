import * as T from 'three';
import { tabletReaderTransform } from './tablet-reader-transform';

type ElementImage = { width?: number; height?: number; close(): void };
type DrawableCanvas = HTMLCanvasElement & {
  requestPaint?: () => void;
  captureElementImage?: (element: HTMLElement) => ElementImage;
  getElementImageDefaultSize?: (image: ElementImage) => {width:number;height:number};
  updateElementGeometry?: (element:HTMLElement, options:{canvasTransform:DOMMatrix}) => void;
  clearElementGeometry?: (element:HTMLElement) => void;
};
type ElementGL = WebGL2RenderingContext & {
  texElementSubImage2D?: (target:number,level:number,x:number,y:number,image:ElementImage,config:{width:number;height:number}) => void;
};

/** Native HTML texture where available; a matching CSS plane elsewhere. */
export function createTabletReader(renderer:T.WebGLRenderer, container:HTMLElement, changed:()=>void) {
  const canvas=renderer.domElement as DrawableCanvas;
  const gl=renderer.getContext() as ElementGL;
  const forceProjection=(location.hostname==='localhost'||location.hostname==='127.0.0.1')&&new URLSearchParams(location.search).get('reader')==='projected';
  let supported=!forceProjection&&Boolean(canvas.requestPaint&&canvas.captureElementImage&&canvas.updateElementGeometry&&canvas.clearElementGeometry&&gl.texElementSubImage2D);
  const projection=document.createElement('div');
  projection.className='tablet-reader-projection';
  container.append(projection);
  let element:HTMLElement|null=null,placeholder:Comment|null=null;
  let raw:WebGLTexture|null=null;
  let width=0,height=0,ready=false,failures=0,disposed=false;
  let cleanup=()=>{};
  const texture=new T.ExternalTexture();
  texture.colorSpace=T.SRGBColorSpace;texture.generateMipmaps=false;
  texture.minFilter=texture.magFilter=T.LinearFilter;

  function detach(){
    cleanup();cleanup=()=>{};
    if(element){
      if(element.parentElement===canvas)canvas.clearElementGeometry?.(element);
      element.inert=false;element.removeAttribute('drawable');element.classList.remove('canvas-reader','projected-reader');
      for(const property of ['width','height','transform','visibility','pointer-events','border-radius'])element.style.removeProperty(property);
      if(placeholder?.parentNode)placeholder.replaceWith(element);else element.remove();
    }
    element=null;placeholder=null;ready=false;
    container.setAttribute('aria-hidden','true');
    delete document.documentElement.dataset.blogDisplay;
  }
  function fallback(){
    supported=false;detach();attach();changed();
  }
  function request(){
    if(!supported||!element||disposed)return;
    try {canvas.requestPaint!();}catch {fallback();}
  }
  function size(){
    if(!element)return;
    const width=canvas.clientWidth||innerWidth;
    const mobile=width<=700,inset=mobile?9:18;
    const w=(mobile?width-12:Math.min(1060,width-100))-2*inset;
    const h=innerHeight-(mobile?12:80)-2*inset;
    element.style.width=`${Math.max(1,w)}px`;element.style.height=`${Math.max(1,h)}px`;
  }
  function attach(){
    const next=document.querySelector<HTMLElement>('.reader-page > .tablet-screen');
    if(!next)return;
    detach();
    element=next;placeholder=document.createComment('Tablet reader source');
    element.before(placeholder);
    const focused=element.contains(document.activeElement)?document.activeElement as HTMLElement:null;
    if(supported){
      element.classList.add('canvas-reader');element.setAttribute('drawable','');
      canvas.setAttribute('content','drawable');canvas.setAttribute('layoutsubtree','');
      canvas.append(element);
    }else{
      element.classList.add('projected-reader');element.style.visibility='hidden';
      projection.append(element);
    }
    focused?.focus({preventScroll:true});container.removeAttribute('aria-hidden');
    document.documentElement.dataset.blogDisplay=supported?'canvas':'projected';
    size();
    if(!supported){ready=true;return;}
    const controller=new AbortController();
    for(const type of ['reader:paint','scroll','load','error','toggle','focusin','focusout','input','pointerover','pointerout'])element.addEventListener(type,request,{capture:true,passive:true,signal:controller.signal});
    const mutation=new MutationObserver(request);mutation.observe(element,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['class','style','open','aria-current']});
    const resize=new ResizeObserver(request);resize.observe(element);
    const timeout=setTimeout(()=>{if(!ready&&element===next)fallback();},2500);
    cleanup=()=>{clearTimeout(timeout);controller.abort();mutation.disconnect();resize.disconnect();};
    let motionFrame=0;
    const animate=()=>{if(motionFrame)cancelAnimationFrame(motionFrame);const until=performance.now()+400;const tick=()=>{if(document.hidden)return;request();if(performance.now()<until)motionFrame=requestAnimationFrame(tick);};tick();};
    element.addEventListener('transitionrun',animate,{signal:controller.signal});
    const previousCleanup=cleanup;cleanup=()=>{if(motionFrame)cancelAnimationFrame(motionFrame);previousCleanup();};
    failures=0;request();
    // Font completion can change wrapping without a DOM mutation.
    void document.fonts.ready.then(()=>{if(element===next)request();});
  }
  function paint(){
    if(!supported||!element||disposed)return;
    let snapshot:ElementImage|undefined;
    try {
      snapshot=canvas.captureElementImage!(element);
      const dimensions=canvas.getElementImageDefaultSize?.(snapshot);
      const w=Math.ceil(dimensions?.width??snapshot.width??element.offsetWidth*renderer.getPixelRatio());
      const h=Math.ceil(dimensions?.height??snapshot.height??element.offsetHeight*renderer.getPixelRatio());
      if(w<1||h<1)throw new Error('Reader has not been laid out');
      raw??=gl.createTexture();if(!raw)throw new Error('Unable to allocate reader texture');
      // Reset Three's state cache before and after touching its context directly.
      renderer.resetState();gl.bindTexture(gl.TEXTURE_2D,raw);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
      if(width!==w||height!==h){
        gl.texImage2D(gl.TEXTURE_2D,0,gl.SRGB8_ALPHA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
        width=w;height=h;
      }
      gl.texElementSubImage2D!(gl.TEXTURE_2D,0,0,0,snapshot,{width:w,height:h});
      if(gl.getError()!==gl.NO_ERROR)throw new Error('Unable to upload reader pixels');
      texture.sourceTexture=raw;ready=true;failures=0;
      changed();
    }catch(error){
      if(++failures<3)request();else {console.warn('Canvas reader unavailable; using the projected tablet screen.',error);fallback();}
    }finally{
      snapshot?.close();gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);renderer.resetState();
    }
  }
  canvas.addEventListener('paint',paint);
  return {
    texture,
    get ready(){return supported&&ready&&Boolean(element);},
    attach,detach,
    resize(){size();request();},
    updateGeometry(mesh:T.Mesh,camera:T.Camera,interactive:boolean){
      if(!element)return;
      if(element.inert===interactive)element.inert=!interactive;
      if(!interactive||!ready){
        if(supported)canvas.clearElementGeometry!(element);else element.style.visibility='hidden';
        return;
      }
      mesh.updateWorldMatrix(true,false);camera.updateMatrixWorld();
      const mvp=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(mesh.matrixWorld);
      const transform=tabletReaderTransform(mvp,element.offsetWidth,element.offsetHeight,canvas.clientWidth,canvas.clientHeight);
      if(!supported){
        element.style.transform=`matrix3d(${transform.elements.join(',')})`;
        element.style.borderRadius=`${.16/9.65*element.offsetWidth}px / ${.16/6.65*element.offsetHeight}px`;
        element.style.visibility='visible';
        return;
      }
      try {canvas.updateElementGeometry!(element,{canvasTransform:new DOMMatrix(transform.elements)});}
      catch {fallback();}
    },
    contextLost(){detach();raw=null;width=height=0;texture.sourceTexture=null;},
    dispose(){disposed=true;detach();projection.remove();canvas.removeEventListener('paint',paint);if(raw)gl.deleteTexture(raw);texture.dispose();},
  };
}
