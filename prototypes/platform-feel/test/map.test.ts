import test from 'node:test'; import assert from 'node:assert/strict';
import * as THREE from 'three';
import { MAGNET_POLE, mapTurn, place, rings } from '../src/scene/map.ts';

test('the map fits the magnet: its northern pole points straight up, and the chosen longitude faces the viewer', () => {
  const q = mapTurn(15), pole = place(...MAGNET_POLE).applyQuaternion(q), front = place(0, 15).applyQuaternion(q);
  assert.ok(pole.distanceTo(new THREE.Vector3(0, 1, 0)) < 1e-12); assert.ok(Math.abs(front.x) < 1e-12 && front.z > 0.9);
});
test('the map is not mirrored: from in front, places farther east are farther right', () => {
  const q = mapTurn(15), x = (lat: number, lon: number) => place(lat, lon).applyQuaternion(q).x;
  assert.ok(x(38.7, -9.1) < x(41.9, 12.5) && x(41.9, 12.5) < x(30, 31.2)); // Lisbon, Rome, Cairo
});
test('the land data is whole: every outline closes, and known places are on land or at sea', () => {
  const all = rings();
  for (const r of all) assert.deepEqual(r[0], r.at(-1));
  const land = (lat: number, lon: number) => { let odd = false; for (const r of all) for (let i = 1; i < r.length; i++) { const [ax, ay] = r[i - 1], [bx, by] = r[i]; if (ay > lat !== by > lat && lon < ax + (lat - ay) / (by - ay) * (bx - ax)) odd = !odd; } return odd; };
  for (const [name, lat, lon] of [['Sahara', 23, 10], ['Brazil', -10, -50], ['Kansas', 38, -98], ['Siberia', 62, 100], ['Alice Springs', -23.7, 133.9]] as const) assert.ok(land(lat, lon), name);
  for (const [name, lat, lon] of [['mid Atlantic', 30, -40], ['Pacific', 0, -140], ['Indian Ocean', -20, 80], ['Caspian Sea', 42, 50.5]] as const) assert.ok(!land(lat, lon), name);
});
