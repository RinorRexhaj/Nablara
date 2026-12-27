import { lab, part } from '@nablara/lab/define';
import { AIR, BALL, BallFlightSolver, CROSS, type FlightState, type Pitch } from '@nablara/sim/ball-flight';

const DEGREE = Math.PI / 180;
const KMH = 1 / 3.6;

/** A free kick from straight in front, m: the goal, five dummies 9.15 m away, which block every straight way in, and one in the goal. */
export const PITCH = {
  goal: 24,
  wall: [-1.1, -0.55, 0, 0.55, 1.1].map((z) => [9.15, z] as const),
  guard: [23.6, 0],
  runUp: 1.1,
} as const satisfies Pitch;

/** How long after a goal one sees it from close by, in seconds of the ball's own time. */
export const MOMENT = 1.35;

const bend = (s: FlightState) => `${Math.abs(s.bent).toFixed(1)} m`;

const fast = (s: FlightState) => Math.hypot(...s.going);
/** The air's push to the side, N. */
const sideways = (s: FlightState) => Math.hypot(...s.side) * BALL.mass * 9.81;
/** Radius of the circle that it flies along, seen from above, m. */
const radius = (s: FlightState) =>
  sideways(s) ? (Math.hypot(s.going[0] ?? 0, s.going[2] ?? 0) ** 2 * BALL.mass) / sideways(s) : Infinity;
const AIR_AND_BALL = {
  air: { word: 'air', sign: 'ρ', value: () => AIR, unit: 'kg/m³' },
  circle: { word: 'circle', sign: 'A', value: () => CROSS, unit: 'm²' },
};

