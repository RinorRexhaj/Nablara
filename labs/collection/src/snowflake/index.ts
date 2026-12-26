import { lab, part } from '@nablara/lab/define';
import { CELL, CELLS, FlakeSolver, RingSolver } from '@nablara/sim/ice';

export default lab({
  id: 'snowflake',
  name: 'Snowflake',
  question: 'Why do snowflakes have six sides?',
  card: ['Let water molecules join up', 'grow your own snowflake'],
  idea: part({
    title: 'Rings of six',
    intro:
      'In ice, water molecules hold hands in rings of six. New ones come from the air, and loose ones leave again.',
    solver: () => new RingSolver(),
    start: { warm: 0, moist: 0.5 },
    controls: [
      {
        kind: 'slider',
        key: 'warm',
        label: 'How warm it is',
        min: 0,
        max: 100,
        step: 5,
        ends: ['Icy cold', 'Nearly melting'],
        unit: '%',
        size: 0.01,
      },
      {
        kind: 'slider',
        key: 'moist',
        label: 'How much water is in the air',
        min: 0.5,
        max: 3,
        step: 0.5,
        ends: ['Little', 'Much'],
        unit: '',
      },
    ],
    pace: 4,
    timeLabel: 'Slowed very much',
    stepTime: 0.4,
    again: 'Start over',
    ended: (s) => s.now >= 620,
    goals: [
      {
        text: 'Grow 300 molecules with nearly straight edges',
        praise: 'With some warmth, molecules that hold on by one bond soon leave again. Only good places are filled.',
        reached: (s) => s.now >= 300 && s.rough < 1.3,
        by: [{ warm: 0.75, moist: 2 }],
      },
      {
        text: 'Make it so warm that the crystal can’t grow, even in moist air',
        praise: 'Now molecules leave as fast as they come. Between growing and melting lies just the right cold.',
        reached: (s, p) => p.moist >= 2 && s.time > 24 && s.now < 25,
        by: [{ warm: 1, moist: 2 }],
      },
    ],
    say: (s, p) => {
      if (s.now >= 620)
        return s.rough < 1.35
          ? 'A crystal with six straight sides, made from rings of six.'
          : 'A ragged piece of ice. Even here, every ring has six molecules.';
      if (p.warm > 0.88) return 'Molecules come, but the warmth shakes them loose again.';
      if (p.warm < 0.45) return 'In great cold, each molecule stays where it lands. The edge gets ragged.';
      return 'Molecules with one bond soon shake loose. Those with two or three stay.';
    },
    readouts: [
      { label: 'Molecules', value: (s) => `${Math.round(s.now)}` },
      {
        label: 'Edge',
        value: (s) =>
          s.now < 40 ? 'too small to tell' : s.rough < 1.3 ? 'nearly straight' : s.rough < 1.5 ? 'uneven' : 'ragged',
      },
    ],
    key: [
      { mark: 'dot', color: 'field', text: 'Water molecules' },
      { mark: 'dot', color: 'push', text: 'Just arrived' },
      { mark: 'line', color: 'shade', text: 'Bonds' },
    ],
    views: [
      { name: '3D', from: [0.15, 1.1, 1.1], fit: [2.75, 2] },
      { name: 'From above', from: [0, 1, 0.001], fit: [2.75, 2.1], flat: true },
    ],
    unseen:
      'Water molecules join up to a flat net of hexagons. In great cold the net gets a ragged edge. When it is a little warmer, loose molecules leave again, and the net grows into a hexagon with straight sides.',
    simplified: [
      'Only one flat layer is shown. In real ice such layers lie on top of each other.',
      'Each ball is one whole water molecule: one oxygen atom with two hydrogen atoms.',
      'Real molecules come and go millions of times a second.',
    ],
    rule: [
      'A molecule of water can hold on to others only at certain angles. These fit into rings of six, so ice has six equal directions.',
      '= *chance to leave* ~ *e*^−bonds · energy / warmth^',
    ],
    picture: { seconds: 12, set: { warm: 0.75, moist: 2 } },
    scene: () => import('./idea.ts'),
  }),
  world: part({
    title: 'Falling through a cloud',
    intro:
      'A flake grows while it falls. All its sides meet the same weather. Change the weather, and watch the shape.',
    place: 'A snowflake in a cloud',
    solver: () => new FlakeSolver(),
    start: { cold: -11, moist: 0.4 },
    controls: [
      {
        kind: 'slider',
        key: 'cold',
        label: 'Temperature of the cloud',
        min: -20,
        max: -10,
        step: 0.5,
        ends: ['Colder', 'Warmer'],
        unit: '°C',
        live: true,
      },
      {
        kind: 'slider',
        key: 'moist',
        label: 'How much water is in the air',
        min: 20,
        max: 60,
        step: 5,
        ends: ['Dry', 'Moist'],
        unit: '%',
        size: 0.01,
        live: true,
      },
    ],
    pace: 120,
    stepTime: 60,
    again: 'New flake',
    ended: (s) => s.tip >= CELLS - 4,
    goals: [
      {
        text: 'Grow a star with thin arms',
        praise:
          'Near −15 °C a tip that sticks out catches more water, and shoots ahead. All six arms meet the same weather.',
        reached: (s) => s.tip > 45 && s.full < 0.34,
        by: [{ cold: -15, moist: 0.5 }],
      },
      {
        text: 'Grow a flat plate with six straight sides, two millimetres wide',
        praise: 'Here water freezes slowly on flat sides. Every gap has time to fill, so the hexagon stays whole.',
        reached: (s) => 2 * s.tip * CELL > 2e-3 && s.full > 0.93,
        by: [{ cold: -10, moist: 0.6 }],
      },
    ],
    say: (s, p) => {
      const off = Math.abs(p.cold + 15);
      if (s.tip >= CELLS - 4)
        return s.full > 0.9
          ? 'A whole plate: it grew slowly and evenly.'
          : s.full < 0.34
            ? 'A star. No other flake has fallen through exactly the same weather.'
            : 'A flake with a story: each change of the weather is written into it.';
      if (off < 1.6) return 'Tips stick out into fresh, moist air and grow fast. Side arms sprout from them.';
      return off < 3
        ? 'The corners grow a little faster than the sides, and spread out like fans.'
        : 'Water freezes slowly here, so the sides stay straight.';
    },
    readouts: [
      { label: 'Width', value: (s) => `${(2 * s.tip * CELL * 1000).toFixed(1)} mm` },
      { label: 'Has been falling for', value: (s) => `${Math.floor(s.time / 60)} min` },
    ],
    key: [
      { mark: 'area', color: 'ink', text: 'Ice' },
      { mark: 'dot', color: 'field', text: 'Water in the air' },
    ],
    views: [
      { name: '3D', from: [0.2, 1.05, 1], fit: [2.5, 2] },
      { name: 'From above', from: [0, 1, 0.001], fit: [2.7, 2.15], flat: true },
    ],
    fromBelow: true,
    unseen:
      'A snowflake grows while it falls through a cloud. Near minus 15 degrees it becomes a star with six arms. In warmer or colder air it becomes a flat plate with six sides.',
    simplified: [
      'The flake is flat here, and all six arms are exactly equal. Real flakes have small faults, and many break.',
      'Between −3 and −10 °C, real crystals grow into needles and columns. That range is left out.',
      'How easily water freezes on is set so that the shapes fit those found in laboratories.',
    ],
    rule: [
      'Water has to drift to the ice through the air. Whatever sticks out gets more of it, and so sticks out even more.',
      '= *water that arrives* ~ *slope of the moisture in the air*',
      'The six sides come from the molecules. The pattern comes from the weather.',
    ],
    picture: { seconds: 14, set: { cold: -14, moist: 0.45 } },
    scene: () => import('./world.ts'),
  }),
});
