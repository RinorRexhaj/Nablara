import assert from 'node:assert/strict';
import test from 'node:test';
import { EARTH_FIELD } from '@nablara/sim/charged-particle';
import { describe, describeArrows, IdeaModel, pushStrength, START } from '../src/idea/model.ts';

const FRAME = 1 / 60;
const STEP_TICKS = new IdeaModel().rules.stepTicks;
const play = (model: IdeaModel, seconds: number) => {
  for (let t = 0; t < seconds; t += FRAME) model.advance(FRAME);
};
/** Looking along -z, from in front. */
const FRONT = { right: [1, 0, 0], up: [0, 1, 0], toward: [0, 0, 1] } as const;

test('every goal can be reached with the controls on the page', () => {
  const model = new IdeaModel();
  model.change({ aim: 0 });
  play(model, 2);
  model.change({ aim: 90 });
  play(model, 2.5);
  assert.doesNotMatch(model.getStatus().praise ?? '', /size of Earth/);
  model.change({ aim: 60, field: 2e-3, speed: 5e3 });
  play(model, 2.5);
  assert.equal(model.finished, true);
  assert.match(model.getStatus().praise ?? '', /a tight spiral\. Now try a magnet the size of Earth\.$/);
});

test('while the aim is being changed, the particle waits at its start', () => {
  const model = new IdeaModel();
  play(model, 0.5);
  for (const aim of [30, 40, 50]) {
    model.change({ aim }, true);
    play(model, 0.2);
    assert.equal(model.runner.tick, 0);
    assert.equal(model.getStatus().params.aim, aim);
  }
  play(model, 0.3);
  assert.ok(model.runner.tick > 0, 'it flies once the aim has settled');
  model.change({ aim: 60 }, true);
  model.letGo();
  play(model, 0.1);
  assert.ok(model.runner.tick > 0, 'or as soon as the slider is let go');
});

test('a spiral is tight when its turns are both small and close together, however the learner gets there', () => {
  const tryIt = (aim: number, magnet: number, speed: number, seconds = 5) => {
    const model = new IdeaModel();
    model.change({ aim, field: magnet * EARTH_FIELD, speed: speed * 1000 });
    play(model, seconds);
    return { tight: model.getStatus().done.has('tight'), words: describe(model.getStatus()) };
  };
  for (const [aim, magnet, speed] of [
    [85, 64, 10],
    [80, 64, 9],
    [65, 64, 5],
    [89, 40, 6],
  ] as const) {
    assert.equal(tryIt(aim, magnet, speed).tight, true, `${aim}° ${magnet}× ${speed} km/s`);
    const early = tryIt(aim, magnet, speed, 0.5); // it is right, but hasn't gone round twice yet
    assert.equal(early.tight, false);
    assert.match(early.words, /drifts along the lines/, 'no hint to change what is right');
  }
  for (const [aim, magnet, speed, hint] of [
    [40, 64, 10, /small, but far apart\. Aim more across/], // a loose wave
    [50, 64, 6, /small, but far apart\. Aim more across/],
    [85, 32, 10, /close together, but wide\. A stronger magnet or a slower particle/],
    [START.aim, 32, 10, /drifts along the lines/],
    [5, 64, 5, /drifts along the lines/], // nearly straight, so it says nothing about turns
  ] as const) {
    const { tight, words } = tryIt(aim, magnet, speed);
    assert.equal(tight, false, `${aim}° ${magnet}× ${speed} km/s`);
    assert.match(words, hint);
  }
});

test('the starting settings reach no goal by themselves, and the particle flies out', () => {
  const model = new IdeaModel();
  play(model, 20);
  const status = model.getStatus();
  assert.equal(status.done.size, 0);
  assert.equal(status.ended, true);
  assert.match(describe(status), /out of the far end/);
});

test('it starts at 32 times Earth’s magnet, a whole step of the slider, so going back to 32 is the same flight', () => {
  assert.equal(START.field, 32 * EARTH_FIELD);
});

test('it runs as much slower than a real particle as the page says', () => {
  const model = new IdeaModel();
  for (let i = 0; i < 60; i++) model.advance(FRAME);
  assert.ok(Math.abs(model.time * 30_000 - 1) < 0.01, `${model.time * 30_000} s of 1`);
});

test('changing a setting launches again with it, and stays paused if it was paused', () => {
  const model = new IdeaModel();
  play(model, 1);
  model.playOrPause();
  model.change({ aim: 30 });
  const status = model.getStatus();
  assert.equal(status.paused, true);
  assert.equal(model.runner.tick, 0);
  assert.ok(Math.abs(model.state.velocity[0] - START.speed * Math.cos(Math.PI / 6)) < 1e-9, 'uses the new aim');
  play(model, 1);
  assert.equal(model.runner.tick, 0, 'time stands still while paused');
});

test('stepping pauses and always lands on the same tick', () => {
  const ticks = [0.3, 0.7].map((seconds) => {
    const model = new IdeaModel();
    play(model, seconds);
    model.stepForward();
    assert.equal(model.getStatus().paused, true);
    model.change({ aim: 80 });
    for (let i = 0; i < 3; i++) model.stepForward();
    return [model.runner.tick, ...model.state.position];
  });
  assert.equal(ticks[0]?.[0], 3 * STEP_TICKS);
  assert.deepEqual(ticks[0], ticks[1]);
});

test('after the end, Play launches again and Step starts over', () => {
  for (const press of ['playOrPause', 'stepForward'] as const) {
    const model = new IdeaModel();
    play(model, 20);
    model[press]();
    assert.equal(model.getStatus().ended, false);
    assert.equal(model.getStatus().paused, press === 'stepForward');
    assert.equal(model.runner.tick, press === 'stepForward' ? STEP_TICKS : 0);
  }
});

test('the page is told only when something changes in kind', () => {
  const model = new IdeaModel();
  let told = 0;
  model.subscribe(() => told++);
  play(model, 5);
  assert.equal(told, 0);
  play(model, 15);
  assert.equal(told, 1);
});

test('the push arrow is in proportion: twice the magnet or twice the speed, twice the push', () => {
  assert.equal(pushStrength({ ...START, aim: 90 }), 1);
  assert.equal(pushStrength({ ...START, aim: 90, field: 2 * START.field }), 2);
  assert.equal(pushStrength({ ...START, aim: 90, speed: 2 * START.speed }), 2);
  assert.equal(pushStrength({ ...START, aim: 0 }), 0);
});

test('the arrows in words match the arrows, from any side', () => {
  const model = new IdeaModel();
  model.change({ aim: 90 }); // starts by moving along +z, with the push along +y
  assert.ok(model.push[1] > 0);
  assert.equal(describeArrows(model, FRONT), 'It is moving toward you, across the lines. The push points up.');
  const behind = { right: [-1, 0, 0], up: [0, 1, 0], toward: [0, 0, -1] } as const;
  assert.match(describeArrows(model, behind), /moving away from you/);
  model.change({ aim: 0 });
  assert.equal(describeArrows(model, FRONT), 'It is moving right, along the lines. There is no push.');
});