export default lab({
  id: 'freekick',
  name: 'Bending free kick',
  question: 'How does a spinning ball bend round a free kick wall?',
  card: ['Spin a ball through the air', 'score from a free kick'],
  idea: part({
    title: 'Air pushes a spinning ball aside',
    intro: 'A football is kicked straight ahead, along the dashed line. Give it some spin.',
    solver: () => new BallFlightSolver(),
    start: { speed: 95 * KMH, spin: 0, up: 16 * DEGREE, aside: 0, air: 1 },
    controls: [
      {
        kind: 'slider',
        key: 'spin',
        label: 'Spin',
        min: -10,
        max: 10,
        step: 1,
        ends: ['To the right', 'To the left'],
        unit: 'turns a second',
      },
      {
        kind: 'slider',
        key: 'speed',
        label: 'Speed',
        min: 50,
        max: 130,
        step: 5,
        ends: ['Slower', 'Faster'],
        unit: 'km/h',
        size: KMH,
      },
      {
        kind: 'choice',
        key: 'air',
        label: 'Air',
        options: [
          { value: 1, text: 'As it is' },
          { value: 0, text: 'None' },
        ],
      },
    ],
    pace: 0.6,
    again: 'Kick',
    ended: (s) => s.end > 0,
    goals: [
      {
        text: 'Bend the ball more than four metres off its line',
        praise: 'It turns, and drags air round with it. The air leaves to one side and pushes the ball to the other.',
        reached: (s) => Math.abs(s.bent) > 4,
        by: [{ spin: 9 }],
      },
      {
        text: 'Give it spin, and still make it fly straight',
        praise: 'Without air there is nothing to push against, so spin does nothing. It also flies further.',
        reached: (s, p) => p.air === 0 && Math.abs(p.spin) > 2 && s.end > 0,
        by: [{ air: 0, spin: 9 }],
      },
    ],
    say: (s, p) => {
      if (!p.air)
        return p.spin
          ? 'It turns, but there is no air to push it aside. So it flies straight.'
          : 'Without air, only its weight pulls on it.';
      if (!p.spin) return 'It doesn’t turn. The air slows it down, and pushes to neither side.';
      const side = p.spin > 0 ? 'left' : 'right';
      return s.end
        ? `It landed to the ${side} of the line.`
        : `The air pushes it to the ${side} the whole way, so its path is a curve.`;
    },
    readouts: [{ label: 'Off its line', value: bend }],
    formula: {
      line: '{push} = ½ · {air} · {circle} · {grip} · {speed}²',
      terms: {
        push: { word: 'push', sign: 'F', value: sideways, unit: 'N' },
        ...AIR_AND_BALL,
        grip: {
          word: 'spin effect',
          sign: 'C',
          value: (s) => (2 * sideways(s)) / (AIR * CROSS * fast(s) ** 2),
        },
        speed: { word: 'speed', sign: 'v', value: fast, unit: 'm/s', decimals: 1 },
      },
    },
    key: [
      { mark: 'path', color: 'plus', text: 'Its path' },
      { mark: 'push', color: 'push', text: 'Push of the air to the side' },
      { mark: 'going', color: 'going', text: 'Where it’s going' },
    ],
    views: [
      { name: '3D', from: [-1.35, 1.05, 1.3], fit: [2.65, 1.75] },
      { name: 'From above', from: [0.001, 1, 0], fit: [2.9, 1.7], flat: true },
    ],
    middle: [0.1, 0.35, 0],
    unseen:
      'A football flies over a grid. Without spin it stays above a dashed line. With spin its path curves away to one side.',
    simplified: [
      'The ball turns about an upright line only. With topspin or backspin it would dip or float too.',
      'It keeps all its spin until it lands. A real ball loses a little of it.',
      'The ball is drawn five times too big, so that you can see it turn.',
    ],
    rule: [
      'A spinning ball turns the air behind it to one side. If it pushes air one way, the air pushes it the other way.',
      '= *push* = ½ ρ *A* *C* *v*²',
      'ρ is how dense the air is and *A* how big the ball looks from the front. *C* grows with the spin, but less and less.',
    ],
    picture: { seconds: 2, set: { spin: 9 }, frame: [-0.1, -0.05, 0.7] },
    scene: () => import('./idea.ts'),
  }),
  world: part({
    title: 'Over the wall, or round it',
    intro: 'You are 24 metres from the goal. Five training dummies block every straight way into it.',
    place: 'A free kick',
    day: true,
    solver: () => new BallFlightSolver(PITCH),
    start: { speed: 90 * KMH, spin: 0, up: 13 * DEGREE, aside: -5 * DEGREE, air: 1 },
    controls: [
      {
        kind: 'slider',
        key: 'aside',
        label: 'Aim',
        min: -20,
        max: 20,
        step: 1,
        ends: ['Left', 'Right'],
        unit: '° to the right',
        size: DEGREE,
      },
      {
        kind: 'slider',
        key: 'up',
        label: 'Height',
        min: 5,
        max: 30,
        step: 1,
        ends: ['Flat', 'High'],
        unit: '°',
        size: DEGREE,
      },
      {
        kind: 'slider',
        key: 'speed',
        label: 'Speed',
        min: 60,
        max: 130,
        step: 5,
        ends: ['Slower', 'Faster'],
        unit: 'km/h',
        size: KMH,
      },
      {
        kind: 'slider',
        key: 'spin',
        label: 'Spin',
        min: -10,
        max: 10,
        step: 1,
        ends: ['Bends right', 'Bends left'],
        unit: 'turns a second',
      },
    ],
    pace: 0.7,
    // The net gives way within a fifth of a second.
    moment: { is: (s) => s.since >= 0 && s.since < MOMENT, pace: 0.3, skip: 'Skip the close-up' },
    // The first press shows the foot at the ball.
    stepTime: (s) => s.wait || 0.07,
    again: 'Shoot',
    ended: (s) => s.still > 0,
    goals: [
      {
        text: 'Bend the ball round the wall and into the goal',
        praise: 'Goal! It left the wall wide on one side, and the air brought it back.',
        reached: (s) => s.end === 2 && s.passed === 1,
        by: [{ aside: -15 * DEGREE, spin: -9, up: 14 * DEGREE, speed: 100 * KMH }],
      },
      {
        text: 'Lift it over the wall, so that it still drops into the goal',
        praise: 'Goal! Not too fast, or it would have gone over the bar as well.',
        reached: (s) => s.end === 2 && s.passed === 2,
        by: [{ aside: -7 * DEGREE, up: 21 * DEGREE, speed: 80 * KMH }],
      },
    ],
    say: (s) => {
      if (s.wait > 0) return 'Here comes the run-up. It changes with your settings.';
      const [end, touched] = [Math.round(s.end), Math.round(s.touched)];
      if (end === 2) return touched === 1 ? 'It bounces into the goal!' : 'It’s in the goal!';
      if (end === 3) return 'It hit the wall.';
      if (end === 4) return 'It hit the dummy in the goal.';
      if (touched === 4)
        return end ? 'It came back from the frame of the goal, and stayed out.' : 'It hit the frame of the goal!';
      if (end === 5) return 'It missed the goal.';
      if (end === 1) return 'It stopped before the goal.';
      return touched ? 'It bounces. That counts too, if it goes in.' : 'The ball is on its way.';
    },
    readouts: [{ label: 'The air bent it by', value: bend }],
    formula: {
      line: '{bend} = 2 · {mass} / ({air} · {circle} · {grip})',
      terms: {
        bend: { word: 'bend radius', sign: 'r', value: radius, unit: 'm', decimals: 0, endless: 'straight on' },
        mass: { word: 'mass', sign: 'm', value: () => BALL.mass, unit: 'kg' },
        ...AIR_AND_BALL,
        grip: { word: 'spin effect', sign: 'C', value: (s) => (2 * BALL.mass) / (AIR * CROSS * radius(s)) },
      },
    },
    key: [
      { mark: 'path', color: 'plus', text: 'Path of the ball' },
      { mark: 'line', color: 'ink', text: 'Under it on the grass' },
      { mark: 'push', color: 'push', text: 'Push of the air to the side' },
    ],
    views: [
      // Far enough back that the whole run-up is in the picture, whatever the settings.
      { name: '3D', at: [-0.3, 0.04, -0.1], from: [-2.43, 0.4, 0.42], fit: [1, 0.66] },
      { name: 'At the goal', at: [1.8, 0.14, 0], from: [-1, 0.32, -0.75], fit: [0.72, 0.44] },
      { name: 'From above', from: [0.001, 1, 0], fit: [3, 1.7], flat: true },
    ],
    middle: [0.25, 0.06, 0],
    // Not beyond the pitch: the ground of the valley is too coarse for close by.
    farthest: 4.8,
    unseen:
      'A player runs up to a ball that lies 24 metres from a goal, with a wall of five training dummies in the way. One more stands in the goal. Behind the stand are wooded hills. With enough spin the ball curves round the wall and into the goal.',
    simplified: [
      'The dummies only rock when they are hit. In a match the wall would jump, and a keeper would dive.',
      'The ball bounces and rolls as on good grass. How much dummies, posts and boards give back is an estimate, and so is how the dummies rock.',
      'The blue of the sky follows how air really scatters sunlight. Haze and clouds are only drawn.',
      'There is no wind on the ball, and the waves on the lake are only drawn. The net is worked out as strings that hold when they are pulled and never push. How far it gives way is an estimate, and its strings are drawn thicker than real ones.',
      'The run-up and the kick are drawn, not calculated. They change with your settings, and the foot meets the ball where it has to. The ball then gets exactly the speed, direction and spin that you chose.',
      'The ball is drawn half as big again as it is, and turns four times slower in the air, so that you can follow it.',
    ],
    rule: [
      'The spin gives the air’s push its direction, and the push stays at a right angle to the flight. So the path is part of a circle.',
      '= *r* = 2*m* / (ρ *A* *C*)',
      'The speed is not in it: at any speed, the same share of spin gives the same curve. But a slow ball has more time to fall.',
    ],
    picture: {
      seconds: 3.05,
      set: { aside: -15 * DEGREE, spin: -9, up: 14 * DEGREE, speed: 100 * KMH },
      frame: [0.1, -0.02, 0.68],
    },
    scene: async () => {
      const [{ world }, model, dummy, land] = await Promise.all([
        import('./world.ts'),
        import('@nablara/scene/figure').then(({ loadFigure }) => loadFigure()),
        import('@nablara/scene/dummy').then(({ loadDummy }) => loadDummy()),
        import('@nablara/scene/land').then(({ loadLand }) => loadLand('valley')),
      ]);
      return { default: world(model, dummy, land) };
    },
  }),
});
