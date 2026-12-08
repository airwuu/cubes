import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import R from '@dimforge/rapier3d-compat';
import './style.css';
await R.init();
const renderer = new T.WebGLRenderer({antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.1;
document.querySelector('#scene')!.append(renderer.domElement);
const scene=new T.Scene();scene.background=new T.Color('#343638');
const pmrem=new T.PMREMGenerator(renderer);scene.environment=pmrem.fromScene(new RoomEnvironment(),.04).texture;scene.environmentIntensity=.22;
// Broad studio strips create readable curved reflections instead of small,
// overexposed point highlights. The dark room leaves contrast between strips.
const glassStudio=new T.Scene();
glassStudio.background=new T.Color(0x10141b);
function reflectionPanel(width:number,height:number,position:T.Vector3,color:number,intensity:number){
 const panel=new T.Mesh(new T.PlaneGeometry(width,height),
  new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(intensity),side:T.DoubleSide}));
 panel.position.copy(position);panel.lookAt(0,0,0);glassStudio.add(panel);
}
reflectionPanel(3,10,new T.Vector3(-5,5,2),0xffe5c6,2.2);
reflectionPanel(1.3,8,new T.Vector3(6,3,-2),0xd4e6ff,1.5);
reflectionPanel(7,1.5,new T.Vector3(0,6,-5),0xffffff,1.2);
const glassEnvironment=pmrem.fromScene(glassStudio,.025).texture;

const camera=new T.PerspectiveCamera(32,1,.1,100);camera.position.set(0,18,7);camera.lookAt(0,0,0);
scene.add(new T.HemisphereLight(0xe4e7eb,0x292827,.3));
const light=new T.DirectionalLight(0xffce95,3.2);
light.position.set(-8,4,2);
light.castShadow=true;
light.shadow.mapSize.set(2048,2048);
// A tight depth range and small bias preserve shadows from the short bases.
Object.assign(light.shadow.camera,{left:-10,right:10,top:8,bottom:-8,near:.5,far:30});
light.shadow.camera.updateProjectionMatrix();
light.shadow.bias=-.0001;
light.shadow.normalBias=.008;
light.shadow.radius=2;
scene.add(light);
const floor=new T.Mesh(new T.PlaneGeometry(200,200),new T.MeshStandardMaterial({color:0x343638,roughness:.9,metalness:0}));floor.rotation.x=-Math.PI/2;floor.position.y=-.1;floor.receiveShadow=true;scene.add(floor);
const rim=new T.DirectionalLight(0xc4d2eb,.2);rim.position.set(4,5,-6);scene.add(rim);
const warm=new T.PointLight(0xffd9b0,3,18,2);warm.position.set(-5,3,2);scene.add(warm);
const composer=new EffectComposer(renderer);
composer.addPass(new RenderPass(scene,camera));
composer.addPass(new UnrealBloomPass(new T.Vector2(innerWidth,innerHeight),.22,.12,2));
composer.addPass(new OutputPass());
const world=new R.World({x:0,y:-9.81,z:0});world.createCollider(R.ColliderDesc.cuboid(30,.1,30).setTranslation(0,-.2,0));
for(const [x,z,hx,hz] of [[-6,0,.2,6],[6,0,.2,6],[0,-4,6,.2],[0,4,6,.2]])world.createCollider(R.ColliderDesc.cuboid(hx,4,hz).setTranslation(x,2,z));
const baseGradients=[
 [0xff753f,0xc51d7b], // coral → magenta
 [0x3155e7,0x13cbd5], // cobalt → cyan
 [0x078b65,0xa4d632], // emerald → lime
 [0x7532ce,0xee509e], // violet → pink
 [0xf4bb32,0xe54b24], // amber → orange
];
const colors=[0xf88456,0x8fc5ff,0xa7e9c0,0xd1b2ff,0xf2da7c,0xaaaaaf,0xff9da7,0x83d9d0];
// Lowercase 5 × 7 dot-matrix letters, in reading order.
const patterns=[
 '00000/00000/01110/00001/01111/10001/01111',
 '00100/00000/01100/00100/00100/00100/01110',
 '00000/00000/10110/11001/10000/10000/10000',
 '00000/00000/10001/10001/10101/10101/01010',
 '00000/00000/10001/10001/10001/10011/01101',
];
const items:{mesh:T.Group,body:R.RigidBody}[]=[];const targets:T.Object3D[]=[];
// Split the original rounded silhouette at its local midpoint. Each half is
// capped by flattening its opposite face, so the colored base stays solid when turned.
function capsuleHalf(upper:boolean){
 const geometry=new RoundedBoxGeometry(1.65,.78,1.65,8,.28);
 const positions=geometry.attributes.position;
 for(let i=0;i<positions.count;i++){
  const y=positions.getY(i);
  positions.setY(i,upper?Math.max(0,y)*.6:Math.min(0,y));
 }
 positions.needsUpdate=true;
 // Preserve the rounded surface normals; only the flattened cap needs a new normal.
 const normals=geometry.attributes.normal;
 for(let i=0;i<positions.count;i++){
  if(positions.getY(i)===0)normals.setXYZ(i,0,upper?-1:1,0);
  else if(upper){
   const normal=new T.Vector3(normals.getX(i),normals.getY(i)/.6,normals.getZ(i)).normalize();
   normals.setXYZ(i,normal.x,normal.y,normal.z);
  }
 }
 normals.needsUpdate=true;
 return geometry;
}
const glassGeometry=capsuleHalf(true);
const baseGeometry=capsuleHalf(false);
// Bake each two-color gradient in local space so it follows the capsule.
function colorfulBase(index:number){
 const geometry=baseGeometry.clone();
 const positions=geometry.attributes.position;
 const gradient=new Float32Array(positions.count*3);
 const start=new T.Color(baseGradients[index][0]);
 const end=new T.Color(baseGradients[index][1]);
 const color=new T.Color();
 for(let vertex=0;vertex<positions.count;vertex++){
  const height=T.MathUtils.clamp((positions.getY(vertex)+.39)/.39,0,1);
  const diagonal=T.MathUtils.clamp(.5+(positions.getX(vertex)-positions.getZ(vertex))/2.5,0,1);
  color.copy(start).lerp(end,T.MathUtils.smoothstep(diagonal,0,1));
  color.multiplyScalar(.72+.28*height);
  color.toArray(gradient,vertex*3);
 }
 geometry.setAttribute('color',new T.BufferAttribute(gradient,3));
 return geometry;
}


