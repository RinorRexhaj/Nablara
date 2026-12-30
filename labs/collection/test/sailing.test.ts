import assert from 'node:assert/strict';
import test from 'node:test';
import { energyBetween, waterAt } from '@nablara/sim/sea';
import sailing, { asClock } from '../src/sailing/index.ts';
import { BOAT, FETCH, farOut, MIDDLE, UNIT, WAVES } from '../src/sailing/size.ts';
import { SIDE } from '../src/sailing/sloop.ts';
import { change, model, run } from './play.ts';

const DEGREE = Math.PI / 180;

test('the waves are at most a third as high as the side of the drawn boat, and as high as measured ones', () => {
  // Sailors give the height of the sea as the mean of its highest third: four times the root of its energy.
  const drawn = 4 * Math.sqrt(WAVES.reduce((sum, { size }) => sum + size ** 2 / 2, 0));
  const side = SIDE * BOAT * UNIT;
  assert.ok(drawn < side / 3, `${drawn.toFixed(2)} m of ${side.toFixed(2)} m`);
  const all = 4 * Math.sqrt(energyBetween(0.4, 8, 6, FETCH, 2000));
  assert.ok(drawn > 0.75 * all && drawn <= 1.05 * all, `${drawn.toFixed(2)} m of ${all.toFixed(2)} m`);
});

test('the view can’t get under a crest where the camera is lowest', () => {
  let highest = 0;
  for (let i = 0; i < 4000; i++) highest = Math.max(highest, waterAt(WAVES, 13 * i, 7 * i, 0)[0]);
  const lowest = sailing.world.middle?.[1] ?? 0;
  assert.ok(highest / UNIT < 0.5 * lowest, `${highest.toFixed(2)} m`);
});

test('nothing on the page says that it is on a lake', () => {
  assert.doesNotMatch(JSON.stringify({ ...sailing.world, say: null }), /\blake/i);
  assert.doesNotMatch(String(sailing.world.say), /\blake/i);
});

test('both goals can be reached with gusts, and without', () => {
  for (const gusts of [1, 0])
    for (const [i, { text, by }] of sailing.world.goals.entries()) {
      const lab = model({ ...sailing.world, start: { ...sailing.world.start, gusts } });
      const done = () => lab.getStatus().done.has(i);
      for (const step of by) typeof step === 'number' ? run(lab, step, done) : change(lab, step);
      run(lab, 20, done);
      assert.ok(done(), `${text}, gusts ${gusts}`);
    }
});

/** Sails there on two tacks, and lets time pass in pieces that are no whole steps, as real frames do. */
const arrive = (first: number, turn: number) => {
  const lab = model(sailing.world);
  change(lab, { heading: 50 * DEGREE });
  run(lab, first);
  change(lab, { heading: turn });
  for (let i = 0; i < 5000 && !lab.now.there; i++) lab.advance(0.0137);
  return lab;
};

test('the run goes on after the buoy, and the page keeps the time of arrival', () => {
  const lab = arrive(11.8, -50 * DEGREE);
  for (let i = 0; i < 40; i++) lab.advance(0.0137);
  const { arrived } = lab.now;
  assert.equal(lab.now.there, 1);
  assert.ok(arrived > 200 && arrived < 330, `${arrived}`);
  const said = `You reached the buoy in ${asClock(arrived)}.`;
  assert.ok(lab.getStatus().praise?.startsWith(said), `${lab.getStatus().praise}`);
  run(lab, 12.8);
  assert.ok(lab.running && !lab.getStatus().ended);
  assert.equal(lab.now.arrived, arrived);
  assert.equal(lab.getStatus().praise, null);
  assert.ok(lab.getStatus().words.startsWith(said));
});

test('who comes late never gets the goal for a quick way, whatever moment a frame shows', () => {
  const lab = model(sailing.world);
  run(lab, 6);
  change(lab, { heading: 50 * DEGREE });
  run(lab, 11.8);
  change(lab, { heading: -50 * DEGREE });
  for (let i = 0; i < 5000 && !lab.getStatus().done.has(0); i++) lab.advance(0.0137);
  for (let i = 0; i < 300; i++) lab.advance(0.0137);
  assert.ok(lab.now.arrived > 270, `${lab.now.arrived}`);
  assert.deepEqual([...lab.getStatus().done], [0]);
});

test('far out it sails on, and the page says where the buoy is', () => {
  const lab = model(sailing.world);
  change(lab, { heading: 180 * DEGREE, sail: 90 * DEGREE });
  run(lab, 60);
  assert.ok(lab.running);
  assert.match(lab.getStatus().words, /^You are far out at sea\. The buoy lies behind you, about \d+00 metres away\.$/);
});

test('from above, the start and the buoy are both in the picture, and so is the boat far out', () => {
  const [, high] = sailing.world.views[1]?.fit ?? [0, 0];
  for (const z of [-MIDDLE, 0, MIDDLE]) assert.equal(Math.abs(farOut(0, z)[2]), 0);
  assert.ok(MIDDLE < 0.8 * high);
  for (const [x, z] of [
    [9, -14],
    [-20, 6],
  ] as const) {
    const [a, , b] = farOut(x, z);
    assert.ok(Math.abs(x - a) < 1.5 && Math.abs(z - b) < 0.5 * high);
  }
});
