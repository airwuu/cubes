import * as T from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import R from '@dimforge/rapier3d-compat';
import './style.css';
import { createAsciiFloor } from './ascii-floor';
import { cubeDrops } from './drop-config';
import { createPlants } from './plants';
import { createAtmosphere } from './atmosphere';
import { addWindowLight } from './window-light';
await R.init();
const renderer = new T.WebGLRenderer({antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.98;
document.querySelector('#scene')!.append(renderer.domElement);
const scene=new T.Scene();scene.background=new T.Color('#343638');
const pmrem=new T.PMREMGenerator(renderer);const room=new RoomEnvironment();scene.environment=pmrem.fromScene(room,.04).texture;room.dispose();scene.environmentIntensity=.22;
// Broad studio strips create readable curved reflections instead of small,
// overexposed point highlights. The dark room leaves contrast between strips.
const glassStudio=new T.Scene();
glassStudio.background=new T.Color(0x10141b);
function reflectionPanel(width:number,height:number,position:T.Vector3,color:number,intensity:number){
 const panel=new T.Mesh(new T.PlaneGeometry(width,height),
  new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(intensity),side:T.DoubleSide}));
 panel.position.copy(position);panel.lookAt(0,0,0);glassStudio.add(panel);
}
reflectionPanel(2.6,10,new T.Vector3(-5,5,2),0xffeddb,2.0);
reflectionPanel(1.1,8,new T.Vector3(6,3,-2),0xe0eaff,1.25);
reflectionPanel(7,1.2,new T.Vector3(0,6,-5),0xffffff,1.0);
// Soft colored studio sources are baked once into the reflection map.
const softCanvas=document.createElement('canvas');softCanvas.width=softCanvas.height=128;
const softContext=softCanvas.getContext('2d')!;
const softGradient=softContext.createRadialGradient(64,64,8,64,64,64);
softGradient.addColorStop(0,'white');softGradient.addColorStop(.5,'white');softGradient.addColorStop(.8,'#777777');softGradient.addColorStop(1,'black');
softContext.fillStyle=softGradient;softContext.fillRect(0,0,128,128);
const softTexture=new T.CanvasTexture(softCanvas);softTexture.colorSpace=T.SRGBColorSpace;
function softReflection(width:number,height:number,position:T.Vector3,color:number,intensity:number){
 const panel=new T.Mesh(new T.PlaneGeometry(width,height),new T.MeshBasicMaterial({
  map:softTexture,color:new T.Color(color).multiplyScalar(intensity),side:T.DoubleSide,
  blending:T.AdditiveBlending,transparent:true,depthWrite:false,depthTest:false,
 }));
 panel.position.copy(position);panel.lookAt(0,0,0);glassStudio.add(panel);
}
// The camera looks down from +Z: horizontal glass reflects sources above -Z.
// Restrained warm/cool fill preserves the base colors beneath the glass.
softReflection(5,8,new T.Vector3(-3,8,-4),0xffe4d0,1.2);
softReflection(5,8,new T.Vector3(7,8,-4),0xdceaff,1.0);
// Colored accent cards are baked into the same map: no runtime light passes.
softReflection(3,5,new T.Vector3(-5,7,-3),0xffa9cf,1.5);
softReflection(3,6,new T.Vector3(5,7,-5),0x9bdfff,1.35);
softReflection(4,3,new T.Vector3(0,8,-7),0xc9b4ff,1.1);

const glassEnvironment=pmrem.fromScene(glassStudio,.025).texture;
softTexture.dispose();
glassStudio.traverse(object=>{if(object instanceof T.Mesh){object.geometry.dispose();object.material.dispose();}});pmrem.dispose();

