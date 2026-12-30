// The keyline around a crest triples any stray pixel row ESPN leaves at its edge.
import test from 'node:test';
import assert from 'node:assert/strict';
import { clearStrayEdges } from '../src/templates/base.js';

const SIZE = 40;
function image(opaque) {
  const data = new Uint8ClampedArray(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (opaque(x, y)) data[(y * SIZE + x) * 4 + 3] = 255;
  return data;
}
const triangle = (x, y) => Math.abs(x - SIZE / 2) < (SIZE - y) / 2;

test('a stray line under a pointed crest is cleared and the crest is untouched', () => {
  const clean = image((x, y) => y < SIZE - 1 && triangle(x, y));
  const dirty = image((x, y) => y === SIZE - 1 || triangle(x, y));
  assert.equal(clearStrayEdges(dirty, SIZE, SIZE), 1);
  assert.deepEqual(dirty, clean);
});

test('stray lines are cleared on the sides too', () => {
  const round = (x, y) => Math.hypot(x - 20, y - 20) < 15;
  const dirty = image((x, y) => x < 2 || round(x, y));
  assert.equal(clearStrayEdges(dirty, SIZE, SIZE), 2);
  assert.deepEqual(dirty, image(round));
});

test('crests that are flat or full at the edge stay as they are', () => {
  for (const shape of [() => true, triangle, (x, y) => y > 5 && x > 3 && x < 36]) {
    const data = image(shape);
    assert.equal(clearStrayEdges(data, SIZE, SIZE), 0);
    assert.deepEqual(data, image(shape));
  }
});
