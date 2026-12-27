import assert from 'node:assert/strict';
import test from 'node:test';
import { MAGNET_POLE, mapTurn, outlines, place } from '@nablara/scene/earth/map';
import { Vector3 } from 'three';
import { lineDirection, magnetLine } from '../src/earth/lines.ts';

test('the map fits the magnet: its northern pole points straight up, and the chosen longitude faces the viewer', () => {
  const turn = mapTurn(15);
  assert.ok(
    place(MAGNET_POLE)
      .applyQuaternion(turn)
      .distanceTo(new Vector3(0, 1, 0)) < 1e-12,
  );
  const front = place([15, 0]).applyQuaternion(turn);
  assert.ok(Math.abs(front.x) < 1e-12 && front.z > 0.9);
});

test('the map is not mirrored: from in front, places farther east are farther right', () => {
  const [lisbon, rome, cairo] = [place([-9.1, 38.7]), place([12.5, 41.9]), place([31.2, 30])].map(
    (city) => city.applyQuaternion(mapTurn(15)).x,
  );
  assert.ok(Number(lisbon) < Number(rome) && Number(rome) < Number(cairo));
});

test('the outlines are whole: each one closes, and known places are on land or at sea', () => {
  const all = outlines();
  for (const outline of all) assert.deepEqual(outline[0], outline.at(-1));
  /** Counts how many outlines lie east of a place. An odd number means it is on land. */
  const isLand = ([x, y]: readonly [number, number]) => {
    let land = false;
    for (const outline of all)
      for (const [i, [bx, by]] of outline.entries()) {
        const [ax, ay] = outline[i - 1] ?? [bx, by];
        if (ay > y !== by > y && x < ax + ((y - ay) / (by - ay)) * (bx - ax)) land = !land;
      }
    return land;
  };
  const land = { Sahara: [10, 23], Brazil: [-50, -10], Kansas: [-98, 38], Siberia: [100, 62], Alice: [133.9, -23.7] };
  const sea = { Atlantic: [-40, 30], Pacific: [-140, 0], 'Indian Ocean': [80, -20], 'Caspian Sea': [50.5, 42] };
  for (const [name, at] of Object.entries(land)) assert.ok(isLand(at as [number, number]), name);
  for (const [name, at] of Object.entries(sea)) assert.ok(!isLand(at as [number, number]), name);
});

test('the drawn lines are the lines of the solver’s field, pointing north above the equator', () => {
  const line = magnetLine(3, 0.7);
  assert.ok(Math.abs((line[0]?.length() ?? 0) - 1) < 1e-9 && Math.abs((line.at(-1)?.length() ?? 0) - 1) < 1e-9);
  assert.ok((line.at(-1)?.y ?? 0) > 0);
  for (const [i, at] of line.entries()) {
    const [before, after] = [line[i - 1], line[i + 1]];
    if (!before || !after) continue;
    const along = after.clone().sub(before).normalize();
    assert.ok(along.dot(lineDirection(at)) > 0.999, `point ${i}`);
  }
  assert.ok(lineDirection(new Vector3(3, 0, 0)).y > 0.999);
});
