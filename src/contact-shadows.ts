import * as T from 'three';

/** Small ground-only occlusion hints; updated on existing frames, never their own loop. */
export function createContactShadows(scene: T.Scene) {
 const canvas = document.createElement('canvas');
 canvas.width = canvas.height = 64;
 const ctx = canvas.getContext('2d')!;
 const gradient = ctx.createRadialGradient(32,32,3,32,32,32);
 gradient.addColorStop(0,'rgba(0,0,0,.65)');
 gradient.addColorStop(.45,'rgba(0,0,0,.3)');
 gradient.addColorStop(1,'rgba(0,0,0,0)');
 ctx.fillStyle = gradient; ctx.fillRect(0,0,64,64);
 const texture = new T.CanvasTexture(canvas);
 const geometry = new T.PlaneGeometry(1,1);
 const entries: { object:T.Object3D; mesh:T.Mesh<T.PlaneGeometry,T.MeshBasicMaterial>; width:number; depth:number; restingHeight:number }[] = [];
 const position = new T.Vector3();
 return {
  add(object:T.Object3D,width:number,depth:number,restingHeight=-.1) {
   const material = new T.MeshBasicMaterial({map:texture,transparent:true,opacity:.24,depthWrite:false,toneMapped:false});
   const mesh = new T.Mesh(geometry,material);
   mesh.rotation.x = -Math.PI/2; mesh.position.y = -.097;
   const entry={object,mesh,width,depth,restingHeight};
   scene.add(mesh); entries.push(entry);return entry;
  },
  update() {
   for(const entry of entries) {
    entry.object.getWorldPosition(position);
    const height = Math.max(0,position.y-entry.restingHeight);
    const fade = Math.max(0,1-height/1.8);
    entry.mesh.visible = fade > 0;
    entry.mesh.position.set(position.x,-.097,position.z);
    entry.mesh.scale.set(entry.width*(1+height*.6),entry.depth*(1+height*.6),1);
    entry.mesh.material.opacity = .24*fade*fade;
   }
  },
  dispose() {
   for(const {mesh} of entries){scene.remove(mesh);mesh.material.dispose();}
   geometry.dispose();texture.dispose();
  },
 };
}
