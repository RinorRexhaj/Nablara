import { Arrow, ArrowNames, airMaterial, disposeOf, Ribbon, Stage, token } from '@nablara/scene';
import { EARTH_RADIUS, magneticAcceleration, START_RADIUS } from '@nablara/sim/charged-particle';
import {
  BackSide,
  type Color,
  DirectionalLight,
  DynamicDrawUsage,
  HemisphereLight,
  InstancedMesh,
  MathUtils,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  type Object3D,
  PerspectiveCamera,
  Scene,
  SphereGeometry,
  Vector3,
} from 'three';
import { globe } from './earth/globe.ts';
import { Lights } from './earth/lights.ts';
import { lineDirection } from './earth/lines.ts';
import { magnetLines } from './earth/magnet.ts';
import { Swarm, TICK_SECONDS } from './swarm.ts';

/** One scene unit is one Earth radius. */
const FLYERS = 38;
const SEED = 12;
/** Seconds of flight worked out before the first picture, so that the sky already glows. */
const HEAD_START = 8;
/** The longitude in the middle of the picture. */
const FACING = 15;
const SUN = new Vector3(7, 2.2, -3.2);
/** How far around Earth the magnet's lines are turned. The marked particle starts on one of them. */
const LINES_TURN = 0.42;
const FIELD_OF_VIEW = 30;
/** Sizes of the marks, in Earth radii. They are marks, not real sizes. */
const MARKED_RADIUS = 0.055;
const DOT_RADIUS = 0.026;
/** On small screens the marked particle grows, so that it stays at least this many pixels in radius. */
const MARKED_PIXELS = 7;
const GOING_LENGTH = 0.7;
/** Length of the push arrow for a push of 1 m/s². In proportion, so twice as long means twice the push. */
const PUSH_LENGTH = 7e-11;
/** On the bench each landing is a short stroke of ink along the magnet's line. */
const STROKE_LENGTH = 0.13;
/** Seconds a sheet of light lasts, and the paths behind the particles. */
const LIGHT_LIFE = 22;
const PATH = { life: 1.7, opacity: 0.8 };
const MARKED_PATH = { life: 6, opacity: 1 };

/** Where Earth sits in the picture, in CSS pixels from the top left. */
export interface Place {
  x: number;
  y: number;
  radius: number;
}

export interface OpeningOptions {
  /** Asked again whenever the picture changes size. */
  place: (width: number, height: number) => Place;
  /** Where around Earth the marked particle starts, in radians. */
  markedTurn: number;
  /** A new picture was drawn. */
  onDraw: () => void;
  onLost: () => void;
}

/** What the page says in numbers, straight from the running calculation. */
export interface Facts {
  /** Of the marked particle: km above the ground, and km per second. Null while it waits for its next launch. */
  marked: { height: number; speed: number } | null;
  landed: number;
  launched: number;
}

interface Half {
  scene: Scene;
  ground: Color;
  going: Arrow;
  push: Arrow;
}

/**
 * The opening page's picture: one calculation, drawn twice. Left of a line it is a diagram on the bench, and right of it
 * the real sky, with the same camera and the same particles.
 */
export class OpeningScene {
  /** Where the line is, as a share of the width. */
  split = 0.5;
  private readonly options: OpeningOptions;
  private readonly swarm: Swarm;
  private readonly stage: Stage;
  private readonly camera = new PerspectiveCamera(FIELD_OF_VIEW, 1, 0.05, 100);
  private readonly names: ArrowNames;
  private readonly nameTags: { element: HTMLElement; arrow: Arrow }[];
  private readonly drawn: Half;
  private readonly real: Half;
  private readonly paths = new Ribbon(4600, token('--phys-plus-bench'), 1.8, PATH);
  private readonly markedPath = new Ribbon(460, token('--phys-plus-bench'), 3.5, MARKED_PATH);
  private readonly strokes = new Ribbon(260, token('--bench-ink'), 1.6, { life: LIGHT_LIFE, opacity: 0.9 });
  private readonly lights = new Lights(260, LIGHT_LIFE);
  private readonly dots: InstancedMesh;
  private markedScale = 1;
  private readonly at = new Vector3();
  private readonly velocity = new Vector3();
  private readonly pushing = new Vector3();
  private readonly matrix = new Matrix4();

