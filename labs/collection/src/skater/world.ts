import type { SceneMaker } from '@nablara/lab/kit';
import type { FigureModel } from '@nablara/scene/figure';
import type { LandModel } from '@nablara/scene/land';
import { person } from '@nablara/scene/pieces';
import type { SpinParams, SpinState } from '@nablara/sim/spin';
import { Color, Group, Vector3 } from 'three';
import { lake } from './lake.ts';
import { rink } from './rink.ts';
import { Skater } from './skater.ts';

/** One scene unit is one metre. */
export const world =
  (model: FigureModel | null, land: LandModel | null): SceneMaker<SpinParams, SpinState> =>
  (kit) => {
    kit.daylight({
      sun: [-4, 4.4, 5],
      middle: [0, 0.8, 0],
      reach: 2.6,
      clear: 30,
      gone: 190,
      low: new Color('#bcd9ec'),
      high: new Color('#4686c6'),
      shine: 2.9,
      fill: 1.3,
      above: 0xdbe9f8,
      below: 0xb9cbdb,
    });
    // Without the files from Blender it is a simple rink.
    const { all, mirrored } = land ? { all: lake(land), mirrored: new Group() } : rink();
    mirrored.scale.y = -1;
    kit.add(all, mirrored);
    const turning = [new Group(), new Group()] as const;
    kit.add(turning[0]);
    mirrored.add(turning[1]);
    // Once on the ice, and once more as its mirror image.
    const skaters = model ? turning.map(() => new Skater(model)) : [];
    for (const [i, group] of turning.entries()) {
      const skater = skaters[i];
      if (skater) group.add(skater);
      else group.add(kit.solid({ body: person() }, { edge: null }));
    }
    const hands = [kit.arrow('going', 0.05), kit.arrow('going', 0.05)];
    const at = new Vector3();
    return {
      draw(s) {
        for (const [i, group] of turning.entries()) {
          group.rotation.y = s.turned;
          skaters[i]?.open(s.reach);
        }
        const [skater] = skaters;
        const [sin, cos] = [Math.sin(s.turned), Math.cos(s.turned)];
        for (const [i, side] of (['l', 'r'] as const).entries()) {
          if (skater) skater.hand(side, at);
          else at.set((i ? -1 : 1) * (0.2 + 0.6 * s.reach), 1.35, 0.1);
          const [x, z] = [at.x * cos + at.z * sin, -at.x * sin + at.z * cos];
          hands[i]?.set(x, at.y, z, s.spin * z, 0, -s.spin * x, 0.06, 0.08);
        }
      },
    };
  };