const camera=new T.PerspectiveCamera(32,1,.1,100);camera.position.set(0,18,7);camera.lookAt(0,0,0);
scene.add(new T.HemisphereLight(0xe4e7eb,0x292827,.3));
const light=new T.DirectionalLight(0xffe9d2,3.2);
// Move the sun back along the same direction to include the extended wall.
light.position.set(-64,32,16);
light.castShadow=true;
light.shadow.mapSize.set(2048,2048);
// Cover the surrounding floor as well as the window; otherwise the shadow
// frustum boundary looks like the wall ends and sunlight leaks around it.
Object.assign(light.shadow.camera,{left:-24,right:24,top:20,bottom:-20,near:.5,far:160});
light.shadow.camera.updateProjectionMatrix();
light.shadow.bias=-.0001;
light.shadow.normalBias=.004;
light.shadow.radius=1;
scene.add(light);
addWindowLight(scene,light);
const floor=new T.Mesh(new T.PlaneGeometry(200,200),new T.MeshStandardMaterial({color:0x343638,roughness:.9,metalness:0}));floor.rotation.x=-Math.PI/2;floor.position.y=-.1;floor.receiveShadow=true;scene.add(floor);
scene.add(createPlants());
const rim=new T.DirectionalLight(0xdce5f2,.2);rim.position.set(4,5,-6);scene.add(rim);
const warm=new T.PointLight(0xffe5c4,.25,18,2);warm.position.set(-5,3,2);scene.add(warm);
const composer=new EffectComposer(renderer);
composer.addPass(new RenderPass(scene,camera));
composer.addPass(new UnrealBloomPass(new T.Vector2(innerWidth,innerHeight),.08,.12,2));
composer.addPass(new OutputPass());
const atmosphere=createAtmosphere(scene);
const world=new R.World({x:0,y:-9.81,z:0});const groundCollider=world.createCollider(R.ColliderDesc.cuboid(30,.1,30).setTranslation(0,-.2,0));
for(const [x,z,hx,hz] of [[-6,0,.2,6],[6,0,.2,6],[0,-4,6,.2],[0,4,6,.2]])world.createCollider(R.ColliderDesc.cuboid(hx,4,hz).setTranslation(x,2,z));
const baseGradients=[
 [0xff753f,0xc51d7b], // coral → magenta
 [0x3155e7,0x13cbd5], // cobalt → cyan
 [0x078b65,0xa4d632], // emerald → lime
 [0x7532ce,0xee509e], // violet → pink
 [0xf4bb32,0xe54b24], // amber → orange
];
const colors=[0xf88456,0x8fc5ff,0xa7e9c0,0xd1b2ff,0xf2da7c,0xaaaaaf,0xff9da7,0x83d9d0];
const asciiFloor=createAsciiFloor(floor.material,colors.slice(0,5));
// Lowercase 5 × 7 dot-matrix letters, in reading order.
const patterns=[
 '00000/00000/01110/00001/01111/10001/01111',
 '00100/00000/01100/00100/00100/00100/01110',
 '00000/00000/10110/11001/10000/10000/10000',
 '00000/00000/10001/10001/10101/10101/01010',
 '00000/00000/10001/10001/10001/10011/01101',
];
const items:{mesh:T.Group,body:R.RigidBody}[]=[];const targets:T.Object3D[]=[];
// A superellipse gives continuously curved sides instead of a rounded rectangle.
function capsuleHalf(upper:boolean){
 const outline=new T.Shape();
 const exponent=3.4;
 const radius=.605;
 const segments=128;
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
  bevelSize:.22,bevelSegments:20,steps:1,curveSegments:128,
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


const dotGeometry=new T.SphereGeometry(.022,12,8);
let sharedGlass:T.MeshPhysicalMaterial|undefined;
for(let i=0;i<5;i++){
 const g=new T.Group();const shell=new T.Mesh(glassGeometry,sharedGlass??=new T.MeshPhysicalMaterial({color:0xffffff,metalness:0,roughness:.055,transmission:1,thickness:.38,ior:1.52,dispersion:.012,clearcoat:0,specularIntensity:1,envMap:glassEnvironment,envMapIntensity:.8}));shell.castShadow=false;g.add(shell);targets.push(shell);
 const base=new T.Mesh(colorfulBase(i),new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.55,metalness:0}));
 base.castShadow=true;base.receiveShadow=true;g.add(base);targets.push(base);
 // A complete 18 × 18 matrix sits on the opaque base, beneath the glass.
 // Unlit dots remain visible; the letter is just the illuminated subset.
 const pattern=patterns[i].split('/');
 const litColor=new T.Color(colors[i]).lerp(new T.Color(0xffffff),.65);
 const unlitColor=new T.Color(colors[i]).multiplyScalar(.22);

 const litCount=(pattern.join('').split('1').length-1)*4;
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
   const glyphRow=Math.floor(row/2)-1,glyphCol=Math.floor(col/2)-2;
   const on=glyphRow>=0&&glyphRow<7&&glyphCol>=0&&glyphCol<5&&pattern[glyphRow][glyphCol]==='1';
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
 const drop=cubeDrops[i];
 const body=world.createRigidBody(
  R.RigidBodyDesc.dynamic()
   .setTranslation(...drop.position)
   .setLinvel(...drop.velocity)
   .setCcdEnabled(true)
   .setLinearDamping(.8)
   .setAngularDamping(1.8)
 );
 const [rx,ry,rz]=drop.rotationDegrees.map(T.MathUtils.degToRad);
 body.setRotation(new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)),true);
 world.createCollider(R.ColliderDesc.roundCuboid(.645,.132,.645,.18).setTranslation(0,-.078,0).setFriction(.8).setRestitution(.18).setDensity(1),body);shell.userData.item={body,mesh:g};base.userData.item=shell.userData.item;scene.add(g);items.push({mesh:g,body});
}
const ray=new T.Raycaster(),pointer=new T.Vector2(),plane=new T.Plane(new T.Vector3(0,1,0),-1),hit=new T.Vector3();let drag:{body:R.RigidBody,local:T.Vector3}|null=null;
function point(e:PointerEvent){const b=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-b.left)/b.width*2-1,-(e.clientY-b.top)/b.height*2+1);ray.setFromCamera(pointer,camera);ray.ray.intersectPlane(plane,hit);}
renderer.domElement.onpointerdown=e=>{point(e);const pick=ray.intersectObjects(targets)[0];if(!pick)return;const item=pick.object.userData.item;drag={body:item.body,local:item.mesh.worldToLocal(pick.point.clone())};plane.constant=-Math.max(.8,pick.point.y);point(e);wake();renderer.domElement.setPointerCapture(e.pointerId);renderer.domElement.style.cursor='grabbing';};
renderer.domElement.onpointermove=point;function release(){drag=null;renderer.domElement.style.cursor='grab';}renderer.domElement.onpointerup=release;renderer.domElement.onpointercancel=release;renderer.domElement.onlostpointercapture=release;window.addEventListener('blur',release);
function resize(){renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;const scale=Math.max(1,1.5/camera.aspect);camera.position.set(0,18*scale,7*scale);composer.setSize(innerWidth,innerHeight);camera.lookAt(0,0,0);camera.updateProjectionMatrix();asciiFloor.resize(camera);}window.addEventListener('resize',()=>{resize();renderer.shadowMap.needsUpdate=true;wake();});resize();
// Emit at actual floor contacts; settled cubes stop feeding the wave field.
// Sample pre-solver point velocity, including angular motion, so a tipping
// edge can strike while the opposite edge remains in contact.
const beforeStep=new Map<number,{center:T.Vector3,linear:T.Vector3,angular:T.Vector3}>();
for(const {body} of items)beforeStep.set(body.handle,{center:new T.Vector3(),linear:new T.Vector3(),angular:new T.Vector3()});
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
// These optional hints are conservative proxies, not a reliable GPU classification.
const device=navigator as Navigator & {deviceMemory?:number,connection?:{saveData?:boolean}};
const lowPower=device.connection?.saveData===true
 || (device.hardwareConcurrency>0&&device.hardwareConcurrency<=4)
 || (device.deviceMemory!==undefined&&device.deviceMemory<=4);
