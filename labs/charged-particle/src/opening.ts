export { withEarth } from '@nablara/scene/earth/pictures';

import { Arrow, ArrowNames, disposeOf, Ribbon, Stage, token } from '@nablara/scene';
import { globe } from '@nablara/scene/earth';
import { EARTH_RADIUS, magneticAcceleration, middleOfTurn, START_RADIUS } from '@nablara/sim/charged-particle';
import {
  BackSide,
  type Color,
  DynamicDrawUsage,
  HemisphereLight,
  InstancedMesh,
  type Material,
  MathUtils,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  type Object3D,
  PerspectiveCamera,
  Scene,
  SphereGeometry,
  Vector3,
} from 'three';
import { Lights } from './earth/lights.ts';
import { lineDirection } from './earth/lines.ts';
import { magnetLines } from './earth/magnet.ts';
import { FACING, realEarth } from './earth/real.ts';
import { type Flyer, Swarm, TICK_SECONDS } from './swarm.ts';
import { turnReach } from './turn-reach.ts';

/** One scene unit is one Earth radius. */
const FLYERS = 38;
const SEED = 12;
const PROTON = { field: 0, sign: 1 } as const;
/** The middle of a turn never moves this far from one state to the next, in Earth radii, unless it is another flight. */
const NEW_LAUNCH = 0.2;
/** Seconds of flight worked out before the first picture, so that the sky already glows. */
const HEAD_START = 8;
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
/** While everything gathers into Earth, the arrows are gone by the first of these shares and the rest starts at the second. */
const ARROWS_GONE = 0.34;
const REST_STARTS = 0.44;
/** The particles are up to three Earth radii out, so at this size all of them are under the ground. */
const UNDER_GROUND = 0.25;

/** Where Earth sits in the picture, in CSS pixels from the top left. */
export interface Place {
  x: number;
  y: number;
  radius: number;
}

/** Where a camera stands that looks at the middle of Earth. */
export interface Standpoint {
  /** Radians to the right of the front. */
  side: number;
  /** Radians above the equator. */
  tilt: number;
  /** Earth radii from the middle. */
  distance: number;
}

