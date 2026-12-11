import * as T from 'three';

/** A single sheet: the adhesive edge stays flat while the free edge lifts. */
export function createStickyNote(){
 const note=new T.Group();
 const canvas=document.createElement('canvas');canvas.width=canvas.height=512;
 const context=canvas.getContext('2d')!;
 const pixels=context.createImageData(512,512);
 let seed=31;
 for(let i=0;i<pixels.data.length;i+=4){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  const grain=(seed/4294967296-.5)*9;
  pixels.data[i]=245+grain;pixels.data[i+1]=222+grain;pixels.data[i+2]=117+grain;pixels.data[i+3]=255;
 }
 context.putImageData(pixels,0,0);
 // Draw actual pen strokes rather than typeset letters. Layered, slightly
 // offset graphite and gaps in its coverage let the paper tooth show through.
 const writing=document.createElement('canvas');writing.width=writing.height=512;
 const pencil=writing.getContext('2d')!;pencil.scale(2,2);
 pencil.lineCap='round';pencil.lineJoin='round';
 const strokes=[
  'M 52 103 C 53 88 56 65 58 52',
  'M 57 54 C 88 44 96 61 82 73 C 77 77 64 79 56 79 C 87 68 101 89 81 99 C 73 104 61 105 52 103',
  'M 109 48 C 104 65 99 88 102 100 Q 105 105 111 99',
  'M 137 77 C 120 71 113 97 125 103 C 138 110 148 84 137 77 Q 134 75 131 77',
  'M 170 80 C 156 69 145 94 155 101 C 163 106 171 94 173 80 C 171 98 170 120 160 127 Q 152 131 147 123',
  // A loose diagonal arrow below the word, pointing toward the tablet.
  'M 116 143 C 134 157 153 178 183 205',
  'M 158 202 Q 173 204 183 205 Q 183 192 181 179',
 ];
 for(let pass=0;pass<3;pass++){
  pencil.save();pencil.translate((pass-1)*.35,(pass-1)*.22);
  pencil.strokeStyle=`rgba(65,61,55,${pass===0?.45:.23})`;
  pencil.lineWidth=pass===0?1.65:1.1;
  for(const stroke of strokes)pencil.stroke(new Path2D(stroke));
  pencil.restore();
 }
 const graphite=pencil.getImageData(0,0,512,512);
 for(let i=3;i<graphite.data.length;i+=4){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  graphite.data[i]*=.35+.65*(seed/4294967296);
 }
 pencil.putImageData(graphite,0,0);context.drawImage(writing,0,0);
 const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
 const geometry=new T.PlaneGeometry(1.65,1.65,32,32);
 geometry.rotateX(-Math.PI/2);
 const positions=geometry.getAttribute('position');
 for(let i=0;i<positions.count;i++){
  const x=positions.getX(i),z=positions.getZ(i),free=(z+.825)/1.65;
  const curl=Math.pow(Math.max(0,(free-.53)/.47),3);
  positions.setY(i,.009+.105*curl*(.65+.35*(x+.825)/1.65)+.006*Math.sin(x*3)*Math.sin(free*Math.PI));
 }
 geometry.computeVertexNormals();
 const paper=new T.Mesh(geometry,new T.MeshStandardMaterial({map:texture,roughness:.96,metalness:0,side:T.DoubleSide}));
 paper.castShadow=true;paper.receiveShadow=true;note.add(paper);
 // Local contact shading stays soft even below the directional shadow-map resolution.
 const shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=128;
 const shadowContext=shadowCanvas.getContext('2d')!;
 shadowContext.filter='blur(5px)';shadowContext.fillStyle='rgba(0,0,0,.28)';shadowContext.fillRect(12,12,104,104);
 const shadowTexture=new T.CanvasTexture(shadowCanvas);
 const shadow=new T.Mesh(new T.PlaneGeometry(1.94,1.94),new T.MeshBasicMaterial({map:shadowTexture,transparent:true,depthWrite:false,toneMapped:false}));
 shadow.rotation.x=-Math.PI/2;shadow.position.set(.025,.002,.04);note.add(shadow);
 note.rotation.y=.16;
 return {object:note,dispose(){texture.dispose();shadowTexture.dispose();}};
}
