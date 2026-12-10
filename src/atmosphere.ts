import * as T from 'three';

// Small shared geometry and a static overlay keep atmosphere off the idle scheduler.
const settings={dustCount:60,dustOpacity:.18,grainOpacity:.035};
export function createAtmosphere(scene:T.Scene){
 let seed=73;
 const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 const positions=new Float32Array(settings.dustCount*3);
 const phases=new Float32Array(settings.dustCount);
 for(let i=0;i<settings.dustCount;i++){
  positions.set([(random()-.5)*13,.3+random()*3.5,(random()-.5)*9],i*3);
  phases[i]=random()*Math.PI*2;
 }
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.BufferAttribute(positions,3));
 geometry.setAttribute('phase',new T.BufferAttribute(phases,1));
 const material=new T.ShaderMaterial({
  transparent:true,depthWrite:false,depthTest:true,
  uniforms:{time:{value:0},opacity:{value:settings.dustOpacity},pixelRatio:{value:Math.min(devicePixelRatio,2)}},
  vertexShader:`
   attribute float phase;
   uniform float time;
   uniform float pixelRatio;
   varying float brightness;
   void main(){
    vec3 p=position;
    p.x+=.18*sin(time*.18+phase);
    p.y+=.10*sin(time*.23+phase*2.0);
    p.z+=.12*cos(time*.15+phase);
    vec4 viewPosition=modelViewMatrix*vec4(p,1.0);
    gl_Position=projectionMatrix*viewPosition;
    gl_PointSize=clamp(38.0/-viewPosition.z,1.0,3.0)*pixelRatio;
    brightness=.4+.6*pow(.5+.5*sin(phase+time*.2),2.0);
   }`,
  fragmentShader:`
   uniform float opacity;
   varying float brightness;
   void main(){
    float radius=length(gl_PointCoord-.5)*2.0;
    float alpha=(1.0-smoothstep(.1,1.0,radius))*opacity*brightness;
    gl_FragColor=vec4(vec3(1.0,.88,.69),alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`,
 });
 const dust=new T.Points(geometry,material);
 // Shader drift extends beyond the CPU-side bounds by a fraction of a unit.
 dust.frustumCulled=false;
 scene.add(dust);
 const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
 const context=canvas.getContext('2d')!;
 const pixels=context.createImageData(128,128);
 for(let i=0;i<pixels.data.length;i+=4){
  const value=Math.floor(random()*256);
  pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=value;pixels.data[i+3]=255;
 }
 context.putImageData(pixels,0,0);
 const grain=document.createElement('div');
 grain.className='film-grain';grain.setAttribute('aria-hidden','true');
 grain.style.backgroundImage=`url(${canvas.toDataURL()})`;
 grain.style.opacity=String(settings.grainOpacity);
 document.body.append(grain);
 return {update(dt:number){material.uniforms.time.value+=dt;material.uniforms.pixelRatio.value=Math.min(devicePixelRatio,2);}};
}
