import * as T from 'three';

/** Desk-scale, second-generation Pencil, with its long axis along local Z. */
export function createApplePencil(){
 const object=new T.Group();object.name='Apple Pencil';
 const shell=new T.MeshPhysicalMaterial({color:0xf4f3ef,roughness:.32,metalness:0,clearcoat:.22,clearcoatRoughness:.4});
 const nib=new T.MeshStandardMaterial({color:0xe4e1d9,roughness:.44});
 function turned(profile:number[][],material:T.Material,flat=false){
  const geometry=new T.LatheGeometry(profile.map(([radius,height])=>new T.Vector2(radius,height)),64);
  if(flat){
   const positions=geometry.attributes.position;
   for(let i=0;i<positions.count;i++)positions.setZ(i,Math.max(-.087,positions.getZ(i)));
   geometry.computeVertexNormals();
  }
  geometry.rotateX(Math.PI/2);
  const mesh=new T.Mesh(geometry,material);mesh.position.y=.112;
  mesh.castShadow=true;mesh.receiveShadow=true;object.add(mesh);return mesh;
 }
 // Rounded closed tail, a continuous barrel, and the shoulder above the nib.
 turned([[0,-2.25],[.065,-2.25],[.094,-2.24],[.106,-2.22],[.11,-2.19],
  [.11,1.72],[.108,1.79],[.099,1.86],[.081,1.94],[.063,2.00],[0,2.00]],shell,true);
 // The recessed joint is only a hairline; the replaceable tip is warm ivory.
 turned([[0,1.989],[.062,1.989],[.062,2.006],[0,2.006]],new T.MeshStandardMaterial({color:0xb5b2ab,roughness:.6}));
 turned([[0,2.004],[.061,2.004],[.056,2.055],[.044,2.115],[.026,2.185],[.014,2.22],[0,2.227]],nib);

 const labelCanvas=document.createElement('canvas');labelCanvas.width=512;labelCanvas.height=96;
 const context=labelCanvas.getContext('2d')!;
 context.fillStyle='#777875';context.textAlign='center';context.textBaseline='middle';
 context.font='500 44px Arial, sans-serif';context.fillText('Pencil',256,50);
 const labelTexture=new T.CanvasTexture(labelCanvas);labelTexture.colorSpace=T.SRGBColorSpace;
 const label=new T.Mesh(new T.PlaneGeometry(.52,.098),new T.MeshStandardMaterial({map:labelTexture,transparent:true,roughness:.5,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}));
 label.rotation.set(-Math.PI/2,0,Math.PI/2);label.position.set(0,.200,-1.55);object.add(label);

 // A narrow contact shadow keeps the thin barrel grounded at all shadow-map sizes.
 const canvas=document.createElement('canvas');canvas.width=128;canvas.height=512;
 const ctx=canvas.getContext('2d')!;
 ctx.filter='blur(9px)';ctx.fillStyle='rgba(0,0,0,.36)';
 ctx.beginPath();ctx.roundRect(45,22,38,468,19);ctx.fill();
 const shadowTexture=new T.CanvasTexture(canvas);
 const shadow=new T.Mesh(new T.PlaneGeometry(.62,4.8),new T.MeshBasicMaterial({map:shadowTexture,transparent:true,depthWrite:false,toneMapped:false}));
 shadow.rotation.x=-Math.PI/2;shadow.position.set(.025,.003,.015);object.add(shadow);
 return {object,dispose(){labelTexture.dispose();shadowTexture.dispose();}};
}
