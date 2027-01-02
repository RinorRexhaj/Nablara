import assert from 'node:assert/strict';
import test from 'node:test';
import { StateSolver } from '@nablara/sim';
import { type Control, part } from '../src/define.ts';
import { LabModel } from '../src/model.ts';
import { settle } from '../src/settle.ts';

type Params = { speed: number; kicks: number };
type State = { x: number };

/** Something that moves along a line, as simple as a lab can be. */
class Walker extends StateSolver<Params, State> {
  readonly dt = 0.1;
  protected begin(): State {
    return { x: 0 };
  }
  step(): void {
    this.s.x += (this.p.speed + this.p.kicks) * this.dt;
  }
}
const walk = (pace = 1) =>
  part({
    title: 'Walk',
    intro: 'Walk along.',
    solver: () => new Walker(),
    start: { speed: 1, kicks: 0 },
    controls: [
      { kind: 'slider', key: 'speed', label: 'Speed', min: 0, max: 5, step: 1, ends: ['Slow', 'Fast'], unit: 'm/s' },
      { kind: 'button', key: 'kicks', label: 'Kick' },
    ],
    pace,
    ended: ({ x }) => x >= 10,
    goals: [
      { text: 'Get past 2 m', praise: 'Past 2 m.', reached: ({ x }) => x > 2, by: [5] },
      { text: 'Go fast', praise: 'Fast.', reached: (_, p) => p.speed > 3, by: [{ speed: 4 }] },
    ],
    whatNow: 'Rest.',
    say: ({ x }) => (x < 5 ? 'Near.' : 'Far.'),
    key: [],
    views: [],
    unseen: '',
    simplified: [],
    rule: [],
    scene: () => Promise.reject(new Error('no scene in this test')),
  });
const run = (model: LabModel<Params, State>, seconds: number) => {
  for (let i = 0; i < seconds * 60; i++) model.advance(1 / 60);
};

test('the run that starts on arrival reaches no goal, and the learner’s own run does', () => {
  const model = new LabModel(walk());
  run(model, 4);
  assert.equal(model.getStatus().done.size, 0);
  model.launch();
  run(model, 4);
  assert.deepEqual([...model.getStatus().done], [0]);
  assert.equal(model.getStatus().praise, 'Past 2 m.');
});

test('the page hears of every change of the time label, also when nothing else changes', () => {
  const slowed = { ...walk(), timeLabel: ({ x }: State) => (x > 2 && x < 3 ? 'Slower' : 'Real time') };
  const model = new LabModel({ ...slowed, views: [{ name: '3D', from: [0, 0, 1], fit: [1, 1] }] });
  let shown = model.timeLabel(0);
  model.subscribe(() => {
    shown = model.timeLabel(0);
  });
  const seen = new Set<string | undefined>();
  for (let i = 0; i < 5 * 60; i++) {
    model.advance(1 / 60);
    assert.equal(shown, slowed.timeLabel(model.runner.curr), `after ${i} frames`);
    seen.add(shown);
  }
  assert.equal(seen.size, 2);
});

test('a slider starts it again, and a button acts at once and is unpressed at the next start', () => {
  const model = new LabModel(walk());
  run(model, 3);
  model.press('kicks');
  assert.ok(model.now.x > 2.9);
  run(model, 1);
  assert.ok(model.now.x > 4.8, `${model.now.x}`);
  model.change({ speed: 2 });
  assert.equal(model.now.x, 0);
  assert.equal(model.getStatus().params.kicks, 0);
  assert.equal(model.atStart, false);
});

test('while a slider moves, the new run waits at its start, and sets off once the value settles', () => {
  const model = new LabModel(walk());
  run(model, 1);
  for (const speed of [2, 3, 4]) {
    model.change({ speed }, true);
    run(model, 0.2);
    assert.equal(model.now.x, 0, 'every new value makes it wait again');
    assert.equal(model.getStatus().params.speed, speed, 'and shows at once');
  }
  run(model, 0.3);
  assert.ok(model.now.x > 0, 'it sets off by itself');

  model.change({ speed: 5 }, true);
  model.letGo();
  run(model, 0.2);
  assert.ok(model.now.x > 0, 'or as soon as the slider is let go');
});

