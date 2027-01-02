import { lab, part } from '@nablara/lab/define';
import { PASS_FROM, PassSolver, SIREN, SOUND, SourceSolver, soundAge } from '@nablara/sim/sound';

const KMH = 1 / 3.6;

export default lab({
  id: 'siren',
  name: 'Siren',
  question: 'Why does a siren change its note as it passes?',
  card: ['Move a source of sound', 'let an ambulance drive past'],
  idea: part({
    title: 'Chasing your own waves',
    intro: 'A toy car sends out waves, always just as many a second. Let it drive, and count them on both sides.',
    solver: () =>
      new SourceSolver(12, [
        [-14, 0],
        [14, 0],
      ]),
    start: { speed: 0, rate: 100 },
    controls: [
      {
        kind: 'slider',
        key: 'speed',
        label: 'Speed, against the speed of sound',
        min: -80,
        max: 80,
        step: 10,
        ends: ['To the left', 'To the right'],
        unit: '%',
        size: SOUND / 100,
      },
      {
        kind: 'slider',
        key: 'rate',
        label: 'Waves that it sends',
        min: 60,
        max: 140,
        step: 10,
        ends: ['Few', 'Many'],
        unit: 'a second',
      },
    ],
    pace: 1 / 60,
    timeLabel: 'Slowed 60 times',
    stepTime: 0.002,
    again: 'Start over',
    ended: (s) => Math.abs(s.x) > 12.6,
    goals: [
      {
        text: 'Let the one on the right hear a note twice as high',
        praise: 'At half the speed of sound, each wave starts closer to the one before. Twice as many arrive.',
        reached: (s, p) => (s.arrived[1] ?? 0) > 2 && (s.heard[1] ?? 0) > 1.95 * p.rate,
        by: [{ speed: 0.5 * SOUND }],
      },
      {
        text: 'Let the one on the right hear a lower note than the car makes',
        praise: 'Now the car runs away from its waves. Each one has a longer way back, so they arrive further apart.',
        reached: (s, p) => (s.arrived[1] ?? 0) > 2 && (s.heard[1] ?? 0) < 0.9 * p.rate,
        by: [{ speed: -0.4 * SOUND }],
      },
    ],
    say: (s, p) => {
      if (p.speed === 0) return 'The car stands still. The waves run out evenly, and both hear the same note.';
      const [ahead, behind] = p.speed > 0 ? ['right', 'left'] : ['left', 'right'];
      if (s.time < 0.02)
        return 'Each wave spreads evenly from the place where it started. The car has moved on by then.';
      return `The car chases its waves to the ${ahead}: they crowd together. To the ${behind} they are pulled apart.`;
    },
    readouts: [
      { label: 'The car sends', value: (_, p) => `${p.rate} a second` },
      {
        label: 'Heard on the left',
        value: (s) => ((s.heard[0] ?? 0) > 0 ? `${Math.round(s.heard[0] ?? 0)} a second` : 'nothing yet'),
      },
      {
        label: 'Heard on the right',
        value: (s) => ((s.heard[1] ?? 0) > 0 ? `${Math.round(s.heard[1] ?? 0)} a second` : 'nothing yet'),
      },
    ],
    key: [{ mark: 'line', color: 'field', text: 'Waves of sound' }],
    views: [
      { name: '3D', from: [0.1, 0.95, 1.3], fit: [3.5, 2], field: 16 },
      { name: 'From above', from: [0, 1, 0.001], fit: [3.5, 2.4], flat: true },
    ],
    unseen:
      'A toy car sends out rings of sound while it drives. In front of it the rings lie close together, and behind it they are far apart. So a listener in front counts more of them each second.',
    simplified: [
      'The car goes hundreds of kilometres an hour. No toy can do that, but a slow one would change the note only a little.',
      'The waves are drawn as rings on the floor. In truth they are balls that grow to all sides, and get weaker.',
    ],
    rule: [
      'Moving doesn’t make the waves any faster. It only changes how close together they start.',
      '= *heard* = *sent* / (1 − *speed* / *speed of sound*)',
      'The speed counts as minus when the car moves away.',
    ],
    picture: { seconds: 3, set: { speed: 0.5 * SOUND }, frame: [-0.2, 0, 0.75] },
    scene: () => import('./idea.ts'),
  }),
  world: part({
    title: 'An ambulance drives by',
    intro: 'Its siren sounds one single note, all the time. Set how fast it goes, and how close to the road you stand.',
    place: 'An ambulance in a street',
    solver: () => new PassSolver(),
    start: { speed: 90 * KMH, away: 12 },
    controls: [
      {
        kind: 'slider',
        key: 'speed',
        label: 'Speed',
        min: 30,
        max: 240,
        step: 10,
        ends: ['Slow', 'Racing'],
        unit: 'km/h',
        size: KMH,
      },
      {
        kind: 'slider',
        key: 'away',
        label: 'You stand this far from its way',
        min: 2,
        max: 20,
        step: 1,
        ends: ['Very close', 'Far'],
        unit: 'm',
      },
    ],
    pace: 0.3,
    stepTime: 0.05,
    again: 'Drive again',
    // The run slows down before it ends, instead of stopping dead.
    rest: { at: (p) => (45 - PASS_FROM) / p.speed, seconds: 1.5 },
    ended: (s) => s.x > 45,
    // The note that is shown as "You hear", and louder when the sound has a shorter way.
    sound: (s, p) => ({
      tones: [
        { hz: s.heard, soft: true, loud: Math.min(1, Math.sqrt(12 / (SOUND * soundAge(s.x, p.away, p.speed) + 4))) },
      ],
      bang: false,
    }),
    goals: [
      {
        text: 'Make the note fall by more than a quarter',
        praise: 'About five keys on a piano! In an ordinary street it is one or two, and you still notice.',
        reached: (s) => s.x > 15 && s.low < 0.75 * s.high,
        by: [{ speed: 220 * KMH }],
      },
      {
        text: 'Make it fall in less than a fifth of a second',
        praise:
          'Close by, it stops coming and starts to leave almost at once. From far away the change is slow and soft.',
        reached: (s) => s.fell > 0 && s.fell < 0.2,
        by: [{ away: 2, speed: 150 * KMH }],
      },
    ],
    say: (s) => {
      if (s.x < -10)
        return 'It comes toward you. More waves reach your ear each second, so the note is higher than the true one.';
      if (s.x < 10) return 'Now it passes. For a moment you hear the note that the driver hears all the time.';
      return 'It drives away, and the waves are pulled apart. The note stays low.';
    },
    readouts: [
      { label: 'You hear', value: (s) => `${Math.round(s.heard)} Hz` },
      { label: 'The driver hears', value: () => `${SIREN} Hz` },
    ],
    chart: { label: 'The note you hear', value: (s) => s.heard, from: 340, to: 560, seconds: 4 },
    key: [{ mark: 'streak', color: '#dce9ff', text: 'Some of the sound waves' }],
    views: [
      { name: '3D', from: [-1.1, 0.42, 1.35], fit: [2, 1.15] },
      { name: 'From above', from: [0, 1, 0.001], fit: [5.2, 3.2], flat: true },
    ],
    middle: [0, 0, 0],
    nearest: 1.5,
    farthest: 6.5,
    unseen:
      'An ambulance drives past a person. The note of its siren is high while it comes closer, falls as it passes, and is low while it drives away.',
    simplified: [
      'A real siren jumps between two notes or howls up and down. Here it is one note, so that you hear only the change.',
      'Echoes from the houses are left out, and so is the wind.',
      'The drive is slowed 3.3 times, but the note that you hear is the real one.',
      'Only every tenth wave is drawn, as if a lamp flashed in time with them.',
    ],
    rule: [
      'What counts is how fast the ambulance came toward you when the sound left it.',
      '= *heard* = *sent* / (1 − *v* / *c*)',
      'The same happens with light. Stars that move away look a little redder, and radar measures how fast cars go.',
    ],
    picture: { seconds: 5.5, frame: [0, 0, 0.7] },
    scene: async () => {
      const [{ world }, shape, cars, trees] = await Promise.all([
        import('./world.ts'),
        import('./model.ts').then((m) => m.loadAmbulance()),
        import('./cars.ts').then((m) => m.loadCars()),
        import('@nablara/scene/land').then((m) => m.loadPlants('summer')),
      ]);
      return { default: world(shape, cars, trees) };
    },
  }),
});
