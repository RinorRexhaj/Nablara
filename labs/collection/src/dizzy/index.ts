import { lab, part } from '@nablara/lab/define';
import { FELT, PilotSolver, RingSolver } from '@nablara/sim/inner-ear';

const DEGREE = Math.PI / 180;
const turning = (v: number) => `${Math.round(v / DEGREE / 5) * 5}°/s`.replace('-', '−');
const leaning = (v: number) => {
  const degrees = Math.round(v / DEGREE);
  return Math.abs(degrees) < 1 ? 'level' : `${Math.abs(degrees)}° to the ${degrees > 0 ? 'right' : 'left'}`;
};

export default lab({
  id: 'dizzy',
  name: 'Dizziness',
  question: 'Why does the room keep spinning after you stop?',
  card: ['Turn a ring full of liquid', 'fly through a cloud and trust your feeling'],
  idea: part({
    title: 'The ring in your ear',
    intro:
      'Deep in each ear lie three rings full of liquid. A soft flap in each one feels when the liquid moves. Turn one.',
    solver: () => new RingSolver(),
    start: { speed: 120 * DEGREE, on: 0, spring: 5.7 },
    controls: [
      {
        kind: 'choice',
        key: 'on',
        label: 'The turntable',
        options: [
          { value: 0, text: 'Stands still' },
          { value: 1, text: 'Turns' },
        ],
        live: true,
      },
      {
        kind: 'slider',
        key: 'speed',
        label: 'Its speed',
        min: 30,
        max: 240,
        step: 10,
        ends: ['Slow', 'Fast'],
        unit: '° a second',
        size: DEGREE,
        live: true,
      },
      {
        kind: 'slider',
        key: 'spring',
        label: 'The flap needs, to stand up again',
        min: 2,
        max: 12,
        step: 0.1,
        ends: ['Stiff', 'Soft'],
        unit: 's',
        live: true,
      },
    ],
    pace: 1,
    timeLabel: 'As fast as in life',
    stepTime: 0.25,
    again: 'Calm liquid',
    goals: [
      {
        text: 'Keep it turning until the flap stands upright again',
        praise: 'The liquid turns along by now. With closed eyes, you would think that you had stopped.',
        reached: (s, p) => p.on === 1 && s.steady > 3 && Math.abs(s.bent) < 0.12 * s.speed,
        by: [{ on: 1 }, 14],
      },
      {
        text: 'Bend the flap to the other side, without turning the other way',
        praise: 'The liquid runs on when you stop. Your brain hears “I am turning back”, and so the room spins.',
        reached: (s, p) => p.on === 0 && s.speed === 0 && s.bent < -0.5 * p.speed,
        by: [{ on: 1 }, 14, { on: 0 }, 1.5],
      },
    ],
    say: (s, p) => {
      if (s.speed > 0.01) {
        if (Math.abs(s.bent) < 0.15 * s.speed)
          return 'It still turns, but the liquid has caught up. The flap is upright, as if nothing turned.';
        return s.steady > 1
          ? 'The flap slowly pushes itself back upright, though the ring turns as fast as before.'
          : 'The ring turns, and the liquid stays behind. It bends the flap: “I am turning!”';
      }
      if (s.bent < -0.06)
        return 'The ring stands still, but its liquid runs on. The flap reports a turn that isn’t there.';
      return p.on ? 'The turntable starts.' : 'Everything is at rest, and the flap stands upright.';
    },
    readouts: [
      { label: 'The ring turns', value: (s) => turning(s.speed) },
      { label: 'The flap reports', value: (s) => turning(s.bent) },
    ],
    chart: { label: 'What the flap reports', value: (s) => s.bent, from: -3.2, to: 3.2, seconds: 30 },
    key: [
      { mark: 'area', color: 'plus', text: 'Soft flap' },
      { mark: 'dot', color: 'field', text: 'Liquid' },
      { mark: 'going', color: 'going', text: 'How the ring turns' },
      { mark: 'push', color: 'push', text: 'What the flap reports' },
    ],
    views: [
      { name: '3D', from: [0.25, 0.8, 1.15], fit: [2.3, 1.5] },
      { name: 'From above', from: [0, 1, 0.001], fit: [2.3, 1.75], flat: true },
    ],
    unseen:
      'A glass ring full of liquid on a turntable, closed at one place by a soft flap. When the ring starts to turn, the liquid stays behind and the flap bulges. After about fifteen seconds it is flat again. When the ring stops, the flap bulges to the other side.',
    simplified: [
      'The real ring is only about as wide as a pea, and the liquid moves so little that it is drawn 40 times too far.',
      `The brain keeps the signal of the flap for longer. That is why people feel a turn for about ${Math.round(FELT)} seconds, and not for 6.`,
      'Each ear has three such rings, one for each direction of turning.',
    ],
    rule: [
      'The walls are so close that they take the liquid along almost at once. What is left is a tiny shift, and it bends the flap.',
      '= *report* = *speed* · *e*^−*t*/*T*^',
      'In a short turn of the head, the report is just right. Only long turns fool the ear.',
    ],
    picture: { seconds: 1.4, set: { on: 1 } },
    scene: () => import('./idea.ts'),
  }),
  world: part({
    title: 'Lost in a cloud',
    intro: 'The pilot sees nothing but cloud, and goes by feeling. Lean the plane slowly or quickly, and compare.',
    place: 'A plane in a thick cloud',
    solver: () => new PilotSolver(),
    start: { lean: 0, roll: 8 * DEGREE },
    controls: [
      {
        kind: 'choice',
        key: 'lean',
        label: 'The plane',
        options: [
          { value: 0, text: 'Flies level' },
          { value: 1, text: 'Leans to the right' },
        ],
        live: true,
      },
      {
        kind: 'slider',
        key: 'roll',
        label: 'How fast it rolls over',
        min: 1,
        max: 15,
        step: 0.5,
        ends: ['Creeps', 'Fast'],
        unit: '° a second',
        size: DEGREE,
        live: true,
      },
    ],
    pace: 1.5,
    timeLabel: '1.5 times as fast',
    stepTime: 0.5,
    again: 'Start level',
    goals: [
      {
        text: 'Lean the plane by 25° without the pilot feeling anything',
        praise: 'Below about two degrees a second, the ring in the ear reports nothing. In a cloud, no pilot notices.',
        reached: (s) => s.bank > 25 * DEGREE && Math.abs(s.felt) < 2 * DEGREE,
        by: [{ lean: 1, roll: 1.5 * DEGREE }, 14],
      },
      {
        text: 'Let the pilot feel a lean to the left while the plane flies level',
        praise: 'Pilots call it “the leans”. They learn to trust their instruments, and not their feeling.',
        reached: (s) => Math.abs(s.bank) < 2 * DEGREE && s.felt < -15 * DEGREE,
        by: [{ lean: 1, roll: 1.5 * DEGREE }, 14, { lean: 0, roll: 10 * DEGREE }, 5],
      },
    ],
    say: (s) => {
      const [bank, felt] = [s.bank / DEGREE, s.felt / DEGREE];
      if (Math.abs(bank) < 3 && felt < -8)
        return 'The plane flies level now. But the pilot felt only the way back, and is sure to be leaning to the left.';
      if (bank > 10 && Math.abs(felt) < 3)
        return 'The plane leans and flies a curve. The pilot feels nothing, and believes to be flying straight on.';
      if (Math.abs(bank - felt) > 8) return 'The pilot feels something, but not what the plane really does.';
      if (bank > 3) return 'The plane rolls fast enough to be felt. The pilot knows quite well how it leans.';
      return 'Straight and level, in thick cloud. There is no horizon to look at.';
    },
    readouts: [
      { label: 'The plane leans', value: (s) => leaning(s.bank) },
      { label: 'The pilot feels', value: (s) => leaning(s.felt) },
    ],
    chart: { label: 'Lean that the pilot feels', value: (s) => s.felt / DEGREE, from: -32, to: 32, seconds: 45 },
    key: [
      { mark: 'area', color: 'ink', text: 'The plane' },
      { mark: 'line', color: 'push', text: 'What the pilot feels' },
    ],
    views: [
      { name: '3D', from: [0.55, 0.32, 1.2], fit: [1.95, 1.35] },
      { name: 'From behind', from: [0, 0.02, 1], fit: [1.95, 1.3], flat: true },
    ],
    fromBelow: true,
    unseen:
      'A plane in a cloud, seen from behind, and around it the outline of a plane as the pilot feels it. When the plane rolls over slowly, the outline stays level. When it then rolls back quickly, the outline leans to the left while the plane flies level. A round instrument below always shows the truth.',
    simplified: [
      'The pilot goes only by the rings in the ear. In truth the seat, the noise and much training help too.',
      'In a clean curve, the seat pushes straight up all the time. That is why the pull of Earth gives nothing away.',
      'At how many degrees a second people begin to feel a roll differs from person to person. Two is a usual value.',
    ],
    rule: [
      'The ear reports changes, and forgets what stays the same. What it misses at first, it never makes up for.',
      '= *felt lean* = sum of all *felt turns*',
      'After about twenty seconds in an even turn, nobody can feel it any more. That is why flying in clouds needs instruments.',
    ],
    picture: { seconds: 10, set: { lean: 1, roll: 2 * DEGREE } },
    scene: () => import('./world.ts'),
  }),
});
