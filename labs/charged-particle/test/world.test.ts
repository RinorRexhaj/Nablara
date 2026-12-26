import assert from 'node:assert/strict';
import test from 'node:test';
import type { Flyer } from '../src/swarm.ts';
import { describe, describeArrows, WorldModel } from '../src/world/model.ts';

const FRAME = 1 / 60;
const play = (model: WorldModel, seconds: number, frame = FRAME) => {
  for (let t = 0; t < seconds; t += frame) model.advance(frame);
};
/** Looking along -z, from in front. */
const FRONT = { right: [1, 0, 0], up: [0, 1, 0], toward: [0, 0, 1] } as const;

test('both goals can be reached with the one control on the page', () => {
  const model = new WorldModel();
  model.change({ aim: 40 });
  play(model, 9);
  assert.deepEqual([...model.getStatus().done], ['trap'], 'once it has turned at both ends');
  model.change({ aim: 6 });
  play(model, 4);
  assert.equal(model.finished, true);
  assert.match(model.getStatus().praise ?? '', /You made the northern lights/);
});

test('on arrival it circles and heads for no pole, so there is something to do for both goals', () => {
  const model = new WorldModel();
  play(model, 20);
  const { turns, landed, done } = model.getStatus();
  assert.deepEqual([turns, landed, done.size], [0, false, 0]);
  assert.match(describe(model.getStatus()), /^It circles high above the equator/);
});

test('a flight that the learner did not start reaches no goal', () => {
  const model = new WorldModel();
  model.startOver({ aim: 50 }); // what coming back to this part does
  play(model, 9);
  assert.equal(model.getStatus().turns, 2);
  assert.equal(model.getStatus().done.size, 0);
  model.launch();
  play(model, 9);
  assert.deepEqual([...model.getStatus().done], ['trap']);
});

test('when it turns back, the words ask for another aim only once that is what is left to do', () => {
  const model = new WorldModel();
  model.change({ aim: 40 });
  play(model, 4);
  assert.match(describe(model.getStatus()), /^It turned back\. .+ Watch where it goes next\.$/);
  play(model, 5);
  model.change({ aim: 30 });
  play(model, 4);
  assert.match(describe(model.getStatus()), /^It turned back\. .+ Aim more along the lines\.$/);
  model.change({ aim: 5 });
  play(model, 4);
  model.change({ aim: 30 });
  play(model, 4);
  assert.match(describe(model.getStatus()), /^It turned back\. .+ push it away\.$/);
});

test('the particles that follow come in four times as fast, and the page says so', () => {
  const model = new WorldModel();
  assert.equal(model.slowdown, 8);
  model.change({ aim: 0 });
  while (!model.others) model.advance(FRAME);
  assert.equal(model.slowdown, 2);
  const [flown, watched] = [model.others.time, model.watched];
  play(model, 1);
  assert.ok(Math.abs(model.others.time - flown - 4) < 0.05, 'seconds of flight in one second');
  assert.ok(Math.abs(model.watched - watched - 1) < 0.02, 'the light still comes up in the time of the viewer');
  const slow = new WorldModel();
  slow.change({ aim: 0 });
  while (!slow.others) slow.advance(FRAME);
  play(slow, 1, 0.1);
  assert.ok(Math.abs(slow.others.time - 4) < 0.5, 'ten pictures a second drop no time');
  model.change({ aim: 50 });
  assert.equal(model.slowdown, 8);
});

test('the ending stays up long enough to read: over four seconds from the landing to the last words', () => {
  const model = new WorldModel();
  model.change({ aim: 5 });
  while (!model.others) model.advance(FRAME);
  let seconds = 0;
  for (; !model.getStatus().ended; seconds += FRAME) {
    assert.match(model.getStatus().praise ?? '', /^You made the northern lights\./);
    model.advance(FRAME);
  }
  assert.ok(seconds > 4 && seconds < 8, `${seconds}`);
});

test('a flight that waits at its start counts once the learner presses Play or Step', () => {
  // The usual start reaches no goal, so these start where the particle gets trapped. Nobody has touched anything yet.
  const trapped = (paused: boolean) => {
    const model = new WorldModel({ paused });
    model.startOver({ aim: 50 });
    return model;
  };
  const played = trapped(true);
  play(played, 1);
  assert.equal(played.runner.tick, 0);
  played.playOrPause();
  play(played, 9);
  assert.deepEqual([...played.getStatus().done], ['trap']);

  const stepped = trapped(true);
  for (let i = 0; i < 120; i++) stepped.stepForward();
  assert.deepEqual([...stepped.getStatus().done], ['trap']);

  const arrived = trapped(false);
  play(arrived, 1);
  arrived.playOrPause();
  arrived.playOrPause();
  play(arrived, 9);
  assert.equal(arrived.getStatus().done.size, 0, 'pausing the one that ran on arrival doesn’t make it theirs');
});