test('a button or a step ends the wait, and a pause outlasts it', () => {
  const model = new LabModel(walk());
  model.change({ speed: 2 }, true);
  model.launch();
  run(model, 0.2);
  assert.ok(model.now.x > 0, 'Start again');

  model.change({ speed: 3 }, true);
  model.playOrPause();
  run(model, 1);
  assert.equal(model.now.x, 0, 'Pause');
  model.playOrPause();
  run(model, 0.2);
  assert.ok(model.now.x > 0, 'Play');

  model.change({ speed: 4 }, true);
  model.stepForward();
  assert.ok(model.now.x > 0, 'Step');
});

test('it stops at the end, says so, and starts again when told to play', () => {
  const model = new LabModel(walk());
  model.change({ speed: 5 });
  run(model, 3);
  assert.equal(model.getStatus().ended, true);
  assert.equal(model.running, false);
  assert.equal(model.getStatus().words, 'Far.');
  model.playOrPause();
  assert.equal(model.running, true);
  assert.ok(model.now.x < 1);
});

test('the last goal adds what to do now, and goals reached together all count', () => {
  const model = new LabModel(walk());
  model.change({ speed: 4 });
  run(model, 1);
  assert.equal(model.finished, true);
  assert.equal(model.getStatus().praise, 'Past 2 m. Rest.');
});

test('where no time passes, a change shows its result at once', () => {
  const model = new LabModel(walk(0));
  assert.equal(model.running, false);
  model.change({ speed: 4 });
  assert.deepEqual([...model.getStatus().done], [1]);
});

test('for people who turn motion off it waits, and that first run is theirs once they start it', () => {
  const model = new LabModel(walk(), { paused: true });
  run(model, 3);
  assert.equal(model.now.x, 0);
  model.playOrPause();
  run(model, 3);
  assert.deepEqual([...model.getStatus().done], [0]);
});

test('a thing that is dragged gives only values that its slider has too', () => {
  const { controls } = part({
    ...walk(),
    controls: [
      {
        kind: 'slider',
        key: 'speed',
        label: 'Speed',
        min: 18,
        max: 36,
        step: 3,
        ends: ['', ''],
        unit: 'cm',
        size: 0.01,
      },
      { kind: 'button', key: 'kicks', label: 'Kick' },
    ],
  });
  const at = (speed: number) => settle(controls, { speed });
  assert.ok(Math.abs((at(0.2549).speed ?? 0) - 0.24) < 1e-12);
  assert.ok(Math.abs((at(0.2551).speed ?? 0) - 0.27) < 1e-12);
  assert.ok(Math.abs((at(-4).speed ?? 0) - 0.18) < 1e-12 && Math.abs((at(9).speed ?? 0) - 0.36) < 1e-12);
  // A choice takes only what it offers, as when a door is pulled open by hand.
  const choices: Control<Record<string, number>>[] = [
    {
      kind: 'choice',
      key: 'door',
      label: 'Door',
      options: [
        { value: 0, text: 'Shut' },
        { value: 1, text: 'Open' },
      ],
    },
  ];
  assert.deepEqual(settle(choices, { door: 1 }), { door: 1 });
  assert.deepEqual(settle(choices, { door: 0.5 }), {});
  // A button, and anything that is no number, is left alone.
  assert.deepEqual(settle(controls, { speed: Number.NaN, kicks: 3, other: 1 }), {});
});

