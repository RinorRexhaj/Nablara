import type { ViewAxes } from '@nablara/controls';
import {
  Arrow,
  ArrowNames,
  disposeOf,
  Ribbon,
  Stage,
  segments,
  signs,
  token,
  Viewpoint,
  type ViewpointOptions,
} from '@nablara/scene';
import { middleOfTurn, type ParticleState } from '@nablara/sim/charged-particle';
import { BufferGeometry, type Color, Mesh, MeshBasicMaterial, Scene, SphereGeometry, Vector3 } from 'three';
import type { PartModel } from './part-model.ts';
import { turnReach } from './turn-reach.ts';

type Triple = readonly [number, number, number];

/** How one part of the lab looks. Lengths are in scene units. */
export interface Look extends ViewpointOptions {
  ground: 'bench' | 'world';
  /** Metres in one scene unit. */
  unit: number;
  ballRadius: number;
  /** How wide the heads of the two arrows are, from the middle to the edge. */
  heads: { going: number; push: number };
  /** The quarter circle that shows the chosen aim where the particle starts. */
  aim: { radius: number; along: Triple; across: Triple; ticks: number };
}

export interface SceneEvents {
  /** The viewer now looks from somewhere else. `view` is an index in the views, or BY_HAND. */
  onView(view: number, axes: ViewAxes): void;
  /** The path of the launch before this one is now drawn as a thin line, in the colour of its own charge. */
  onPathBefore(sign: 1 | -1): void;
  onLost(): void;
}

/** The ball is a mark, not a real size, so on small screens it grows until its sign can be read. */
const BALL_PIXELS = 9;
/** The buttons for the views stand this high at the bottom of the picture, px. */
const VIEW_BUTTONS = 52;
/** A path shorter than this isn't worth keeping to compare with, for example while a slider is being dragged. */
const WORTH_KEEPING = 20;
/** How far the path before fades into the ground. More than this and it drops below 3 to 1 contrast. */
const FADE = 0.15;

/**
 * What the scenes of both parts share: one particle with its sign, its two arrows, its path and the path before. It reads
 * the model's two latest states and never moves the physics itself.
 */
export abstract class FlightScene<M extends PartModel = PartModel> {
  protected readonly model: M;
  protected readonly scene = new Scene();
  protected readonly stage: Stage;
  protected readonly viewpoint: Viewpoint;
  protected readonly names: ArrowNames;
  protected readonly ball: Mesh<SphereGeometry, MeshBasicMaterial>;
  protected readonly sign: ReturnType<typeof signs>;
  private readonly look: Look;
  private readonly events: SceneEvents;
  private readonly ground: Color;
  private readonly signColor: Record<1 | -1, Color>;
  private readonly going: Arrow;
  private readonly push: Arrow;
  private readonly path: Ribbon;
  private readonly pathBefore: Ribbon;
  private readonly aim: ReturnType<typeof segments>;
  private unsubscribe = () => {};
  private launches = 0;
  private pathSign: 1 | -1 = 1;
  /** The path keeps points this far apart. */
  private spacing = 0;
  private readonly lastPoint = new Vector3();
  private readonly at = new Vector3();
  private readonly velocity = new Vector3();
  private readonly pushing = new Vector3();
  private readonly middle = new Vector3();

  constructor(host: HTMLElement, model: M, events: SceneEvents, look: Look) {
    this.model = model;
    this.events = events;
    this.look = look;
    const color = (name: string) => token(`--phys-${name}-${look.ground}`);
    this.ground = token(`--${look.ground}`);
    this.signColor = { 1: color('plus'), [-1]: color('minus') };
    this.stage = new Stage(host, {
      frame: (seconds) => this.draw(seconds),
      resize: (width, height) => {
        this.viewpoint.resize(width, height);
        this.scene.traverse((object) => {
          if (object instanceof Ribbon) object.resize(width, height);
        });
        this.sizeMarks();
      },
      lost: () => events.onLost(),
    });
    const tell = () => events.onView(this.viewpoint.current, this.viewpoint.axes());
    this.viewpoint = new Viewpoint(this.stage.canvas, look, this.stage.invalidate, tell);

    this.going = new Arrow(color('going'), look.heads.going);
    this.push = new Arrow(color('push'), look.heads.push);
    this.names = new ArrowNames(host);
    this.names.bottomMargin = VIEW_BUTTONS;
    this.names.add('Going', 'going', this.going);
    this.names.add('Push', 'push', this.push);
    this.ball = new Mesh(new SphereGeometry(look.ballRadius, 32, 20), new MeshBasicMaterial());
    this.sign = signs(this.ground);
    this.sign.sprite.renderOrder = 1;
    this.path = new Ribbon(8000, this.signColor[1].clone(), 3.5);
    this.pathBefore = new Ribbon(8000, this.signColor[1].clone(), 1.5);
    this.aim = segments([], token(`--${look.ground}-soft`));
    this.scene.add(this.pathBefore, this.path, this.aim, this.ball, this.sign.sprite, this.going, this.push);
  }

  show(view: number): void {
    this.viewpoint.show(view);
    this.sizeMarks();
    this.events.onView(view, this.viewpoint.axes());
  }

