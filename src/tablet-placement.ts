import * as T from 'three';

export function homeCamera(width:number,height:number,fov:number){
 const aspect=width/height;
 const portrait=width<=700&&aspect<1;
 // Fit the three-column portrait layout within 90% of the viewport.
 const distance=portrait?5.5/(.90*aspect*2*Math.tan(T.MathUtils.degToRad(fov/2))):Math.hypot(18,7)*Math.max(1,(width<=700?1.15:1.5)/aspect);
 const home=new T.PerspectiveCamera(fov,aspect,.1,100);
 home.position.set(0,18,7).setLength(distance);home.lookAt(0,0,0);home.updateMatrixWorld();
 return home;
}

/** Keep the tablet flat on the desk, with its upper edge just inside the hero. */
export function tabletPlacement(home:T.PerspectiveCamera,width:number,topEdge=-.86){
 const position=new T.Vector3(0,0,10);
 const rotation=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),T.MathUtils.degToRad(-7));
 const reflectionPoint=new T.Vector3(-width*.3,.115,-3.22);
 const corners:T.Vector3[]=[];
 for(const x of [-width/2,width/2])for(const y of [-.09,.115])for(const z of [-3.5,3.5])corners.push(new T.Vector3(x,y,z).applyQuaternion(rotation));
 home.updateMatrixWorld();
 let near=0,far=home.position.z+2*home.position.y;
 for(let step=0;step<32;step++){
  position.z=(near+far)/2;
  const top=Math.max(...corners.map(corner=>corner.clone().add(position).project(home).y));
  if(top>topEdge)near=position.z;else far=position.z;
 }
 // Place a real softbox light on the mirror direction of the hero camera.
 // The tablet remains stationary and flat; the light supplies the highlight.
 const point=reflectionPoint.clone().applyQuaternion(rotation).add(position);
 const reflection=point.clone().sub(home.position).normalize().reflect(new T.Vector3(0,1,0));
 const fillPosition=point.clone().addScaledVector(reflection,12);
 return {position,rotation,reflectionPoint,fillPosition};
}
