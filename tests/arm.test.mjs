import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { aim, createArm, pose } from '../assets/arm.mjs';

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

test('the projected tool axis points at the cursor, including beyond the canvas', () => {
  const camera = 0.48;
  const project = ([x, y, z]) => [
    506 + Math.cos(camera) * x + Math.sin(camera) * z,
    760 * 0.91 - 0.97134 * y - 0.23770 * (Math.sin(camera) * x - Math.cos(camera) * z),
  ];
  // Sweep the whole canvas and the surrounding text, including the wrist's bend limit.
  for (let row = -10; row <= 30; row++) {
    for (let col = -20; col <= 40; col++) {
      const u = col / 20, v = row / 20;
      const joints = pose(Math.PI / 2, aim(u, v, camera));
      const [px, py] = project(joints[4]);
      const fingers = joints.slice(5).map(([x, y, z, angle]) =>
        project([x - Math.sin(angle) * 88, y + Math.cos(angle) * 88, z]));
      const dx = (fingers[0][0] + fingers[1][0]) / 2 - px;
      const dy = (fingers[0][1] + fingers[1][1]) / 2 - py;
      const tx = u * 880 - px, ty = v * 760 - py;
      assert(Math.abs(dx * ty - dy * tx) < 0.001);
      assert(dx * tx + dy * ty > 0);
      for (const [x, y] of fingers) assert(x > 0 && y > 0 && x < 880 && y < 760);
    }
  }
});