export interface OpeningOptions {
  /** Asked again whenever the picture changes size. */
  place: (width: number, height: number) => Place;
  /** Where around Earth the marked particle starts, in radians. */
  markedTurn: number;
  /** Where the camera ends when everything has gathered into Earth. */
  goodbye: Standpoint;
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
  /** The magnet's lines and their cones, and how solid each is. */
  lines: { material: Material; opacity: number }[];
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
  /**
   * From 0 to 1: the arrows shrink, the magnet's lines fade, the particles sink into Earth, and the camera moves to
   * `goodbye`. Earth keeps its place and size. At 1 nothing else is left.
   */
  gathered = 0;
  private readonly options: OpeningOptions;
  private readonly swarm: Swarm;
  private readonly stage: Stage;
  private readonly camera = new PerspectiveCamera(FIELD_OF_VIEW, 1, 0.05, 100);
  private readonly names: ArrowNames;
  private readonly drawn: Half;
  private readonly real: Half;
  private readonly paths = new Ribbon(4600, token('--phys-plus-bench'), 1.8, PATH);
  private readonly markedPath = new Ribbon(460, token('--phys-plus-bench'), 3.5, MARKED_PATH);
  private readonly strokes = new Ribbon(260, token('--bench-ink'), 1.6, { life: LIGHT_LIFE, opacity: 0.9 });
  private readonly lights = new Lights(260, LIGHT_LIFE);
  private readonly dots: InstancedMesh;
  /** What sinks into Earth. */
  private readonly particles: Object3D[];
  private markedScale = 1;
  private readonly at = new Vector3();
  private readonly velocity = new Vector3();
  private readonly pushing = new Vector3();
  /** Of the turn that the marked particle is on, and how far it and its arrows reach from there. */
  private readonly turning = { middle: new Vector3(), reach: 0 };
  /** That middle one state ago, and now. */
  private readonly middles = { from: new Vector3(), to: new Vector3() };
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
    const onBench = [this.paths, this.markedPath, this.dots];
    const inWorld = [
      this.paths.twin(plus.world, 1.8, PATH),
      this.markedPath.twin(plus.world, 3.5, MARKED_PATH),
      worldDots,
    ];
    this.particles = [...onBench, ...inWorld];
    this.drawn = half('bench', [...drawnEarth(), this.strokes, ...onBench]);
    this.real = half('world', [...realEarth(), this.lights, ...inWorld]);
    this.names.add('Going', 'going', this.real.going);
    this.names.add('Push', 'push', this.real.push);
    this.swarm.onMove = (flyer, index) => {
      const path = index === 0 ? this.markedPath : this.paths;
      path.addPiece(this.at.fromArray(flyer.from), this.velocity.fromArray(flyer.to), this.swarm.time);
      if (index === 0) this.followTurn(flyer);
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

  /** Draws at once, so that the page around it can move with it. `now` is the time the browser gave this frame. */
  drawNow(now: number): void {
    this.stage.drawNow(now);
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

  /** Earth's edge in the picture. It is a little larger than its place says, as any ball is when seen from nearby. */
  get outline(): Place {
    const { x, y, radius } = this.options.place(this.stage.width, this.stage.height);
    const { distance } = this.camera.userData;
    return { x, y, radius: (radius * distance) / edge(distance) };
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

    const late = MathUtils.clamp((this.gathered - REST_STARTS) / (1 - REST_STARTS), 0, 1);
    this.gather(late);
    // A slow swing from side to side, so that it reads as something solid.
    this.lookFrom({ side: -0.1 + 0.16 * Math.sin(now * 0.12), tilt: 0.4, distance: camera.userData.distance }, late);

    for (const [i, { flying, from, to }] of swarm.flyers.entries()) {
      const radius = flying ? (i === 0 ? MARKED_RADIUS * this.markedScale : DOT_RADIUS) : 0;
      this.at.fromArray(from).lerp(this.velocity.fromArray(to), blend);
      this.dots.setMatrixAt(i, this.matrix.makeScale(radius, radius, radius).setPosition(this.at));
    }
    this.dots.instanceMatrix.needsUpdate = true;
    this.drawArrows(blend);

    stage.render(drawn.scene, camera, drawn.ground, 0, this.split);
    stage.render(real.scene, camera, real.ground, this.split, 1);
    this.names.draw(camera, stage.width, stage.height, this.turning);
    this.names.element.dataset.ground = this.names.x < this.split * stage.width ? 'bench' : 'world';
    this.options.onDraw();
  }

  private gather(share: number): void {
    const size = MathUtils.lerp(1, UNDER_GROUND, share ** 1.7);
    for (const part of this.particles) part.scale.setScalar(size);
    const left = 1 - MathUtils.smootherstep(share, 0, 0.7);
    for (const { material, opacity } of [...this.drawn.lines, ...this.real.lines]) {
      material.opacity = opacity * left;
      material.depthWrite = share === 0; // or a line that can't be seen any more still cuts through the lights behind it
      const transparent = material.opacity < 1;
      if (material.transparent === transparent) continue;
      material.transparent = transparent;
      material.needsUpdate = true;
    }
  }

  /** Looks at Earth from its usual place, or part of the way to `goodbye`. Zooming makes up for the distance. */
  private lookFrom(usual: Standpoint, share: number): void {
    const { camera } = this;
    const { goodbye } = this.options;
    const moved = MathUtils.smootherstep(share, 0, 1);
    const side = MathUtils.lerp(usual.side, goodbye.side, moved);
    const tilt = MathUtils.lerp(usual.tilt, goodbye.tilt, moved);
    const distance = MathUtils.lerp(usual.distance, goodbye.distance, moved);
    camera.position
      .set(Math.sin(side) * Math.cos(tilt), Math.sin(tilt), Math.cos(side) * Math.cos(tilt))
      .multiplyScalar(distance);
    camera.lookAt(0, 0, 0);
    camera.zoom = edge(distance) / edge(usual.distance);
    camera.updateProjectionMatrix();
  }

  private followTurn({ to: position, velocity }: Flyer): void {
    const { from, to } = this.middles;
    from.copy(to);
    const metres = this.at.fromArray(position).multiplyScalar(EARTH_RADIUS).toArray();
    to.fromArray(middleOfTurn('earth', PROTON, metres, velocity)).divideScalar(EARTH_RADIUS);
    if (from.distanceTo(to) > NEW_LAUNCH) from.copy(to);
  }

  private drawArrows(blend: number): void {
    const { at, velocity, pushing } = this;
    const [marked] = this.swarm.flyers;
    if (!marked) return;
    at.fromArray(marked.from).lerp(velocity.fromArray(marked.to), blend);
    const position = at.clone().multiplyScalar(EARTH_RADIUS).toArray();
    const push = magneticAcceleration('earth', PROTON, position, marked.velocity);
    const shown = marked.flying ? 1 - Math.min(1, this.gathered / ARROWS_GONE) : 0;
    const pushLength = Math.hypot(...push) * PUSH_LENGTH;
    velocity.fromArray(marked.velocity).normalize();
    pushing.fromArray(push).normalize();
    const radius = MARKED_RADIUS * this.markedScale;
    const { middle } = this.turning;
    middle.lerpVectors(this.middles.from, this.middles.to, blend);
    this.turning.reach = turnReach(middle, at, radius, { going: GOING_LENGTH * shown, push: pushLength * shown });
    for (const { going, push } of [this.drawn, this.real]) {
      going.thickness = push.thickness = this.markedScale;
      going.point(at, radius, velocity, GOING_LENGTH * shown);
      push.point(at, radius, pushing, pushLength * shown);
    }
  }
}

function half(ground: 'bench' | 'world', objects: Object3D[]): Half {
  const scene = new Scene();
  const field = token(`--phys-field-${ground}`);
  const going = new Arrow(token(`--phys-going-${ground}`), 0.032);
  const push = new Arrow(token(`--phys-push-${ground}`), 0.044);
  const lines = [
    ...magnetLines(2, field, 0.45, false, LINES_TURN),
    ...magnetLines(START_RADIUS, field, 0.8, true, LINES_TURN),
  ];
  scene.add(...lines, ...objects, going, push);
  return {
    scene,
    ground: token(`--${ground}`),
    lines: lines.map(({ material }) => ({ material, opacity: material.opacity })),
    going,
    push,
  };
}

/** Along a line that just touches Earth: from the camera, this many Earth radii from the middle, to where it touches. */
const edge = (distance: number) => Math.sqrt(distance ** 2 - 1);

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
