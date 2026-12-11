import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

/** Turned metal base and an exposed, hand-wound Edison bulb. */
export function createTableLamp(cubeGlass:T.MeshPhysicalMaterial){
 const lamp=new T.Group();lamp.name='Vintage table lamp';
 const black=new T.MeshStandardMaterial({color:0x111214,metalness:.72,roughness:.32});
 const edge=new T.MeshStandardMaterial({color:0x070809,metalness:.6,roughness:.24});
 const brass=new T.MeshStandardMaterial({color:0x80603a,metalness:.88,roughness:.38});
 const wire=new T.MeshStandardMaterial({color:0x44372b,metalness:.8,roughness:.4});
 function turned(profile:number[][],material:T.Material,shadow=true){
  const curve=new T.SplineCurve(profile.map(([r,y])=>new T.Vector2(r,y)));
  const mesh=new T.Mesh(new T.LatheGeometry(curve.getPoints(120),96),material);
  mesh.castShadow=shadow;mesh.receiveShadow=shadow;lamp.add(mesh);return mesh;
 }
 function tube(points:T.Vector3[],radius:number,material:T.Material,segments=64){
  const mesh=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points),segments,radius,6,false),material);
  lamp.add(mesh);return mesh;
 }
 // Flat caps and separate side normals keep the cylindrical base edges sharp.
 const base=new T.Mesh(new T.CylinderGeometry(.88,.88,.26,96),black);
 base.position.y=.145;base.castShadow=true;base.receiveShadow=true;lamp.add(base);
 const socketMount=new T.Mesh(new T.CylinderGeometry(.24,.24,.15,64),black);
 socketMount.position.y=.35;socketMount.castShadow=true;lamp.add(socketMount);
 turned([[0,.41],[.24,.41],[.25,.45],[.25,.63],[.22,.68],[0,.68]],brass);
 // Fine socket knurling and the exposed screw threads below the glass neck.
 const ribGeometry=new T.TorusGeometry(.247,.006,6,64);
 for(let i=0;i<7;i++){
  const rib=new T.Mesh(ribGeometry,brass);rib.rotation.x=Math.PI/2;rib.position.y=.46+i*.025;lamp.add(rib);
 }
 const bulbGlass=cubeGlass.clone();
 bulbGlass.color.set(0xfff5e5);bulbGlass.roughness=.065;bulbGlass.thickness=.045;
 bulbGlass.attenuationColor=new T.Color(0xffe6bd);bulbGlass.attenuationDistance=4;
 // Thin glass shares the cubes' IOR, dispersion and studio reflection map.
 // A spherical globe flows into the narrow socket neck.
 const globeProfile:number[][]=[[.19,.62],[.20,.78],[.25,.98]];
 for(let i=0;i<=32;i++){
  const angle=2.55*(1-i/32);
  globeProfile.push([.82*Math.sin(angle),1.90+.82*Math.cos(angle)]);
 }
 turned(globeProfile,bulbGlass,false);
 const stemGlass=cubeGlass.clone();stemGlass.thickness=.025;stemGlass.envMapIntensity=.35;
 turned([[0,.64],[.075,.65],[.065,.91],[.045,1.12],[.025,1.17],[0,1.18]],stemGlass,false);
 // Two dark lead-in wires connect the luminous coil to the socket.
 for(const side of [-1,1]){
  tube([new T.Vector3(side*.035,.66,0),new T.Vector3(side*.06,.96,0),new T.Vector3(side*.16,1.12,.015)],.009,wire);
 }
 const filament=new T.MeshStandardMaterial({color:0xffb842,emissive:0xffa52c,emissiveIntensity:9,roughness:.65,metalness:0});
 // A single open spiral keeps the hot wire readable through the globe.
 const spiral=[new T.Vector3(-.16,1.12,.015)];
 for(let i=0;i<=240;i++){
  const t=i/240,angle=t*Math.PI*6;
  spiral.push(new T.Vector3(.32*Math.cos(angle),1.35+t*.95,.32*Math.sin(angle)));
 }
 const path=new T.CatmullRomCurve3(spiral);
 const steps=1800,frames=path.computeFrenetFrames(steps,false),coil:T.Vector3[]=[];
 for(let i=0;i<=steps;i++){
  const t=i/steps,angle=t*Math.PI*2*120;
  coil.push(path.getPointAt(t).addScaledVector(frames.normals[i],Math.cos(angle)*.009).addScaledVector(frames.binormals[i],Math.sin(angle)*.009));
 }
 tube(coil,.0045,filament,steps);
 // The return lead runs up the center, separate from the glowing spiral.
 tube([new T.Vector3(.16,1.12,.015),new T.Vector3(0,1.4,0),new T.Vector3(0,2.3,0),new T.Vector3(.32,2.3,0)],.006,wire);
 const glow=new T.PointLight(0xffbd60,9,7,2);glow.position.set(0,1.8,0);lamp.add(glow);
 // A rectangular I/O rocker pivots on its center, with a recessed black bezel.
 const powerButton=new T.Group();powerButton.position.set(0,.27,.63);lamp.add(powerButton);
 const bezel=new T.Mesh(new RoundedBoxGeometry(.32,.045,.43,3,.025),edge);powerButton.add(bezel);
 const rocker=new T.Group();rocker.position.y=.035;rocker.rotation.x=-.2;powerButton.add(rocker);
 const plastic=new T.MeshStandardMaterial({color:0x202124,roughness:.48,metalness:0});
 const cap=new T.Mesh(new RoundedBoxGeometry(.25,.075,.35,3,.018),plastic);cap.castShadow=true;rocker.add(cap);
 const ink=new T.MeshStandardMaterial({color:0xe5e1d7,roughness:.7});
 const offMark=new T.Mesh(new T.TorusGeometry(.035,.006,8,32),ink);
 offMark.rotation.x=-Math.PI/2;offMark.position.set(0,.039,.09);rocker.add(offMark);
 const onMark=new T.Mesh(new T.BoxGeometry(.012,.003,.063),ink);
 onMark.position.set(0,.039,-.09);rocker.add(onMark);
 let powered=true;
 // Cloth-covered cord trailing toward the back of the desk.
 const cord=new T.MeshStandardMaterial({color:0x0b0b0c,roughness:.92});
 tube([new T.Vector3(0,.07,-.84),new T.Vector3(.15,.035,-1.02),new T.Vector3(.63,.035,-1.3),new T.Vector3(.9,.035,-1.85),new T.Vector3(.72,.035,-2.5),new T.Vector3(.65,.035,-3.2),new T.Vector3(.85,.035,-4.1)],.024,cord);
 lamp.rotation.y=-.18;
 let brightness=1;
 let transition:{start:number;from:number}|null=null;
 const hot=new T.Color(0xffb842),cold=new T.Color(0x44372b);
 function illuminate(value:number){
  brightness=value;glow.intensity=9*value;filament.emissiveIntensity=9*value;
  filament.color.copy(cold).lerp(hot,Math.min(1,value));
 }
 return {object:lamp,powerButton,toggle(animate=true){
  powered=!powered;
  rocker.rotation.x=powered?-.2:.2;
  transition=animate?{start:performance.now(),from:brightness}:null;
  if(!animate)illuminate(powered?1:0);
 },update(now:number){
  if(!transition)return false;
  const t=Math.min(1,(now-transition.start)/(powered?480:320));
  // Two soft contact dips, followed by a steady glow or a cooling fade.
  const dip=Math.exp(-Math.pow((t-.26)/.065,2))*.62
   +Math.exp(-Math.pow((t-.55)/.075,2))*.38;
  const ease=t*t*(3-2*t);
  const level=T.MathUtils.lerp(transition.from,powered?1:0,ease);
  illuminate(level*(1-dip));
  if(t===1){transition=null;illuminate(powered?1:0);}
  return transition!==null;
 }};
}
