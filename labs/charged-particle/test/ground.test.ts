import assert from 'node:assert/strict';
import test from 'node:test';
import { describe, GroundModel, type Kind, PERCENT } from '../src/ground/model.ts';

/** Every speed that the slider can be set to, in percent of the speed of light. */
const NOTCHES = Array.from({ length: 31 }, (_, i) => i + 3);
/** A model for each of them. While paused, the sky is at once what it comes to. */
const ALL = NOTCHES.map((percent) => {
  const model = new GroundModel({ paused: true });
  model.change({ speed: percent * PERCENT });
  return model;
});

test('both goals can be reached with the one slider, and neither is reached on arrival', () => {
  const model = new GroundModel({ paused: true });
  assert.deepEqual([model.getStatus().kind, model.getStatus().done.size], ['green', 0]);
  model.change({ speed: 4 * PERCENT });
  assert.match(model.getStatus().praise ?? '', /^Red\./);
  model.change({ speed: 30 * PERCENT });
  assert.match(model.getStatus().praise ?? '', /^Purple\./);
  assert.deepEqual([...model.getStatus().done], ['red', 'purple']);
});

/** Watches for some seconds, in frames of a screen that shows so many in a second. */
const watch = (model: GroundModel, seconds: number, frames = 60) => {
  for (let i = 0; i < seconds * frames; i++) model.advance(1 / frames);
};
const light = ({ sky }: GroundModel, color: 'red' | 'green') => sky[color].reduce((sum, one) => sum + one, 0);

test('the lights come up from a dark sky, and nothing is reached or named on the way that isn’t there yet', () => {
  const model = new GroundModel();
  assert.equal(light(model, 'green'), 0);
  assert.deepEqual([model.getStatus().there, model.getStatus().named], [false, []]);
  let before = 0;
  for (let i = 0; i < 8; i++) {
    watch(model, 0.5);
    assert.ok(light(model, 'green') > before, `brighter after ${(i + 1) / 2} s`);
    before = light(model, 'green');
    assert.equal(model.getStatus().done.size, 0);
  }
  watch(model, 8);
  assert.deepEqual([model.getStatus().there, model.getStatus().named], [true, ['red', 'green']]);
});

test('when the electrons change, the light follows gradually, and red counts only once it is there', () => {
  const model = new GroundModel();
  watch(model, 60);
  const [green, red] = [light(model, 'green'), light(model, 'red')];
  const { changes } = model;
  watch(model, 1);
  assert.equal(model.changes, changes, 'the light has settled, so there is nothing new to draw');
  model.change({ speed: 4 * PERCENT });
  assert.deepEqual([light(model, 'green'), light(model, 'red')], [green, red], 'nothing jumps');
  assert.deepEqual([model.getStatus().there, model.getStatus().done.size], [false, 0]);
  assert.match(describe(model), /red there comes slowly/);
  watch(model, 1);
  assert.equal(model.getStatus().done.size, 0);
  watch(model, 5);
  assert.deepEqual([...model.getStatus().done], ['red']);
  assert.deepEqual(model.getStatus().named, ['red', 'green']);
  // From red to purple the sky passes green, which is no goal.
  model.change({ speed: 30 * PERCENT });
  watch(model, 6);
  assert.deepEqual([...model.getStatus().done], ['red', 'purple']);
});

test('while the red from before still outshines the green, the words don’t call the sky green', () => {
  const model = new GroundModel({ paused: true });
  model.change({ speed: 4 * PERCENT });
  model.playOrPause();
  model.change({ speed: 13 * PERCENT });
  let faded = 0;
  for (let tenths = 1; tenths <= 300; tenths++) {
    watch(model, 0.1);
    const greenLeads = light(model, 'green') >= light(model, 'red');
    assert.equal(/Most of this light is green/.test(describe(model)), greenLeads, `after ${tenths / 10} s`);
    if (!greenLeads) faded = tenths / 10;
  }
  assert.ok(faded > 2 && faded < 15, `the red leads for ${faded} s`);
});

test('the sky is the same on a slow screen and a fast one, and paused it is at once what it comes to', () => {
  const skies = [30, 60, 144].map((frames) => {
    const model = new GroundModel();
    watch(model, 2, frames);
    model.change({ speed: 6 * PERCENT });
    watch(model, 1, frames);
    return light(model, 'red');
  });
  for (const sky of skies) assert.ok(Math.abs(sky / (skies[0] as number) - 1) < 0.02);
  const model = new GroundModel();
  watch(model, 1);
  model.playOrPause();
  model.change({ speed: 6 * PERCENT });
  const other = new GroundModel({ paused: true });
  other.change({ speed: 6 * PERCENT });
  assert.deepEqual(model.sky, other.sky);
});

test('from slow to fast the sky goes from red to green to purple, and never back', () => {
  const kinds = ALL.map((model) => model.getStatus().kind);
  const changes = kinds.filter((kind, i) => kind !== kinds[i - 1]);
  assert.deepEqual(changes, ['red', 'green', 'purple'] satisfies Kind[]);
  // Each of them takes up enough of the slider to be found by dragging.
  for (const kind of changes) assert.ok(kinds.filter((other) => other === kind).length >= 4, kind);
});

test('the faster the electrons, the lower the light, and the names stand in the right order', () => {
  for (const [i, { heights }] of ALL.entries()) {
    const slower = ALL[i - 1]?.heights;
    // The green is about as bright over a few kilometres, so its brightest one may be the next one up.
    if (slower) assert.ok(heights.edge <= slower.edge && heights.green <= slower.green + 1, `${NOTCHES[i]}%`);
    assert.ok(heights.edge < heights.green && heights.green < heights.red, `${NOTCHES[i]}%`);
  }
});

test('no name points at red light that nobody can see', () => {
  const shows = ALL.map(({ heights }) => heights.redShows);
  assert.ok(shows[NOTCHES.indexOf(13)], 'it is there on arrival');
  assert.equal(shows.lastIndexOf(true) + 1, shows.indexOf(false), 'once gone, it stays gone');
  for (const [i, model] of ALL.entries()) if (model.getStatus().kind === 'purple') assert.equal(shows[i], false);
});

test('praise stays while the sky does, and the words then say what there is to see', () => {
  const model = new GroundModel({ paused: true });
  assert.equal(describe(model), 'Most of this light is green. It comes from oxygen, about 110 km up.');
  model.change({ speed: 4 * PERCENT });
  const { praise } = model.getStatus();
  model.change({ speed: 5 * PERCENT });
  assert.equal(model.getStatus().praise, praise);
  model.change({ speed: 13 * PERCENT });
  assert.equal(model.getStatus().praise, null);
  model.change({ speed: 5 * PERCENT });
  assert.equal(model.getStatus().praise, null, 'a goal is praised once');
  assert.match(describe(model), /^Most of this light is red\. .+ about 2\d[05] km up\.$/);
});

test('time runs only while it plays, a slow computer loses time instead of jumping, and Step moves the folds', () => {
  const model = new GroundModel();
  model.advance(1 / 60);
  model.advance(5);
  assert.ok(Math.abs(model.time - 1 / 60 - 0.1) < 1e-9);
  model.playOrPause();
  model.advance(1 / 60);
  assert.ok(Math.abs(model.time - 1 / 60 - 0.1) < 1e-9);
  const before = model.time;
  model.stepForward();
  assert.ok(Math.abs(model.time - before - 3) < 1e-9);
  assert.ok(light(model, 'green') > 0, 'and the light comes up with it');
  model.launch();
  assert.deepEqual([model.time, model.getStatus().paused, light(model, 'green')], [0, false, 0]);
});
