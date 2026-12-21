import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { createArm, pose } from '../assets/arm.mjs';

test('the model uses finite, indexable quads for each articulated part', () => {
  const parts = createArm();
  assert.equal(parts.length, 7);
  for (const vertices of parts) {
    assert(vertices.length > 0 && vertices.length / 7 <= 65535);
    assert.equal(vertices.length % 28, 0);
    assert(vertices.every(Number.isFinite));
  }
});

test('the plinth stays fixed, the links keep their lengths and the jaws never cross', () => {
  const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  for (let step = 0; step < 120; step++) {
    const [base, shoulder, elbow, wrist, palm, left, right] = pose(step * 0.5);
    assert.deepEqual(base, [0, 0, 0, 0]);
    assert(Math.abs(distance(shoulder, elbow) - 444) < 0.001);
    assert(Math.abs(distance(elbow, wrist) - 418) < 0.001);
    assert(Math.abs(distance(wrist, palm) - 165) < 0.001);
    assert(distance(left, right) > 60);
    assert(left[1] > 90 && right[1] > 90);
  }
});
