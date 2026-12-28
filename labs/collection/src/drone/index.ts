import { lab, part } from '@nablara/lab/define';
import { DRONE, DroneSolver, type DroneState, type FlightPlan, StandSolver } from '@nablara/sim/drone';

const DEGREE = Math.PI / 180;
const degrees = (radians: number) => Math.round(Math.abs(radians) / DEGREE);
/** The roof to fly to: how far ahead, m, and how high. */
export const ROOF = { along: 20, high: 4.5, half: 3 };
/** In the real place the drone is drawn so many times too big. Its propellers touch a wall where they are drawn. */
export const DRAWN = 4;
/** Where the run ends, m: blown away, or past the house. */
export const [LOST, PAST] = [-25, 45];

/** What the drone does, in words. Each says itself what the wind does and what the drone does. */
export function flight(s: DroneState, p: FlightPlan): string {
  if (s.broken) return s.on ? 'It hit the house. Its propellers broke, and it fell.' : 'It hit the house, and falls.';
  if (s.on) {
    const place = s.height > ROOF.high / 2 ? 'roof' : 'ground';
    return `It stands on the ${place}. To take off, it has to push harder than its weight.`;
  }
  // Leaning back it flies by itself, and the wind only helps.
  const itself = p.lean < -0.02 || p.wind < 0.5;
  if (s.along < LOST) return itself ? 'It flew away backward.' : 'The wind carried it away.';
  if (s.along > PAST) return 'It left the house far behind. Start over to try again.';
  const height = s.rise > 0.5 ? 'climbs' : s.rise < -0.5 ? 'sinks' : 'keeps its height';
  if (s.speed > 0.6) return `It flies forward and ${height}.`;
  if (s.speed < -0.6)
    return itself ? `It flies backward and ${height}.` : `The wind carries it back. The drone ${height}.`;
  const fights = p.lean > 0.05 && p.wind > 0.5 ? ' Its lean holds it against the wind.' : '';
  return `It hardly moves over the ground, and ${height}.${fights}`;
}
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
      { mark: 'path', color: 'push', text: 'Twist on the drone' },
    ],
    views: [
      { name: '3D', from: [-1.1, 0.95, 1.5], fit: [3.7, 2.9] },
      { name: 'From above', from: [0, 1, 0.001], fit: [3.4, 3.5], at: [0, 0.1, -0.2], flat: true },
    ],
    middle: [0, 0.1, 0],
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
    scene: async () => {
      const [{ idea }, drone] = await Promise.all([
        import('./idea.ts'),
        import('./model.ts').then(({ loadDrone }) => loadDrone('bench')),
      ]);
      return { default: idea(drone) };
    },
  }),
  world: part({
    title: 'Still, in a strong wind',
    intro: 'The drone’s own computer sets the propellers. You only say how far it leans, and how hard it pushes.',
    place: 'A drone in the wind',
    day: true,
    solver: () =>
      new DroneSolver(ROOF.high + 2.5, {
        from: ROOF.along - ROOF.half,
        to: ROOF.along + ROOF.half,
        high: ROOF.high,
        reach: DRAWN * (DRONE.arm + DRONE.blade),
      }),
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
    ended: (s) => (s.broken > 0.5 && s.on > 0.5) || s.along < LOST || s.along > PAST,
    goals: [
      {
        text: 'Make it stand still in the wind for four seconds',
        praise: 'It hangs there quietly, and leans all the time. That is what holds it against the wind.',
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
    whatNow: 'Now try to land on the roof.',
    say: flight,
    readouts: [
      { label: 'Speed over the ground', value: (s) => `${s.speed.toFixed(1)} m/s`.replace('-0.0', '0.0') },
      { label: 'Height', value: (s) => `${s.height.toFixed(0)} m` },
    ],
    key: [
      { mark: 'push', color: 'push', text: 'Push of the propellers, and its two parts' },
      { mark: 'push', color: 'field', text: 'Push of the wind' },
      { mark: 'line', color: 'field', text: 'Wind' },
      { mark: 'path', color: 'plus', text: 'Its way' },
    ],
    // The drone stands left of the middle, so that one sees where it is going.
    views: [
      { name: '3D', from: [-0.8, 0.3, 1], fit: [0.72, 0.5], aside: 0.22 },
      { name: 'From the side', from: [0, 0.03, 1], fit: [0.88, 0.62], aside: 0.34 },
      { name: 'Close to it', from: [-0.3, 0.12, 1], fit: [0.46, 0.33], at: [0, 0.12, 0] },
    ],
    middle: [0, 0.1, 0],
    nearest: 0.8,
    farthest: 10,
    unseen:
      'A drone hovers in a green valley, and the wind blows it back. When it leans into the wind and pushes a little harder, it stands still. Ahead of it is a house with a flat roof. It can land there, and its propellers break when it hits a wall.',
    simplified: [
      'The wind blows evenly. Real wind comes in gusts, and the drone’s computer answers them hundreds of times a second.',
      'It flies only forward and back here.',
      'The drone is drawn four times too big, so that you can see it lean. It touches the house where you see it touch.',
      'It never breaks when it lands, however fast it comes down.',
      'The lines of wind, the windsock and the trees only show that it blows. For the drone, the wind is as strong behind the house as in front of it.',
    ],
    rule: [
      'When it leans, its push points a little forward. That part works against the wind, and what is left upward has to carry the weight.',
      '= tan(*lean*) = *drag* / *weight*',
      'The push then has to be stronger than the weight. So in the wind the battery runs down faster, even when the drone stands still.',
    ],
    picture: { seconds: 2.5, set: { lean: 14 * DEGREE, power: 1.03 }, frame: [-0.08, -0.06, 0.66] },
    scene: async () => {
      const [{ world }, drone, land] = await Promise.all([
        import('./world.ts'),
        import('./model.ts').then(({ loadDrone }) => loadDrone('day')),
        import('@nablara/scene/land').then(({ loadLand }) => loadLand('valley')),
      ]);
      return { default: world(drone, land) };
    },
  }),
});
