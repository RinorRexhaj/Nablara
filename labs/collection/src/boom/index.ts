import { lab, part } from '@nablara/lab/define';
import {
  coneBehind,
  firstArrival,
  HIGH_SOUND,
  JET_FROM,
  JetSolver,
  SOUND,
  SourceSolver,
  sourceArriving,
} from '@nablara/sim/sound';
import { roar } from './heard.ts';
import { EAR, FROM } from './places.ts';

const DEGREE = Math.PI / 180;
/** Half the angle of the cone, or nothing for something slower than its waves. */
const cone = (mach: number) => (mach > 1 ? Math.asin(1 / mach) / DEGREE : null);
/** How long the jet flies on after the boom, and how far it goes if there is none: s and m. */
const [AFTER, AWAY] = [20, 42000];
/** When a run over the village ends, s. */
const over = (p: { mach: number; high: number }) =>
  ((p.mach > 1 ? coneBehind(p) : AWAY) - JET_FROM) / (p.mach * HIGH_SOUND) + (p.mach > 1 ? AFTER : 0);

export default lab({
  id: 'boom',
  name: 'Sonic boom',
  question: 'Why does a sonic boom come after the plane?',
  card: ['Outrun your own waves', 'fly a jet over a village'],
  idea: part({
    title: 'Faster than its own waves',
    intro: 'A little plane sends out waves as it flies. Make it as fast as the waves, and then faster.',
    solver: () => new SourceSolver(FROM, [EAR]),
    start: { speed: 0.5 * SOUND, rate: 130 },
    controls: [
      {
        kind: 'slider',
        key: 'speed',
        label: 'Speed, against the speed of sound',
        min: 20,
        max: 300,
        step: 10,
        ends: ['Slower', 'Faster'],
        unit: '%',
        size: SOUND / 100,
      },
    ],
    pace: 1 / 60,
    timeLabel: 'Slowed 60 times',
    stepTime: 0.002,
    again: 'Fly again',
    // Gone from the picture, and, if it is faster than sound, only after the listener has heard the bang.
    ended: (s, p) => s.x > 15 && (p.speed < SOUND || s.time > firstArrival(p, FROM, EAR) + 0.012),
    // The hum as the listener on the ground has it. Nothing until the first wave is there.
    sound: (s, p) => ({
      tones: sourceArriving(s.time, p, FROM, EAR).map(({ hz, far, crowd }) => ({
        hz: Math.min(2000, hz),
        loud: Math.min(1, 0.7 * Math.sqrt((-EAR[1] / far) * Math.min(3, crowd))),
      })),
      bang: p.speed > 0.999 * SOUND && s.time >= firstArrival(p, FROM, EAR),
    }),
    goals: [
      {
        text: 'Fly exactly as fast as the waves',
        praise: 'No wave gets ahead. All of them pile up at the nose into one wall of pressed air: the sound barrier.',
        reached: (s, p) => Math.abs(p.speed / SOUND - 1) < 0.02 && s.x > 0,
        by: [{ speed: SOUND }],
      },
      {
        text: 'Make the tip of the cone as sharp as 60 degrees, or sharper',
        praise: 'Twice as fast as sound. The waves can’t keep up at all, and touch each other along a cone.',
        reached: (s, p) => p.speed >= 1.99 * SOUND && s.x > 0,
        by: [{ speed: 2 * SOUND }],
      },
    ],
    say: (s, p) => {
      const mach = p.speed / SOUND;
      if (mach < 0.97)
        return (s.arrived[0] ?? 0) > 0
          ? 'The waves reach the listener before the plane does.'
          : 'The waves run ahead of the plane, but not by much.';
      if (mach < 1.03) return 'The plane rides on its own waves. They can’t get away from it.';
      return (s.arrived[0] ?? 0) > 0
        ? 'The edge of the cone has passed the listener. All its waves came at once: that is the boom.'
        : 'The plane has left its waves behind. Down there, nobody has heard it yet.';
    },
    readouts: [
      { label: 'Waves at the listener', value: (s) => `${s.arrived[0] ?? 0}` },
      {
        label: 'Note of the hum there',
        value: (s, p) => {
          const waves = sourceArriving(s.time, p, FROM, EAR);
          const notes = waves.map(({ hz }) => Math.round(Math.min(2000, hz))).join(' and ');
          return waves.length ? `${notes} Hz` : 'silent';
        },
      },
      {
        label: 'Tip of the cone',
        value: (_, p) => (cone(p.speed / SOUND) ? `${Math.round(2 * (cone(p.speed / SOUND) ?? 0))}°` : 'no cone'),
      },
    ],
    key: [
      { mark: 'line', color: 'field', text: 'Waves of sound' },
      { mark: 'line', color: 'push', text: 'Where they pile up' },
    ],
    views: [
      { name: '3D', from: [0.25, 0.2, 1.7], fit: [3.6, 2.1] },
      { name: 'From the side', from: [0, 0, 1], fit: [3.6, 2.1], flat: true },
    ],
    middle: [0, 0.1, 0],
    unseen:
      'A plane sends out rings of sound. When it flies faster than sound, the rings pile up along a cone behind it. A listener on the ground hears nothing until the edge of the cone arrives.',
    simplified: [
      'A real plane presses the air all the time and not in single beats. Its cone looks the same.',
      'Time is slowed 60 times, but the hum has the note that it would have in real air. The bang is made by the page.',
      'The strong wave of a boom runs a little faster than ordinary sound. That is left out.',
    ],
    rule: [
      'While a wave grows by one step, the plane moves on by a larger one. All waves touch the same slanted line.',
      '= sin(*half the tip*) = *speed of sound* / *speed*',
      'The speed in speeds of sound is called the Mach number.',
    ],
    picture: { seconds: 3.3, set: { speed: 1.6 * SOUND } },
    scene: () => import('./idea.ts'),
  }),
  world: part({
    title: 'A jet over a village',
    intro: 'The jet drags its cone over the land like a net. People hear the boom when the edge reaches them.',
    place: 'A jet above a village',
    day: true,
    solver: () => new JetSolver(),
    start: { mach: 1.4, high: 10000 },
    controls: [
      {
        kind: 'slider',
        key: 'mach',
        label: 'Speed, in speeds of sound',
        min: 0.8,
        max: 3,
        step: 0.1,
        ends: ['Slower than sound', 'Three times'],
        unit: '',
      },
      {
        kind: 'slider',
        key: 'high',
        label: 'Height',
        min: 3,
        max: 18,
        step: 1,
        ends: ['Low', 'Very high'],
        unit: 'km',
        size: 1000,
      },
    ],
    pace: 20,
    stepTime: 2,
    again: 'Fly again',
    rest: { at: over, seconds: 1.5 },
    // With a cone, the run goes on until the boom has been there, however long that takes.
    ended: (s, p) => (p.mach > 1 ? s.boom > AFTER : s.x > AWAY),
    // Nothing before the boom, then the roar of the jet from far away. A slower jet is heard all along.
    sound: (s, p) => ({ rumble: roar(s.x, p), bang: s.boom >= 0 }),
    goals: [
      {
        text: 'Let the boom come more than 30 seconds after the jet',
        praise: 'High and fast, the jet is far away by then. That is why you look up and find nothing.',
        reached: (s) => s.boom >= 0 && s.delay > 30,
        by: [{ mach: 2, high: 15000 }],
      },
      {
        text: 'Fly over the village without any boom',
        praise:
          'Slower than sound there is no cone. So airliners stay below that speed, and fast jets need permission.',
        reached: (s, p) => p.mach < 1 && s.x > 5000,
        by: [{ mach: 0.9 }],
      },
    ],
    say: (s, p) => {
      if (p.mach === 1)
        return 'As fast as its own sound, the jet and its noise arrive together. Real jets don’t stay there.';
      if (p.mach < 1)
        return s.x < 0
          ? 'The sound of the jet runs ahead of it. The village can hear it coming.'
          : 'The jet has passed. There was a rumble, but no boom.';
      if (s.boom >= 0)
        return `Boom! It came ${Math.round(s.delay)} seconds after the jet, here about ${Math.max(1, Math.round(s.delay / 20))}. The jet was ${Math.round(coneBehind(p) / 1000)} km further on.`;
      return s.x < 0
        ? 'The jet comes, and the village hears nothing at all.'
        : 'The jet is already past. It is still silent down there.';
    },
    readouts: [
      {
        label: 'Speed',
        value: (_, p) => `${(Math.round((p.mach * HIGH_SOUND * 3.6) / 10) * 10).toLocaleString('en-US')} km/h`,
      },
      {
        label: 'The jet passed',
        value: (s, p) => (s.x > 0 ? `${Math.round(s.x / (p.mach * HIGH_SOUND))} s ago` : 'not yet'),
      },
      {
        label: 'Edge of the cone',
        value: (_, p) => (p.mach > 1 ? `${(coneBehind(p) / 1000).toFixed(0)} km behind` : 'no cone'),
      },
    ],
    key: [
      { mark: 'streak', color: '#f4f9ff', text: 'Waves of sound' },
      { mark: 'line', color: 'push', text: 'Where the boom is now' },
      { mark: 'area', color: 'field', text: 'The cone' },
    ],
    views: [
      { name: '3D', from: [0.35, 0.55, 1.6], fit: [6.2, 3.2], above: true },
      { name: 'From the side', from: [0, 0, 1], fit: [6.2, 3.2], flat: true },
    ],
    middle: [0, 0, 0],
    nearest: 1.3,
    farthest: 22,
    unseen:
      'A jet flies over a village faster than sound. It drags a cone behind it. Where the cone meets the ground, a curved line sweeps over the land, and there people hear the boom.',
    simplified: [
      'Sound gets slower in the cold air high up, and that bends the cone. Here its speed is the same all the way down.',
      'Jet, village and woods are drawn far too large. The land is made up.',
      'Time runs 20 times faster than really, so a wait of 30 seconds lasts a second and a half. The bang and the rumble are made by the page, not recorded.',
      'A real boom is double: one from the nose and one from the tail.',
    ],
    rule: [
      'The jet keeps dragging its cone along. There isn’t one boom when it “breaks the barrier”: everybody under its way gets one.',
      '= *how far behind* = *height* · √(*M*² − 1)',
      '*M* is the speed in speeds of sound.',
    ],
    picture: { seconds: 3.3, set: { mach: 1.6 } },
    scene: async () => {
      const [{ world }, jet] = await Promise.all([import('./world.ts'), import('./model.ts').then((m) => m.loadJet())]);
      return { default: world(jet) };
    },
  }),
});
