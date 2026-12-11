import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Shared procedural texture: mottled tissue, a pale midrib and branching veins.
function leafTexture(){
 const canvas=document.createElement('canvas');canvas.width=256;canvas.height=512;
 const ctx=canvas.getContext('2d')!;
 const pixels=ctx.createImageData(canvas.width,canvas.height);
 let seed=27;
 for(let y=0;y<512;y++)for(let x=0;x<256;x++){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  const noise=(seed/4294967296-.5)*22;
  const mottling=8*Math.sin(x*.09+y*.037)*Math.sin(y*.071-x*.023);
  const edge=Math.abs(x-128)/128;
  const value=204-35*edge+noise+mottling;
  const offset=(y*256+x)*4;
  pixels.data[offset]=value;pixels.data[offset+1]=value+12;
  pixels.data[offset+2]=value-14;pixels.data[offset+3]=255;
 }
 ctx.putImageData(pixels,0,0);
 ctx.lineCap='round';
 for(let y=42;y<490;y+=38){
  for(const side of [-1,1]){
   ctx.strokeStyle='rgba(225,239,185,.42)';ctx.lineWidth=1.6;
   ctx.beginPath();ctx.moveTo(128,y);
   ctx.bezierCurveTo(128+side*35,y-10,128+side*85,y-38,128+side*126,y-67);
   ctx.stroke();
  }
 }
 ctx.strokeStyle='rgba(232,242,194,.75)';ctx.lineWidth=3;
 ctx.beginPath();ctx.moveTo(128,512);ctx.lineTo(128,0);ctx.stroke();
 const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
 texture.anisotropy=4;
 return texture;
}

