import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Quaternion, SphereGeometry, Vector3 } from 'three';
import { faceEarth, moonlight, onMoon, STEEPEST } from '../src/moon/light.ts';

test('a place on the Moon is where the picture has it on the ball', () => {
  // The picture has 0° east in its middle and north at the top. A ball in three.js takes it from its left edge on, with v = 1 at the top.
  const ball = new SphereGeometry(1, 72, 36);
  const { position, uv } = ball.attributes;
  assert.ok(position && uv);
  const at = new Vector3();
  let seen = 0;
  for (let i = 0; i < position.count; i++) {
    const [east, north] = [(uv.getX(i) - 0.5) * 360, (uv.getY(i) - 0.5) * 180];
    if (Math.abs(north) > 88) continue; // the poles have no one longitude
    seen++;
    assert.ok(onMoon(east, north).distanceTo(at.fromBufferAttribute(position, i)) < 1e-5, `${east} ${north}`);
  }
  assert.ok(seen > 2000);
});

test('the same side always faces Earth, with the pole up and nothing mirrored', () => {
  const north = new Vector3(0.1, 1, 0.2).normalize();
  const turn = new Quaternion();
  for (let i = 0; i < 24; i++) {
    const toEarth = new Vector3(Math.cos(i), 0.3 * Math.sin(3 * i), Math.sin(i)).normalize();
    faceEarth(toEarth, north, turn);
    assert.ok(onMoon(0, 0).applyQuaternion(turn).distanceTo(toEarth) < 1e-9, 'its middle');
    // Someone on Earth with north above sees the Sea of Crises on the right, and Tycho far down.
    const right = north.clone().cross(toEarth).normalize();
    assert.ok(onMoon(59, 17).applyQuaternion(turn).dot(right) > 0.7);
    const up = toEarth.clone().cross(right);
    assert.ok(onMoon(-11.4, -43.3).applyQuaternion(turn).dot(up) < -0.6);
  }
});

test('the full moon is as bright at its edge as in its middle, and night is dark', () => {
  for (const high of [0.1, 0.4, 0.8, 1]) assert.ok(Math.abs(moonlight(high, high, 1) - 1) < 1e-9, `${high}`);
  assert.equal(moonlight(-0.01, 0.5, 0), 0);
  // At half moon it gets darker toward the line between day and night.
  const across = [0.05, 0.2, 0.5, 0.9].map((sun) => moonlight(sun, Math.sqrt(1 - sun * sun), 0));
  for (let i = 1; i < across.length; i++) assert.ok((across[i] as number) > (across[i - 1] as number));
});

test('the script that made the pictures checked known places, and both use the same steepest slope', () => {
  const manifest = JSON.parse(
    readFileSync(new URL('../../../assets/moon/moon.manifest.json', import.meta.url), 'utf8'),
  );
  assert.equal(manifest.steepest, STEEPEST);
  assert.ok(manifest.places.length > 5);
});
