import { lab, part } from '@nablara/lab/define';
import { RUNWAY, TakeoffSolver, WingSolver } from '@nablara/sim/wing';

const DEGREE = Math.PI / 180;
const G = 9.81;

export default lab({
  id: 'wing',
  name: 'Wing',
  question: 'How can a wing hold up a jumbo jet?',
  card: ['Tilt a wing in a stream of smoke', 'take off in a jumbo jet'],
  idea: part({
    title: 'Air goes down, the wing goes up',
    intro: 'A wing stands in a wind tunnel, with rows of smoke in the wind. Tilt it, or bend it.',
    solver: () => new WingSolver(),
    start: { angle: 6 * DEGREE, curve: 0.04, speed: 20 },
    controls: [
      {
        kind: 'slider',
        key: 'angle',
        label: 'Nose of the wing',
        min: -8,
        max: 14,
        step: 1,
        ends: ['Down', 'Up'],
        unit: '°',
        size: DEGREE,
        live: true,
      },
      {
        kind: 'slider',
        key: 'curve',
        label: 'How much it is curved',
        min: 0,
        max: 10,
        step: 1,
        ends: ['Not at all', 'A lot'],
        unit: '%',
        size: 0.01,
        live: true,
      },
      {
        kind: 'slider',
        key: 'speed',
        label: 'Wind',
        min: 10,
        max: 40,
        step: 5,
        ends: ['Weak', 'Strong'],
        unit: 'm/s',
        live: true,
      },
    ],
    pace: 0.03,
    stepTime: 0.003,
    again: 'Start over',
    goals: [
      {
        text: 'Make a wing that lifts although its nose stands level',
        praise:
          'Its curve turns the air downward even now. The air leaves lower than it came, and the wing gets the push.',
        reached: (s, p) => Math.abs(p.angle) < 0.1 * DEGREE && s.lift > 60,
        by: [{ angle: 0, curve: 0.08 }],
      },
      {
        text: 'Make the wing push down',
        praise: 'Racing cars carry wings like this. They press the car to the road, so it can go round bends faster.',
        reached: (s) => s.lift < -100,
        by: [{ angle: -8 * DEGREE, curve: 0 }],
      },
    ],
    say: (s) => {
      if (Math.abs(s.lift) < 20) return 'The air leaves as it came. Nothing turned it, so nothing pushes the wing.';
      if (s.lift < 0) return 'The wing turns the air upward, and so the air pushes the wing down.';
      return 'The air over the wing is faster and gets ahead. Behind the wing it goes down, so the wing is pushed up.';
    },
    readouts: [
      {
        label: 'Push on 1 m² of wing',
        value: (s) => `${(s.lift / G).toFixed(0)} kg ${s.lift < 0 ? 'down' : 'up'}`.replace('-', ''),
      },
    ],
    key: [
      { mark: 'dot', color: 'field', text: 'Air that goes over' },
      { mark: 'dot', color: 'soft', text: 'Air that goes under' },
      { mark: 'line', color: 'push', text: 'Pull and push on its skin' },
      { mark: 'push', color: 'push', text: 'All of it together' },
    ],
    views: [
      { name: '3D', from: [-0.55, 0.32, 1.7], fit: [2.9, 1.65] },
      { name: 'From the side', from: [0, 0, 1], fit: [2.9, 1.65], flat: true },
    ],
    fromBelow: true,
    unseen:
      'Rows of smoke flow round a wing. Above it the air is faster and arrives first, and behind it all air goes slightly down. The wing is pushed up.',
    simplified: [
      'The air here never rubs and never tears away from the wing. Above about 15 degrees real air does, and most of the lift is lost.',
      'The wing goes on for ever to both sides. At the tips of a real wing the air slips round the end, and that costs some lift.',
    ],
    rule: [
      'The wing pushes air down, and the air pushes the wing up just as hard. Faster air also presses less, so the wing is pulled up more than it is pushed.',
      '= *lift* = ½ ρ *v*² *A* *C*',
      'Twice the speed gives four times the lift. For small angles, *C* grows evenly with the angle.',
    ],
    picture: { seconds: 2, set: { angle: 9 * DEGREE }, frame: [0, 0, 0.7] },
    scene: () => import('./idea.ts'),
  }),
  world: part({
    title: 'Three hundred tonnes, one runway',
    intro: 'The engines run at full power. Raise the nose, and get the jet into the air before the runway ends.',
    place: 'A jumbo jet takes off',
    solver: () => new TakeoffSolver(),
    start: { nose: 0, mass: 340e3 },
    controls: [
      {
        kind: 'slider',
        key: 'nose',
        label: 'Raise the nose',
        min: 0,
        max: 14,
        step: 1,
        ends: ['Level', 'High'],
        unit: '°',
        size: DEGREE,
        live: true,
      },
      {
        kind: 'slider',
        key: 'mass',
        label: 'Mass at the start',
        min: 200,
        max: 400,
        step: 10,
        ends: ['Almost empty', 'Full'],
        unit: 't',
        size: 1000,
      },
    ],
    pace: 5,
    again: 'Take off',
    ended: (s) => (s.along > RUNWAY + 150 && !s.left) || s.height > 260 || s.along > 9000,
    goals: [
      {
        text: 'Get the jet off the ground before the runway ends',
        praise: 'It leans on the air it throws down: tonnes of it, every second.',
        reached: (s) => s.left > 0 && s.left < RUNWAY && s.height > 15,
        by: [{ nose: 10 * DEGREE }],
      },
      {
        text: 'Leave the ground at less than 250 km/h',
        praise: 'A lighter jet needs less lift, so it can fly more slowly. It also needs less runway.',
        reached: (s) => s.left > 0 && s.leftAt < 250 / 3.6 && s.height > 15,
        by: [{ mass: 220e3, nose: 12 * DEGREE }],
      },
    ],
    say: (s, p) => {
      if (s.left)
        return s.climb > 1
          ? 'It flies. The wings carry all of its weight now.'
          : 'It is in the air, but it hardly climbs.';
      if (s.along > RUNWAY) return 'The runway is over, and it never got off the ground. Raise the nose sooner.';
      if (s.speed < 55) return 'It rolls faster and faster. The lift grows with the square of the speed.';
      if (p.nose < 2 * DEGREE) return 'It is fast now. Raise the nose, and the wings throw more air down.';
      return 'The nose comes up, and the wheels carry less and less.';
    },
    readouts: [
      { label: 'Speed', value: (s) => `${Math.round(s.speed * 3.6)} km/h` },
      { label: 'The wings carry', value: (s) => `${Math.round(s.lift / G / 1000)} t` },
      { label: 'Runway left', value: (s) => `${Math.max(0, Math.round((RUNWAY - s.along) / 50) * 50)} m` },
    ],
    key: [{ mark: 'push', color: 'push', text: 'Lift and weight' }],
    views: [
      { name: '3D', from: [1.25, 0.42, 1.6], fit: [3.7, 2.05] },
      { name: 'From the side', from: [0, 0, 1], fit: [3.7, 2.05], flat: true },
    ],
    middle: [0, 0.35, 0],
    unseen:
      'A jumbo jet speeds along a runway. When its nose is raised, its wings carry more than its weight, and it takes off.',
    simplified: [
      'It has the size and engines of a large four-engined jet: a wing of 525 m², and a push of 105 tonnes.',
      'Its flaps stay out, and it never tips over. Pilots also have to look after wind, heat and an engine that may fail.',
      'The arrows show the lift of the wings and the weight. The engines push it up a little too.',
    ],
    rule: [
      'It leaves the ground at the speed where the lift equals the weight.',
      '= *v* = √(2 *m g* / (ρ *A* *C*))',
      'Twice the mass needs 1.4 times the speed. A higher nose makes *C* larger, up to the angle where the air tears away.',
    ],
    picture: { seconds: 9.6, set: { nose: 11 * DEGREE, mass: 260e3 } },
    scene: () => import('./world.ts'),
  }),
});
