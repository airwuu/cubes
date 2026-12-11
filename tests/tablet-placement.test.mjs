import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import ts from 'typescript';
import * as T from 'three';
const source=await readFile(new URL('../src/tablet-placement.ts',import.meta.url),'utf8');
const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext}}).outputText.replace("from 'three'",`from '${import.meta.resolve('three')}'`);
const {homeCamera,tabletPlacement}=await import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);
for(const [w,h] of [[1440,900],[375,667],[390,844],[430,932],[1920,1080]])test(`flat tablet, fill reflection and hero framing at ${w}x${h}`,()=>{
 const home=homeCamera(w,h,32);
 const edge=w<=700?-.5:-.86;
 if(w<=700){
  const right=new T.Vector3(2.75,.3,0).project(home).x;
  assert.ok(right>.89&&right<.95,'three-cube row fills the portrait width with clearance');
 }
 const width=7*(w<=700?w-12:Math.min(1060,w-100))/(h-(w<=700?12:80));
 const {position,rotation,reflectionPoint,fillPosition}=tabletPlacement(home,width,edge);
 const point=reflectionPoint.clone().applyQuaternion(rotation).add(position);
 const projected=point.clone().project(home);
 assert.ok(projected.y>-1&&projected.y<1&&Math.abs(projected.x)<1,'reflection must land on the visible glass');
 const normal=new T.Vector3(0,1,0).applyQuaternion(rotation);
 const reflection=point.clone().sub(home.position).normalize().reflect(normal);
 assert.ok(normal.distanceTo(new T.Vector3(0,1,0))<1e-9,'tablet lies flat');
 const towardWindow=fillPosition.clone().sub(point).normalize();
 assert.ok(reflection.dot(towardWindow)>.9999,'glass must reflect the fill light toward the hero camera');
 const corners=[];
 for(const x of [-width/2,width/2])for(const y of [-.09,.115])for(const z of [-3.5,3.5])corners.push(new T.Vector3(x,y,z).applyQuaternion(rotation).add(position));
 assert.ok(Math.abs(Math.min(...corners.map(p=>p.y))+.09)<1e-7,'chassis rests on floor');
 const top=Math.max(...corners.map(p=>p.clone().project(home).y));
 assert.ok(Math.abs(top-edge)<1e-6,'only the top of the tablet peeks into the hero');
});
