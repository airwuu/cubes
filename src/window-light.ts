import * as T from 'three';
import { renderSettings } from './render-config';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// An upright sash window projects through the existing sun shadow map. Local
// X is window width, Y is up, and +Z points into the room (world +X).
export function addWindowLight(scene:T.Scene,sun:T.DirectionalLight){
 const width=11.6,height=5.6,bar=.12,rail=.24;
 const halfWidth=width/2,halfHeight=height/2;
 const wallHalfSize=120;
 const wall=new T.Shape();
 wall.moveTo(-wallHalfSize,-wallHalfSize);wall.lineTo(wallHalfSize,-wallHalfSize);
 wall.lineTo(wallHalfSize,wallHalfSize);wall.lineTo(-wallHalfSize,wallHalfSize);wall.closePath();
 const opening=new T.Path();
 opening.moveTo(-halfWidth,-halfHeight);opening.lineTo(-halfWidth,halfHeight);
 opening.lineTo(halfWidth,halfHeight);opening.lineTo(halfWidth,-halfHeight);opening.closePath();
 wall.holes.push(opening);
 // Extrusion makes the reveal and bars cast physically consistent depth shadows.
 const parts:T.BufferGeometry[]=[new T.ExtrudeGeometry(wall,{depth:.12,bevelEnabled:false,steps:1})];
 function box(w:number,h:number,d:number,x:number,y:number,z:number){
  parts.push(new T.BoxGeometry(w,h,d).toNonIndexed().translate(x,y,z));
 }
 function border(w:number,h:number,thickness:number,depth:number,z:number){
  box(w+thickness*2,thickness,depth,0,-h/2-thickness/2,z);
  box(w+thickness*2,thickness,depth,0,h/2+thickness/2,z);
  box(thickness,h,depth,-w/2-thickness/2,0,z);
  box(thickness,h,depth,w/2+thickness/2,0,z);
 }
 border(width,height,.16,.24,.16);
 // Inset sash edges narrow the aperture slightly; their roomward depth offsets
 // their shadows from the outer reveal without adding decorative fake outlines.
 border(width-.16,height-.16,.08,.10,.29);
 box(width,rail,.16,0,0,.25);
 for(const x of [-width/6,width/6])box(bar,height,.11,x,0,.25);
 box(width+.5,.14,.55,0,-halfHeight-.07,.30);
 const geometry=mergeGeometries(parts,false)!;
 for(const part of parts)part.dispose();
 const mask=new T.Mesh(geometry,new T.MeshBasicMaterial({side:T.DoubleSide}));
 // Keep the frame above the floor and to the left of the desk props.
 // Moving along the sun direction preserves the floor projection and angle.
 // Layer 1 keeps the closer mask invisible to the main camera.
 const floorCenter=new T.Vector3(0,-.1,0);
 const towardSun=sun.position.clone().sub(sun.target.position).normalize();
 mask.position.copy(floorCenter).addScaledVector(towardSun,12/Math.abs(towardSun.x));
 mask.rotation.y=Math.PI/2;
 mask.castShadow=true;
 mask.layers.set(1);sun.shadow.camera.layers.enable(1);
 scene.add(mask);
 // Reflection-only view of the same aperture. The dark frame uses the exact
 // shadow geometry; daylight behind it is the only bright source in this map.
 const reflectionScene=new T.Scene();reflectionScene.background=new T.Color(0x45494e);
 const reflectionWindow=new T.Group();reflectionWindow.position.copy(mask.position);reflectionWindow.quaternion.copy(mask.quaternion);
 const frameMaterial=new T.MeshBasicMaterial({color:0x080a0c,side:T.DoubleSide});
 reflectionWindow.add(new T.Mesh(geometry,frameMaterial));
 const daylight=new T.Mesh(new T.PlaneGeometry(width,height),new T.MeshBasicMaterial({color:new T.Color(renderSettings.windowReflection.color).multiplyScalar(renderSettings.windowReflection.intensity),side:T.DoubleSide}));
 daylight.position.z=-.03;reflectionWindow.add(daylight);reflectionScene.add(reflectionWindow);
 // A broad neutral bounce card is shared by every environment capture.
 const fill=new T.Mesh(new T.PlaneGeometry(12,8),new T.MeshBasicMaterial({color:new T.Color(0xe5eaf0).multiplyScalar(.65),side:T.DoubleSide}));
 fill.position.set(8,10,-4);fill.lookAt(0,0,0);reflectionScene.add(fill);
 return {
  reflectionScene,
  disposeReflections(){fill.geometry.dispose();fill.material.dispose();frameMaterial.dispose();daylight.geometry.dispose();daylight.material.dispose();},
 };
}
