import type { ViewAxes } from '@nablara/controls';
import {
  Arrow,
  ArrowNames,
  DropLine,
  disposeOf,
  Ribbon,
  Stage,
  segments,
  signs,
  token,
  type View,
  Viewpoint,
} from '@nablara/scene';
import { orbitRadius, type ParticleState } from '@nablara/sim/charged-particle';
import { BufferGeometry, Mesh, MeshBasicMaterial, Scene, SphereGeometry, Vector3 } from 'three';
import { type IdeaModel, pushOn, pushStrength, START } from './model.ts';
import { bench, FLOOR, magnet } from './setting.ts';

/** One scene unit is one metre. The lines run along +x, and up is +y. */
const MIDDLE: [number, number, number] = [0, -0.06, 0];
const BALL_RADIUS = 0.04;
/** The ball is a mark, not a real size, so on small screens it grows until its sign can be read. */
const BALL_PIXELS = 9;
/** Arrow lengths at the starting speed and at full push. Both arrows are in proportion, so twice as long means twice as much. */
const GOING_LENGTH = 0.3;
const PUSH_LENGTH = 0.22;
/** A path shorter than this isn't worth keeping to compare with, for example while a slider is being dragged. */
const WORTH_KEEPING = 20;
/** How far the path before fades into the bench. More than this and it drops below 3 to 1 contrast. */
const FADE = 0.15;
/** Steps after a launch during which the aim stays drawn. */
const AIM_SHOWN_FOR = 200;

export const VIEWS: readonly View[] = [
  { name: '3D', from: [-1.75, 1.05, 2.45], fit: [1.36, 0.95] },
  { name: 'From the side', from: [0, 0, 1], fit: [1.2, 0.72], flat: true },
  { name: 'Along the lines', from: [-1, 0, 0], fit: [0.66, 0.76], flat: true },
];

export interface SceneEvents {
  /** The viewer now looks from somewhere else. `view` is an index in VIEWS, or BY_HAND. */
  onView(view: number, axes: ViewAxes): void;
  /** The path of the launch before this one is now drawn as a thin line, in the colour of its own charge. */
  onPathBefore(sign: 1 | -1): void;
  onLost(): void;
}

/** Draws "The idea". It reads the model's two latest states and never moves the physics itself. */
export class IdeaScene {
  private readonly model: IdeaModel;
  private readonly events: SceneEvents;
  private readonly stage: Stage;
  private readonly viewpoint: Viewpoint;
  private readonly names: ArrowNames;
  private readonly scene = new Scene();
  private readonly ground = token('--bench');
  private readonly signColor = { 1: token('--phys-plus-bench'), [-1]: token('--phys-minus-bench') };
  private readonly ball: Mesh<SphereGeometry, MeshBasicMaterial>;
  private readonly sign = signs(this.ground);
  private readonly going = new Arrow(token('--phys-going-bench'), 0.022);
  private readonly push = new Arrow(token('--phys-push-bench'), 0.03);
  private readonly path: Ribbon;
  private readonly pathBefore: Ribbon;
  private readonly aim = segments([], token('--bench-soft'));
  private readonly dropLine = new DropLine(FLOOR, 0.05, token('--bench-shade'));
  private readonly unsubscribe: () => void;
  private launches = 0;
  private pathSign: 1 | -1 = 1;
  /** The path keeps points this far apart, m. Close enough that a turn looks round. */
  private spacing = 0;
  private readonly lastPoint = new Vector3();
  private readonly at = new Vector3();
  private readonly velocity = new Vector3();
  private readonly pushing = new Vector3();

