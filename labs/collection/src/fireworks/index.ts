import { lab, part } from '@nablara/lab/define';
import { BURNS, glowOf, SHOT, ShellSolver, ShowSolver } from '@nablara/sim/burst';

const metres = (v: number) => `${Math.round(v)} m`;
const percent = (v: number) => `${Math.round(100 * v)}%`;

export default lab({
  id: 'fireworks',
  name: 'Fireworks',
  question: 'How do fireworks get their colours and shapes?',
  card: ['Set off a ball, a ring or a heart', 'mix the colours of a show'],
  idea: part({
    title: 'A ball that opens in the sky',
    intro: 'A shell flies up, bursts, and throws out glowing stars. How they are packed inside decides the shape.',
    solver: () => new ShellSolver(),
    start: { fuse: 3.5, blow: 35, form: 0, air: 1 },
    controls: [
      {
        kind: 'choice',
        key: 'form',
        label: 'How the stars are packed',
        options: [
          { value: 0, text: 'Ball' },
          { value: 1, text: 'Ring' },
          { value: 2, text: 'Heart' },
        ],
      },
      {
        kind: 'slider',
        key: 'fuse',
        label: 'It bursts after',
        min: 1,
        max: 8,
        step: 0.5,
        ends: ['Early', 'Late'],
        unit: 's',
      },
      {
        kind: 'slider',
        key: 'blow',
        label: 'Speed of the stars',
        min: 10,
        max: 60,
        step: 5,
        ends: ['Slow', 'Fast'],
        unit: 'm/s',
      },
      {
        kind: 'choice',
        key: 'air',
        label: 'Air',
        options: [
          { value: 1, text: 'With air' },
          { value: 0, text: 'Without' },
        ],
      },
    ],
    pace: 1,
    stepTime: 0.1,
    again: 'Fire again',
    ended: (s, p) => s.time > p.fuse + BURNS + 0.4,
    goals: [
      {
        text: 'Let it burst at the highest point',
        praise: 'There the shell stands still for a moment, so the stars fly out evenly to all sides.',
        reached: (s) => s.burst === 1 && Math.abs(s.rising) < 3.2,
        by: [{ fuse: 5.5 }],
      },
      {
        text: 'Make a shape that is more than 250 metres wide',
        praise:
          'Without air, nothing slows the stars. In real air, they lose most of their speed within the first second.',
        reached: (s) => s.wide > 125,
        by: [{ air: 0, blow: 60 }],
      },
    ],
    say: (s, p) => {
      if (!s.burst)
        return s.rising > 0 && s.time < 5.3
          ? 'The shell climbs, slower and slower.'
          : 'The shell is falling again. It should have burst by now.';
      if (!p.air) return 'All stars fall equally fast. So the shape stays perfect, while it sinks as a whole.';
      return Math.abs(s.rising) < 3.2
        ? 'Air slows the stars, and then they sink. The shape opens fast and hangs in the sky.'
        : 'The whole shape goes on in the direction that the shell had.';
    },
    readouts: [
      { label: 'It burst at', value: (s) => (s.burst ? metres(s.high) : 'not yet') },
      { label: 'Width of the shape', value: (s) => (s.burst ? metres(2 * s.wide) : '0 m') },
    ],
    key: [
      { mark: 'dot', color: 'push', text: 'Stars' },
      { mark: 'path', color: 'plus', text: 'Way of the shell, and of the middle of all stars' },
    ],
    views: [
      { name: '3D', from: [0.35, 0.12, 1.5], fit: [3, 2.35] },
      { name: 'From the front', from: [0, 0, 1], fit: [3, 2.35], flat: true },
    ],
    middle: [0.1, 0, 0],
    fromBelow: true,
    unseen:
      'A shell flies up and bursts. Its glowing stars fly apart as a ball, a ring or a heart. The middle of all stars goes on along the same curve as the shell. Air slows the stars and lets the shape sink.',
    simplified: [
      'A real shell holds hundreds of stars, or more. Here there are 110.',
      'All stars get exactly the same push. In a real shell, small differences make the shape a little untidy.',
    ],
    rule: [
      'The burst pushes equally to all sides. So the middle of all stars doesn’t notice it at all.',
      '= *middle* = *start* + *speed* · *t* − ½ · *g* · *t*²',
    ],
    picture: { seconds: 6.9, set: { fuse: 5.5, blow: 40, form: 0 } },
    scene: () => import('./idea.ts'),
  }),
  world: part({
    title: 'Which metal makes which colour?',
    intro: 'Each colour comes from the salt of a metal. The heat of the flame decides whether it stays clear.',
    place: 'Fireworks over a lake',
    solver: () => new ShowSolver(),
    start: { salt: 0, heat: 2200 },
    controls: [
      {
        kind: 'choice',
        key: 'salt',
        label: 'Salt in the stars',
        options: [
          { value: 0, text: 'Strontium' },
          { value: 1, text: 'Barium' },
          { value: 3, text: 'Sodium' },
          { value: 2, text: 'Copper' },
        ],
        live: true,
      },
      {
        kind: 'slider',
        key: 'heat',
        label: 'Heat of the flame',
        min: 1600,
        max: 3000,
        step: 50,
        ends: ['Cooler', 'Hotter'],
        unit: 'K',
        live: true,
      },
    ],
    pace: 1,
    stepTime: 0.1,
    again: 'Start over',
    goals: [
      {
        text: 'Make a clear blue that you can still see well',
        praise: 'The hardest colour of all! A cool flame hardly shines, and in a hot one the copper salt breaks apart.',
        reached: (s, p) =>
          p.salt === 2 && seen(s, p) && glowOf(2, p.heat).pure > 0.7 && glowOf(2, p.heat).bright > 0.15,
        by: [{ salt: 2, heat: 2100 }],
      },
      {
        text: 'Burn strontium so hot that its red washes out',
        praise:
          'Too much heat breaks the salt, and hot specks shine in all colours at once. Then everything turns pale.',
        reached: (s, p) => p.salt === 0 && seen(s, p) && glowOf(0, p.heat).pure < 0.45,
        by: [{ salt: 0, heat: 3000 }],
      },
    ],
    say: (_, p) => {
      const { bright, pure } = glowOf(p.salt, p.heat);
      if (pure < 0.45) return 'The flame is too hot. The salt breaks apart, and glowing specks take over.';
      if (bright < 0.12) return 'The flame is too cool. The colour is clear, but it hardly shines.';
      return (
        [
          'Strontium glows red. Its light comes in a few narrow bands.',
          'Barium glows green.',
          'Copper glows blue, but only in a flame of just the right heat.',
          'Sodium glows yellow, like many old street lamps. A trace of it is enough.',
        ][p.salt] ?? ''
      );
    },
    readouts: [
      { label: 'Light that comes from the salt', value: (_, p) => percent(glowOf(p.salt, p.heat).pure) },
      { label: 'Brightness', value: (_, p) => glowOf(p.salt, p.heat).bright.toFixed(2) },
    ],
    key: [{ mark: 'area', color: 'soft', text: 'Light of the stars, split into its colours' }],
    views: [
      { name: '3D', from: [0.1, 0.1, 1.6], fit: [3.7, 2.45] },
      { name: 'From the front', from: [0, 0, 1], fit: [3.7, 2.45], flat: true },
    ],
    middle: [0, 0.65, 0],
    unseen:
      'Fireworks burst over a lake. Strontium makes them red, barium green, sodium yellow and copper blue. In a flame that is too hot, the colours turn pale. Below, a band shows the light split into its colours.',
    simplified: [
      'The bands of each salt are given by their strongest lines. Real flames have more, and weaker ones.',
      'The heat at which a salt breaks apart also depends on what else burns in the star.',
      'All stars of a shell burn equally hot, and for equally long.',
    ],
    rule: [
      'Heat lifts the salt to a higher level. When it falls back, it sends light of its own colour.',
      '= *brightness* ~ *e*^−E / kT^',
      'Blue light has the most energy in each packet. So a flame gives little of it.',
    ],
    picture: { seconds: 7.2 },
    scene: () => import('./world.ts'),
  }),
});

/** A shell with the salt and the heat of now has burst. */
function seen(s: { time: number; shots: readonly number[] }, p: { salt: number; heat: number }): boolean {
  for (let i = 0; i < s.shots.length; i += SHOT)
    if (s.shots[i + 4] === p.salt && s.shots[i + 5] === p.heat && s.time - (s.shots[i] ?? 0) > 2.2) return true;
  return false;
}
