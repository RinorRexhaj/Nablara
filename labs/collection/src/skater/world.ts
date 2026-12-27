import type { SceneMaker } from '@nablara/lab/kit';
import type { FigureModel } from '@nablara/scene/figure';
import type { LandModel } from '@nablara/scene/land';
import { type Point, person } from '@nablara/scene/pieces';
import type { SpinParams, SpinState } from '@nablara/sim/spin';
import { Color, Group, MeshPhongMaterial, Vector3 } from 'three';
import { clearSky } from '../air.ts';
import { lake } from './lake.ts';
import { rink } from './rink.ts';
import { Skater } from './skater.ts';

/** The blades are too small for real metal, which would need a picture of its own light and start the scene later. */
const steel = () => new MeshPhongMaterial({ color: 0x9aa7b2, specular: 0x8a8f94, shininess: 60 });

/** Low, so that the shade on the snow is long and blue. */
const SUN: Point = [-4.2, 3.7, 4.8];
const HAZE = new Color('#bcd9ec');

/** One scene unit is one metre. */
export const world =
  (model: FigureModel | null, land: LandModel | null): SceneMaker<SpinParams, SpinState> =>
  (kit) => {
    kit.daylight({
      sun: SUN,
      middle: [0, 0.8, 0],
      reach: 2.6,
      clear: 30,
      gone: 190,
      low: HAZE,
      high: clearSky(SUN, HAZE),
      // Low and warm, so that the shade on the snow is blue.
      exposure: 1.05,
      shine: 3.9,
      sunlight: 0xffe9c8,
      fill: 1.75,
      above: 0xbfd8ff,
      below: 0xa9bfd8,
    });
    // Without the files from Blender it is a simple rink.
    const { all, mirrored } = land ? { all: lake(land, () => kit.redraw()), mirrored: new Group() } : rink();
    mirrored.scale.y = -1;
    kit.add(all, mirrored);
    const turning = [new Group(), new Group()] as const;
    kit.add(turning[0]);
    mirrored.add(turning[1]);
    // Once on the ice, and once more as its mirror image.
    const skaters = model ? turning.map(() => new Skater(model, steel())) : [];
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
