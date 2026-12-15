import * as T from 'three';
import githubSvg from './assets/icons/github.svg?raw';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { renderSettings } from './render-config';
import { createContactShadows } from './contact-shadows';
import { createDeskDetail } from './surface-detail';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import type R from '@dimforge/rapier3d-compat';
import { createAsciiFloor } from './ascii-floor';
import { cubeDrops } from './drop-config';
import { createPlants } from './plants';
import { createAtmosphere } from './atmosphere';
import { addWindowLight } from './window-light';
import { createTabletDisplay } from './tablet-display';
import { createTabletReader } from './tablet-reader';
import { homeCamera, tabletPlacement } from './tablet-placement';
import { createStickyNote } from './sticky-note';
import { createApplePencil } from './apple-pencil';
import { createTableLamp } from './table-lamp';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
export type SceneView = 'home' | 'blog';
export async function createScene(container: HTMLElement, initialView: SceneView) {
const sceneWidth=()=>container.clientWidth || window.innerWidth;
const lifetime = new AbortController();
const listen = (target: EventTarget, event: string, callback: EventListener) => target.addEventListener(event, callback, {signal:lifetime.signal});
let disposed=false, paused=false, physicsReady=false;
let resolveFirstFrame:()=>void;
const ready=new Promise<void>(resolve=>{resolveFirstFrame=resolve;});
let view:SceneView=initialView;
let closing=false;
let homeWarm=initialView==='home';
let homeWarmPromise:Promise<void>|undefined;
let gpuGeneration=0;
let R: typeof import('@dimforge/rapier3d-compat').default;
let world: R.World;
let groundCollider: R.Collider;
let physicsPromise:Promise<void>|undefined;
const debugRendering=(location.hostname==='localhost'||location.hostname==='127.0.0.1')&&new URLSearchParams(location.search).has('renderStats');
let renderedFrames=0;
const device=navigator as Navigator & {deviceMemory?:number,connection?:{saveData?:boolean}};
let lowPower=device.connection?.saveData===true || (device.hardwareConcurrency>0&&device.hardwareConcurrency<=4) || (device.deviceMemory!==undefined&&device.deviceMemory<=4);
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
let progress=initialView==='home'?0:1;
let cameraDirty=true;
let transition:{start:number;from:number;to:number;resolve:()=>void}|null=null;

const quality=()=>lowPower?renderSettings.lowPower:renderSettings.standard;
const renderer = new T.WebGLRenderer({antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,quality().pixelRatio));
renderer.transmissionResolutionScale=quality().transmissionScale;
renderer.info.autoReset=false;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=renderSettings.exposure;
container.append(renderer.domElement);
const scene=new T.Scene();scene.background=new T.Color('#343638');
const contacts=createContactShadows(scene);

const camera=new T.PerspectiveCamera(32,1,.1,100);camera.position.set(0,18,7);camera.lookAt(0,0,0);
scene.add(new T.HemisphereLight(0xe4e7eb,0x292827,renderSettings.hemisphereIntensity));
const light=new T.DirectionalLight(renderSettings.sun.color,renderSettings.sun.intensity);
// Move the sun back along the same direction to include the extended wall.
light.position.set(-64,32,16);
light.castShadow=true;
light.shadow.mapSize.set(quality().shadowSize,quality().shadowSize);
// Cover the surrounding floor as well as the window; otherwise the shadow
// frustum boundary looks like the wall ends and sunlight leaks around it.
Object.assign(light.shadow.camera,{left:-24,right:24,top:20,bottom:-20,near:.5,far:160});
light.shadow.camera.updateProjectionMatrix();
light.shadow.bias=-.0001;
light.shadow.normalBias=.004;
light.shadow.radius=2;
scene.add(light);
const windowLight=addWindowLight(scene,light);
// All reflective objects now describe the same warm window and neutral room fill.
const pmrem=new T.PMREMGenerator(renderer);
const roomEnvironment=pmrem.fromScene(windowLight.reflectionScene,.025,.1,250);
scene.environment=roomEnvironment.texture;scene.environmentIntensity=renderSettings.environmentIntensity;
const glassEnvironment=roomEnvironment.texture;
pmrem.dispose();
const deskDetail=createDeskDetail();
const floor=new T.Mesh(new T.PlaneGeometry(200,200),new T.MeshStandardMaterial({color:0x343638,roughness:.9,metalness:0,bumpMap:deskDetail,bumpScale:.008}));floor.rotation.x=-Math.PI/2;floor.position.y=-.1;floor.receiveShadow=true;scene.add(floor);
const plants=createPlants();scene.add(plants);
const upperLeftPlant=plants.children[0];
const upperLeftPlantHome=upperLeftPlant.position.clone();
for(const plant of plants.children)contacts.add(plant,1.7*plant.scale.x,1.7*plant.scale.x);
const rim=new T.DirectionalLight(0xdce5f2,.2);rim.position.set(4,5,-6);scene.add(rim);
const warm=new T.PointLight(0xffe5c4,.25,18,2);warm.position.set(-5,3,2);scene.add(warm);
const composer=new EffectComposer(renderer);
composer.addPass(new RenderPass(scene,camera));
const bloom=new UnrealBloomPass(new T.Vector2(sceneWidth(),innerHeight),renderSettings.bloom.strength,renderSettings.bloom.radius,renderSettings.bloom.threshold);bloom.enabled=quality().bloom;composer.addPass(bloom);
const smaa=new SMAAPass();smaa.enabled=quality().smaa;composer.addPass(smaa);
const output=new OutputPass();composer.addPass(output);
function applyQuality(){
 const settings=quality();
 renderer.setPixelRatio(Math.min(devicePixelRatio,settings.pixelRatio));
 composer.setPixelRatio(renderer.getPixelRatio());
 // Preserve lettering on narrow viewports; downsample only when enough pixels remain.
 renderer.transmissionResolutionScale=Math.max(settings.transmissionScale,Math.min(1,720/(sceneWidth()*renderer.getPixelRatio())));
 bloom.enabled=settings.bloom;smaa.enabled=settings.smaa;
 if(light.shadow.mapSize.x!==settings.shadowSize){
  light.shadow.mapSize.set(settings.shadowSize,settings.shadowSize);
  light.shadow.map?.dispose();light.shadow.map=null;
 }
 renderer.shadowMap.needsUpdate=true;
}
const atmosphere=createAtmosphere(scene);

const baseGradients=[
 [0xff753f,0xc51d7b], // coral → magenta
 [0x3155e7,0x13cbd5], // cobalt → cyan
 [0x078b65,0xa4d632], // emerald → lime
 [0x7532ce,0xee509e], // violet → pink
 [0xf4bb32,0xe54b24], // amber → orange
 [0x72777c,0x43484d], // GitHub: neutral graphite
 [0x72777c,0x43484d], // email
 [0x72777c,0x43484d], // RSS
 [0x72777c,0x43484d], // LinkedIn
];
const colors=[0xf88456,0x8fc5ff,0xa7e9c0,0xd1b2ff,0xf2da7c,0xb9b5c5,0x9edbd4,0xeeb580,0x8ec4ef];
const asciiFloor=renderSettings.asciiFloorEnabled?createAsciiFloor(floor.material,colors):null;
// Lowercase 5 × 7 dot-matrix letters, in reading order.
const patterns=[
 '00000/00000/01110/00001/01111/10001/01111',
 '00100/00000/01100/00100/00100/00100/01110',
 '00000/00000/10110/11001/10000/10000/10000',
 '00000/00000/10001/10001/10101/10101/01010',
 '00000/00000/10001/10001/10001/10011/01101',
];
// Sample the actual GitHub mark into the LED grid instead of approximating its silhouette.
const githubCanvas=document.createElement('canvas');githubCanvas.width=githubCanvas.height=16;
const githubContext=githubCanvas.getContext('2d')!;
githubContext.scale(16/24,16/24);
githubContext.fill(new Path2D(githubSvg.match(/ d="([^"]+)"/)![1]));
// Exaggerate the cutout ears before sampling: the original tips disappear at LED resolution.
githubContext.globalCompositeOperation='destination-out';
githubContext.fill(new Path2D('M4.5 2.5 L10 6.5 L5 9.5 Z M19.5 2.5 L14 6.5 L19 9.5 Z'));
const githubPixels=githubContext.getImageData(0,0,16,16).data;
const githubPattern=Array.from({length:16},(_,y)=>Array.from({length:16},(_,x)=>githubPixels[(y*16+x)*4+3]>=100?'1':'0').join(''));
const iconPatterns={
 github: githubPattern,
 email: ['000000000000','011111111110','110000000011','101000000101','100100001001','100010010001','100001100001','100000000001','100000000001','110000000011','011111111110','000000000000'],
 rss: ['111111000000','111111110000','000001111000','000000011100','111100001110','111110000110','000111000011','000011100011','110001100011','111001100011','111000000000','000000000000'],
 linkedin: ['110000000000','110000000000','000000000000','110011011100','110011111110','110011100110','110011000110','110011000110','110011000110','110011000110','110011000110','000000000000'],
};
const items:{mesh:T.Group,body:R.RigidBody}[]=[];const targets:T.Object3D[]=[];
// A superellipse gives continuously curved sides instead of a rounded rectangle.
function capsuleHalf(upper:boolean){
 const outline=new T.Shape();
 const exponent=3.4;
 const radius=.605;
 const segments=64;
 for(let i=0;i<=segments;i++){
  const angle=i/segments*Math.PI*2;
  const c=Math.cos(angle),s=Math.sin(angle);
  const x=radius*Math.sign(c)*Math.pow(Math.abs(c),2/exponent);
  const z=radius*Math.sign(s)*Math.pow(Math.abs(s),2/exponent);
  if(i===0)outline.moveTo(x,z);else outline.lineTo(x,z);
 }
 outline.closePath();
 const height=.624;
 const bevel=.22;
 const raw=new T.ExtrudeGeometry(outline,{
  depth:height-2*bevel,bevelEnabled:true,bevelThickness:bevel,
  bevelSize:.22,bevelSegments:10,steps:1,curveSegments:64,
 });
 // Let the upper curve span almost the full glass height. Keep the bottom
 // bevel shallower, and preserve the overall height and flush material seam.
 const depth=height-2*bevel;
 const vertices=raw.attributes.position;
 for(let i=0;i<vertices.count;i++){
  const z=vertices.getZ(i);
  const y=z<0
   ? -.30+z*(.09/bevel)
   : z>depth
    ? .014+(z-depth)
    : -.30+(z/depth)*.314;
  vertices.setZ(i,y);
 }
 raw.rotateX(-Math.PI/2);
 // Weld shared positions before averaging normals for smooth glass reflections.
 raw.deleteAttribute('normal');
 raw.deleteAttribute('uv');
 const whole=mergeVertices(raw);
 whole.computeVertexNormals();
 raw.dispose();
 // Slice one complete rounded solid at the material boundary. No bevel at the join.
 const source=whole.toNonIndexed();
 const positions=source.attributes.position,normals=source.attributes.normal;
 const output:number[]=[],normalOutput:number[]=[];
 const rim:T.Vector3[]=[];
 type Vertex={p:T.Vector3,n:T.Vector3};
 function emit(a:Vertex,b:Vertex,c:Vertex){
  for(const v of [a,b,c]){output.push(v.p.x,v.p.y,v.p.z);normalOutput.push(v.n.x,v.n.y,v.n.z);}
 }
 for(let i=0;i<positions.count;i+=3){
  const polygon:Vertex[]=[];
  for(let j=0;j<3;j++)polygon.push({
   p:new T.Vector3().fromBufferAttribute(positions,i+j),
   n:new T.Vector3().fromBufferAttribute(normals,i+j),
  });
  const clipped:Vertex[]=[];
  for(let j=0;j<3;j++){
   const a=polygon[j],b=polygon[(j+1)%3];
   const insideA=upper?a.p.y>=0:a.p.y<=0;
   const insideB=upper?b.p.y>=0:b.p.y<=0;
   if(insideA)clipped.push(a);
   if(insideA!==insideB){
    const t=-a.p.y/(b.p.y-a.p.y);
    const p=a.p.clone().lerp(b.p,t);p.y=0;
    clipped.push({p,n:a.n.clone().lerp(b.n,t).normalize()});rim.push(p);
   }
  }
  for(let j=1;j<clipped.length-1;j++)emit(clipped[0],clipped[j],clipped[j+1]);
 }
 const unique=[...new Map(rim.map(p=>[p.x.toFixed(6)+','+p.z.toFixed(6),p])).values()];
 unique.sort((a,b)=>Math.atan2(a.z,a.x)-Math.atan2(b.z,b.x));
 const n=new T.Vector3(0,upper?-1:1,0),center={p:new T.Vector3(),n};
 for(let i=0;i<unique.length;i++){
  const a={p:unique[i],n},b={p:unique[(i+1)%unique.length],n};
  if(upper)emit(center,a,b);else emit(center,b,a);
 }
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(output,3));
 geometry.setAttribute('normal',new T.Float32BufferAttribute(normalOutput,3));
 source.dispose();whole.dispose();
 const indexed=mergeVertices(geometry,1e-6);geometry.dispose();return indexed;
}
const glassGeometry=capsuleHalf(true);
const baseGeometry=capsuleHalf(false);
// Keep the gradient on the upward cap beneath the glass; the exterior is graphite.
function colorfulBase(index:number){
 const geometry=baseGeometry.clone();
 const positions=geometry.attributes.position;
 const normals=geometry.attributes.normal;
 const graphite=new T.Color(0x000000);
 const gradient=new Float32Array(positions.count*3);
 const start=new T.Color(baseGradients[index][0]);
 const end=new T.Color(baseGradients[index][1]);
 const color=new T.Color();
 for(let vertex=0;vertex<positions.count;vertex++){
  // The sliced cap has separate upward normals, including at the seam.
  // Its rim must stay colored without bleeding onto the exterior side vertices.
  const underGlass=Math.abs(positions.getY(vertex))<1e-6&&normals.getY(vertex)>.9999;
  if(!underGlass){graphite.toArray(gradient,vertex*3);continue;}
  const height=T.MathUtils.clamp((positions.getY(vertex)+.39)/.39,0,1);
  const diagonal=T.MathUtils.clamp(.5+(positions.getX(vertex)-positions.getZ(vertex))/2.5,0,1);
  color.copy(start).lerp(end,T.MathUtils.smoothstep(diagonal,0,1));
  color.multiplyScalar(.72+.28*height);
  color.toArray(gradient,vertex*3);
 }
 geometry.setAttribute('color',new T.BufferAttribute(gradient,3));
 const indexed=mergeVertices(geometry,1e-6);geometry.dispose();return indexed;
}


const dotGeometry=new T.SphereGeometry(.022,8,6);
type IconGlow={material:T.MeshStandardMaterial;base:T.Color;neon:T.Color;value:number;from:number;target:number;start:number};
const iconGlows:IconGlow[]=[];
const luminance=(color:T.Color)=>.2126*color.r+.7152*color.g+.0722*color.b;
const mailBase=new T.Color(colors[6]).lerp(new T.Color(0xffffff),.65);
const mailHue={h:0,s:0,l:0};new T.Color(0x35e5d0).getHSL(mailHue);
const mailNeon=new T.Color().setHSL(mailHue.h,1,.48);
const mailReference=new T.Color();
let hoveredGlow:IconGlow|undefined;
function setHoveredGlow(next:IconGlow|undefined){
 if(next===hoveredGlow)return;
 const now=performance.now();
 for(const glow of iconGlows){glow.from=glow.value;glow.target=glow===next?1:0;glow.start=now;}
 hoveredGlow=next;wake();
}
function updateIconGlows(now:number){
 let active=false;
 for(const glow of iconGlows){
  const t=reducedMotion.matches?1:Math.min(1,(now-glow.start)/180);
  glow.value=T.MathUtils.lerp(glow.from,glow.target,t*t*(3-2*t));
  glow.material.color.copy(glow.base).lerp(glow.neon,glow.value);
  // Equal perceived emission across hues; keep the mail icon as the brightness reference.
  mailReference.copy(mailBase).lerp(mailNeon,glow.value);
  const brightness=luminance(mailReference)/Math.max(.001,luminance(glow.material.color));
  glow.material.emissive.copy(glow.material.color).multiplyScalar(brightness);
  glow.material.emissiveIntensity=T.MathUtils.lerp(2.45,5.5,glow.value);
  if(t<1&&glow.from!==glow.target)active=true;
 }
 return active;
}
const sharedGlass=new T.MeshPhysicalMaterial({color:0xffffff,metalness:0,roughness:.055,transmission:1,thickness:.38,ior:1.52,dispersion:0,clearcoat:0,specularIntensity:1,envMap:glassEnvironment,envMapIntensity:.8});
const tableLamp=createTableLamp(sharedGlass);scene.add(tableLamp.object);contacts.add(tableLamp.object,2.1,2.1);
let portraitCubes=sceneWidth()<=700&&sceneWidth()<innerHeight;
function portraitCubeYaw(index:number){
 return T.MathUtils.degToRad(cubeDrops[index].rotationDegrees[1]*.12);
}
function cubePosition(index:number):[number,number,number]{
 const position=cubeDrops[index].position;
 if(!portraitCubes)return position;
 // Read across each row: AIR, WU + GitHub, then the remaining links.
 return [(index%3-1)*1.95,position[1],(Math.floor(index/3)-1)*1.95-.65];
}
for(let i=0;i<cubeDrops.length;i++){
 const drop=cubeDrops[i];
 const g=new T.Group();const shell=new T.Mesh(glassGeometry,sharedGlass);shell.castShadow=false;g.add(shell);targets.push(shell);
 const base=new T.Mesh(colorfulBase(i),new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.55,metalness:0}));
 base.castShadow=true;base.receiveShadow=true;g.add(base);targets.push(base);
 // A complete 18 × 18 matrix sits on the opaque base, beneath the glass.
 // Unlit dots remain visible; the letter is just the illuminated subset.
 const pattern=drop.icon?iconPatterns[drop.icon]:patterns[i].split('/');
 const isLit=(row:number,col:number)=>{
  const y=i<5?Math.floor(row/2)-1:row-Math.floor((18-pattern.length)/2),x=i<5?Math.floor(col/2)-2:col-Math.floor((18-pattern[0].length)/2);
  return y>=0&&y<pattern.length&&x>=0&&x<pattern[0].length&&pattern[y][x]==='1';
 };
 const litColor=new T.Color(colors[i]).lerp(new T.Color(0xffffff),.65);
 const unlitColor=new T.Color(colors[i]).multiplyScalar(.22);

 const litCount=Array.from({length:324},(_,n)=>isLit(Math.floor(n/18),n%18)).filter(Boolean).length;
 const litDots=new T.InstancedMesh(dotGeometry,new T.MeshStandardMaterial({
  color:litColor,emissive:litColor,emissiveIntensity:2.45,roughness:.6,
 }),litCount);
 // Instance colors normally tint only diffuse light; vary emission too so
 // differences remain visible in the luminous dots beneath the glass.
 litDots.material.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace(
   '#include <emissivemap_fragment>',
   '#include <emissivemap_fragment>\n#ifdef USE_COLOR\n totalEmissiveRadiance *= vColor.rgb;\n#endif',
  );
 };
 litDots.material.customProgramCacheKey=()=> 'led-instance-emission-v2';
 const unlitDots=new T.InstancedMesh(dotGeometry,new T.MeshStandardMaterial({
  color:unlitColor,roughness:.8,
 }),324-litCount);
 const matrix=new T.Matrix4();
 let litIndex=0,unlitIndex=0;
 for(let row=0;row<18;row++){
  for(let col=0;col<18;col++){
   const on=isLit(row,col);
   matrix.compose(new T.Vector3((col-8.5)*.0725,.009,(row-8.5)*.0725),
    new T.Quaternion(),new T.Vector3(1,.4,1));
   if(on){
    // Fixed manufacturing variation, uploaded once rather than animated per dot.
    const brightness=.50+.50*((row*17+col*31+i*13)%23)/22;
    litDots.setColorAt(litIndex,new T.Color(brightness,brightness,brightness));
    litDots.setMatrixAt(litIndex++,matrix);
   }
   else unlitDots.setMatrixAt(unlitIndex++,matrix);
  }
 }
 g.add(litDots,unlitDots);
 const [rx,ry,rz]=drop.rotationDegrees.map(T.MathUtils.degToRad);
 g.position.set(...cubePosition(i));
 if(portraitCubes)g.rotation.y=portraitCubeYaw(i);
 else g.rotation.set(rx,ry,rz);
 let glow:IconGlow|undefined;
 if(drop.href){
  // Neutral bases keep links distinct from the name; hover retains a vivid identity color.
  const hsl={h:0,s:0,l:0};
  new T.Color([0xb78aff,0x35e5d0,0xff8d32,0x299dff][i-5]).getHSL(hsl);
  glow={material:litDots.material,base:litColor.clone(),neon:new T.Color().setHSL(hsl.h,1,.48),value:0,from:0,target:0,start:0};
  iconGlows.push(glow);
 }
 const item={mesh:g,body:undefined as unknown as R.RigidBody,href:drop.href,label:drop.letter,glow};
 shell.userData.item=item;base.userData.item=item;scene.add(g);items.push(item);contacts.add(g,2,2,.29);
}
async function initializePhysics(){
 if(physicsReady)return;
 if(physicsPromise)return physicsPromise;
 physicsPromise=(async()=>{
  R=(await import('@dimforge/rapier3d-compat')).default;
  await R.init();if(disposed)return;
  world=new R.World({x:0,y:-9.81,z:0});
  groundCollider=world.createCollider(R.ColliderDesc.cuboid(30,.1,30).setTranslation(0,-.2,0));
  for(const [x,z,hx,hz] of [[-6,0,.2,6],[6,0,.2,6],[0,-4,6,.2],[0,4,6,.2]])world.createCollider(R.ColliderDesc.cuboid(hx,4,hz).setTranslation(x,2,z));
  for(const [i,item] of items.entries()){
   const velocity:[number,number,number]=portraitCubes?[0,0,0]:cubeDrops[i].velocity;
   const body=world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(...cubePosition(i)).setLinvel(...velocity).setCcdEnabled(true).setLinearDamping(.8).setAngularDamping(1.8));
   body.setRotation(item.mesh.quaternion,true);
   world.createCollider(R.ColliderDesc.roundCuboid(.645,.132,.645,.18).setTranslation(0,-.078,0).setFriction(.8).setRestitution(.18).setDensity(1),body);
   item.body=body;
   beforeStep.set(body.handle,{center:new T.Vector3(),linear:new T.Vector3(),angular:new T.Vector3()});
  }
  physicsReady=true;
  if(reducedMotion.matches||initialView==='blog'){for(let n=0;n<240;n++)world.step();for(const item of items){item.mesh.position.copy(item.body.translation());item.mesh.quaternion.copy(item.body.rotation());item.body.sleep();}}
  renderer.shadowMap.needsUpdate=true;
  wake();
 })().catch(error=>{physicsPromise=undefined;throw error;});
 return physicsPromise;
}
// A physical tablet at the front of the room, with its far edge visible in the hero.
function tabletOutline(width:number,height:number,radius:number){
 const shape=new T.Shape(),x=-width/2,y=-height/2;
 shape.moveTo(x+radius,y);shape.lineTo(x+width-radius,y);shape.quadraticCurveTo(x+width,y,x+width,y+radius);
 shape.lineTo(x+width,y+height-radius);shape.quadraticCurveTo(x+width,y+height,x+width-radius,y+height);
 shape.lineTo(x+radius,y+height);shape.quadraticCurveTo(x,y+height,x,y+height-radius);
 shape.lineTo(x,y+radius);shape.quadraticCurveTo(x,y,x+radius,y);
 return shape;
}
function tabletSlab(width:number,height:number,depth:number,radius:number){
 const geometry=new T.ExtrudeGeometry(tabletOutline(width,height,radius),{depth,bevelEnabled:false,curveSegments:12});
 geometry.rotateX(-Math.PI/2);geometry.translate(0,-depth/2,0);return geometry;
}
const tablet=new T.Group();scene.add(tablet);
const stickyNote=createStickyNote();scene.add(stickyNote.object);
const applePencil=createApplePencil();scene.add(applePencil.object);
let tabletLayoutKey='';
const tabletReflectionProbe=new T.Vector3();
RectAreaLightUniformsLib.init();
const tabletFill=new T.RectAreaLight(0xfff0df,2.4,4.8,2.65);scene.add(tabletFill);
const tabletFillHome=new T.Vector3(),tabletFillSide=new T.Vector3();
const tabletContact=contacts.add(tablet,9,7.5);
const chassis=new T.Mesh(tabletSlab(10,7,.18,.3),new T.MeshStandardMaterial({color:0x303538,roughness:.32,metalness:.8}));chassis.castShadow=true;tablet.add(chassis);
const glass=new T.Mesh(tabletSlab(9.94,6.94,.025,.28),new T.MeshPhysicalMaterial({color:0x080c10,roughness:.095,metalness:0,ior:1.5,clearcoat:1,clearcoatRoughness:.075}));glass.position.y=.1;glass.receiveShadow=true;tablet.add(glass);
// A raised metal power key on the top edge, inset from the right corner.
const powerButton=new T.Mesh(tabletSlab(.62,.07,.05,.03),new T.MeshStandardMaterial({color:0x858585,roughness:.3,metalness:.9}));
powerButton.position.set(4.25,.015,-3.505);powerButton.castShadow=true;powerButton.receiveShadow=true;tablet.add(powerButton);
const screenGeometry=new T.ShapeGeometry(tabletOutline(9.65,6.65,.16));
// ShapeGeometry's default UVs are world coordinates; map the complete display to the bezel.
const screenPositions=screenGeometry.getAttribute('position'),screenUV=screenGeometry.getAttribute('uv');
for(let i=0;i<screenPositions.count;i++)screenUV.setXY(i,screenPositions.getX(i)/9.65+.5,screenPositions.getY(i)/6.65+.5);
const tabletDisplay=createTabletDisplay(container,()=>{cameraDirty=true;wake();});
let tabletHovered=false,tabletHoverAmount=0;
let tabletHoverFade:{from:number;to:number;start:number}|null=null;
function setTabletHovered(hovered:boolean){
 if(tabletHovered===hovered)return;
 tabletHovered=hovered;
 tabletHoverFade={from:tabletHoverAmount,to:hovered?1:0,start:performance.now()};
 cameraDirty=true;wake();
}
// The display emits its own pixels beneath a glossy, lit glass surface.
// Specular highlights use the actual window aperture and existing scene lights.
const displayMaterial=new T.MeshPhysicalMaterial({
 color:0x030405,roughness:.09,metalness:0,ior:1.5,
 clearcoat:1,clearcoatRoughness:.075,
 emissive:0xffffff,emissiveMap:tabletDisplay.texture,emissiveIntensity:0,
});
// Reader pixels must match the CSS projection, without scene lighting or tone mapping.
const readerMaterial=new T.MeshBasicMaterial({toneMapped:false});
// Layer 1 belongs to the hidden window shadow mask; keep the reader separate.
const readerLayer=2;
const screen=new T.Mesh<T.ShapeGeometry,T.MeshPhysicalMaterial|T.MeshBasicMaterial>(screenGeometry,displayMaterial);
screen.rotation.x=-Math.PI/2;screen.position.y=.115;screen.receiveShadow=true;tablet.add(screen);
const tabletReader=createTabletReader(renderer,container,()=>{updateScreen();cameraDirty=true;wake();});
function updateScreen(){
 readerMaterial.map=tabletReader.texture;
 screen.material=progress===1&&!closing&&tabletReader.ready?readerMaterial:displayMaterial;
 screen.layers.set(screen.material===readerMaterial?readerLayer:0);
}
const lens=new T.Mesh(new T.SphereGeometry(.027,12,8),new T.MeshStandardMaterial({color:0x263c50,metalness:.7,roughness:.18}));lens.position.set(0,.125,-3.43);tablet.add(lens);
// Override the stock RoomEnvironment for every tablet surface. Capture only
// at layout changes, from the tablet's position, so the aperture stays aligned.
const windowPMREM=new T.PMREMGenerator(renderer);
let tabletEnvironment:T.WebGLRenderTarget|undefined;
function updateTabletEnvironment(){
 const target=windowPMREM.fromScene(windowLight.reflectionScene,.008,.1,250,{
  position:tabletReflectionProbe,size:256,
 });
 for(const material of [chassis.material,glass.material,displayMaterial,lens.material,powerButton.material]){
  material.envMap=target.texture;material.envMapIntensity=1;material.needsUpdate=true;
 }
 tabletEnvironment?.dispose();tabletEnvironment=target;
}
function pose(target:SceneView){
 const home=homeCamera(sceneWidth(),innerHeight,camera.fov);
 const mobile=sceneWidth()<=700;
 const frameWidth=mobile?sceneWidth()-12:Math.min(1060,sceneWidth()-100);
 const frameHeight=innerHeight-(mobile?12:80);
 const width=7*frameWidth/frameHeight;
 tabletContact.width=width+.5;
 const layoutKey=`${sceneWidth()}:${innerHeight}`;
 if(tabletLayoutKey!==layoutKey){
  const placement=tabletPlacement(home,width,mobile&&innerHeight>sceneWidth()?-.5:-.86);
  tablet.position.copy(placement.position);tablet.quaternion.copy(placement.rotation);
  applePencil.object.position.set(width/2+.52,-.1,-2.05).applyQuaternion(placement.rotation).add(placement.position);
  applePencil.object.quaternion.copy(placement.rotation);
  applePencil.object.rotateY(-.055);
  // Anchor the desk prop in the lower-left hero, just above the tablet.
  const noteRay=new T.Raycaster();noteRay.setFromCamera(new T.Vector2(portraitCubes?-.8:-.32,mobile&&innerHeight>sceneWidth()?-.57:mobile?-.58:-.77),home);
  noteRay.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),.1),stickyNote.object.position);
  if(portraitCubes){
   noteRay.setFromCamera(new T.Vector2(-.84,.78),home);
   noteRay.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),.1),upperLeftPlant.position);
  }else upperLeftPlant.position.copy(upperLeftPlantHome);
  // Keep the lamp in the upper-right hero, above the LinkedIn drop zone.
  noteRay.setFromCamera(new T.Vector2(portraitCubes?.72:.40,portraitCubes?.8:mobile?.43:.72),home);
  noteRay.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),-1.15),tableLamp.object.position);
  tableLamp.object.position.y=-.1;
  tabletReflectionProbe.copy(placement.reflectionPoint).applyQuaternion(tablet.quaternion).add(tablet.position);
  tabletFillHome.copy(placement.fillPosition);
  tabletFillSide.set(-Math.max(12,width*1.6),0,0).applyQuaternion(tablet.quaternion);
  tabletFill.width=Math.min(6,width*.84);
  tabletLayoutKey=layoutKey;
 }
 chassis.scale.x=width/10;glass.scale.x=width/10;
 powerButton.position.x=width/2-.75;
 const inset=(mobile?9:18)*7/frameHeight;
 screen.scale.set((width-2*inset)/9.65,(7-2*inset)/6.65,1);
 if(target==='home')return {position:home.position.clone(),rotation:home.quaternion.clone()};
 const distance=7/(2*Math.tan(T.MathUtils.degToRad(camera.fov/2))*(frameHeight/innerHeight));
 const dummy=new T.PerspectiveCamera();
 const screenCenter=new T.Vector3(0,.115,0).applyQuaternion(tablet.quaternion).add(tablet.position);
 dummy.position.copy(new T.Vector3(0,distance,0).applyQuaternion(tablet.quaternion).add(screenCenter));
 dummy.up.set(0,0,-1).applyQuaternion(tablet.quaternion);dummy.lookAt(screenCenter);
 return {position:dummy.position.clone(),rotation:dummy.quaternion.clone()};
}
function applyProgress(value:number){
 cameraDirty=true;
 progress=T.MathUtils.clamp(value,0,1);
 const from=pose('home'),to=pose('blog'),ease=progress*progress*(3-2*progress);
 // Sweep the reflection off the glass before the blog opens; reverse on return.
 tabletFill.position.copy(tabletFillHome).addScaledVector(tabletFillSide,T.MathUtils.smoothstep(progress,.05,.85));
 tabletFill.lookAt(tabletReflectionProbe);
 camera.position.lerpVectors(from.position,to.position,ease);camera.quaternion.slerpQuaternions(from.rotation,to.rotation,ease);
 document.documentElement.classList.toggle('tablet-moving',progress<1&&(progress>0||document.documentElement.dataset.view==='blog'));
 document.documentElement.style.setProperty('--journey',String(progress));
 updateTabletDisplay();updateScreen();
 camera.updateMatrixWorld();
 if(progress===0||progress===1)asciiFloor?.resize(camera);
}
function updateTabletDisplay(){
 // Hover wakes only the lock screen; navigation still controls the camera and PIN.
 const displayProgress=Math.max(progress,tabletHoverAmount*.1);
 tabletDisplay.update(displayProgress,(9.65*screen.scale.x)/(6.65*screen.scale.y),closing);
 displayMaterial.emissiveIntensity=T.MathUtils.smoothstep(displayProgress,.015,.1);
}
const ray=new T.Raycaster(),pointer=new T.Vector2(),plane=new T.Plane(new T.Vector3(0,1,0),-1),hit=new T.Vector3();let drag:{body:R.RigidBody,local:T.Vector3}|null=null;
function point(e:PointerEvent){const b=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-b.left)/b.width*2-1,-(e.clientY-b.top)/b.height*2+1);ray.setFromCamera(pointer,camera);ray.ray.intersectPlane(plane,hit);}
let clickCandidate:{x:number;y:number;href:string}|null=null;
renderer.domElement.onpointerdown=e=>{if(e.target!==renderer.domElement)return;if(progress===1)return;point(e);if(ray.intersectObject(tableLamp.powerButton,true).length){clickCandidate={x:e.clientX,y:e.clientY,href:'#lamp'};renderer.domElement.setPointerCapture(e.pointerId);return;}if(ray.intersectObject(tablet,true).length){clickCandidate={x:e.clientX,y:e.clientY,href:'#tablet'};renderer.domElement.setPointerCapture(e.pointerId);return;}if(!physicsReady)return;const pick=ray.intersectObjects(targets)[0];if(!pick)return;const item=pick.object.userData.item;clickCandidate=item.href?{x:e.clientX,y:e.clientY,href:item.href}:null;drag={body:item.body,local:item.mesh.worldToLocal(pick.point.clone())};plane.constant=-Math.max(.8,pick.point.y);point(e);wake();renderer.domElement.setPointerCapture(e.pointerId);renderer.domElement.style.cursor='grabbing';};
renderer.domElement.onpointermove=e=>{
 if(e.target!==renderer.domElement)return;
 point(e);
 if(clickCandidate&&Math.hypot(e.clientX-clickCandidate.x,e.clientY-clickCandidate.y)>7)clickCandidate=null;
 if(!drag&&progress<1){
  const item=ray.intersectObjects(targets)[0]?.object.userData.item;
  const overTablet=ray.intersectObject(tablet,true).length>0;
  const overLamp=ray.intersectObject(tableLamp.powerButton,true).length>0;
  setTabletHovered(e.pointerType!=='touch'&&progress===0&&overTablet);
  setHoveredGlow(e.pointerType==='touch'?undefined:item?.glow);
  renderer.domElement.style.cursor=overTablet||overLamp?'pointer':item?'grab':'default';
  renderer.domElement.title=overLamp?'Toggle lamp power':item?.href?`${item.label} — click to open, drag to play`:'';
 }
};
function release(){drag=null;clickCandidate=null;setHoveredGlow(undefined);setTabletHovered(false);renderer.domElement.style.cursor='default';}
renderer.domElement.onpointerleave=()=>{setHoveredGlow(undefined);setTabletHovered(false);renderer.domElement.title='';if(!drag)renderer.domElement.style.cursor='default';};
renderer.domElement.onpointerup=()=>{
 const href=clickCandidate?.href;release();
 if(href==='#lamp'){tableLamp.toggle(!reducedMotion.matches);renderer.shadowMap.needsUpdate=true;wake();return;}
 if(href==='#tablet'){window.dispatchEvent(new Event('tablet:open'));return;}
 if(href){if(href.startsWith('https:'))window.open(href,'_blank','noopener,noreferrer');else location.assign(href);}
};
renderer.domElement.onpointercancel=release;renderer.domElement.onlostpointercapture=release;listen(window,'blur',release);

