import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';
const source=await readFile(new URL('../src/tablet-unlock-state.ts',import.meta.url),'utf8');
const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext}}).outputText;
const {tabletUnlockState:state,PIN_KEYS}=await import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);

test('screen is off at the hero and unlocked at the blog endpoint',()=>{
  assert.equal(state(0).power,0);
  assert.equal(state(1).power,1);
  assert.equal(state(1).unlock,1);
  assert.equal(state(1).keypadOpacity,0);
  assert.equal(state(1).lockOpacity,0);
});
test('lock screen wakes before the keypad appears',()=>{
  assert.equal(state(.15).power,1);
  assert.equal(state(.15).lockOpacity,1);
  assert.equal(state(.15).keypadOpacity,0);
  assert.equal(state(.4).keypadOpacity,1);
  assert.equal(state(.4).filled,0);
});
test('four presses fill individual dots before unlocking',()=>{
  [.45,.55,.65,.75].forEach((p,index)=>{
    assert.equal(state(p).filled,index+1);
    assert.equal(state(p).activeKey,PIN_KEYS[index]);
    assert.equal(state(p).unlock,0);
  });
  assert.equal(state(.8).activeKey,null);
  assert.equal(state(.8).filled,4);
});
test('reverse and arbitrary scroll jumps reconstruct the correct screen',()=>{
  assert.deepEqual([1,.7,.5,.3,0].map(p=>state(p).filled),[4,3,1,0,0]);
  assert.deepEqual(state(-1),state(0));
  assert.deepEqual(state(2),state(1));
  for(let i=0;i<=100;i++){
    const value=state(i/100);
    for(const key of ['power','lockOpacity','keypadOpacity','unlock'])assert.ok(value[key]>=0&&value[key]<=1);
  }
});

test('closing shows only the locked screen and powers off at home',()=>{
 for(let i=0;i<=100;i++){
  const value=state(i/100,true);
  assert.equal(value.keypadOpacity,0);assert.equal(value.unlock,0);
  assert.equal(value.filled,0);assert.equal(value.activeKey,null);
  assert.equal(value.lockOpacity,1);
 }
 assert.equal(state(0,true).power,0);
 assert.equal(state(1,true).power,1);
 assert.equal(state(1).unlock,1);
});
