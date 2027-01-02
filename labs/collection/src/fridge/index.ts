import { lab, part } from '@nablara/lab/define';
import { FREEZING, FridgeSolver, ROOM, SqueezeSolver } from '@nablara/sim/heat-engines';

const celsius = (kelvin: number) => `${Math.round(kelvin - FREEZING)} °C`.replace('-', '−').replace('−0 ', '0 ');

/** The parts of the kitchen's file. What hangs on a wall goes when that wall does. */
const PARTS = ['still', 'near', 'far', 'side', 'pump', 'clear', 'door'] as const;

export default lab({
  id: 'fridge',
  name: 'Fridge',
  question: 'How does a fridge make cold?',
  card: ['Squeeze a gas and let it cool', 'open the door of a fridge'],
  idea: part({
    title: 'Squeeze, wait, let go',
    intro: 'A litre of air under a piston. Nothing here is cold: only the piston can change the air inside.',
    solver: () => new SqueezeSolver(),
    start: { room: 1, open: 1 },
    controls: [
      {
        kind: 'slider',
        key: 'room',
        label: 'Room for the air',
        min: 20,
        max: 100,
        step: 5,
        ends: ['Squeezed', 'All of it'],
        unit: '%',
        size: 0.01,
        live: true,
      },
      {
        kind: 'choice',
        key: 'open',
        label: 'The walls',
        options: [
          { value: 1, text: 'Let heat through' },
          { value: 0, text: 'Keep heat in' },
        ],
        live: true,
      },
    ],
    pace: 1,
    stepTime: 0.2,
    again: 'Start over',
    goals: [
      {
        text: 'Make the air hotter than 200 °C, without a fire',
        praise: 'Your push on the piston went into the air as heat. A bicycle pump gets warm in the same way.',
        reached: (s) => s.warm > FREEZING + 200,
        by: [{ open: 0, room: 0.2 }],
      },
      {
        text: 'Make the air colder than −30 °C',
        praise:
          'You squeezed it, let its heat out through the walls, and then let it spread out again. A fridge does the same.',
        reached: (s) => s.warm < FREEZING - 30,
        by: [{ room: 0.4 }, 7, { open: 0 }, 0.3, { room: 1 }],
      },
    ],
    say: (s, p) => {
      if (Math.abs(p.room - s.room) > 0.01)
        return p.room < s.room
          ? 'The piston pushes, and the air gets warm.'
          : 'The air pushes the piston back. That takes heat from the air, so it cools.';
      if (p.open && s.warm > ROOM + 3) return 'Heat goes out through the walls, into the room.';
      if (p.open && s.warm < ROOM - 3) return 'The air is colder than the room, so heat comes in through the walls.';
      if (s.warm > ROOM + 3) return 'The air stays hot, because its heat can’t get out.';
      if (s.warm < ROOM - 3) return 'The air is colder than the room now, and stays so.';
      return 'The air is as warm as the room.';
    },
    readouts: [
      { label: 'Air under the piston', value: (s) => celsius(s.warm) },
      { label: 'Pressure', value: (s) => `${s.pressure.toFixed(1)} times the air outside` },
    ],
    key: [
      { mark: 'dot', color: 'hot', text: 'Hotter than the room' },
      { mark: 'dot', color: 'field', text: 'Colder than the room' },
      { mark: 'push', color: 'push', text: 'Push on the piston' },
    ],
    views: [
      { name: '3D', from: [0.55, 0.42, 1.7], fit: [2.2, 1.72] },
      { name: 'From the side', from: [0, 0, 1], fit: [2.2, 1.65], flat: true },
    ],
    middle: [0, 1.25, 0],
    unseen:
      'Air under a piston. Squeezed, it gets hot. When it has given that heat to the room and is let go, it becomes much colder than the room.',
    simplified: [
      'The walls either let heat through or keep all of it in. No real wall does either perfectly.',
      'A real fridge doesn’t use air. It uses a liquid that boils at low pressure, because that can carry far more heat.',
    ],
    rule: [
      'Squeezing puts work into the air, and spreading out takes it back. If no heat passes the walls, the temperature follows the room it has.',
      '= *T* · *V* ^0.4^ = always the same',
      '*T* is counted from −273 °C. The trick is the wait in between: heat leaves only while the air is hotter than the room.',
    ],
    picture: { seconds: 0.9, set: { room: 0.35, open: 0 } },
    scene: () => import('./idea.ts'),
  }),
  world: part({
    title: 'It carries heat out of the back',
    intro: 'A pump drives a cooling liquid round and round: cold through the inside, and hot through the pipes behind.',
    place: 'A fridge in a kitchen',
    day: true,
    solver: () => new FridgeSolver(),
    start: { on: 0, door: 0 },
    controls: [
      {
        kind: 'choice',
        key: 'on',
        label: 'The fridge is',
        options: [
          { value: 0, text: 'Off' },
          { value: 1, text: 'On' },
        ],
        live: true,
      },
      {
        kind: 'choice',
        key: 'door',
        label: 'Its door is',
        options: [
          { value: 0, text: 'Closed' },
          { value: 1, text: 'Open' },
        ],
        live: true,
      },
    ],
    pace: 240,
    stepTime: 60,
    again: 'Start over',
    goals: [
      {
        text: 'Cool the inside down to 5 °C',
        praise: 'No cold was made. The pump took heat from inside and set it free behind the fridge.',
        reached: (s) => s.inside < FREEZING + 5,
        by: [{ on: 1 }],
      },
      {
        text: 'Try to cool the kitchen: leave the door open until it is 2 °C warmer or colder',
        praise: 'It got warmer! The heat only goes round in a circle, and the pump adds its own on top.',
        reached: (s, p) => p.door === 1 && p.on === 1 && Math.abs(s.kitchen - ROOM) > 2,
        by: [{ on: 1, door: 1 }],
      },
    ],
    say: (s, p) => {
      if (!p.on)
        return s.inside > ROOM - 1.5
          ? 'Without the pump, it’s as warm inside as in the kitchen.'
          : 'The pump is off. Slowly, the warmth of the kitchen comes back in.';
      if (p.door) return 'Cold air falls out, and the pump never rests. All its heat ends in the kitchen.';
      return s.running
        ? 'The pump runs. The pipes inside are cold, and the pipes behind are hot.'
        : 'It is cold enough inside, so the pump rests for a while.';
    },
    readouts: [
      { label: 'Inside', value: (s) => celsius(s.inside) },
      { label: 'Kitchen', value: (s) => `${(s.kitchen - FREEZING).toFixed(1)} °C` },
      { label: 'Heat carried out', value: (s) => `${Math.round(s.carried / 10) * 10} W` },
    ],
    key: [
      { mark: 'line', color: 'field', text: 'Cold pipes' },
      { mark: 'line', color: 'hot', text: 'Hot pipes' },
      { mark: 'dot', color: 'ink', text: 'The liquid goes round' },
      { mark: 'dot', color: 'field', text: 'Cold air' },
    ],
    views: [
      { name: '3D', from: [0.16, 0.2, 1.8], fit: [3.1, 2.55] },
      { name: 'From the side', from: [0, 0.08, 1], fit: [3.1, 2.25], flat: true },
    ],
    middle: [-0.7, 2.02, 0],
    unseen:
      'A kitchen by day, with a fridge that is cut open. Shelves, food and a lamp are inside, and a pump stands below. A liquid goes round in pipes. Inside the fridge the pipes are cold and take up heat, and behind it they are hot and give the heat to the kitchen.',
    simplified: [
      'The blue dots in front of the open door are only drawn. Real cold air can’t be seen, and how it spreads isn’t worked out.',
      'The sums are for a small, shut kitchen with no other heat in it. In an open flat like this one the warming would hardly be felt.',
      'The pump takes 90 watts. New fridges manage with a small one that runs more of the time.',
      'The inside is one temperature here. In a real fridge the bottom is coldest.',
      'The pipes are thicker than real ones, and many fridges hide them in their walls. The black beads show how the liquid goes round.',
    ],
    rule: [
      'Heat goes by itself only from hot to cold. To carry it the other way, a pump has to work, and that work turns into heat as well.',
      '= *heat behind* = *heat from inside* + *work of the pump*',
      'So more heat always comes out behind than was taken from inside.',
    ],
    picture: { seconds: 2, set: { on: 1 } },
    scene: async () => {
      const [{ world }, home] = await Promise.all([
        import('./world.ts'),
        import('../shared/home.ts').then(({ loadHome }) => loadHome('kitchen', PARTS)),
      ]);
      return { default: world(home) };
    },
  }),
});