function fitShadowCamera(){
 const homePose=pose('home');
 const home=camera.clone();home.position.copy(homePose.position);home.quaternion.copy(homePose.rotation);home.updateMatrixWorld();
 // Shadow fitting also runs before the first renderer traversal.
 light.updateWorldMatrix(true,false);
 light.target.updateWorldMatrix(true,false);
 light.shadow.updateMatrices(light);
 const inverse=light.shadow.camera.matrixWorldInverse;
 const bounds=new T.Box3();
 const raycaster=new T.Raycaster(),ground=new T.Plane(new T.Vector3(0,1,0),.1);
 const point=new T.Vector3();
 for(const x of [-1,1])for(const y of [-1,1]){
  raycaster.setFromCamera(new T.Vector2(x,y),home);
  if(raycaster.ray.intersectPlane(ground,point))bounds.expandByPoint(point.applyMatrix4(inverse));
 }
 for(const object of [plants,tableLamp.object,tablet,...items.map(item=>item.mesh)]){
  const box=new T.Box3().setFromObject(object);
  for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z])bounds.expandByPoint(point.set(x,y,z).applyMatrix4(inverse));
 }
 // Include the full physics enclosure, even when an airborne capsule is offscreen.
 for(const x of [-7,7])for(const y of [0,8])for(const z of [-5,5])bounds.expandByPoint(point.set(x,y,z).applyMatrix4(inverse));
 const margin=2;
 Object.assign(light.shadow.camera,{left:Math.min(-24,bounds.min.x-margin),right:Math.max(24,bounds.max.x+margin),bottom:Math.min(-20,bounds.min.y-margin),top:Math.max(20,bounds.max.y+margin)});
 light.shadow.camera.updateProjectionMatrix();
}
function resize(){
 const nextPortrait=sceneWidth()<=700&&sceneWidth()<innerHeight;
 if(nextPortrait!==portraitCubes){
  portraitCubes=nextPortrait;
  for(const [i,item] of items.entries()){
   const [x,,z]=cubePosition(i);
   item.mesh.position.x=x;item.mesh.position.z=z;
   if(portraitCubes)item.mesh.rotation.set(0,portraitCubeYaw(i),0);
   if(physicsReady){
    item.body.setTranslation(item.mesh.position,true);
    if(portraitCubes){
     item.body.setRotation(item.mesh.quaternion,true);
     item.body.setLinvel({x:0,y:item.body.linvel().y,z:0},true);
     item.body.setAngvel({x:0,y:0,z:0},true);
    }
   }
  }
 }
 applyQuality();renderer.setSize(sceneWidth(),innerHeight);camera.aspect=sceneWidth()/innerHeight;composer.setSize(sceneWidth(),innerHeight);camera.updateProjectionMatrix();
 applyProgress(progress);updateTabletEnvironment();tabletReader.resize();
 fitShadowCamera();asciiFloor?.resize(camera);renderer.shadowMap.needsUpdate=true;wake();
}
function warmHome(){
 if(disposed||homeWarm||renderer.getContext().isContextLost())return Promise.resolve();
 if(homeWarmPromise)return homeWarmPromise;
 const generation=gpuGeneration;
 homeWarmPromise=(async()=>{
  await initializePhysics();
  if(disposed||generation!==gpuGeneration)return;
  const homeCamera=camera.clone(),homePose=pose('home');
  homeCamera.position.copy(homePose.position);homeCamera.quaternion.copy(homePose.rotation);
  homeCamera.updateMatrixWorld();
  // Compilation alone does not upload offscreen meshes and their textures.
  // Render the wider view into a small private target as well, without touching
  // journey progress, the visible camera, or the reader's interaction geometry.
  await renderer.compileAsync(scene,homeCamera);
  if(disposed||generation!==gpuGeneration||renderer.getContext().isContextLost())return;
  const target=new T.WebGLRenderTarget(64,64);
  const previousTarget=renderer.getRenderTarget();
  const previousFace=renderer.getActiveCubeFace(),previousMip=renderer.getActiveMipmapLevel();
  try {
   renderer.setRenderTarget(target);
   renderer.render(scene,homeCamera);
   homeWarm=true;
  }finally{
   renderer.setRenderTarget(previousTarget,previousFace,previousMip);target.dispose();
  }
 })().catch(error=>{console.warn('Hero preparation unavailable; continuing normally.',error);})
 .finally(()=>{if(generation===gpuGeneration)homeWarmPromise=undefined;});
 return homeWarmPromise;
}
listen(window,'resize',resize);
const sceneResize=new ResizeObserver(()=>resize());sceneResize.observe(container);lifetime.signal.addEventListener('abort',()=>sceneResize.disconnect(),{once:true});
// Emit at actual floor contacts; settled cubes stop feeding the wave field.
// Sample pre-solver point velocity, including angular motion, so a tipping
// edge can strike while the opposite edge remains in contact.
const beforeStep=new Map<number,{center:T.Vector3,linear:T.Vector3,angular:T.Vector3}>();

