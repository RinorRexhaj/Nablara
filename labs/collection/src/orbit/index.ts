import { lab, part } from '@nablara/lab/define';
import { CITIES_ARE, EARTH_IS, withEarth } from '@nablara/scene/earth/pictures';
import { EARTH_GM, EARTH_RADIUS, OrbitSolver } from '@nablara/sim/orbit';

const KM = 1000;
/** Height of the space station, and of the air that would stop a capsule, m. */
export const STATION = 420 * KM;
export const AIR = 100 * KM;
/** What one push of the engine changes, m/s. */
export const PUSH = 20;
/** The number of the view that goes along with the capsule. */
export const WITH = 1;
const km = (metres: number) => `${Math.round(metres / KM).toLocaleString('en')} km`;
const speed = (going: number[]) => `${(Math.hypot(...going) / KM).toFixed(2)} km/s`;
const height = (at: number[]) => Math.hypot(...at) - EARTH_RADIUS;

export default lab({
  id: 'orbit',
  name: 'Orbit',
  question: 'Why doesn’t the space station fall down?',
  card: ['Fire a cannon from a very high mountain', 'bring a capsule home from the space station'],
  idea: part({
    title: 'Falling, and missing the ground',
    intro: 'Fire the cannon level with the ground, and change how fast the ball leaves.',
    solver: () => new OrbitSolver({ floor: 0, push: 0 }),
    start: { height: 500 * KM, speed: 5 * KM, faster: 0, slower: 0 },
    controls: [
      {
        kind: 'slider',
        key: 'speed',
        label: 'Speed',
        min: 1,
        max: 12,
        step: 0.1,
        ends: ['Slower', 'Faster'],
        unit: 'km per second',
        size: KM,
      },
      {
        kind: 'slider',
        key: 'height',
        label: 'Height of the mountain',
        min: 200,
        max: 2000,
        step: 100,
        ends: ['Lower', 'Higher'],
        unit: 'km',
        size: KM,
      },
    ],
    pace: 600,
    stepTime: 60,
    again: 'Fire',
    ended: (s, _, time) => s.down === 1 || (s.high < 0 && time > 9000) || time > 60_000,
    goals: [
      {
        text: 'Land the ball more than a quarter of the way round',
        praise: 'That far! It fell the whole time, but the round ground curved away under it.',
        reached: (s) => s.down === 1 && s.turned > Math.PI / 2,
        by: [{ speed: 7400 }],
      },
      {
        text: 'Make the ball come back to the cannon',
        praise: 'Once around! It still falls all the time. It just keeps missing the ground.',
        reached: (s) => s.turned > 2 * Math.PI,
        by: [{ speed: 7700 }],
      },
      {
        text: 'Fire it so fast that it never comes back',
        praise: 'Gone for good. Earth still pulls, but the pull gets weaker faster than the ball slows down.',
        reached: (s, _, time) => s.high < 0 && time > 5000,
        by: [{ speed: 11_000 }],
      },
    ],
    whatNow: 'Now go up to a real one.',
    say: (s) => {
      if (s.down)
        return s.turned > Math.PI / 2
          ? 'It came down far around Earth. While it fell, the round ground curved away under it.'
          : 'It fell to the ground, as every thrown ball does. Try a higher speed.';
      if (s.high < 0) return 'It slows down as it climbs, but not enough to ever turn back.';
      if (s.turned > 2 * Math.PI) return 'Round and round. It falls all the time, and never lands.';
      return 'It falls from the moment it leaves the cannon. The arrow shows Earth’s pull.';
    },
    readouts: [
      { label: 'Height', value: (s) => km(Math.max(0, height(s.at))) },
      { label: 'Speed', value: (s) => speed(s.going) },
    ],
    key: [
      { mark: 'going', color: 'going', text: 'Where it’s going' },
      { mark: 'push', color: 'push', text: 'Earth’s pull' },
      { mark: 'path', color: 'plus', text: 'Its path' },
    ],
    views: [
      { name: '3D', from: [1.1, 1.0, 2.6], fit: [2, 1.6] },
      { name: 'From the side', from: [0, 0, 1], fit: [2.6, 2.0], flat: true },
    ],
    middle: [0, -0.15, 0],
    nearest: 1.7,
    farthest: 40,
    fromBelow: true,
    unseen:
      'Fired slowly, the ball drops to the ground nearby. Faster, it lands further round. At about 7.6 km per second it comes all the way round and never lands.',
    simplified: [
      'No mountain is this high. The highest reaches 8.8 km. It stands here so that the ball starts above the air.',
      'There is no air at all. Low down, real air would stop the ball at once.',
      'Earth is a perfect ball and doesn’t turn.',
      'The ball and the cannon are drawn far too big. Earth, the heights and the path are to scale.',
    ],
    rule: [
      'Earth pulls everything toward its middle. Twice as far from the middle, the pull is four times weaker.',
      '= *a* = *GM* / *r*^2^',
      'A ball goes round in a circle when its speed is just right for its distance from the middle. Slower, and it comes down. More than 1.41 times that speed, and it never returns.',
      '= *v* = √(*GM* / *r*)',
    ],
    picture: { seconds: 6, set: { speed: 7600 } },
    scene: () => import('./idea.ts'),
  }),
  world: part({
    title: 'Coming home from the station',
    intro: 'A capsule has just left the space station. Use its engine to change its way around Earth.',
    place: 'The space station',
    solver: () => new OrbitSolver({ floor: AIR, push: PUSH }),
    start: { height: STATION, speed: Math.sqrt(EARTH_GM / (EARTH_RADIUS + STATION)), faster: 0, slower: 0 },
    controls: [
      { kind: 'button', key: 'faster', label: 'Push forward for a moment' },
      { kind: 'button', key: 'slower', label: 'Brake for a moment' },
    ],
    pace: 500,
    stepTime: 50,
    again: 'Undock',
    ended: (s) => s.down === 1,
    goals: [
      {
        text: 'Climb to 800 km without pushing up',
        praise:
          'You pushed forward here, and it climbed on the other side of Earth. That is how every spacecraft climbs.',
        reached: (s) => height(s.at) > 800 * KM,
        by: [{ faster: 6 }],
      },
      {
        text: 'Bring the capsule home, into the air',
        praise:
          'It reached the air, which does the rest of the braking. A real capsule also brakes only a little: about 2%.',
        reached: (s) => s.down === 1,
        by: [{ slower: 6 }],
      },
    ],
    say: (s) => {
      if (s.down)
        return 'It has reached the air, 100 km up. From here the air slows it down, and parachutes do the rest.';
      const changed = s.faster - s.slower;
      if (s.low < AIR) return 'It still goes round, but its way now dips into the air. It is coming home.';
      if (s.faster === 1 && !s.slower)
        return 'One push lifts the other side by about 70 km. Next to Earth, the change is really this small.';
      if (s.slower === 1 && !s.faster)
        return 'One brake lowers the other side by about 70 km. Next to Earth, the change is really this small.';
      if (changed > 0) return 'It goes faster here, so it climbs, and it is slowest at the top of its way.';
      if (changed < 0)
        return 'It goes slower here, so it sinks toward the other side. Not yet deep enough to reach the air.';
      return 'The engine is off. The capsule and the station both fall around Earth, once every 93 minutes.';
    },
    readouts: [
      { label: 'Height', value: (s) => km(height(s.at)) },
      { label: 'Speed', value: (s) => speed(s.going) },
      { label: 'Lowest point', value: (s) => (s.low < 0 ? 'in the ground' : km(s.low)) },
    ],
    key: [
      { mark: 'path', color: 'plus', text: 'The capsule’s path' },
      { mark: 'dash', color: 'ink', text: 'Its path before' },
      { mark: 'line', color: 'soft', text: 'The station’s path' },
      { mark: 'push', color: 'push', text: 'Earth’s pull, engine’s push' },
    ],
    views: [
      { name: '3D', from: [0.15, 0.2, 1], fit: [1.34, 1.4], at: [0, 0.12, 0] },
      // Seen from the capsule: x is where it flies, y is up, and Earth is below.
      { name: 'With the capsule', from: [0.6, 0.45, 1], fit: [0.13, 0.17], nearest: 0.3, above: true },
      { name: 'From the side', from: [0, -0.62, 0.785], fit: [1.3, 1.4], flat: true },
    ],
    nearest: 1.7,
    ball: { at: [0, 0, 0], radius: 1 },
    farthest: 40,
    fromBelow: true,
    unseen:
      'The capsule and the station circle Earth once every 93 minutes. Pushing forward makes it climb on the other side. Braking by about 120 metres per second lets it dip into the air and come home.',
    simplified: [
      'The capsule and the station are drawn far too big, and the station a little to one side. Earth and all paths are to scale.',
      'The engine works in one instant, and its flame shows for longer so that you can see it. A real capsule brakes for several minutes.',
      'What is behind Earth shows faintly, so that you can follow the capsule all the way round.',
      'The thin air up there slows the station a little. It gets a push now and then. That is left out.',
      'The end is where the air begins to matter, at about 100 km.',
      `${EARTH_IS} ${CITIES_ARE}`,
    ],
    rule: [
      'In orbit you can’t steer like a car. A push forward raises the other side of the path, and a brake lowers it.',
      'The station falls toward Earth all the time, and so do the people in it. That is why they float: they and the floor fall together. Earth’s pull up there is still almost 90% of what it is on the ground.',
      '= *a* = *GM* / *r*^2^',
    ],
    picture: { seconds: 1.05, set: { faster: 1 } },
    scene: async () => {
      const [{ world }, station] = await Promise.all([
        withEarth(import('./world.ts')),
        import('./craft.ts').then(({ makeStation }) => makeStation()),
      ]);
      return { default: world(station) };
    },
  }),
});
