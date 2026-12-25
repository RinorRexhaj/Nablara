import { DropLine, token, type View } from '@nablara/scene';
import { orbitRadius } from '@nablara/sim/charged-particle';
import type { Vector3 } from 'three';
import { FlightScene, type SceneEvents } from '../flight-scene.ts';
import { type IdeaModel, pushStrength, START } from './model.ts';
import { bench, FLOOR, magnet } from './setting.ts';

/** Arrow lengths at the starting speed and at full push. Both arrows are in proportion, so twice as long means twice as much. */
const GOING_LENGTH = 0.3;
const PUSH_LENGTH = 0.22;

/** The lines run along +x, and up is +y. */
export const VIEWS: readonly View[] = [
  { name: '3D', from: [-1.75, 1.05, 2.45], fit: [1.36, 0.95] },
  { name: 'From the side', from: [0, 0, 1], fit: [1.2, 0.72], flat: true },
  { name: 'Along the lines', from: [-1, 0, 0], fit: [0.66, 0.76], flat: true },
];

/** Draws "The idea": a particle in an even field, on a bench. */
export class IdeaScene extends FlightScene<IdeaModel> {
  private readonly dropLine = new DropLine(FLOOR, 0.05, token('--bench-shade'));

  constructor(host: HTMLElement, model: IdeaModel, events: SceneEvents) {
    super(host, model, events, {
      ground: 'bench',
      unit: 1,
      views: VIEWS,
      middle: [0, -0.06, 0],
      ballRadius: 0.04,
      heads: { going: 0.022, push: 0.03 },
      aim: { radius: 0.24, along: [1, 0, 0], across: [0, 0, 1], ticks: 200 },
    });
    this.scene.add(...magnet(), ...bench(), this.dropLine);
    this.begin();
  }

  protected arrowLengths() {
    const { params } = this.model.getStatus();
    return { going: (GOING_LENGTH * params.speed) / START.speed, push: PUSH_LENGTH * pushStrength(params) };
  }

  protected pathSpacing(): number {
    const { params } = this.model.getStatus();
    return params.aim === 0 ? 0.012 : Math.min(0.012, orbitRadius(params, params.field) * 0.13);
  }

  protected override arrange(at: Vector3): void {
    this.dropLine.follow(at);
  }
}