function updateFloorContacts(){
 for(const [source,{body}] of items.entries()){
  const state=beforeStep.get(body.handle);if(!state||body.isSleeping())continue;
  world.contactPair(groundCollider,body.collider(0),manifold=>{
   const points:{p:T.Vector3,strength:number}[]=[];
   for(let j=0;j<manifold.numSolverContacts();j++){
    if(manifold.solverContactDist(j)>.005)continue;
    const p=new T.Vector3().copy(manifold.solverContactPoint(j));
    const v=state.angular.clone().cross(p.clone().sub(state.center)).add(state.linear);
    const closing=Math.max(0,-v.y-.08);
    const slip=Math.max(0,Math.hypot(v.x,v.z)-.06);
    points.push({p,strength:Math.min(1.5,closing*.30+slip*.015)});
   }
   // Distribute excitation over the contact patch rather than the body center.
   // Edge manifolds form line sources; face manifolds form a filled patch.
   if(!asciiFloor)return;
   if(points.length===1)asciiFloor.disturb(source,points[0].p.x,points[0].p.z,points[0].strength);
   for(let a=0;a<points.length;a++)for(let b=a+1;b<points.length;b++){
    const first=points[a],last=points[b],steps=Math.max(1,Math.ceil(first.p.distanceTo(last.p)/.11));
    for(let n=0;n<=steps;n++){
     const t=n/steps,p=first.p.clone().lerp(last.p,t);
     const strength=T.MathUtils.lerp(first.strength,last.strength,t)/Math.max(1,points.length-1);
     if(strength>0)asciiFloor.disturb(source,p.x,p.z,strength);
    }
   }
  });
 }
}

