import * as T from 'three';
import { tabletUnlockState } from './tablet-unlock-state';

type DrawableCanvas = HTMLCanvasElement & { requestPaint?: () => void };
type DrawableContext = CanvasRenderingContext2D & {
  drawElementImage?: (element: HTMLElement, x: number, y: number) => void;
};

/** Decorative lock screen texture, shared by native and fallback rendering. */
export function createTabletDisplay(container: HTMLElement, onPaint: () => void) {
  const output = document.createElement('canvas');
  const ctx = output.getContext('2d')!;
  const wallpaper = document.createElement('canvas');
  const bg = wallpaper.getContext('2d')!;
  const texture = new T.CanvasTexture(output);
  texture.colorSpace = T.SRGBColorSpace;
  texture.generateMipmaps = false;
  texture.minFilter = T.LinearFilter;
  container.dataset.tabletDisplay = 'canvas';
  const native = document.createElement('canvas') as DrawableCanvas;
  const nativeContext = native.getContext('2d') as DrawableContext;
  // Use the 2D API as the bridge to Three.js, avoiding version-specific WebGL upload APIs.
  let nativeEnabled = typeof nativeContext.drawElementImage === 'function' && typeof native.requestPaint === 'function';
  const ui = document.createElement('div');
  ui.setAttribute('drawable', '');
  native.setAttribute('content', 'drawable');
  native.setAttribute('layoutsubtree', '');
  native.setAttribute('aria-hidden', 'true');
  native.style.cssText = 'position:absolute;left:0;top:0;opacity:0;pointer-events:none;z-index:-1';
  native.append(ui);
  if (nativeEnabled) container.append(native);
  let width = 0, height = 900, progress = 0, disposed = false;
  let closing = false;
  let clock = '', date = '';
  let lock: HTMLElement, keypad: HTMLElement, shade: HTMLElement, power: HTMLElement;
  let dots: HTMLElement[] = [], keys: HTMLElement[] = [];
  const keyData = [1,2,3,4,5,6,7,8,9,0];
  const letters = ['', '', 'ABC', 'DEF', 'GHI', 'JKL', 'MNO', 'PQRS', 'TUV', 'WXYZ'];
  const font = '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  const size = () => Math.min(1, width / 650);
  const text = (value: string, x: number, y: number, pixels: number, weight = 400) => {
    ctx.font = `${weight} ${pixels}px ${font}`;ctx.textAlign = 'center';ctx.textBaseline = 'middle';ctx.fillStyle = '#fff';ctx.fillText(value,x,y);
  };
  function sampleClock() {
    const now = new Date();
    clock = now.toLocaleTimeString([], {hour:'numeric',minute:'2-digit'});
    date = now.toLocaleDateString([], {weekday:'long',month:'long',day:'numeric'});
  }
  function element(parent: HTMLElement, css: string, content = '') {
    const node = document.createElement('div');node.style.cssText=css;node.textContent=content;parent.append(node);return node;
  }
  function buildHTML() {
    ui.replaceChildren();
    ui.style.cssText=`position:relative;width:${width}px;height:${height}px;overflow:hidden;background:#080c10;color:white;font-family:${font};text-align:center`;
    const scene = element(ui, `position:absolute;inset:0;background:url("${wallpaper.toDataURL()}") center/100% 100%`);
    const s=size();
    const label=(parent:HTMLElement,y:number,px:number,value:string,weight=400)=>element(parent,`position:absolute;left:0;width:100%;top:${y}px;transform:translateY(-50%);font-size:${px}px;font-weight:${weight};line-height:1.1`,value);
    lock=element(scene,'position:absolute;inset:0');
    element(lock,`position:absolute;top:80px;left:${width/2-9}px;width:18px;height:18px;border:3px solid white;border-bottom:0;border-radius:12px 12px 0 0;box-sizing:border-box`);
    element(lock,`position:absolute;top:88px;left:${width/2-12}px;width:24px;height:19px;border-radius:4px;background:white`);
    label(lock,164,24*s,date,500);label(lock,242,112*s,clock,300);
    keypad=element(scene,'position:absolute;inset:0;background:rgba(16,22,43,.36)');
    label(keypad,139,30*s,'Enter Passcode',500);
    dots=[];
    for(let i=0;i<4;i++)dots.push(element(keypad,`position:absolute;top:194px;left:${width/2+(i-1.5)*30-6}px;width:12px;height:12px;border:1.5px solid white;border-radius:50%;box-sizing:border-box`));
    keys=keyData.map((digit,index)=>{
      const col=digit===0?1:index%3,row=digit===0?3:Math.floor(index/3);
      const x=width/2+(col-1)*112*s,y=304+row*112*s,r=44*s;
      const key=element(keypad,`position:absolute;left:${x-r}px;top:${y-r}px;width:${2*r}px;height:${2*r}px;border-radius:50%;background:rgba(255,255,255,.16)`);
      label(key,r-5*s,36*s,String(digit),300);
      if(letters[digit])label(key,r+22*s,9*s,letters[digit],500);
      return key;
    });
    element(scene,`position:absolute;bottom:19px;left:50%;transform:translateX(-50%);width:${135*s}px;height:5px;border-radius:9px;background:rgba(255,255,255,.8)`);
    shade=element(scene,'position:absolute;inset:0;background:#202325');
    power=element(ui,'position:absolute;inset:0;background:#080c10');
  }
  function drawWallpaper() {
    const gradient=bg.createLinearGradient(0,0,width,height);
    gradient.addColorStop(0,'#152855');gradient.addColorStop(.48,'#5766af');gradient.addColorStop(1,'#c58e97');
    bg.fillStyle=gradient;bg.fillRect(0,0,width,height);
    // Soft overlapping ribbons, generated once per size rather than every frame.
    for(const [x,y,rx,ry,color] of [
      [-.15,.35,.8,.8,'#20376f'],[.95,.72,.72,.95,'#7789bb'],[.65,1.08,.85,.65,'#cba2a7'],[-.12,1.08,.65,.58,'#6765a3'],
    ] as const){
      bg.save();bg.translate(width*x,height*y);bg.rotate(-.48);bg.fillStyle=color;
      bg.beginPath();bg.ellipse(0,0,width*rx,height*ry,0,0,Math.PI*2);bg.fill();bg.restore();
    }
  }
  function drawFallback() {
    const state=tabletUnlockState(progress, closing),s=size();
    ctx.globalAlpha=1;ctx.fillStyle='#080c10';ctx.fillRect(0,0,width,height);
    ctx.save();ctx.globalAlpha=state.power;ctx.drawImage(wallpaper,0,0);
    ctx.save();ctx.globalAlpha=state.power*state.lockOpacity;ctx.translate(0,state.lockOffset);
    // Draw a lock without depending on a platform emoji font.
    ctx.strokeStyle='white';ctx.lineWidth=3;ctx.beginPath();ctx.arc(width/2,89,8,Math.PI,0);ctx.stroke();
    ctx.fillStyle='white';ctx.beginPath();ctx.roundRect(width/2-12,88,24,19,4);ctx.fill();
    text(date,width/2,164,24*s,500);text(clock,width/2,242,112*s,300);ctx.restore();
    ctx.save();ctx.globalAlpha=state.power*state.keypadOpacity;
    ctx.fillStyle='rgba(16,22,43,.36)';ctx.fillRect(0,0,width,height);
    text('Enter Passcode',width/2,139,30*s,500);
    for(let i=0;i<4;i++){
      ctx.beginPath();ctx.arc(width/2+(i-1.5)*30,200,6,0,Math.PI*2);ctx.lineWidth=1.5;ctx.strokeStyle='#fff';ctx.stroke();
      if(i<state.filled){ctx.fillStyle='#fff';ctx.fill();}
    }
    keyData.forEach((digit,index)=>{
      const col=digit===0?1:index%3,row=digit===0?3:Math.floor(index/3);
      const x=width/2+(col-1)*112*s,y=304+row*112*s;
      ctx.beginPath();ctx.arc(x,y,44*s,0,Math.PI*2);ctx.fillStyle=state.activeKey===digit?'rgba(255,255,255,.5)':'rgba(255,255,255,.16)';ctx.fill();
      text(String(digit),x,y-5*s,36*s,300);if(letters[digit])text(letters[digit],x,y+22*s,9*s,500);
    });ctx.restore();
    ctx.fillStyle='rgba(255,255,255,.8)';ctx.beginPath();ctx.roundRect(width/2-67.5*s,height-24,135*s,5,3);ctx.fill();
    ctx.globalAlpha=state.power*state.unlock;ctx.fillStyle='#202325';ctx.fillRect(0,0,width,height);ctx.restore();
    texture.needsUpdate=true;
  }
  function syncHTML() {
    if(!nativeEnabled)return;
    const state=tabletUnlockState(progress, closing);
    lock.style.opacity=String(state.lockOpacity);lock.style.transform=`translateY(${state.lockOffset}px)`;
    keypad.style.opacity=String(state.keypadOpacity);shade.style.opacity=String(state.unlock);power.style.opacity=String(1-state.power);
    dots.forEach((dot,i)=>dot.style.background=i<state.filled?'white':'transparent');
    keys.forEach((key,i)=>key.style.background=state.activeKey===keyData[i]?'rgba(255,255,255,.5)':'rgba(255,255,255,.16)');
    try {native.requestPaint!();} catch {nativeEnabled=false;container.dataset.tabletDisplay='canvas';native.remove();}
  }
  const paint=()=>{
    if(disposed||!nativeEnabled)return;
    try {
      nativeContext.clearRect(0,0,width,height);nativeContext.drawElementImage!(ui,0,0);
      ctx.clearRect(0,0,width,height);ctx.drawImage(native,0,0);texture.needsUpdate=true;container.dataset.tabletDisplay='html-in-canvas';onPaint();
    } catch {nativeEnabled=false;container.dataset.tabletDisplay='canvas';native.remove();drawFallback();onPaint();}
  };
  native.addEventListener('paint',paint);
  sampleClock();
  return {
    texture,
    update(value:number,aspect:number,isClosing=false){
      const nextWidth=Math.round(Math.max(.3,Math.min(2.5,aspect))*height);
      const resized=width!==nextWidth;
      if(resized){
        width=nextWidth;output.width=wallpaper.width=native.width=width;output.height=wallpaper.height=native.height=height;
        drawWallpaper();if(nativeEnabled)buildHTML();
      }
      if(progress===0&&value>0){sampleClock();if(nativeEnabled)buildHTML();}
      if(!resized&&progress===value&&closing===isClosing)return;
      closing=isClosing;
      progress=value;drawFallback();syncHTML();
    },
    dispose(){disposed=true;native.removeEventListener('paint',paint);native.remove();texture.dispose();},
  };
}
