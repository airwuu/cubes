import * as T from 'three';

/** Deterministic fine relief, independent of the floor's animated color map. */
export function createDeskDetail() {
 const size=128,data=new Uint8Array(size*size*4);
 let seed=91;
 for(let i=0;i<size*size;i++){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  const value=180+Math.floor((seed/4294967296)*30);
  data.set([value,value,value,255],i*4);
 }
 const texture=new T.DataTexture(data,size,size,T.RGBAFormat);
 texture.wrapS=texture.wrapT=T.RepeatWrapping;
 texture.repeat.set(160,160);
 texture.magFilter=T.LinearFilter;texture.minFilter=T.LinearMipmapLinearFilter;
 texture.generateMipmaps=true;texture.needsUpdate=true;
 return texture;
}
