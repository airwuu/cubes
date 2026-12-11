import * as T from 'three';
import { tabletUnlockState } from './tablet-unlock-state';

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
  let width = 0, height = 900, progress = 0, disposed = false;
  let closing = false;
  let clock = '', date = '';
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
  sampleClock();
  return {
    texture,
    update(value:number,aspect:number,isClosing=false){
      if(disposed)return;
      const nextWidth=Math.round(Math.max(.3,Math.min(2.5,aspect))*height);
      const resized=width!==nextWidth;
      if(resized){
        width=nextWidth;output.width=wallpaper.width=width;output.height=wallpaper.height=height;
        drawWallpaper();
      }
      if(progress===0&&value>0){sampleClock();}
      if(!resized&&progress===value&&closing===isClosing)return;
      closing=isClosing;
      progress=value;drawFallback();onPaint();
    },
    dispose(){disposed=true;texture.dispose();},
  };
}