  constructor(host: HTMLElement, options: OpeningOptions) {
    this.options = options;
    this.swarm = new Swarm(FLYERS, SEED, (index, random) => {
      // The first stays trapped, and is the one to follow. Two in three of the others are aimed at a pole.
      if (index === 0) return { aim: 42, turn: options.markedTurn, wait: 0, life: 26 };
      const aim = index % 3 ? Math.abs((random() < 0.5 ? 0 : 180) - 12 * random()) : 25 + 130 * random();
      return { aim, turn: random() * Math.PI * 2, wait: random() * 1.4, life: 8 };
    });
    this.stage = new Stage(host, {
      frame: (seconds) => this.draw(seconds),
      resize: (width, height) => this.resize(width, height),
      lost: () => options.onLost(),
    });
    this.names = new ArrowNames(host);

    const plus = { bench: token('--phys-plus-bench'), world: token('--phys-plus-world') };
    this.dots = dots(plus.bench);
    const worldDots = dots(plus.world);
    worldDots.instanceMatrix = this.dots.instanceMatrix;
    this.drawn = half('bench', [...drawnEarth(), this.strokes, this.paths, this.markedPath, this.dots]);
    this.real = half('world', [
      ...realEarth(),
      this.lights,
      this.paths.twin(plus.world, 1.8, PATH),
      this.markedPath.twin(plus.world, 3.5, MARKED_PATH),
      worldDots,
    ]);
    this.nameTags = [
      { element: this.names.add('Going', 'going', this.real.going), arrow: this.real.going },
      { element: this.names.add('Push', 'push', this.real.push), arrow: this.real.push },
    ];
    this.swarm.onMove = ({ from, to }, index) => {
      const path = index === 0 ? this.markedPath : this.paths;
      path.addPiece(this.at.fromArray(from), this.velocity.fromArray(to), this.swarm.time);
    };
    this.swarm.onLanding = (at) => {
      this.lights.addLanding(this.at.fromArray(at), this.swarm.time);
      const top = lineDirection(this.at, this.velocity).multiplyScalar(-Math.sign(this.at.y) * STROKE_LENGTH);
      this.strokes.addPiece(this.at, top.add(this.at), this.swarm.time);
    };
  }

  /** Works out the first seconds of flight a little at a time, so that the page never freezes. */
  async getReady(): Promise<void> {
    while (this.swarm.time < HEAD_START) {
      for (let i = 0; i < 24; i++) this.swarm.step();
      await new Promise((resolve) => setTimeout(resolve));
    }
  }

  set playing(playing: boolean) {
    this.stage.playing = playing;
  }

  /** Pixels at the bottom of the picture that the arrows' names keep out of. */
  set namesEndAbove(pixels: number) {
    this.names.bottomMargin = pixels;
  }

  /** Draws once more, for example after the line has moved. */
  redraw(): void {
    this.stage.invalidate();
  }

  get facts(): Facts {
    const { flyers, landed, launched } = this.swarm;
    const [marked] = flyers;
    return {
      marked: marked?.flying
        ? {
            height: ((Math.hypot(...marked.to) - 1) * EARTH_RADIUS) / 1000,
            speed: Math.hypot(...marked.velocity) / 1000,
          }
        : null,
      landed,
      launched,
    };
  }

  dispose(): void {
    this.names.dispose();
    disposeOf(this.drawn.scene);
    disposeOf(this.real.scene);
    this.stage.dispose();
  }

  private resize(width: number, height: number): void {
    const { x, y, radius } = this.options.place(width, height);
    // The camera always looks at the middle of Earth. Sliding its window over the picture puts Earth where it belongs.
    this.camera.setViewOffset(width, height, width / 2 - x, height / 2 - y, width, height);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.camera.userData.distance = height / (2 * Math.tan(MathUtils.degToRad(FIELD_OF_VIEW / 2)) * radius);
    this.markedScale = Math.max(1, MARKED_PIXELS / (MARKED_RADIUS * radius));
    for (const path of [this.paths, this.markedPath, this.strokes]) path.resize(width, height);
  }