// Static, shared geometry keeps the foliage inexpensive and lets the scene sleep.
export function createPlants(){
 const plants=new T.Group();
 const clay=new T.MeshStandardMaterial({color:0x9c7056,roughness:.95});
 const stone=new T.MeshStandardMaterial({color:0xb9b3a2,roughness:.95});
 const soil=new T.MeshStandardMaterial({color:0x29231c,roughness:1});
 const texture=leafTexture();
 const relief=texture.clone();relief.colorSpace=T.NoColorSpace;
 const greens=[0x365c37,0x4c7340,0x63834a].map(color=>new T.MeshStandardMaterial({
  color,map:texture,bumpMap:relief,bumpScale:.025,roughness:.65,side:T.DoubleSide,
 }));
 // A tapered, cupped leaf arches outward, with a raised central fold.
 const positions:number[]=[],uvs:number[]=[],indices:number[]=[];
 const segments=24,columns=8;
 for(let row=0;row<=segments;row++){
  const t=row/segments;
  const profile=Math.pow(Math.sin(Math.PI*t),.8);
  const width=.24*profile;
  for(let col=0;col<=columns;col++){
   const across=col/columns*2-1;
   const fold=.065*(1-Math.abs(across))*profile;
   const ripple=.012*Math.sin(t*Math.PI*14+Math.abs(across)*3)*Math.abs(across)*profile;
   positions.push(across*width,1.35*t-.64*t*t+fold+ripple,.95*t*t);
   uvs.push(col/columns,t);
  }
 }
 for(let row=0;row<segments;row++)for(let col=0;col<columns;col++){
  const a=row*(columns+1)+col,b=a+columns+1;
  indices.push(a,b,a+1,b,b+1,a+1);
 }
 const leafGeometry=new T.BufferGeometry();
 leafGeometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 leafGeometry.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
 leafGeometry.setIndex(indices);leafGeometry.computeVertexNormals();
 // Broad pointed blades with a shallow cup and a gently drooping tip.
 const houseGeometry=leafGeometry.clone();
 const housePositions=houseGeometry.attributes.position;
 for(let row=0;row<=segments;row++){
  const t=row/segments;
  const profile=Math.pow(Math.sin(Math.PI*t),.8);
  for(let col=0;col<=columns;col++){
   const across=col/columns*2-1;
   housePositions.setXYZ(row*(columns+1)+col,
    across*.38*profile,
    .19*Math.sin(Math.PI*t)-.24*t*t+.06*profile*(1-across*across),
    1.12*t);
  }
 }
 houseGeometry.computeVertexNormals();
 const potGeometry=new T.CylinderGeometry(.43,.31,.62,32,1,true);
 const rimGeometry=new T.TorusGeometry(.425,.045,8,32);
 const soilGeometry=new T.CylinderGeometry(.39,.39,.035,32);
 const stemMaterial=new T.MeshStandardMaterial({color:0x496339,roughness:.85});
 function addStem(parent:T.Group,points:T.Vector3[],radius:number){
  const curve=new T.CatmullRomCurve3(points);
  parent.add(new T.Mesh(new T.TubeGeometry(curve,16,radius,5,false),stemMaterial));
  return curve;
 }
 const specs=[
  {x:-7,z:-3.6,kind:'broadleaf',scale:1.7,leaves:9,breadth:1.35,rotation:.4,material:clay},
  {x:7.1,z:-3.4,kind:'houseplant',scale:1.42,leaves:30,breadth:1,rotation:1.8,material:stone},
  {x:-7.4,z:3.6,kind:'fern',scale:1.18,leaves:9,breadth:1.1,rotation:2.7,material:stone},
  {x:7,z:3.8,kind:'rosette',scale:1.62,leaves:36,breadth:1.4,rotation:.9,material:clay},
 ];
 for(const spec of specs){
  const plant=new T.Group();
  const pot=new T.Mesh(potGeometry,spec.material);pot.position.y=.31;
  const rim=new T.Mesh(rimGeometry,spec.material);rim.rotation.x=Math.PI/2;rim.position.y=.61;
  const dirt=new T.Mesh(soilGeometry,soil);dirt.position.y=.565;
  plant.add(pot,rim,dirt);
  if(spec.kind==='houseplant'){
   // Staggered petioles leave breathing room around a soft asymmetric canopy.
   for(let i=0;i<11;i++){
    const angle=i*2.39996;
    const tier=Math.floor(i/4);
    const radius=.28+(i%3)*.09;
    const height=1.05+tier*.36+(i%2)*.09;
    const base=new T.Vector3(Math.sin(angle)*.055,.56,Math.cos(angle)*.055);
    const tip=new T.Vector3(Math.sin(angle)*radius,height,Math.cos(angle)*radius);
    addStem(plant,[base,new T.Vector3(tip.x*.35,height*.78,tip.z*.35),tip],.018);
    const leaf=new T.Mesh(houseGeometry,greens[i%greens.length]);
    leaf.position.copy(tip);
    leaf.rotation.set(.08-tier*.17,angle,Math.sin(i*1.7)*.12,'YXZ');
    const size=1.02-tier*.13+(i%3)*.055;
    leaf.scale.set(size,size,size);
    plant.add(leaf);
   }
  }else if(spec.kind==='fern'){
   // Paired leaflets follow nine arching fronds, leaving a feathery silhouette.
   const leaflets=new T.InstancedMesh(leafGeometry,greens[2],spec.leaves*7*2);
   const pose=new T.Object3D();let index=0;
   for(let i=0;i<spec.leaves;i++){
    const frond=new T.Group();frond.rotation.y=i*2.39996;plant.add(frond);
    const length=1.35+(i%3)*.19;
    const curve=addStem(frond,[new T.Vector3(0,.57,0),
     new T.Vector3(0,1.12,length*.38),new T.Vector3(0,.78,length)],.012);
    for(let j=0;j<7;j++){
     const t=.19+j*.115;
     const size=.46*(1-t)+.1;
     for(const side of [-1,1]){
      pose.position.copy(curve.getPoint(t));
      pose.rotation.set(.65,side*1.05,side*-.2,'YXZ');
      pose.scale.set(size*.9,size*.45,size);
      pose.updateMatrix();frond.updateMatrix();
      leaflets.setMatrixAt(index++,new T.Matrix4().multiplyMatrices(frond.matrix,pose.matrix));
     }
    }
   }
   leaflets.instanceMatrix.needsUpdate=true;plant.add(leaflets);
  }else for(let i=0;i<spec.leaves;i++){
   const leaf=new T.Mesh(leafGeometry,greens[i%greens.length]);
   const angle=i*2.39996;
   if(spec.kind==='broadleaf'){
    // Large blades on separate petioles: plenty of leaf area, open air between them.
    const radial=.48+(i%3)*.2;
    const height=.95+(i%4)*.22;
    const tip=new T.Vector3(Math.sin(angle)*radial,height,Math.cos(angle)*radial);
    addStem(plant,[new T.Vector3(Math.sin(angle)*.07,.56,Math.cos(angle)*.07),
     new T.Vector3(tip.x*.45,height*.8,tip.z*.45),tip],.018);
    leaf.position.copy(tip);
    leaf.rotation.set(.38+(i%3)*.12,angle,Math.sin(i)*.16,'YXZ');
    const size=.95+(i%3)*.12;
    leaf.scale.set(size*2.15,size*.72,size*1.05);
   }else{
    const tier=Math.floor(i/spec.leaves*3);
    const size=[1.2,1,.72][tier]+(i%3)*.09;
    leaf.position.set(Math.sin(angle)*.12,.56+tier*.09,Math.cos(angle)*.12);
    leaf.rotation.set([.24,-.12,-.55][tier],angle,Math.sin(i*1.7)*.12,'YXZ');
    leaf.scale.set(size*spec.breadth,size*(1+tier*.12),size);
   }
   plant.add(leaf);
  }
  // Bake static leaves and stems into one draw per material; keep fern instances.
  plant.updateMatrixWorld(true);
  for(const material of [...greens,stemMaterial]){
   const meshes:T.Mesh[]=[];
   plant.traverse(object=>{if(object instanceof T.Mesh&&!(object instanceof T.InstancedMesh)&&object.material===material)meshes.push(object);});
   if(meshes.length<2)continue;
   const parts=meshes.map(mesh=>{
    const geometry=mesh.geometry.index?mesh.geometry.toNonIndexed():mesh.geometry.clone();
    return geometry.applyMatrix4(mesh.matrixWorld);
   });
   const geometry=mergeGeometries(parts,false)!;
   for(const part of parts)part.dispose();
   for(const mesh of meshes){mesh.removeFromParent();if(material===stemMaterial)mesh.geometry.dispose();}
   plant.add(new T.Mesh(geometry,material));
  }
  plant.traverse(object=>{if(object instanceof T.Mesh){object.castShadow=true;object.receiveShadow=true;}});
  plant.position.set(spec.x,-.1,spec.z);plant.rotation.y=spec.rotation;
  plant.scale.setScalar(spec.scale);plants.add(plant);
 }
 houseGeometry.dispose();
 return plants;
}