test('an arrival moves a setting to where it starts, once, and anything that the learner does ends it', () => {
  const part = { ...walk(), arrival: { from: { speed: 5 }, seconds: 2 } };
  const model = new LabModel(part, { arrive: true });
  assert.equal(model.getStatus().params.speed, 5);
  run(model, 1);
  const half = model.getStatus().params.speed;
  assert.ok(half > 1 && half < 5 && Number.isInteger(half), `${half}`);
  assert.equal(model.time, 0, 'the physics waits');
  assert.ok(model.atStart);
  run(model, 1.5);
  assert.equal(model.getStatus().params.speed, 1);
  assert.ok(model.time > 0 && model.now.x > 0);

  const early = new LabModel(part, { arrive: true });
  run(early, 0.5);
  early.change({ speed: 3 });
  assert.equal(early.getStatus().params.speed, 3);
  run(early, 0.5);
  assert.equal(early.getStatus().params.speed, 3);

  for (const options of [{}, { arrive: true, paused: true }])
    assert.equal(new LabModel(part, options).getStatus().params.speed, 1);
});

test('a moment slows time down, ends by itself or when it is skipped, and never comes for people who turn motion off', () => {
  const slow = { ...walk(), moment: { is: ({ x }: State) => x > 3 && x < 5, pace: 0.25, skip: 'Skip' } };
  /** How many real seconds it takes to get from 3 m to 5 m. */
  const time = (model: LabModel<Params, State>, watch = () => {}) => {
    while (model.now.x <= 3) model.advance(1 / 60);
    let frames = 0;
    for (; model.now.x < 5; frames++) {
      model.advance(1 / 60);
      watch();
    }
    return frames / 60;
  };
  const model = new LabModel(slow);
  const shown = time(model, () => assert.equal(model.getStatus().moment, model.runner.curr.x < 5));
  assert.ok(Math.abs(shown - 8) < 0.8, `${shown} s`);
  assert.equal(model.getStatus().moment, false);

  model.launch();
  const skipped = time(model, () => model.skipMoment());
  assert.ok(Math.abs(skipped - 2) < 0.3, `${skipped} s`);
  model.launch();
  assert.ok(time(model) > 7, 'the next run shows it again');

  const calm = new LabModel(slow, { calm: true });
  assert.ok(time(calm, () => assert.equal(calm.getStatus().moment, false)) < 2.3);
});

test('one press of Step can depend on the state', () => {
  const model = new LabModel({ ...walk(), stepTime: ({ x }) => (x < 2 ? 2.5 : 0.1) });
  model.stepForward();
  assert.ok(Math.abs(model.time - 2.5) < 1e-9);
  model.stepForward();
  assert.ok(Math.abs(model.time - 2.6) < 1e-9);
});

test('with a rest, a run slows down before its end, and still ends in the same state', () => {
  const [plain, slow] = [walk(), { ...walk(), rest: { at: 10, seconds: 4 } }].map((part) => {
    const model = new LabModel({ ...part, ended: (_: State, __: Params, time: number) => time > 10 });
    model.launch();
    let frames = 0;
    const paces: number[] = [];
    while (!model.getStatus().ended && frames < 60 * 60) {
      model.advance(1 / 60);
      paces.push(model.runner.timeScale);
      frames++;
    }
    return { model, frames, paces };
  }) as [Run, Run];
  type Run = { model: LabModel<Params, State>; frames: number; paces: number[] };
  assert.ok(slow.model.getStatus().ended, 'it does end');
  assert.ok(slow.frames > plain.frames + 60 && slow.frames < plain.frames + 60 * 5, `${slow.frames} frames`);
  assert.equal(slow.paces[60], 1, 'at first it runs as usual');
  assert.ok((slow.paces.at(-1) ?? 1) < 0.2, 'at the end it hardly moves');
  for (let i = 1; i < slow.paces.length; i++)
    assert.ok((slow.paces[i] ?? 0) <= (slow.paces[i - 1] ?? 0), 'never faster');
  assert.equal(slow.model.runner.tick, plain.model.runner.tick);
  assert.deepEqual(slow.model.runner.curr, plain.model.runner.curr);
});