let fps=lowPower?15:24,windowStart=0,badWindows=0,warmUntil=0;
const intervals:number[]=[];
const override=location.hostname==='localhost'||location.hostname==='127.0.0.1' ? new URLSearchParams(location.search).get('fps') : null;
if(override==='24'||override==='15')fps=Number(override);
renderer.shadowMap.autoUpdate=false;
renderer.shadowMap.needsUpdate=true;
function wake(){
 if(document.hidden||frame!==null)return;
 last=performance.now();waveElapsed=0;painted=0;nextPaint=0;windowStart=last;warmUntil=last+1000;intervals.length=0;
 frame=requestAnimationFrame(tick);
}
function tick(now:number){
 frame=null;
 if(document.hidden)return;
 const dt=Math.min((now-last)/1000,.1);last=now;acc=Math.min(acc+dt,.1);waveElapsed=Math.min(waveElapsed+dt,.1);
 if(painted&&now<nextPaint-1){frame=requestAnimationFrame(tick);return;}
 const moving=!!drag||items.some(i=>!i.body.isSleeping());
 atmosphere.update(waveElapsed);
 asciiFloor.update(waveElapsed);waveElapsed=0;
 if(moving){
while(acc>=1/60){if(drag){const b=drag.body;const p=new T.Vector3().copy(drag.local).applyQuaternion(new T.Quaternion().copy(b.rotation())).add(b.translation());const v=b.velocityAtPoint(p);const f=hit.clone().sub(p).multiplyScalar(28).addScaledVector(v,-3).clampLength(0,40);b.applyImpulseAtPoint(f.multiplyScalar(1/60),p,true);}for(const {body} of items){const state=beforeStep.get(body.handle)!;state.center.copy(body.worldCom());state.linear.copy(body.linvel());state.angular.copy(body.angvel());}world.step();updateFloorContacts();acc-=1/60;}for(const i of items){i.mesh.position.copy(i.body.translation());i.mesh.quaternion.copy(i.body.rotation());}
 renderer.shadowMap.needsUpdate=true;
 }else acc=0;
 composer.render();
 if(fps===24&&painted&&now>warmUntil){
  intervals.push(now-painted);
  if(now-windowStart>=1000){
   intervals.sort((a,b)=>a-b);
   badWindows=intervals[Math.floor((intervals.length-1)*.95)] >60?badWindows+1:0;
   if(badWindows>=2&&override!=='24')fps=15;
   intervals.length=0;windowStart=now;
  }
 }
 nextPaint=nextPaint?nextPaint+1000/fps:now+1000/fps;
 if(nextPaint<=now)nextPaint=now+1000/fps;
 painted=now;
 if(drag||items.some(i=>!i.body.isSleeping())||asciiFloor.isActive())frame=requestAnimationFrame(tick);
}
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){if(frame!==null)cancelAnimationFrame(frame);frame=null;release();acc=0;}
 else wake();
});
renderer.domElement.addEventListener('webglcontextlost',()=>{if(frame!==null)cancelAnimationFrame(frame);frame=null;});
renderer.domElement.addEventListener('webglcontextrestored',()=>{renderer.shadowMap.needsUpdate=true;wake();});
wake();
