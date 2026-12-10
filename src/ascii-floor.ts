import * as T from 'three';

// Adapted from airwuu/blog's InteractableBackground: contact-driven ASCII with independent colored wave fields.
export function createAsciiFloor(material: T.MeshStandardMaterial, colors: number[]) {
 const spacing=.22, chars='·,:+*x#%@';
 const canvas=document.createElement('canvas'), ctx=canvas.getContext('2d')!;
 const texture=new T.CanvasTexture(canvas);
 texture.colorSpace=T.SRGBColorSpace;
 texture.generateMipmaps=false;
 texture.minFilter=T.LinearFilter;
 material.map=texture; material.color.set(0xffffff);material.needsUpdate=true;
 let cols=0,rows=0,left=0,top=0,cell=16,acc=0,dirty=true;
 let dampingGrid=new Float32Array(0);
 const weights=Array.from({length:9},(_,i)=>Math.exp(-((i%3-1)**2+(Math.floor(i/3)-1)**2)/.8));
 const fields=colors.map(color=>({
  color:new T.Color(color).convertLinearToSRGB(),
  energy:new Float32Array(0),next:new Float32Array(0),previous:new Float32Array(0),active:false,
 }));

 const ray=new T.Raycaster(),ground=new T.Plane(new T.Vector3(0,1,0),.1);
 function resize(camera:T.Camera){
  const points:T.Vector3[]=[];
  for(const x of [-1,1])for(const y of [-1,1]){
   ray.setFromCamera(new T.Vector2(x,y),camera);
   const p=ray.ray.intersectPlane(ground,new T.Vector3());if(p)points.push(p);
  }
  if(!points.length)return;
  left=Math.floor(Math.min(...points.map(p=>p.x))/spacing)-4;
  top=Math.floor(Math.min(...points.map(p=>p.z))/spacing)-4;
  cols=Math.ceil(Math.max(...points.map(p=>p.x))/spacing)-left+4;
  rows=Math.ceil(Math.max(...points.map(p=>p.z))/spacing)-top+4;
  cell=Math.min(16,2048/Math.max(cols,rows));
  canvas.width=Math.ceil(cols*cell);canvas.height=Math.ceil(rows*cell);
  dirty=true;acc=0;dampingGrid=new Float32Array(cols*rows);
  for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){const edge=Math.min(x,y,cols-1-x,rows-1-y);dampingGrid[y*cols+x]=Math.exp(-(2.4+10*Math.pow(Math.max(0,1-edge/12),2))/60);}
  for(const field of fields){field.energy=new Float32Array(cols*rows);field.next=new Float32Array(cols*rows);field.previous=new Float32Array(cols*rows);field.active=false;}
  // PlaneGeometry UV's V axis becomes -Z after rotating onto the floor.
  texture.repeat.set(200/(cols*spacing),200/(rows*spacing));
  texture.offset.set((-100-left*spacing)/(cols*spacing),1-(100-top*spacing)/(rows*spacing));
  // Resizing clears the canvas. Paint and upload the resting floor even when
  // physics is paused (for example, a direct load at the blog endpoint).
  update(0);
 }
 function disturb(source:number,px:number,pz:number,strength:number){
  const field=fields[source];if(!field||strength<=0)return;
  field.active=true;dirty=true;
  const energy=field.energy;
  const gx=Math.floor(px/spacing)-left,gy=Math.floor(pz/spacing)-top;
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
   const x=gx+dx,y=gy+dy;
   if(x<0||x>=cols||y<0||y>=rows)continue;
   const weight=weights[(dy+1)*3+dx+1];
   energy[y*cols+x]=Math.min(3,energy[y*cols+x]+strength*weight);
  }
 }
 function update(dt:number){
  if(!cols)return false;
  const active=fields.some(field=>field.active);
  if(!active&&!dirty){acc=0;return false;}
  acc+=Math.min(dt,.1);
  const step=1/60,coefficient=Math.pow(2.6*step/spacing,2);
  while(acc>=step){
   acc-=step;dirty=true;
   for(const field of fields){
   if(!field.active)continue;
   const {energy,previous,next}=field;
   let peak=0;
   for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
    const i=y*cols+x,h=energy[i];
    const lap=(x?energy[i-1]:0)+(x+1<cols?energy[i+1]:0)+(y?energy[i-cols]:0)+(y+1<rows?energy[i+cols]:0)-4*h;
    // ~0.6 second amplitude half-life, with stronger absorption at the edges.
    const damping=dampingGrid[i];
    next[i]=(2*h-previous[i]+coefficient*lap)*damping;
    peak=Math.max(peak,Math.abs(next[i]),Math.abs(h));
   }
   field.previous=energy;field.energy=next;field.next=previous;
   // Clear both time levels together so numerical tails cannot restart a wave.
   if(peak<.002){field.energy.fill(0);field.previous.fill(0);field.active=false;}
   }
  }
  if(!dirty)return false;
  ctx.globalAlpha=1;ctx.fillStyle='#343638';ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.font=`${cell*.75}px monospace`;ctx.textAlign='center';ctx.textBaseline='middle';
  for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
   const i=y*cols+x;
   let amplitude=0,r=0,g=0,b=0;
   for(const field of fields){
    if(!field.active)continue;
    const weight=Math.max(0,Math.abs(field.energy[i])-.015);
    amplitude+=weight;r+=field.color.r*weight;g+=field.color.g*weight;b+=field.color.b*weight;
   }
   // Invisible at rest: the untouched canvas is exactly the ground color.
   if(amplitude===0)continue;
   const e=Math.min(1,amplitude);ctx.globalAlpha=e;
   ctx.fillStyle=`rgb(${Math.round(r/amplitude*255)},${Math.round(g/amplitude*255)},${Math.round(b/amplitude*255)})`;
   ctx.fillText(chars[Math.floor(e*(chars.length-1))],(x+.5)*cell,(y+.5)*cell);
  }
  texture.needsUpdate=true;dirty=false;return true;
 }
 return {resize,disturb,update,isActive:()=>fields.some(field=>field.active)};
}