// No recurring callbacks once the bodies and their wave tails have settled.
let last=0,acc=0,waveElapsed=0,frame:number|null=null,painted=0,nextPaint=0;
let fps=lowPower?15:24,windowStart=0,badWindows=0,warmUntil=0;
const intervals:number[]=[];
const override=location.hostname==='localhost'||location.hostname==='127.0.0.1' ? new URLSearchParams(location.search).get('fps') : null;
if(override==='24'||override==='15')fps=Number(override);
renderer.shadowMap.autoUpdate=false;
renderer.shadowMap.needsUpdate=true;
function wake(){
 if(disposed||paused||document.hidden||frame!==null)return;
 last=performance.now();waveElapsed=0;painted=0;nextPaint=0;windowStart=last;warmUntil=last+1000;intervals.length=0;
 frame=requestAnimationFrame(tick);
}
function tick(now:number){
 frame=null;
 if(disposed||paused||document.hidden)return;
 const dt=Math.min((now-last)/1000,.1);last=now;acc=Math.min(acc+dt,.1);waveElapsed=Math.min(waveElapsed+dt,.1);
 if(!cameraDirty&&!transition&&painted&&now<nextPaint-1){frame=requestAnimationFrame(tick);return;}
 if(transition){
  const t=Math.min(1,(now-transition.start)/700),ease=t*t*(3-2*t);
  applyProgress(T.MathUtils.lerp(transition.from,transition.to,ease));
  if(t===1){const complete=transition.resolve;transition=null;asciiFloor?.resize(camera);complete();}
 }
 const simulate=progress<1&&physicsReady;
 // Keep the held point under the pointer as scrolling moves the camera.
 if(drag){ray.setFromCamera(pointer,camera);ray.ray.intersectPlane(plane,hit);}
 const moving=simulate&&(!!drag||items.some(i=>!i.body.isSleeping()));
 if(simulate){atmosphere.update(waveElapsed);asciiFloor?.update(waveElapsed);}waveElapsed=0;
 if(moving){
while(acc>=1/60){if(drag){const b=drag.body;const p=new T.Vector3().copy(drag.local).applyQuaternion(new T.Quaternion().copy(b.rotation())).add(b.translation());const v=b.velocityAtPoint(p);const f=hit.clone().sub(p).multiplyScalar(28).addScaledVector(v,-3).clampLength(0,40);b.applyImpulseAtPoint(f.multiplyScalar(1/60),p,true);}for(const {body} of items){const state=beforeStep.get(body.handle)!;state.center.copy(body.worldCom());state.linear.copy(body.linvel());state.angular.copy(body.angvel());}world.step();updateFloorContacts();acc-=1/60;}for(const i of items){i.mesh.position.copy(i.body.translation());i.mesh.quaternion.copy(i.body.rotation());}
 renderer.shadowMap.needsUpdate=true;
 }else acc=0;
 const glowAnimating=updateIconGlows(now);
 const lampAnimating=tableLamp.update(now);
 if(tabletHoverFade){
  const t=reducedMotion.matches?1:Math.min(1,(now-tabletHoverFade.start)/600);
  const ease=t*t*t*(t*(t*6-15)+10);
  tabletHoverAmount=T.MathUtils.lerp(tabletHoverFade.from,tabletHoverFade.to,ease);
  if(t===1)tabletHoverFade=null;
  updateTabletDisplay();
 }
 tabletReader.updateGeometry(screen,camera,progress===1&&!closing);
 contacts.update();
 renderer.info.reset();
 const renderStart=performance.now();
 composer.render();
 // Composite the native reader after OutputPass, matching the CSS overlay's colors.
 if(screen.material===readerMaterial){
  const background=scene.background,autoClear=renderer.autoClear,cameraLayers=camera.layers.mask;
  scene.background=null;renderer.autoClear=false;camera.layers.set(readerLayer);
  renderer.clearDepth();renderer.render(scene,camera);
  camera.layers.mask=cameraLayers;renderer.autoClear=autoClear;scene.background=background;
 }
 if(debugRendering)container.dataset.renderStats=JSON.stringify({frames:++renderedFrames,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,textures:renderer.info.memory.textures,geometries:renderer.info.memory.geometries,renderCpuMs:performance.now()-renderStart,pixelRatio:renderer.getPixelRatio(),lowPower});
 cameraDirty=false;
 resolveFirstFrame();
 if(fps===24&&painted&&now>warmUntil){
  intervals.push(now-painted);
  if(now-windowStart>=1000){
   intervals.sort((a,b)=>a-b);
   badWindows=intervals[Math.floor((intervals.length-1)*.95)] >60?badWindows+1:0;
   if(badWindows>=2&&override!=='24'){fps=15;if(!lowPower){lowPower=true;applyQuality();}}
   intervals.length=0;windowStart=now;
  }
 }
 nextPaint=nextPaint?nextPaint+1000/fps:now+1000/fps;
 if(nextPaint<=now)nextPaint=now+1000/fps;
 painted=now;
 if(transition||glowAnimating||lampAnimating||tabletHoverFade||(simulate&&(drag||items.some(i=>!i.body.isSleeping())||asciiFloor?.isActive())))frame=requestAnimationFrame(tick);
}
listen(document,'visibilitychange',()=>{
 if(document.hidden){if(frame!==null)cancelAnimationFrame(frame);frame=null;release();acc=0;}
 else wake();
});
listen(renderer.domElement,'webglcontextlost',((event:Event)=>{event.preventDefault();tabletReader.contextLost();if(frame!==null)cancelAnimationFrame(frame);frame=null;renderer.domElement.style.opacity='0';transition?.resolve();transition=null;document.documentElement.classList.remove('scene-transition','tablet-moving');container.dataset.ready='false';window.dispatchEvent(new Event('tablet:unavailable'));}));
listen(renderer.domElement,'webglcontextrestored',()=>{renderer.domElement.style.opacity='1';tabletReader.attach();container.dataset.ready='true';window.dispatchEvent(new Event('tablet:available'));renderer.shadowMap.needsUpdate=true;wake();});
// Finish physics setup before the first visible frame starts the drop.
await initializePhysics().catch(error=>{console.error('Physics unavailable',error);});
resize();
// Direct blog visits have never drawn the wide scene. Warm it after the first
// readable frame, rather than deferring that first-use work until the exit.
if(initialView==='blog')void ready.then(()=>{
 const prepare=()=>{void warmHome();};
 if('requestIdleCallback' in window)window.requestIdleCallback(prepare,{timeout:1500});
 else setTimeout(prepare,100);
});
listen(renderer.domElement,'webglcontextlost',()=>{gpuGeneration++;homeWarm=false;homeWarmPromise=undefined;});
listen(renderer.domElement,'webglcontextrestored',()=>{void warmHome();});
return {
 ready,
 attachReader(){tabletReader.attach();updateScreen();wake();},
 detachReader(){tabletReader.detach();updateScreen();},
 getProgress(){return progress;},
 prepareHome(){
  if(disposed||progress!==1||closing)return;
  // The scene persists across routes. Prepare only the work that can still be
  // cold on a direct blog visit, without moving the camera or hiding the reader.
  void warmHome();
  tabletDisplay.update(1,(9.65*screen.scale.x)/(6.65*screen.scale.y),true);
 },
 setProgress(value:number){closing=false;transition?.resolve();transition=null;applyProgress(reducedMotion.matches?(value>=.5?1:0):value);if(progress===1)release();wake();},
 async closeToHome(){
  if(disposed)return;
  transition?.resolve();transition=null;release();closing=true;view='home';
  void initializePhysics().catch(error=>console.error('Physics unavailable',error));
  applyProgress(progress);
  if(reducedMotion.matches||document.hidden){applyProgress(0);wake();return;}
  await new Promise<void>(resolve=>{transition={start:performance.now(),from:progress,to:0,resolve};wake();});
 },
 async setView(next:SceneView,animate=true){
  if(disposed)return;
  transition?.resolve();transition=null;release();
  if(next==='blog')closing=false;
  const changed=view!==next;view=next;
  if(next==='home')void initializePhysics().catch(error=>console.error('Physics unavailable',error));
  const target=next==='home'?0:1;
  if(progress===target||!changed||!animate||reducedMotion.matches||document.hidden){applyProgress(target);wake();return;}
  await new Promise<void>(resolve=>{transition={start:performance.now(),from:progress,to:target,resolve};wake();});
 },
 pause(){paused=true;release();if(frame!==null)cancelAnimationFrame(frame);frame=null;},
 resume(){paused=false;wake();},
 resize,
 dispose(){
  disposed=true;lifetime.abort();transition?.resolve();transition=null;if(frame!==null)cancelAnimationFrame(frame);release();
  world?.free();tabletReader.dispose();tabletDisplay.dispose();composer.dispose();bloom.dispose();smaa.dispose();output.dispose();contacts.dispose();deskDetail.dispose();
  stickyNote.dispose();
  applePencil.dispose();
  (screen.material===readerMaterial?displayMaterial:readerMaterial).dispose();
  const maps=new Set<T.Texture>();
  scene.traverse(object=>{if(object instanceof T.Mesh||object instanceof T.Points){object.geometry.dispose();for(const material of Array.isArray(object.material)?object.material:[object.material]){
   for(const key of ['map','bumpMap','roughnessMap'] as const){const texture=(material as T.MeshStandardMaterial)[key];if(texture)maps.add(texture);}
   material.dispose();
  }}});
  for(const texture of maps)texture.dispose();
  tabletEnvironment?.dispose();windowPMREM.dispose();windowLight.disposeReflections();
  roomEnvironment.dispose();light.shadow.dispose();renderer.dispose();renderer.domElement.remove();atmosphere.dispose();
 },
};
}