for(let i=0;i<5;i++){
 const g=new T.Group();const shell=new T.Mesh(glassGeometry,new T.MeshPhysicalMaterial({color:0xffffff,metalness:0,roughness:.035,transmission:1,thickness:.38,ior:1.52,dispersion:.025,clearcoat:0,specularIntensity:1,envMap:glassEnvironment,envMapIntensity:.8}));shell.castShadow=false;g.add(shell);targets.push(shell);
 const base=new T.Mesh(colorfulBase(i),new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.55,metalness:0}));
 base.castShadow=true;base.receiveShadow=true;g.add(base);targets.push(base);
 // A complete 18 × 18 matrix sits on the opaque base, beneath the glass.
 // Unlit dots remain visible; the letter is just the illuminated subset.
 const pattern=patterns[i].split('/');
 const litColor=new T.Color(colors[i]).lerp(new T.Color(0xffffff),.65);
 const unlitColor=new T.Color(colors[i]).multiplyScalar(.22);
 const dotGeometry=new T.SphereGeometry(.022,12,8);
 const litCount=(pattern.join('').split('1').length-1)*4;
 const litDots=new T.InstancedMesh(dotGeometry,new T.MeshStandardMaterial({
  color:litColor,emissive:litColor,emissiveIntensity:2.8,roughness:.6,
 }),litCount);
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
   if(on)litDots.setMatrixAt(litIndex++,matrix);
   else unlitDots.setMatrixAt(unlitIndex++,matrix);
  }
 }
 g.add(litDots,unlitDots);
 const x=(i-2)*2.05,z=0;
 const body=world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(x,.7+i*.08,z).setLinearDamping(.8).setAngularDamping(1.8));body.setRotation(new T.Quaternion().setFromEuler(new T.Euler(.05,((i*7)%5-2)*.035,.04)),true);world.createCollider(R.ColliderDesc.roundCuboid(.645,.132,.645,.18).setTranslation(0,-.078,0).setFriction(.8).setRestitution(.18).setDensity(1),body);shell.userData.item={body,mesh:g};base.userData.item=shell.userData.item;scene.add(g);items.push({mesh:g,body});
}
const ray=new T.Raycaster(),pointer=new T.Vector2(),plane=new T.Plane(new T.Vector3(0,1,0),-1),hit=new T.Vector3();let drag:{body:R.RigidBody,local:T.Vector3}|null=null;
function point(e:PointerEvent){const b=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-b.left)/b.width*2-1,-(e.clientY-b.top)/b.height*2+1);ray.setFromCamera(pointer,camera);ray.ray.intersectPlane(plane,hit);}
renderer.domElement.onpointerdown=e=>{point(e);const pick=ray.intersectObjects(targets)[0];if(!pick)return;const item=pick.object.userData.item;drag={body:item.body,local:item.mesh.worldToLocal(pick.point.clone())};plane.constant=-Math.max(.8,pick.point.y);point(e);renderer.domElement.setPointerCapture(e.pointerId);renderer.domElement.style.cursor='grabbing';};
renderer.domElement.onpointermove=point;function release(){drag=null;renderer.domElement.style.cursor='grab';}renderer.domElement.onpointerup=release;renderer.domElement.onpointercancel=release;renderer.domElement.onlostpointercapture=release;window.addEventListener('blur',release);
function resize(){renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;const scale=Math.max(1,1.5/camera.aspect);camera.position.set(0,18*scale,7*scale);composer.setSize(innerWidth,innerHeight);camera.lookAt(0,0,0);camera.updateProjectionMatrix();}window.addEventListener('resize',resize);resize();
let last=performance.now(),acc=0;renderer.setAnimationLoop(now=>{acc+=Math.min((now-last)/1000,.05);last=now;while(acc>=1/60){if(drag){const b=drag.body;const p=new T.Vector3().copy(drag.local).applyQuaternion(new T.Quaternion().copy(b.rotation())).add(b.translation());const v=b.velocityAtPoint(p);const f=hit.clone().sub(p).multiplyScalar(28).addScaledVector(v,-3).clampLength(0,40);b.applyImpulseAtPoint(f.multiplyScalar(1/60),p,true);}world.step();acc-=1/60;}for(const i of items){i.mesh.position.copy(i.body.translation());i.mesh.quaternion.copy(i.body.rotation());}composer.render();});
