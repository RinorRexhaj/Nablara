import { Ribbon, token, type View } from '@nablara/scene';
import { EARTH_RADIUS, START_RADIUS } from '@nablara/sim/charged-particle';
import { Vector3 } from 'three';
import { Lights } from '../earth/lights.ts';
import { magnetLine } from '../earth/lines.ts';
import { magnetLines } from '../earth/magnet.ts';
import { realEarth } from '../earth/real.ts';
import { behindEarth } from '../earth/sight.ts';
import { FlightScene, type SceneEvents } from '../flight-scene.ts';
import type { Swarm } from '../swarm.ts';
import { FULL_PUSH, type WorldModel } from './model.ts';

/**
 * One scene unit is one Earth radius. The magnet's north is up. The particle starts on the right, and its arrows need room
 * there.
 */
export const VIEWS: readonly View[] = [
  { name: '3D', from: [4.2, 4.3, 7.5], fit: [3.6, 2.2], aside: 0.4 },
  { name: 'From the side', from: [0, 0, 1], fit: [3.45, 1.75], aside: 0.3, flat: true },
  { name: 'Above the pole', from: [0, 1, 0], fit: [3.45, 3.65], aside: 0.3, flat: true },
];
const GOING_LENGTH = 0.6;
/**
 * Near a pole the push can be more than 40 times as strong as at the start, so an arrow in proportion would leave the
 * picture. Its length grows with the cube root instead, and the page says so.
 */
const PUSH_LENGTH = 0.5;
/** Seconds one turn must take before anyone can follow it. Faster than that, the arrows would only flicker. */
const CAN_FOLLOW = 0.15;
/** How long the paths of the other particles last, in seconds of their flight, and how solid they are. */
const OTHERS = { life: 1.8, opacity: 0.9 };

/** Draws "In the real world": Earth, its magnet's lines, and light wherever a computed particle reaches the air. */
export class WorldScene extends FlightScene<WorldModel> {
  /** The line that this particle starts on. */
  private readonly ownLine = new Ribbon(80, token('--phys-field-world'), 2);
  private readonly othersPaths = new Ribbon(4500, token('--phys-plus-world'), 2, OTHERS);
  private readonly lights = new Lights(60);
  private others: Swarm | null = null;
  private readonly from = new Vector3();
  private readonly to = new Vector3();

  constructor(host: HTMLElement, model: WorldModel, events: SceneEvents) {
    super(host, model, events, {
      ground: 'world',
      unit: EARTH_RADIUS,
      views: VIEWS,
      middle: [0, 0, 0],
      nearest: 3.5,
      farthest: 25,
      fromBelow: true,
      ballRadius: 0.085,
      heads: { going: 0.046, push: 0.062 },
      aim: { radius: 0.62, along: [0, 1, 0], across: [0, 0, 1], ticks: 5000 },
    });
    const field = token('--phys-field-world');
    for (const [i, point] of magnetLine(START_RADIUS, 0).entries()) {
      if (i > 0) this.ownLine.addPiece(this.from, point);
      this.from.copy(point);
    }
    this.scene.add(
      ...realEarth(),
      ...magnetLines(2, field, 0.35),
      ...magnetLines(START_RADIUS, field, 0.6, true),
      this.ownLine,
      this.othersPaths,
      this.lights,
    );
    this.names.addPlace('North', new Vector3(0, 1.32, 0));
    this.names.addPlace('South', new Vector3(0, -1.45, 0));
    this.names.isHidden = (at) => behindEarth(at, this.viewpoint.camera);
    this.begin();
  }

  protected arrowLengths() {
    const { model } = this;
    const tooFast = model.running && model.turnTime < CAN_FOLLOW;
    if (model.getStatus().landed || tooFast) return { going: 0, push: 0 };
    return { going: GOING_LENGTH, push: PUSH_LENGTH * Math.cbrt(Math.hypot(...model.push) / FULL_PUSH) };
  }

  protected pathSpacing(): number {
    return 0.006;
  }

  protected override changed(launched: boolean): void {
    const { model, lights, othersPaths } = this;
    if (launched) {
      lights.empty();
      othersPaths.empty();
    }
    if (model.others === this.others) return;
    this.others = model.others;
    if (!model.others) return;
    lights.addLanding(this.to.fromArray(model.state.position).divideScalar(EARTH_RADIUS), model.watched, true);
    model.others.onMove = ({ from, to }) =>
      othersPaths.addPiece(this.from.fromArray(from), this.to.fromArray(to), this.others?.time ?? 0);
    model.others.onLanding = (at) => lights.addLanding(this.to.fromArray(at), model.watched);
  }

  protected override arrange(at: Vector3): void {
    const { landed } = this.model.getStatus();
    this.ball.visible = !landed;
    this.sign.sprite.visible = !landed && !behindEarth(at, this.viewpoint.camera);
    this.lights.now = this.model.watched;
    this.othersPaths.now = this.others?.time ?? 0; // in seconds of flight, so a path is as long at any speed
  }
}
