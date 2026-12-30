import assert from 'node:assert/strict';
import test from 'node:test';
import type { AnyPart, Heard } from '@nablara/lab/define';
import { coneBehind, firstArrival, HIGH_SOUND, JET_FROM, SOUND } from '@nablara/sim/sound';
import boom from '../src/boom/index.ts';
import { EAR, FROM } from '../src/boom/places.ts';
import siren from '../src/siren/index.ts';
import { change, model, run, settings } from './play.ts';

/** Plays a part and calls back with what is heard after every picture, for at most so many real seconds. */
function listen(part: AnyPart, values: Record<string, number>, seconds: number, each: (h: Heard, t: number) => void) {
  const m = model(part);
  change(m, values);
  m.launch();
  const state = () => m.runner.curr;
  for (let i = 0; i < seconds * 60 && m.running; i++) {
    m.advance(1 / 60);
    each(part.sound?.(state(), m.getStatus().params) as Heard, m.time);
  }
  return m;
}

test('every sound is a sound, at every end of every slider', () => {
  for (const part of [boom.idea, boom.world, siren.world])
    for (const values of settings(part))
      listen(part, values, 20, ({ tones = [], rumble }) => {
        assert.ok(tones.length <= 2);
        for (const { hz, loud } of tones) assert.ok(hz > 20 && hz <= 3000 && loud >= 0 && loud <= 1, `${hz} ${loud}`);
        if (rumble) assert.ok(rumble.loud >= 0 && rumble.loud <= 1 && rumble.pitch > 0);
      });
});

test('in "The idea" of the boom nothing is heard before the first wave, which at the speed of sound is the bang', () => {
  for (const share of [0.5, 1, 1.5, 3]) {
    const speed = share * SOUND;
    const first = firstArrival({ speed, rate: 130 }, FROM, EAR);
    let [started, banged] = [-1, -1];
    listen(boom.idea, { speed }, 30, ({ tones = [], bang }, t) => {
      if (tones.length && started < 0) started = t;
      if (bang && banged < 0) banged = t;
    });
    // To within one picture, which is 1/3600 of a second here.
    assert.ok(Math.abs(started - first) < 4e-4, `${share}: ${started} and ${first}`);
    if (share < 1) assert.equal(banged, -1);
    else assert.ok(Math.abs(banged - first) < 4e-4, `${share}: bang at ${banged} and ${first}`);
  }
});

test('over the village there is silence, and the bang comes when the cone does, at every speed and height', () => {
  for (const mach of [1.1, 1.4, 2, 3])
    for (const high of [3000, 10000, 18000]) {
      const due = (coneBehind({ mach, high }) - JET_FROM) / (mach * HIGH_SOUND);
      let banged = -1;
      let early = 0;
      const m = listen(boom.world, { mach, high }, 30, ({ rumble, bang }, t) => {
        if (bang && banged < 0) banged = t;
        if (!bang && (rumble?.loud ?? 0) > 0) early++;
      });
      assert.ok(Math.abs(banged - due) < 0.4, `${mach}, ${high}: ${banged} and ${due}`);
      assert.equal(early, 0);
      assert.ok(m.getStatus().ended);
    }
});

test('slower than sound the jet is heard coming, and there is no bang', () => {
  let first = Infinity;
  listen(boom.world, { mach: 0.9 }, 10, ({ rumble, bang }, t) => {
    assert.equal(bang, false);
    if ((rumble?.loud ?? 0) > 0.1) first = Math.min(first, t);
  });
  // The jet is overhead after 89 s.
  assert.ok(first < 80, `${first}`);
});

test('the siren sounds the note that is shown', () => {
  const m = model(siren.world);
  m.launch();
  for (let i = 0; i < 40; i++) {
    run(m, 0.3);
    const [tone] = siren.world.sound?.(m.runner.curr, m.getStatus().params).tones ?? [];
    assert.equal(
      `${Math.round(tone?.hz ?? 0)} Hz`,
      siren.world.readouts?.[0]?.value(m.runner.curr, m.getStatus().params, m.time),
    );
  }
});