test('it runs as much slower than a real particle as the page says', () => {
  const model = new WorldModel();
  for (let i = 0; i < 60; i++) model.advance(FRAME);
  assert.ok(Math.abs(model.time * 8 - 1) < 0.01, `${model.time * 8} s of 1`);
});

test('every aim up to 13 degrees reaches the air, and wider aims turn back', () => {
  for (let aim = 0; aim <= 20; aim++) {
    const model = new WorldModel();
    model.change({ aim });
    play(model, 4);
    const { landed, turns } = model.getStatus();
    assert.deepEqual([landed, turns], aim <= 13 ? [true, 0] : [false, 1], `aim ${aim}`);
  }
});

test('aimed straight across the lines it circles, and that does not count as trapped between north and south', () => {
  const model = new WorldModel();
  model.change({ aim: 90 });
  play(model, 20);
  assert.equal(model.getStatus().done.size, 0);
  assert.match(describe(model.getStatus()), /circles high above the equator/);
});

test('after a landing the others come down near both poles, at the same places at any frame rate', () => {
  const landings = [30, 60, 144].map((fps) => {
    const model = new WorldModel();
    model.change({ aim: 13 });
    const places: string[] = [];
    const latitudes: number[] = [];
    let heard: WorldModel['others'] = null;
    for (let t = 0; t < 16; t += 1 / fps) {
      model.advance(1 / fps);
      if (model.others && !heard) {
        heard = model.others;
        heard.onLanding = (at) => {
          places.push(at.map((part) => part.toFixed(9)).join());
          latitudes.push((Math.asin(at[1] / Math.hypot(...at)) * 180) / Math.PI);
        };
      }
    }
    assert.equal(model.getStatus().ended, true, 'the picture comes to rest');
    assert.equal(latitudes.filter((latitude) => latitude > 50 && latitude < 60).length, 28);
    assert.equal(latitudes.filter((latitude) => latitude < -50 && latitude > -60).length, 28);
    return places;
  });
  assert.deepEqual(landings[0], landings[1]);
  assert.deepEqual(landings[1], landings[2]);
});

test('pausing stops the others too, Step moves them on, and a new launch takes them away', () => {
  const model = new WorldModel();
  model.change({ aim: 0 });
  play(model, 4.5);
  assert.equal(model.getStatus().landed, true);
  model.playOrPause();
  const where = () => model.others?.flyers.map(({ to }: Flyer) => [...to]);
  const [before, watched] = [where(), model.watched];
  play(model, 1);
  assert.deepEqual(where(), before);
  model.stepForward();
  assert.notDeepEqual(where(), before);
  assert.ok(model.watched > watched);
  model.change({ aim: 20 });
  assert.equal(model.others, null);
  assert.equal(model.getStatus().landed, false);
  assert.equal(model.getStatus().paused, true);
});

test('after the end, Play launches again and Step starts over', () => {
  for (const press of ['playOrPause', 'stepForward'] as const) {
    const model = new WorldModel();
    model.change({ aim: 3 });
    play(model, 16);
    assert.equal(model.running, false);
    model[press]();
    assert.equal(model.getStatus().ended, false);
    assert.equal(model.getStatus().paused, press === 'stepForward');
    assert.equal(model.runner.tick, press === 'stepForward' ? model.rules.stepTicks : 0);
  }
});

test('the words say how high it is and where both arrows point', () => {
  const model = new WorldModel();
  assert.equal(
    describeArrows(model, FRONT),
    'It is 12,700 km high, moving toward you. The push points to the left.', // v × B: z × y = −x, toward Earth
  );
  model.change({ aim: 0 });
  assert.equal(describeArrows(model, FRONT), 'It is 12,700 km high, moving up. There is almost no push.');
});

test('one turn takes about half a second to watch at the start, and far less near the poles', () => {
  const model = new WorldModel();
  model.change({ aim: 13 });
  assert.ok(Math.abs(model.turnTime - 0.457) < 0.002, `${model.turnTime}`);
  play(model, 2.9);
  assert.ok(model.turnTime < 0.05, `${model.turnTime}`);
});
