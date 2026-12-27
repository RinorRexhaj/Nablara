import assert from 'node:assert/strict';
import test from 'node:test';
import { Column, HIGHEST, heightAt, LOWEST, lasts, shareAt, trackAt } from '../src/ground/column.ts';
import { describe, GroundModel, PERCENT } from '../src/ground/model.ts';

const watch = (model: GroundModel, seconds: number, frames = 60) => {
  for (let i = 0; i < seconds * frames; i++) model.advance(1 / frames);
};
const atomsOf = ({ tracks }: Column) => tracks.flatMap(({ atoms }) => atoms);
const middle = (values: number[]) => values.sort((a, b) => a - b)[values.length >> 1] ?? 0;

test('the ruler goes up all the way, and gives every height back', () => {
  let below = -1;
  for (let height = LOWEST; height <= HIGHEST; height += 2.5) {
    const share = shareAt(height);
    assert.ok(share > below, `${height} km`);
    assert.ok(Math.abs(heightAt(share) - height) < 0.3, `${height} km comes back as ${heightAt(share)}`);
    below = share;
  }
  assert.ok(Math.abs(shareAt(LOWEST)) < 1e-9 && Math.abs(shareAt(HIGHEST) - 1) < 1e-9);
});

test('an electron comes down its line without turning back, and an atom is hit at the moment it gets there', () => {
  const column = new Column(1, 10);
  column.fill(0, 13 * PERCENT);
  assert.ok(column.tracks.length >= 3);
  for (const track of column.tracks) {
    for (const [i, share] of track.shares.entries())
      assert.ok(i === 0 || share <= (track.shares[i - 1] as number), 'only ever down');
    for (const atom of track.atoms) {
      const at = trackAt(track, atom.hit - track.start);
      // It is worked out every 1/60 s, so it can be a step past the atom by then.
      assert.ok(Math.abs(at - atom.share) < 0.05, `hit at ${atom.share} while the electron is at ${at}`);
      assert.ok(atom.comes < atom.hit && atom.hit <= atom.ends && atom.ends < atom.goes);
      assert.ok(atom.hit <= track.start + lasts(track) + 1e-9, 'nothing is hit after it has stopped');
      if (atom.shines === 'purple') assert.equal(atom.hit, atom.ends, 'nitrogen doesn’t wait');
    }
  }
});

test('slow electrons light red high up, usual ones green, and fast ones get down to where nitrogen is purple', () => {
  const lights = (percent: number) => {
    const column = new Column(1, 10);
    column.fill(0, percent * PERCENT, 200);
    column.tracks.length = 0;
    // Everything that sets off in a hundred seconds, whether it is still in the picture or not.
    const all: ReturnType<typeof atomsOf> = [];
    const seen = new Set<unknown>();
    for (let time = 0; time < 100; time += 0.25) {
      column.run(time, percent * PERCENT);
      for (const track of column.tracks) {
        if (seen.has(track)) continue;
        seen.add(track);
        all.push(...track.atoms);
      }
    }
    const count = (color: string) => all.filter(({ shines }) => shines === color).length;
    return { count, low: heightAt(middle(all.filter(({ shines }) => shines).map(({ share }) => share))) };
  };
  const [slow, usual, fast] = [lights(3), lights(13), lights(33)];
  assert.ok(slow.count('red') > 10 * slow.count('green'));
  assert.ok(usual.count('green') > 4 * usual.count('red') && usual.count('green') > 3 * usual.count('purple'));
  assert.ok(fast.count('purple') > 3 * usual.count('purple'));
  assert.ok(
    slow.low > 200 && usual.low > 105 && usual.low < 130 && fast.low < 102,
    `${slow.low} ${usual.low} ${fast.low}`,
  );
});

test('the air is the same on a slow screen and a fast one', () => {
  const airs = [30, 60, 144].map((frames) => {
    const model = new GroundModel();
    watch(model, 3, frames);
    return model.column.tracks.map(({ start, line, atoms }) => [start, line, atoms.length]);
  });
  assert.ok((airs[0]?.length ?? 0) > 2);
  // The very last one may set off within the frame in which the watching ends.
  for (const air of airs) assert.deepEqual(air.slice(0, 4), airs[0]?.slice(0, 4));
});

test('paused, a new speed shows at once in the air too, and Start empties it', () => {
  const model = new GroundModel({ paused: true });
  assert.ok(
    atomsOf(model.column).some(({ hit, goes }) => hit < model.time && goes > model.time),
    'never empty',
  );
  const height = () => heightAt(middle(atomsOf(model.column).map(({ share }) => share)));
  const usual = height();
  model.change({ speed: 3 * PERCENT });
  assert.ok(height() > usual + 60, `${height()} km after ${usual}`);
  model.change({ speed: 33 * PERCENT });
  assert.ok(height() < usual, `${height()} km after ${usual}`);
  model.launch();
  assert.equal(model.column.tracks.length, 0);
});

test('up close, Step moves an electron and not half the sky, and the words are about electrons', () => {
  const model = new GroundModel({ paused: true });
  model.look(true);
  const before = model.time;
  model.stepForward();
  assert.ok(model.time - before > 0.1 && model.time - before < 0.4);
  const words = [4, 13, 30].map((percent) => {
    model.change({ speed: percent * PERCENT });
    return describe(model);
  });
  assert.match(words[0] ?? '', /^Slow electrons stop high up\./);
  assert.match(words[1] ?? '', /^Most of these electrons stop between 100 and 150 km up\./);
  assert.match(words[2] ?? '', /^Fast electrons get down to about 8\d km/);
  model.look(false);
  assert.match(describe(model), /^Fast electrons get down to about 8\d km\. The purple edge/);
});
