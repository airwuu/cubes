import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import ts from 'typescript';
import * as T from 'three';
const source=await readFile(new URL('../src/tablet-reader-transform.ts',import.meta.url),'utf8');
const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext}}).outputText.replace("from 'three'",`from '${import.meta.resolve('three')}'`);
const {tabletReaderTransform}=await import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);

for(const [vw,vh] of [[1440,900],[390,844]])test(`native hit targets match the tilted screen at ${vw}x${vh}`,()=>{
  const camera=new T.PerspectiveCamera(32,vw/vh,.1,100);
  camera.position.set(1,18,7);camera.lookAt(0,0,0);camera.updateMatrixWorld();
  const screen=new T.Mesh();screen.rotation.set(-Math.PI/2,0,.12);screen.position.set(0,.415,3);screen.scale.set(.7,1,1);screen.updateMatrixWorld();
  const mvp=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(screen.matrixWorld);
  const width=vw-60,height=vh-110;
  const transform=tabletReaderTransform(mvp,width,height,vw,vh);
  for(const [u,v] of [[0,0],[1,0],[0,1],[1,1],[.5,.5],[.2,.7]]){
    const physical=new T.Vector3((u-.5)*9.65,(.5-v)*6.65,0).applyMatrix4(screen.matrixWorld).project(camera);
    const hit=new T.Vector3(u*width,v*height,0).applyMatrix4(transform);
    assert.ok(Math.abs(hit.x-(physical.x+1)*vw/2)<1e-8);
    assert.ok(Math.abs(hit.y-(1-physical.y)*vh/2)<1e-8);
  }
});
