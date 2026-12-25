import assert from 'node:assert/strict';
import test from 'node:test';
import { directionWords } from '../src/directions.ts';

const view = { right: [1, 0, 0], up: [0, 1, 0], toward: [0, 0, 1] } as const;

test('directions in words', () => {
  assert.equal(directionWords([5, 0, 0], view), 'to the right');
  assert.equal(directionWords([0, -1, 0], view), 'down');
  assert.equal(directionWords([0, 0.2, 1], view), 'toward you', 'a small tilt is left out');
  assert.equal(directionWords([-1, 1.2, 0], view), 'up and to the left', 'the larger one comes first');
  assert.equal(directionWords([1, 0.9, 0.8], view), 'to the right and up', 'two at most');
  assert.equal(directionWords([0, 0, 0], view), 'nowhere');
});
