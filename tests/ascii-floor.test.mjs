import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';
import * as T from 'three';

const source = await readFile(new URL('../src/ascii-floor.ts', import.meta.url), 'utf8');
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } }).outputText
  .replace("from 'three'", `from '${import.meta.resolve('three')}'`);
const { createAsciiFloor } = await import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);

test('initializing and resizing a static floor paints and uploads it without a physics tick', () => {
  const originalDocument = globalThis.document;
  const fills = [];
  const context = {
    fillRect(_x, _y, width, height) { fills.push({ color: this.fillStyle, width, height }); },
    fillText() { assert.fail('A resting floor should have no wave glyphs'); },
  };
  const canvas = { width: 300, height: 150, getContext: () => context };
  globalThis.document = { createElement: () => canvas };
  const material = new T.MeshStandardMaterial();
  try {
    const floor = createAsciiFloor(material, [0xff0000]);
    const camera = new T.PerspectiveCamera(32, 1.5, .1, 100);
    camera.position.set(0, 18, 7);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    for (const aspect of [1.5, 1]) {
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      const version = material.map.version;
      floor.resize(camera);
      assert.deepEqual(fills.at(-1), { color: '#343638', width: canvas.width, height: canvas.height });
      assert.ok(material.map.version > version, 'the painted canvas must be uploaded');
      assert.equal(floor.isActive(), false);
      assert.equal(floor.update(0), false, 'initial painting should already be complete');
    }
    assert.equal(fills.length, 2);
  } finally {
    material.map?.dispose();
    material.dispose();
    if (originalDocument === undefined) delete globalThis.document;
    else globalThis.document = originalDocument;
  }
});