  constructor(host: HTMLElement, model: IdeaModel, events: SceneEvents) {
    this.model = model;
    this.events = events;
    this.stage = new Stage(host, {
      frame: (seconds) => this.draw(seconds),
      resize: (width, height) => {
        this.viewpoint.resize(width, height);
        this.path.resize(width, height);
        this.pathBefore.resize(width, height);
        this.sizeMarks();
      },
      lost: () => events.onLost(),
    });
    const tell = () => events.onView(this.viewpoint.current, this.viewpoint.axes());
    this.viewpoint = new Viewpoint(this.stage.canvas, VIEWS, MIDDLE, this.stage.invalidate, tell);
    this.names = new ArrowNames(host);
    this.names.add('Going', 'going', this.going);
    this.names.add('Push', 'push', this.push);

    this.ball = new Mesh(new SphereGeometry(BALL_RADIUS, 32, 20), new MeshBasicMaterial());
    this.path = new Ribbon(8000, this.signColor[1].clone(), 3.5);
    this.pathBefore = new Ribbon(8000, this.signColor[1].clone(), 1.5);
    this.sign.sprite.renderOrder = 1;
    this.scene.add(...magnet(), ...bench(), this.pathBefore, this.path, this.aim, this.dropLine);
    this.scene.add(this.ball, this.sign.sprite, this.going, this.push);

    model.runner.onStep = this.trace;
    this.unsubscribe = model.subscribe(this.follow);
    this.show(0);
    this.follow();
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

  private sizeMarks(): void {
    const scale = Math.max(1, BALL_PIXELS / (BALL_RADIUS * this.viewpoint.pixelsPerUnit));
    this.ball.scale.setScalar(scale);
    this.sign.sprite.scale.setScalar(BALL_RADIUS * 1.5 * scale);
    this.going.thickness = this.push.thickness = scale;
  }

  /** The model changed in kind: a launch, a pause, a step or the end. */
  private readonly follow = (): void => {
    const { launches, paused, ended } = this.model.getStatus();
    if (launches !== this.launches) this.startPath(launches);
    this.stage.playing = !paused && !ended;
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
    const radius = orbitRadius(params, params.field);
    this.spacing = params.aim === 0 ? 0.012 : Math.min(0.012, radius * 0.13);
    this.lastPoint.fromArray(this.model.runner.curr.position);
    this.drawAim(params.aim);
  }

  /** Runs after every step of the physics, so the drawn path is the same on fast and slow devices. */
  private readonly trace = ({ position, status }: ParticleState): void => {
    this.at.fromArray(position);
    if (this.at.distanceTo(this.lastPoint) < this.spacing && status === 'flying') return;
    this.path.addPiece(this.lastPoint, this.at);
    this.lastPoint.copy(this.at);
  };

  /** A quarter circle where the particle starts, from "along the lines" to "across them", with the chosen aim on it. */
  private drawAim(degrees: number): void {
    const radius = 0.24;
    const at = (angle: number, r = radius) =>
      new Vector3(Math.cos(angle) * r, 0, Math.sin(angle) * r).add(this.lastPoint);
    const ends = [this.lastPoint.clone(), at(0), this.lastPoint.clone(), at((degrees * Math.PI) / 180, radius * 1.15)];
    for (let i = 0; i < 18; i++) ends.push(at((i * Math.PI) / 36), at(((i + 1) * Math.PI) / 36));
    this.aim.geometry.dispose();
    this.aim.geometry = new BufferGeometry().setFromPoints(ends);
  }

  private draw(seconds: number): void {
    const { model, at, velocity, pushing } = this;
    const blend = model.advance(seconds);
    const { params } = model.getStatus();
    const { prev, curr } = model.runner;
    at.fromArray(prev.position).lerp(pushing.fromArray(curr.position), blend);
    velocity.fromArray(prev.velocity).lerp(pushing.fromArray(curr.velocity), blend).normalize();
    pushing.fromArray(pushOn(params, curr)).normalize();

    this.ball.position.copy(at);
    this.sign.sprite.position.copy(at);
    this.dropLine.follow(at);
    this.path.setLiveEnd(this.lastPoint, at);
    const ballRadius = BALL_RADIUS * this.ball.scale.x;
    this.going.point(at, ballRadius, velocity, (GOING_LENGTH * params.speed) / START.speed);
    this.push.point(at, ballRadius, pushing, PUSH_LENGTH * pushStrength(params));
    this.aim.visible = model.runner.tick < AIM_SHOWN_FOR;

    const { camera } = this.viewpoint;
    this.stage.render(this.scene, camera, this.ground);
    this.names.draw(camera, this.stage.width, this.stage.height);
  }
}
