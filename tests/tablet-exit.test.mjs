import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';
const source=await readFile(new URL('../src/tablet-exit-state.ts',import.meta.url),'utf8');
const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext}}).outputText;
const {TabletExitState}=await import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);

test('one huge event or a burst cannot instantly close the blog',()=>{
 const state=new TabletExitState();
 state.input(-5000,0);assert.equal(state.progress,.08);
 for(let now=0;now<100;now++)state.input(-5000,now);
 assert.ok(state.progress<.18);assert.equal(state.phase,'charging');
});
test('sustained upward scroll commits once, after about a second',()=>{
 const state=new TabletExitState();
 for(let now=0;now<=800;now+=16)state.input(-100,now);
 assert.equal(state.phase,'charging');assert.ok(state.progress<1);
 for(let now=816;now<=1100;now+=16)state.input(-100,now);
 assert.equal(state.phase,'closing');
 state.input(120,1200);state.advance(2000);
 assert.equal(state.progress,1);assert.equal(state.phase,'closing');
});
test('pause drains, input resumes remaining progress, then hides',()=>{
 const state=new TabletExitState();state.input(-300,0);
 state.advance(399);assert.equal(state.progress,.08);
 state.advance(550);assert.equal(state.progress,.04);
 state.input(-150,550);assert.equal(state.progress,.12);
 state.advance(1250);assert.equal(state.progress,0);assert.equal(state.phase,'idle');
});
test('downward input and lifecycle reset clear incomplete progress',()=>{
 const state=new TabletExitState();state.input(-400,0);state.input(1,100);
 assert.equal(state.phase,'idle');assert.equal(state.progress,0);
 state.input(-600,200);state.reset();assert.equal(state.phase,'idle');
 state.input(-60,300);assert.equal(state.progress,.08);
});
test('small input uses actual distance and a pause cannot bank progress',()=>{
 const state=new TabletExitState();state.input(-6,0);
 assert.equal(state.progress,.01);
 state.input(-6000,399);assert.equal(state.progress,.09);
 state.input(-6000,2000);assert.equal(state.progress,.08);
});
