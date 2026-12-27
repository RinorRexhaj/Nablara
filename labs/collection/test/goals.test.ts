import assert from 'node:assert/strict';
import test from 'node:test';
import { change, model, PARTS, run } from './play.ts';

/** Longer than this, in real seconds, nobody should have to wait for a result. */
const PATIENCE = 40;

for (const { name, part } of PARTS)
  test(`${name}: the start alone reaches no goal, and each goal can be reached`, () => {
    const untouched = model(part);
    untouched.launch();
    run(untouched, 12);
    assert.deepEqual([...untouched.getStatus().done], [], 'reached without doing anything');

    for (const [i, goal] of part.goals.entries()) {
      const lab = model(part);
      const done = () => lab.getStatus().done.has(i);
      for (const step of goal.by)
        if (typeof step === 'number') run(lab, step, done);
        else change(lab, step);
      run(lab, PATIENCE, done);
      assert.ok(done(), `not reached: ${goal.text}`);
    }
  });
