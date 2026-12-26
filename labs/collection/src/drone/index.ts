import { lab, part } from '@nablara/lab/define';
import { DroneSolver, StandSolver } from '@nablara/sim/drone';

const DEGREE = Math.PI / 180;
const degrees = (radians: number) => Math.round(Math.abs(radians) / DEGREE);
/** The roof to fly to: how far ahead, m, and how high. */
export const ROOF = { along: 24, high: 7, half: 3 };
const propeller = (key: 'fl' | 'fr' | 'bl' | 'br', label: string) =>
  ({
    kind: 'slider',
    key,
    label,
    min: 2,
    max: 4,
    step: 0.1,
    ends: ['Slower', 'Faster'],
    unit: 'N',
    live: true,
  }) as const;

export default lab({
  id: 'drone',
  name: 'Drone',
  question: 'How does a drone steer with only four propellers?',
  card: ['Set the speed of each propeller', 'hold a drone still in the wind'],
  idea: part({
    title: 'Four propellers, nothing else',
    intro:
      'This drone hangs from a joint. It can tip and turn, but not fly away. Give its propellers different speeds.',
    solver: () => new StandSolver(),
    start: { fl: 3, fr: 3, bl: 3, br: 3 },
    controls: [
      propeller('fl', 'Front left'),
      propeller('fr', 'Front right'),
      propeller('bl', 'Back left'),
      propeller('br', 'Back right'),
    ],
    pace: 1,
    again: 'Start over',
    goals: [
      {
        text: 'Make it lean forward, as if to fly ahead',
        praise: 'More push behind than in front. Leaning like this, all four also push it forward.',
        reached: (s) => s.forward > 8 * DEGREE && Math.abs(s.right) < 4 * DEGREE,
        by: [{ bl: 3.6, br: 3.6 }],
      },
      {
        text: 'Make it turn round without leaning',
        praise: 'Each propeller twists the drone against its own way round. Speed up the two that go the same way.',
        reached: (s) =>
          Math.abs(s.turned) > Math.PI && Math.abs(s.forward) < 3 * DEGREE && Math.abs(s.right) < 3 * DEGREE,
        by: [{ fl: 3.6, br: 3.6, fr: 2.4, bl: 2.4 }],
      },
    ],
    say: (s) => {
      const lean = [
        [s.forward, 'forward', 'back'],
        [s.right, 'to the right', 'to the left'],
      ] as const;
      const words = lean.flatMap(([much, plus, minus]) =>
        Math.abs(much) > 2.5 * DEGREE ? [much > 0 ? plus : minus] : [],
      );
      const turns = Math.abs(s.turning) > 0.08;
      if (!words.length && !turns) return 'All four push equally hard, so it hangs level.';
      const leaning = words.length ? `It leans ${words.join(' and ')}, away from the stronger push` : '';
      if (!turns) return `${leaning}.`;
      return leaning
        ? `${leaning}, and turns round.`
        : 'It stays level and turns round, because one pair twists it more than the other.';
    },
    readouts: [
      { label: 'It leans', value: (s) => `${degrees(Math.hypot(s.forward, s.right))}°` },
      { label: 'It has turned', value: (s) => `${degrees(s.turned)}°` },
    ],
    key: [
      { mark: 'push', color: 'push', text: 'Push of each propeller' },
      { mark: 'going', color: 'going', text: 'Which way it goes round' },
    ],
    views: [
      { name: '3D', from: [-1.1, 0.95, 1.5], fit: [3.1, 2.05] },
      { name: 'From above', from: [0, 1, 0.001], fit: [3.1, 2.6], flat: true },
    ],
    middle: [0, 0.25, 0],
    unseen:
      'A drone hangs from a joint. When its back propellers turn faster, it leans forward. When two propellers on a diagonal turn faster, it stays level and turns round.',
    simplified: [
      'The joint is a little above its weight, so it swings back to level by itself. In the air nothing does that, and its computer has to.',
      'The turning of the propellers is drawn much slowed.',
    ],
    rule: [
      'Two propellers go round one way and two the other way. The air twists the drone against each of them, and when all are equally fast, these twists cancel.',
      '= *twist* = *arm* · (*push behind* − *push in front*)',
      'So four speeds are enough for four things: up, forward, sideways and round.',
    ],
    picture: { seconds: 2.5, set: { bl: 3.6, br: 3.6 } },
    scene: () => import('./idea.ts'),
  }),
  world: part({
    title: 'Still, in a strong wind',
    intro: 'The drone’s own computer sets the propellers. You only say how far it leans, and how hard it pushes.',
    place: 'A drone in the wind',
    solver: () => new DroneSolver(ROOF.high + 3),
    start: { power: 1, lean: 0, wind: 6 },
    controls: [
      {
        kind: 'slider',
        key: 'lean',
        label: 'Lean',
        min: -30,
        max: 30,
        step: 1,
        ends: ['Back', 'Into the wind'],
        unit: '°',
        size: DEGREE,
        live: true,
      },
      {
        kind: 'slider',
        key: 'power',
        label: 'Power',
        min: 80,
        max: 130,
        step: 1,
        ends: ['Sink', 'Climb'],
        unit: '% of its weight',
        size: 0.01,
        live: true,
      },
      {
        kind: 'slider',
        key: 'wind',
        label: 'Wind against it',
        min: 0,
        max: 12,
        step: 1,
        ends: ['Calm', 'Strong'],
        unit: 'm/s',
        live: true,
      },
    ],
    pace: 1,
    again: 'Start over',
    ended: (s) => s.height === 0 || s.along < -14 || s.along > 40,
    goals: [
      {
        text: 'Make it stand still in the wind for four seconds',
        praise:
          'It hangs there quietly, and leans all the time. The lean fights the wind, and the extra power its own weight.',
        reached: (s, p) => p.wind >= 4 && s.still > 4,
        by: [{ lean: 8 * DEGREE, power: 1.01 }, 0.2, { lean: 8 * DEGREE }],
      },
      {
        text: 'Fly it over the roof, against the wind',
        praise: 'Lean more to go forward, and lean less to stop. The drone has no other brake.',
        reached: (s, p) =>
          p.wind >= 4 && Math.abs(s.along - ROOF.along) < ROOF.half && s.height > ROOF.high && Math.abs(s.speed) < 6,
        by: [{ lean: 14 * DEGREE, power: 1.03 }],
      },
    ],
    say: (s, p) => {
      if (s.height === 0) return 'It is on the ground.';
      if (s.along < -14) return 'The wind carried it away.';
      const drift =
        s.speed > 0.6
          ? 'It flies forward'
          : s.speed < -0.6
            ? 'The wind carries it back'
            : 'It neither gets ahead nor falls back';
      const height = s.rise > 0.5 ? 'and climbs' : s.rise < -0.5 ? 'and sinks' : 'and keeps its height';
      return `${drift}, ${height}.${p.lean > 0.05 && s.speed <= 0.6 && s.speed >= -0.6 ? ' Leaning, it pushes against the wind.' : ''}`;
    },
    readouts: [
      { label: 'Speed over the ground', value: (s) => `${s.speed.toFixed(1)} m/s`.replace('-0.0', '0.0') },
      { label: 'Height', value: (s) => `${s.height.toFixed(0)} m` },
    ],
    key: [
      { mark: 'push', color: 'push', text: 'Push of the propellers' },
      { mark: 'line', color: 'field', text: 'Wind' },
      { mark: 'path', color: 'plus', text: 'Its way' },
    ],
    views: [
      { name: '3D', from: [-0.55, 0.35, 1.8], fit: [4.6, 2.35] },
      { name: 'From the side', from: [0, 0, 1], fit: [4.7, 2.4], flat: true },
    ],
    middle: [1.6, 1.75, 0],
    unseen:
      'A drone hovers beside a house, and the wind blows it back. When it leans into the wind and pushes a little harder, it stands still.',
    simplified: [
      'The wind blows evenly. Real wind comes in gusts, and the drone’s computer answers them hundreds of times a second.',
      'It flies only forward and back here.',
      'The drone is drawn about six times too big.',
    ],
    rule: [
      'When it leans, its push points a little forward. That part works against the wind, and what is left upward has to carry the weight.',
      '= tan(*lean*) = *drag* / *weight*',
      'The push then has to be stronger than the weight. So in the wind the battery runs down faster, even when the drone stands still.',
    ],
    picture: { seconds: 2.5, set: { lean: 14 * DEGREE, power: 1.03 }, frame: [-0.05, -0.05, 0.6] },
    scene: () => import('./world.ts'),
  }),
});
