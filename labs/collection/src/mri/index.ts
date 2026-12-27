import { lab, part } from '@nablara/lab/define';
import {
  fieldAt,
  HeadSolver,
  MAGNET,
  PER_TESLA,
  PROTONS,
  ProtonSolver,
  type ProtonState,
  tipOf,
} from '@nablara/sim/mri';

const MHZ = 1e6;
const DEGREE = Math.PI / 180;
const tips = (s: ProtonState) => Array.from({ length: PROTONS }, (_, i) => tipOf(s.m, i) / DEGREE);
const million = (turns: number) => `${Math.round(turns / MHZ)} million/s`;
const clock = (seconds: number) => {
  const whole = Math.round(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')} min`;
};

export default lab({
  id: 'mri',
  name: 'MRI scanner',
  question: 'How can a magnet take a picture of your brain?',
  card: ['Tip protons with a radio wave', 'find a swelling in a brain'],
  idea: part({
    title: 'Protons that answer a call',
    intro:
      'Your body is full of protons that turn like tops in a magnet. A radio wave tips them, but only at the right pitch.',
    solver: () => new ProtonSolver(),
    start: { radio: 45 * MHZ, uneven: 0, pulse: 0 },
    controls: [
      { kind: 'button', key: 'pulse', label: 'Send a radio pulse', live: true },
      {
        kind: 'slider',
        key: 'radio',
        label: 'Waves of the radio signal',
        min: 30,
        max: 100,
        step: 1,
        ends: ['Slow', 'Fast'],
        unit: 'million a second',
        size: MHZ,
        live: true,
      },
      {
        kind: 'choice',
        key: 'uneven',
        label: 'The magnet is',
        options: [
          { value: 0, text: 'Even' },
          { value: 1, text: 'Uneven' },
        ],
        live: true,
      },
    ],
    pace: 3e-8,
    timeLabel: 'Slowed about 30 million times',
    stepTime: 4e-9,
    again: 'Calm protons',
    goals: [
      {
        text: 'Tip all protons over with one pulse',
        praise: 'The wave has to push in time with their turning, like on a swing. Then many tiny pushes add up.',
        reached: (s, p) => p.uneven === 0 && Math.min(...tips(s)) > 60,
        by: [{ radio: 64 * MHZ }, 0.5, { pulse: 1 }, 4],
      },
      {
        text: 'Tip over only the proton on the far right',
        praise:
          'In an uneven magnet, each place has a pitch of its own. That is how a scanner knows where a signal is from.',
        reached: (s, p) => {
          const all = tips(s);
          return p.uneven === 1 && (all.at(-1) ?? 0) > 60 && Math.max(...all.slice(0, -1)) < 30;
        },
        by: [{ uneven: 1, radio: 94 * MHZ }, 0.5, { pulse: 1 }, 4],
      },
    ],
    say: (s, p) => {
      const all = tips(s);
      const down = all.filter((tip) => tip > 35).length;
      if (s.left > 0) {
        if (down === 0)
          return 'The radio wave pushes, but out of step. Its pushes cancel out, and the protons stay upright.';
        return down === PROTONS
          ? 'The wave turns in step with the protons. Push by push, they tip over.'
          : 'Only protons that turn in step with the wave tip over. The others stay upright.';
      }
      if (down) return 'The protons swing around, and a coil at the side hears them. Slowly they stand up again.';
      return p.uneven
        ? 'The magnet is stronger on the right, and there the protons turn faster. Each has its own pitch.'
        : 'The protons stand upright in the magnet, and nothing can be heard. Send a pulse.';
    },
    readouts: [
      { label: 'The radio wave', value: (_, p) => million(p.radio) },
      {
        label: 'Turns of the protons',
        value: (_, p) =>
          p.uneven
            ? `${Math.round((fieldAt(0, 1) * PER_TESLA) / MHZ)} to ${million(fieldAt(PROTONS - 1, 1) * PER_TESLA)}`
            : million(MAGNET * PER_TESLA),
      },
    ],
    chart: { label: 'What the coil hears', value: (s) => s.coil, from: -1, to: 1, seconds: 2.4e-7 },
    key: [
      { mark: 'dot', color: 'plus', text: 'Proton' },
      { mark: 'push', color: 'push', text: 'Radio wave' },
      { mark: 'line', color: 'field', text: 'Magnetic field' },
    ],
    views: [
      { name: '3D', from: [0.25, 0.42, 1.2], fit: [3.25, 1.8] },
      { name: 'From the front', from: [0, 0, 1], fit: [3.05, 1.7], flat: true },
    ],
    unseen:
      'Seven balls with arrows stand in a row between two long magnets. At the wrong pitch, a radio pulse only makes the arrows tremble. At the right one they tip over within a few turns, and then sweep around like the hands of a clock. When the magnet is stronger on the right, only one of them tips.',
    simplified: [
      'Each arrow stands for billions of protons. A single one follows the rules of quantum physics.',
      'The pulse is thousands of times stronger than in a scanner, or it would take thousands of turns.',
      'In truth the protons need about a second to settle down again, which is millions of turns.',
    ],
    rule: [
      'How fast a proton turns depends only on the strength of the magnet at its place.',
      '= *f* = 42.58 million a second · *B*',
      '*B* is the strength in tesla. A usual scanner has 1.5 or 3 tesla, some ten thousand times more than the Earth.',
    ],
    picture: { seconds: 4, set: { radio: 64 * MHZ, pulse: 1 } },
    scene: () => import('./idea.ts'),
  }),
  world: part({
    title: 'A slice through a head',
    intro:
      'Something is wrong in this brain, but the first picture doesn’t show it. Change how long the scanner waits.',
    place: 'An MRI scanner',
    solver: () => new HeadSolver(),
    start: { pause: 0.6, wait: 0.015, lines: 128 },
    controls: [
      {
        kind: 'slider',
        key: 'pause',
        label: 'Time between two pulses',
        min: 0.4,
        max: 4,
        step: 0.1,
        ends: ['Short', 'Long'],
        unit: 's',
      },
      {
        kind: 'slider',
        key: 'wait',
        label: 'Wait before listening',
        min: 10,
        max: 200,
        step: 5,
        ends: ['Short', 'Long'],
        unit: 'thousandths of a second',
        size: 0.001,
      },
      {
        kind: 'slider',
        key: 'lines',
        label: 'Lines of the picture',
        min: 16,
        max: 128,
        step: 4,
        ends: ['Few', 'Many'],
        unit: '',
      },
    ],
    pace: 30,
    timeLabel: '30 times as fast',
    stepTime: 3,
    again: 'New scan',
    ended: (s, p) => s.line >= p.lines,
    goals: [
      {
        text: 'Find the swelling: make it twice as bright as the brain around it',
        praise:
          'Water in a swelling moves freely, so its protons stay in step for longer. After a long wait, it shines.',
        reached: (s) => s.line >= 32 && s.contrast > 2,
        by: [{ pause: 2.5, wait: 0.1 }, 9],
      },
      {
        text: 'Show it just as well in a scan of less than a minute',
        praise: 'Fewer lines make a blurred picture, but a quick one. Patients can hardly lie still for longer.',
        reached: (s, p) => s.line >= p.lines && p.lines * p.pause < 60 && s.contrast > 2,
        by: [{ pause: 2, wait: 0.1, lines: 28 }, 6],
      },
    ],
    say: (s, p) => {
      if (s.line < p.lines) {
        if (s.line < 6)
          return 'After each pulse the head echoes. Each echo adds one line, and the first ones give the rough shape.';
        return 'Line by line the picture gets sharper. In a real scanner, each pulse makes a loud knock.';
      }
      if (s.contrast > 2)
        return 'Fluid and swelling shine. Near the right front, there is a bright spot that doesn’t belong there.';
      if (s.contrast > 1.35) return 'A spot at the right front is a little brighter than the brain around it.';
      return p.wait > 0.06
        ? 'The scanner waited, but the pulses follow too quickly. Watery places had no time to recover.'
        : 'The white and the grey part of the brain look different, and the fluid is dark. But the swelling is hidden.';
    },
    readouts: [
      { label: 'In the scanner', value: (s) => clock(s.time) },
      { label: 'Lines', value: (s, p) => `${Math.round(s.line)} of ${p.lines}` },
      { label: 'Swelling', value: (s) => (s.line < 8 ? '–' : `${s.contrast.toFixed(1)} times as bright`) },
    ],
    key: [
      { mark: 'area', color: '#e8eef4', text: 'Loud echo' },
      { mark: 'area', color: '#39424c', text: 'Faint echo' },
    ],
    views: [
      { name: '3D', from: [0.12, 0.16, 1.2], fit: [2.98, 1.6] },
      { name: 'From the front', from: [0, 0, 1], fit: [2.8, 1.5], flat: true },
    ],
    unseen:
      'A person lies in a big white ring. Beside it a picture of a slice through the head builds up, first blurred, then sharp. With long times, the fluid in the middle of the brain and a small round spot near the front shine brightly.',
    simplified: [
      'The head is a drawing made of a few shapes, not a real patient.',
      'The strength and the times of fluid, white and grey are measured values for 3 tesla. Those of the swelling were chosen for this lab.',
      'Real scanners measure several lines after one pulse, and so they are faster.',
    ],
    rule: [
      'Two waiting times decide how bright a tissue is. *T*~1~ says how fast its protons stand up again, *T*~2~ how long they stay in step.',
      '= *brightness* = *water* · (1 − *e*^−*pause*/*T*₁^) · *e*^−*wait*/*T*₂^',
      'The picture is put together from its echoes with a Fourier transform. MRI works without X-rays.',
      '**Magnets pull on iron. That is why nobody may bring metal into the room.**',
    ],
    picture: { seconds: 14, set: { pause: 3, wait: 0.1, lines: 128 }, frame: [0.25, 0, 0.8] },
    scene: () => import('./world.ts'),
  }),
});
