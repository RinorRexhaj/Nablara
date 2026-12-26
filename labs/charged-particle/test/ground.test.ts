import assert from 'node:assert/strict';
import test from 'node:test';
import { describe, GroundModel, type Kind, PERCENT } from '../src/ground/model.ts';

/** Every speed that the slider can be set to, in percent of the speed of light. */
const NOTCHES = Array.from({ length: 31 }, (_, i) => i + 3);
/** A model for each of them. */
const ALL = NOTCHES.map((percent) => {
  const model = new GroundModel();
  model.change({ speed: percent * PERCENT });
  return model;
});

test('both goals can be reached with the one slider, and neither is reached on arrival', () => {
  const model = new GroundModel();
  assert.deepEqual([model.getStatus().kind, model.getStatus().done.size], ['green', 0]);
  model.change({ speed: 4 * PERCENT });
  assert.match(model.getStatus().praise ?? '', /^Red\./);
  model.change({ speed: 30 * PERCENT });
  assert.match(model.getStatus().praise ?? '', /^Purple\./);
  assert.deepEqual([...model.getStatus().done], ['red', 'purple']);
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
  const model = new GroundModel();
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
  assert.equal(model.time - before, 3);
  model.launch();
  assert.deepEqual([model.time, model.getStatus().paused], [0, false]);
});