  dispose(): void {
    this.unsubscribe();
    this.model.runner.onStep = null;
    this.viewpoint.dispose();
    this.names.dispose();
    disposeOf(this.scene);
    this.stage.dispose();
  }

  /** Call this last, when everything is in the scene. */
  protected begin(): void {
    // The path is drawn while it is flown. A flight that began before this scene did would have half a path.
    if (this.model.runner.tick > 0) this.model.startOver();
    this.model.runner.onStep = this.trace;
    this.unsubscribe = this.model.subscribe(this.follow);
    this.show(0);
    this.follow();
  }

  /** How long to draw the two arrows now. A length of 0 hides one. */
  protected abstract arrowLengths(): { going: number; push: number };
  /** How far apart the points of a path are. Close enough that a turn looks round. */
  protected abstract pathSpacing(): number;
  /** Something changed in kind: a launch, a pause, a step or the end. */
  protected changed(_launched: boolean): void {}
  /** Everything of its own that a part moves, once the particle has its place for this frame. */
  protected arrange(_at: Vector3, _seconds: number): void {}
  /** Whether anything moves. */
  protected get playing(): boolean {
    return this.model.running;
  }

  private sizeMarks(): void {
    const { ballRadius } = this.look;
    const scale = Math.max(1, BALL_PIXELS / (ballRadius * this.viewpoint.pixelsPerUnit));
    this.ball.scale.setScalar(scale);
    this.sign.sprite.scale.setScalar(ballRadius * 1.5 * scale);
    this.going.thickness = this.push.thickness = scale;
  }

  private readonly follow = (): void => {
    const { launches } = this.model.getStatus();
    const launched = launches !== this.launches;
    if (launched) this.startPath(launches);
    this.changed(launched);
    this.stage.playing = this.playing;
  };

  private startPath(launches: number): void {
    const { params } = this.model.getStatus();
    if (this.path.pieces > WORTH_KEEPING) {
      this.pathBefore.copyPath(this.path);
      this.pathBefore.setColor(this.signColor[this.pathSign].clone().lerp(this.ground, FADE));
      this.events.onPathBefore(this.pathSign);
    }
    this.launches = launches;
    this.pathSign = params.sign;
    this.path.empty();
    this.path.setColor(this.signColor[params.sign]);
    this.ball.material.color.copy(this.signColor[params.sign]);
    this.sign.show(params.sign);
    this.spacing = this.pathSpacing();
    this.lastPoint.fromArray(this.model.state.position).divideScalar(this.look.unit);
    this.drawAim(params.aim);
  }

  /** Runs after every step of the physics, so the drawn path is the same on fast and slow devices. */
  private readonly trace = ({ position, status }: ParticleState): void => {
    this.at.fromArray(position).divideScalar(this.look.unit);
    if (this.at.distanceTo(this.lastPoint) < this.spacing && status === 'flying') return;
    this.path.addPiece(this.lastPoint, this.at);
    this.lastPoint.copy(this.at);
  };

  /** A quarter circle where the particle starts, from "along the lines" to "across them", with the chosen aim on it. */
  private drawAim(degrees: number): void {
    const { radius, along, across } = this.look.aim;
    const at = (angle: number, r = radius) =>
      this.lastPoint
        .clone()
        .addScaledVector(new Vector3(...along), Math.cos(angle) * r)
        .addScaledVector(new Vector3(...across), Math.sin(angle) * r);
    const ends = [this.lastPoint.clone(), at(0), this.lastPoint.clone(), at((degrees * Math.PI) / 180, radius * 1.15)];
    for (let i = 0; i < 18; i++) ends.push(at((i * Math.PI) / 36), at(((i + 1) * Math.PI) / 36));
    this.aim.geometry.dispose();
    this.aim.geometry = new BufferGeometry().setFromPoints(ends);
  }

  private draw(seconds: number): void {
    const { model, at, velocity, pushing } = this;
    const blend = model.advance(seconds);
    const { prev, curr } = model.runner;
    at.fromArray(prev.position).lerp(pushing.fromArray(curr.position), blend).divideScalar(this.look.unit);
    velocity.fromArray(prev.velocity).lerp(pushing.fromArray(curr.velocity), blend).normalize();
    pushing.fromArray(model.push).normalize();

    this.ball.position.copy(at);
    this.sign.sprite.position.copy(at);
    this.path.setLiveEnd(this.lastPoint, at);
    const ballRadius = this.look.ballRadius * this.ball.scale.x;
    const lengths = this.arrowLengths();
    this.going.point(at, ballRadius, velocity, lengths.going);
    this.push.point(at, ballRadius, pushing, lengths.push);
    this.aim.visible = model.runner.tick < this.look.aim.ticks;
    this.arrange(at, seconds);

    const middleAt = ({ position, velocity }: ParticleState) =>
      middleOfTurn(model.rules.place, model.getStatus().params, position, velocity);
    this.middle
      .fromArray(middleAt(prev))
      .lerp(pushing.fromArray(middleAt(curr)), blend)
      .divideScalar(this.look.unit);
    const { camera } = this.viewpoint;
    this.stage.render(this.scene, camera, this.ground);
    const { width, height } = this.stage;
    this.names.draw(camera, width, height, {
      middle: this.middle,
      reach: turnReach(this.middle, at, ballRadius, lengths),
    });
  }
}
