import { lab, part } from '@nablara/lab/define';
import { gives, KINDS, LAYERS, PencilSolver, StackSolver } from '@nablara/sim/carbon';

const GIGA = 1e9;

export default lab({
  id: 'diamond',
  name: 'Diamond and pencil',
  question: 'Why is diamond hard and pencil lead soft?',
  card: ['Push layers of carbon atoms', 'draw with a pencil'],
  idea: part({
    title: 'The same atoms, held in two ways',
    intro: 'Diamond and the graphite in a pencil are both pure carbon. Push the top layer to the side.',
    solver: () => new StackSolver(),
    start: { kind: 0, push: 0 },
    controls: [
      {
        kind: 'choice',
        key: 'kind',
        label: 'How the atoms are held',
        options: [
          { value: 0, text: 'Graphite' },
          { value: 1, text: 'Diamond' },
        ],
      },
      {
        kind: 'slider',
        key: 'push',
        label: 'Push on the top layer',
        min: 0,
        max: 2,
        step: 0.1,
        ends: ['None', 'Strong'],
        unit: 'GPa',
        size: GIGA,
        live: true,
      },
    ],
    pace: 1e-12,
    timeLabel: 'Slowed a trillion times',
    stepTime: 1e-13,
    again: 'Stack again',
    ended: (s) => (s.moved[LAYERS - 1] ?? 0) > 2.4e-9,
    goals: [
      {
        text: 'Make the layers slide over each other',
        praise: 'Within a layer, each atom has three strong bonds. But from layer to layer there is hardly any hold.',
        reached: (s, p) => p.kind === 0 && (s.moved[LAYERS - 1] ?? 0) > 2 * KINDS[0].step,
        by: [{ push: 1.6 * GIGA }],
      },
      {
        text: 'Push diamond just as hard',
        praise:
          'Nothing moves! Each atom holds on to four others, on all sides. Diamond stands about 170 times as much.',
        reached: (s, p) => p.kind === 1 && p.push >= 1.95 * GIGA && s.time > 3e-12,
        by: [{ kind: 1, push: 2 * GIGA }],
      },
    ],
    say: (s, p) => {
      if (p.kind === 1)
        return p.push > 0
          ? 'The bonds between the layers hold. The top layer moves less than the width of one atom.'
          : 'In diamond each atom has four bonds, and they point to all sides.';
      if ((s.moved[LAYERS - 1] ?? 0) > KINDS[0].step) return 'The layers slide like a pile of playing cards.';
      return p.push > 0
        ? 'The layers lean a little, but they are still caught in the hollows of the ones below.'
        : 'In graphite each atom has three bonds, all in one flat layer. The layers only lie on each other.';
    },
    readouts: [
      { label: 'Bonds of each atom', value: (_, p) => `${(KINDS[p.kind] ?? KINDS[0]).bonds}` },
      {
        label: 'Layers slide at',
        value: (_, p) =>
          `${gives(p.kind) > 1e10 ? Math.round(gives(p.kind) / GIGA) : (gives(p.kind) / GIGA).toFixed(1)} GPa`,
      },
    ],
    key: [
      { mark: 'dot', color: 'ink', text: 'Carbon atoms' },
      { mark: 'line', color: 'shade', text: 'Strong bonds' },
      { mark: 'push', color: 'push', text: 'Push' },
    ],
    views: [
      { name: '3D', from: [0.4, 0.42, 1.4], fit: [2.5, 1.85] },
      { name: 'From the side', from: [0, 0, 1], fit: [2.5, 1.85], flat: true },
    ],
    fromBelow: true,
    unseen:
      'Six layers of carbon atoms. In graphite the atoms form flat nets of hexagons that lie on each other without bonds. A push makes them slide. In diamond every layer is bonded to the next one, and nothing slides.',
    simplified: [
      'Each layer moves as one stiff piece. In real graphite, small patches slide one after the other, and that takes even less push.',
      'The block is only a few atoms wide. A grain of sand has millions of layers.',
      '1 GPa is the pressure of a grown person who stands on the tip of a ballpoint pen.',
    ],
    rule: [
      'A layer sits in the hollows of the one below. To slide, it has to climb out of them.',
      '= *strongest hold* = *stiffness* · *step* / (2π · *distance of the layers*)',
    ],
    picture: { seconds: 3.4, set: { push: 1.4 * GIGA } },
    scene: () => import('./idea.ts'),
  }),
  world: part({
    title: 'A pencil leaves its layers behind',
    intro: 'Pencil lead is graphite mixed with clay. The paper rubs layers off it. Press, and see how dark it gets.',
    place: 'A pencil on paper, very close',
    solver: () => new PencilSolver(),
    start: { graphite: 0.65, press: 1 },
    controls: [
      {
        kind: 'slider',
        key: 'graphite',
        label: 'Graphite in the lead',
        min: 40,
        max: 90,
        step: 5,
        ends: ['Hard pencil', 'Soft pencil'],
        unit: '%',
        size: 0.01,
      },
      {
        kind: 'slider',
        key: 'press',
        label: 'How hard you press',
        min: 0.2,
        max: 2.6,
        step: 0.1,
        ends: ['Lightly', 'Hard'],
        unit: 'N',
      },
    ],
    pace: 1,
    stepTime: 0.1,
    again: 'New sheet',
    ended: (s) => s.share >= 1,
    goals: [
      {
        text: 'Draw a line that swallows more than 80% of the light',
        praise: 'A soft lead gives off its layers easily, and pressed hard, it also reaches the valleys of the paper.',
        reached: (s) => s.share > 0.6 && s.dark > 0.8,
        by: [{ graphite: 0.9, press: 2.6 }],
      },
      {
        text: 'Draw one that is thinner than ten layers of atoms, and still visible',
        praise:
          'You can see something a few atoms thick! Each single layer swallows 2.3% of the light that goes through.',
        reached: (s) => s.share > 0.6 && s.thick < 10 && s.dark > 0.1,
        by: [{ graphite: 0.45, press: 2.6 }],
      },
    ],
    say: (s, p) => {
      if (s.share < 0.05) return 'The tip rubs over the fibres of the paper, and layers of graphite stay on them.';
      if (p.press < 0.8)
        return 'Only the highest fibres touch the lead. The valleys stay white, so the line looks grainy.';
      return p.graphite < 0.55
        ? 'Much clay holds the graphite back. The line is thin and pale, but the tip stays sharp.'
        : 'Layer after layer slides off the lead and stays on the paper.';
    },
    readouts: [
      {
        label: 'Thickness',
        value: (s) => `${s.thick < 10 ? s.thick.toFixed(1) : Math.round(s.thick)} layers of atoms`,
      },
      { label: 'Light that it swallows', value: (s) => `${Math.round(100 * s.dark)}%` },
    ],
    key: [{ mark: 'area', color: '#55595c', text: 'Graphite on the paper' }],
    views: [
      { name: '3D', from: [-0.25, 0.75, 1.2], fit: [2.9, 1.9] },
      { name: 'From above', from: [0, 1, 0.001], fit: [2.9, 1.55], flat: true },
    ],
    middle: [0, 0.35, 0],
    unseen:
      'The tip of a pencil draws a wavy line on paper. Pressed lightly, it only touches the highest fibres and leaves a pale line. A soft lead pressed hard leaves a dark one, about a hundred layers of atoms thick.',
    simplified: [
      'How much a lead gives off is set so that an ordinary pencil leaves about 20 layers. Real pencils differ a lot.',
      'The layers lie flat here. In truth they are small flakes that also lie crosswise.',
    ],
    rule: [
      'Light goes through the graphite, comes back from the white paper, and goes through it once more.',
      '= *light that comes back* = 0.955^layers^',
      'A line of 15 layers of atoms already swallows half of the light.',
    ],
    picture: { seconds: 3.9, set: { graphite: 0.85, press: 1.8 } },
    scene: () => import('./world.ts'),
  }),
});