  private draw(seconds: number): void {
    const { swarm, stage, camera, drawn, real } = this;
    const blend = swarm.advance(seconds);
    const now = swarm.time - (1 - blend) * TICK_SECONDS;
    for (const fading of [this.paths, this.markedPath, this.strokes, this.lights]) fading.now = now;

    // A slow swing from side to side, so that it reads as something solid.
    const swing = -0.1 + 0.16 * Math.sin(now * 0.12);
    const tilt = 0.4;
    camera.position
      .set(Math.sin(swing) * Math.cos(tilt), Math.sin(tilt), Math.cos(swing) * Math.cos(tilt))
      .multiplyScalar(camera.userData.distance);
    camera.lookAt(0, 0, 0);

    for (const [i, { flying, from, to }] of swarm.flyers.entries()) {
      const radius = flying ? (i === 0 ? MARKED_RADIUS * this.markedScale : DOT_RADIUS) : 0;
      this.at.fromArray(from).lerp(this.velocity.fromArray(to), blend);
      this.dots.setMatrixAt(i, this.matrix.makeScale(radius, radius, radius).setPosition(this.at));
    }
    this.dots.instanceMatrix.needsUpdate = true;
    this.drawArrows(blend);

    stage.render(drawn.scene, camera, drawn.ground, 0, this.split);
    stage.render(real.scene, camera, real.ground, this.split, 1);
    this.names.draw(camera, stage.width, stage.height);
    for (const { element, arrow } of this.nameTags) {
      const x = (this.at.copy(arrow.tip).project(camera).x + 1) / 2;
      element.dataset.ground = x < this.split ? 'bench' : 'world';
    }
    this.options.onDraw();
  }

  private drawArrows(blend: number): void {
    const { at, velocity, pushing } = this;
    const [marked] = this.swarm.flyers;
    if (!marked) return;
    at.fromArray(marked.from).lerp(velocity.fromArray(marked.to), blend);
    const push = magneticAcceleration(
      'earth',
      { field: 0, sign: 1 },
      at.clone().multiplyScalar(EARTH_RADIUS).toArray(),
      marked.velocity,
    );
    const pushLength = marked.flying ? Math.hypot(...push) * PUSH_LENGTH : 0;
    velocity.fromArray(marked.velocity).normalize();
    pushing.fromArray(push).normalize();
    const radius = MARKED_RADIUS * this.markedScale;
    for (const { going, push } of [this.drawn, this.real]) {
      going.thickness = push.thickness = this.markedScale;
      going.point(at, radius, velocity, marked.flying ? GOING_LENGTH : 0);
      push.point(at, radius, pushing, pushLength);
    }
  }
}

function half(ground: 'bench' | 'world', objects: Object3D[]): Half {
  const scene = new Scene();
  const field = token(`--phys-field-${ground}`);
  const going = new Arrow(token(`--phys-going-${ground}`), 0.032);
  const push = new Arrow(token(`--phys-push-${ground}`), 0.044);
  scene.add(
    ...magnetLines(2, field, 0.45, false, LINES_TURN),
    ...magnetLines(START_RADIUS, field, 0.8, true, LINES_TURN),
    ...objects,
    going,
    push,
  );
  return { scene, ground: token(`--${ground}`), going, push };
}

function dots(color: Color): InstancedMesh {
  const mesh = new InstancedMesh(new SphereGeometry(1, 16, 10), new MeshBasicMaterial({ color }), FLYERS);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.frustumCulled = false;
  return mesh;
}

/** Earth as a drawing: flat greys with an ink outline. */
function drawnEarth(): Object3D[] {
  const ink = token('--bench-ink');
  const outline = new Mesh(new SphereGeometry(1.012, 64, 40), new MeshBasicMaterial({ color: ink, side: BackSide }));
  const earth = globe({
    facing: FACING,
    sea: token('--bench-body'),
    land: token('--bench-land'),
    coast: ink,
    grid: token('--bench-soft'),
    gridOpacity: 0.35,
    surface: (map) => new MeshBasicMaterial({ map }),
  });
  return [outline, earth, new HemisphereLight(0xffffff, 0xaab4b8, 2.4)];
}

/** Earth as it is: day and night, and a thin bright edge of air. */
function realEarth(): Object3D[] {
  const sky = token('--world-lit');
  const earth = globe({
    facing: FACING,
    sea: sky,
    land: token('--world-land'),
    coast: token('--world-coast'),
    grid: sky,
    gridOpacity: 0.38,
    // The night side keeps a little light of its own, so that the coasts can still be followed.
    surface: (map) => new MeshLambertMaterial({ map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.07 }),
  });
  const sun = new DirectionalLight(0xffffff, 2.2);
  sun.position.copy(SUN);
  return [earth, sun, new Mesh(new SphereGeometry(1.07, 64, 40), airMaterial(sky, SUN))];
}
