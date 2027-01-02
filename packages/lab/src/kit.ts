import type { ViewAxes } from '@nablara/controls/directions';
import {
  Arrow,
  ArrowNames,
  disposeOf,
  type Ground,
  Ribbon,
  Stage,
  segments,
  type Turning,
  token,
  Viewpoint,
} from '@nablara/scene';
import {
  between,
  Curve,
  Dots,
  type Finish,
  finish,
  grid,
  type Heaven,
  island,
  type Lights,
  Lines,
  Mold,
  type Point,
  Rod,
  Strokes,
  shine,
  sky,
  solid,
  stars,
  surroundings,
} from '@nablara/scene/pieces';
import {
  type BufferGeometry,
  Color,
  DirectionalLight,
  Fog,
  HemisphereLight,
  type LineSegments,
  type Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  type MeshStandardMaterial,
  type Object3D,
  type Points,
  Scene,
  SphereGeometry,
  type Sprite,
  type Texture,
  Vector3,
} from 'three';
import type { Role } from './define.ts';
import { type Handle, Handles, type Hold } from './handles.ts';
import type { LabModel } from './model.ts';
import { settle } from './settle.ts';
import type { SoundPlayer } from './sound.ts';

/** What a scene does with the physics. It only ever reads. */
export interface Drawing<P, S> {
  /** Runs for every picture. `s` lies between the two latest steps. */
  draw(s: S, p: Readonly<P>, time: number): void;
  /** Runs after every step of the physics, for paths. So they are the same on fast and slow devices. */
  step?(s: S, p: Readonly<P>, time: number): void;
  /** Runs at every start. */
  begin?(s: S, p: Readonly<P>): void;
}
/** Builds a scene: puts everything in place once, and returns how to draw it. */
export type SceneMaker<P extends object, S extends object> = (kit: Kit) => Drawing<P, S>;

export interface SceneEvents {
  /** The viewer now looks from somewhere else. `view` is an index in the views, or BY_HAND. */
  onView(view: number, axes: ViewAxes): void;
  onLost(): void;
}

const UP = new Vector3(0, 1, 0);
const WHITE = new Color(0xffffff);

/** What scenes are made with. It knows whether they stand on the pale bench, or in the real world by night or by day. */
export class Kit {
  readonly ground: Ground;
  /** Whether things stand in each other's light. */
  shadows = false;
  /**
   * Whether the shadows are worked out again for the next picture. Where what throws them hardly moves, a scene turns this off after
   * each picture, and on again when something changed. That saves a second drawing of it all.
   */
  shading = true;
  /** People who turn motion off. What moves only to look alive then stays as it is, also after Play. */
  readonly calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  /** How bright the picture is on film, or 0 for a picture whose colours are drawn as they are. */
  exposure = 0;
  readonly scene = new Scene();
  readonly names: ArrowNames;
  /** Where the names of the arrows stand: above this turn. */
  readonly turning: Turning = { middle: new Vector3(), reach: 0 };
  private readonly viewpoint: Viewpoint;
  /** Asks for one more frame, also while time stands still. */
  redraw: () => void = () => {};
  private around: Texture | null = null;
  private readonly finishes: MeshStandardMaterial[] = [];
  /** Things that people can take and move. */
  readonly handles: Handle[] = [];
  /** Things that people can hold down. */
  readonly holds: Hold[] = [];

  constructor(ground: Ground, names: ArrowNames, viewpoint: Viewpoint) {
    this.ground = ground;
    this.names = names;
    this.viewpoint = viewpoint;
  }

  /** How many scene units one pixel covers in the middle of the picture. Marks that must stay visible use it. */
  get pixel(): number {
    return 1 / this.viewpoint.pixelsPerUnit;
  }
  get camera() {
    return this.viewpoint.camera;
  }
  /** Whether the part's moment is on and the camera may come closer for it: only from the view that the part opens with. */
  close = false;

  /** Takes the camera part of the way to a place, looking at another, and back again. It goes back at once when the moment ends. */
  approach(share: number, to: Vector3, look: Vector3): void {
    if (this.close) this.viewpoint.approach(share, to, look);
  }
  /** Lets the camera go along with something that moves. `middle` then says where to look, seen from that thing. */
  follow(x: number, y: number, z: number): void {
    this.viewpoint.follow(x, y, z);
  }
  /**
   * The picture in CSS pixels, and how much of it the numbers at the top and the buttons at the bottom cover. `corner` is how wide the free
   * part at the upper right is, beside the numbers.
   */
  room = { wide: 1, tall: 1, top: 0, bottom: 0, corner: 0 };
  /** For things that move apart: how many times farther away than the named views say the camera stands. See `Viewpoint`. */
  standBack(back: number, hold = 0): void {
    this.viewpoint.standBack(back, hold);
  }
  /** How many CSS pixels high the picture is. */
  get tall(): number {
    return this.viewpoint.tall;
  }
  /** How far the camera is from what it looks at. */
  get distance(): number {
    return this.viewpoint.distance;
  }
  /** For a thing whose size in the scene changes: how close one can zoom to it now. */
  keepOff(nearest: number): void {
    this.viewpoint.keepOff(nearest);
  }
  /** Keeps the camera above hilly ground. The heights should change gently, because the camera rises with them. */
  stayAbove(ground: (x: number, z: number) => number): void {
    this.viewpoint.ground = ground;
  }
  /** Keeps the camera in a room, given by two corners. `highest` is how steeply it may look down, in radians. */
  stayWithin(from: Point, to: Point, highest: number): void {
    this.viewpoint.stayWithin({ from, to }, highest);
  }
  /**
   * Lets the camera ride on something that moves and turns, or get off again with `null`. The views then count from there. Call it for
   * every picture. Things can't be taken by hand meanwhile.
   */
  ride(mount: Matrix4 | null): void {
    this.viewpoint.ride(mount);
  }
  /**
   * Lets one of the named views look another way from now on, such as toward the sun. `from` leads from what it looks at to the viewer.
   * With `now`, the camera turns at once if it still shows that view.
   */
  aim(view: number, from: Point, at: Point, now: boolean): void {
    this.viewpoint.aim(view, from, at, now);
  }
  /** The number of the view that was chosen last, for scenes that show something else in one of them. */
  get view(): number {
    return this.viewpoint.chosen;
  }

  /** The colour with this job on this ground. By day, arrows and paths have the colours of the pale bench. */
  color(role: Role | 'ground'): Color {
    if (role === 'ground') return token(`--${this.ground}`);
    const ground = this.ground === 'day' ? 'bench' : this.ground;
    if (role === 'glow') return token('--phys-glow');
    if (/^(field|going|push|plus|minus|hot)$/.test(role)) return token(`--phys-${role}-${ground}`);
    if (this.ground === 'world' && role === 'shade') return between(token('--world'), token('--world-body'), 0.55);
    if (this.ground === 'world' && role === 'line') return between(token('--world'), token('--world-lit'), 0.45);
    if (ground === 'bench' && role === 'lit') return token('--bench-land');
    return token(`--${ground}-${role}`);
  }

  /** Colours from one to another, for a value from 0 to 1. */
  range(from: Role | 'ground' | Color, to: Role | Color, steps = 48): (share: number) => Color {
    const color = (role: Role | 'ground' | Color) => (typeof role === 'string' ? this.color(role) : role);
    const [a, b] = [color(from), color(to)];
    const all = Array.from({ length: steps + 1 }, (_, i) => between(a, b, i / steps));
    return (share) => all[Math.round(Math.min(1, Math.max(0, share)) * steps)] ?? a;
  }

  /** A thing whose colours mean something keeps them, also in a picture like on film. */
  keep<T extends Object3D>(thing: T): T {
    thing.traverse((part) => {
      const { material } = part as Partial<Mesh>;
      for (const one of [material ?? []].flat()) one.toneMapped = false;
    });
    return thing;
  }

  /** Other light than usual around everything shiny. Ask for it before the first `finish`. */
  surround(light: Lights): void {
    this.around ??= surroundings(this.ground, light);
  }

  /** Shiny metal, matte plastic or glass. Everything shiny in a scene reflects the same made-up place. */
  finish(kind: Finish, color?: Color): MeshStandardMaterial {
    this.around ??= surroundings(this.ground);
    const material = finish(kind, this.around, color);
    this.finishes.push(material);
    return material;
  }

  add<T extends Object3D>(first: T, ...rest: Object3D[]): T {
    this.scene.add(first, ...rest);
    return first;
  }

  /** Shapes with their edges drawn, given by colour. */
  solid(
    shapes: Partial<Record<Role, readonly BufferGeometry[]>>,
    {
      edge = this.ground === 'world' ? 'line' : 'shade',
      edgeOpacity = 1,
    }: { edge?: Role | null; edgeOpacity?: number } = {},
  ): Mesh<BufferGeometry, MeshLambertMaterial> {
    const painted = Object.entries(shapes).map(([role, shapes]) => [this.color(role as Role), shapes] as const);
    return this.add(solid(painted, edge && this.color(edge), edgeOpacity));
  }

  ball(radius: number, role: Role | Color, { lit = true, detail = 32 } = {}): Mesh {
    const color = typeof role === 'string' ? this.color(role) : role;
    const material = lit ? new MeshLambertMaterial({ color }) : new MeshBasicMaterial({ color });
    return this.add(new Mesh(new SphereGeometry(radius, detail, Math.round(detail * 0.7)), material));
  }

  /** A rod that stretches between two points: an arm, a wire, a piston rod. */
  rod(radius: number, role: Role): Rod {
    return this.add(new Rod(radius, this.color(role)));
  }

  /** A thing of one colour whose shape changes. Give it each new shape with `take`. */
  mold(role: Role | Color): Mold {
    return this.add(new Mold(typeof role === 'string' ? this.color(role) : role));
  }

  /** Still, thin lines. Each pair of points is one line. */
  lines(ends: readonly Point[], role: Role, opacity = 1): LineSegments {
    return this.add(
      segments(
        ends.map((end) => new Vector3(...end)),
        this.color(role),
        opacity,
      ),
    );
  }
  /** Thin lines that change. */
  moving(most: number, role: Role, opacity = 1): Lines {
    return this.add(new Lines(most, this.color(role), opacity));
  }
  /** Many thick lines that change. By day they have a white edge, unless they are white. */
  strokes(most: number, role: Role | Color, width = 2, edge = true, soft = false): Strokes {
    const strokes = new Strokes(most, typeof role === 'string' ? this.color(role) : role, width, soft);
    this.add(strokes);
    if (edge && this.ground === 'day') this.add(strokes.outline(WHITE, width + 2));
    return strokes;
  }
  /** A thick line that changes. */
  curve(pieces: number, role: Role | Color, width = 3): Curve {
    return this.add(new Curve(pieces, typeof role === 'string' ? this.color(role) : role.clone(), width));
  }
  dots(count: number, size: number, role: Role | Color, options?: ConstructorParameters<typeof Dots>[3]): Dots {
    return this.add(this.keep(new Dots(count, size, typeof role === 'string' ? this.color(role) : role, options)));
  }

  /** The path of something that moves. */
  path(role: Role | Color, { width = 3, most = 4000, spacing = 0.02 } = {}): Path {
    const path = new Path(most, typeof role === 'string' ? this.color(role) : role.clone(), width, spacing);
    this.add(path);
    if (this.ground === 'day') this.add(path.outline(WHITE, width + 2.5));
    return path;
  }

  /** An arrow whose length means something. With a `name`, the name stands above the turn that the arrow is on. */
  arrow(role: 'going' | 'push' | 'field', head: number, name?: string): Force {
    const force = new Force(this.color(role), head);
    if (this.ground === 'day') force.outline(WHITE, head);
    if (name) this.names.add(name, role, force);
    return this.add(this.keep(force));
  }

  /** A name that stands at a place. Move the point it returns, and the name goes along. On a `plate` it can be read on dark things too. */
  label(text: string, at: Point, plate = false): Vector3 {
    const place = new Vector3(...at);
    this.names.addPlace(text, place, plate);
    return place;
  }

  /**
   * Lets people take a thing and move it. Keep `at` of the returned handle where the thing is. `rail` is the way that it can
   * go, and it shows only while the thing is held.
   */
  handle(handle: Handle, rail?: readonly Point[]): Handle {
    const way = rail && this.lines(rail, 'soft');
    if (way) way.visible = false;
    const { taken } = handle;
    const own: Handle = {
      ...handle,
      taken: (held) => {
        if (way) way.visible = held;
        taken?.(held);
      },
    };
    this.handles.push(own);
    return own;
  }

  /** Lets people hold a thing down, as they would a pedal, and pull it to and fro. */
  hold(hold: Hold): void {
    this.holds.push(hold);
  }

  /** The pale work surface that "The idea" stands on, and its light. */
  bench(y = 0, halfX = 1.5, halfZ = 0.75, cell = 0.25): void {
    this.add(grid(y, halfX, halfZ, cell, this.color('line')));
    this.light([-2, 4, 3]);
  }

  /** Light from one side, and a little from everywhere. */
  light(from: Point, strength = 1): DirectionalLight {
    const bench = this.ground === 'bench';
    const lamp = new DirectionalLight(0xffffff, (bench ? 1.6 : 2.6) * strength);
    lamp.position.set(...from);
    this.add(lamp, new HemisphereLight(0xffffff, bench ? 0xaab4b8 : 0x3a4a5c, (bench ? 2.4 : 0.9) * strength));
    return lamp;
  }

  /**
   * A real place by day: the sky, the sun and what it lights up from the ground. Shadows fall within `reach` of `middle`. Things
   * far away fade into the haze between `clear` and `gone`.
   */
  daylight({
    sun = [-3, 5, 4] as Point,
    middle = [0, 0, 0] as Point,
    reach = 3,
    clear = 14,
    gone = 60,
    map = 1024,
    /** Another sky than on a fine day: its colours at the horizon and straight up. */
    low = this.color('ground'),
    high = token('--day-high') as Color | Heaven,
    /** The light of the sun, and what comes from the whole sky and back from the ground. */
    shine = 2.7,
    sunlight = 0xfff0d8,
    fill = 1.45,
    above = 0xdcebff,
    below = 0x8a9a70,
    /** How soft the edges of the shadows are. */
    soft = 2,
    /** How bright the picture is on film. With 0, all colours are drawn as they are. */
    exposure = 0,
  } = {}): DirectionalLight {
    const haze = low;
    this.add(sky(haze, high));
    this.scene.fog = new Fog(haze, clear, gone);
    const lamp = new DirectionalLight(sunlight, shine);
    const from = new Vector3(...sun).normalize().multiplyScalar(reach * 3);
    lamp.position.set(...middle).add(from);
    lamp.target.position.set(...middle);
    lamp.castShadow = true;
    lamp.shadow.mapSize.set(map, map);
    lamp.shadow.radius = soft;
    lamp.shadow.normalBias = reach / 300;
    Object.assign(lamp.shadow.camera, {
      left: -reach,
      right: reach,
      top: reach,
      bottom: -reach,
      near: reach,
      far: reach * 5,
    });
    this.shadows = true;
    this.exposure = exposure;
    this.add(lamp, lamp.target, new HemisphereLight(above, below, fill));
    return lamp;
  }

  /** A real place at night: a round piece of ground that fades into the dark, and light from one side. */
  outdoors(y: number, radius: number, { role = 'land' as Role, share = 0.3, light = [-3, 5, 4] as Point } = {}): Mesh {
    this.light(light);
    const dark = this.color('ground');
    return this.add(island(y, radius, between(dark, this.color(role), share), dark));
  }

  stars(count = 1400): Points {
    return this.add(stars(count, 60, new Color(0xffffff)));
  }

  shine(size: number, color: Color, opacity = 1): Sprite {
    return this.add(shine(size, color, opacity));
  }

  dispose(): void {
    this.names.dispose();
    disposeOf(this.scene);
    // A thing may wear another finish now than the one it had.
    for (const material of this.finishes) material.dispose();
    this.around?.dispose();
  }
}

/** An arrow that takes a whole vector: its direction, and its length times a scale. */
export class Force extends Arrow {
  private readonly from = new Vector3();
  private readonly way = new Vector3();

  /** Starts at `x, y, z`. `gap` keeps it clear of the thing that it starts from. */
  set(x: number, y: number, z: number, dx: number, dy: number, dz: number, scale = 1, gap = 0): void {
    const length = this.way.set(dx, dy, dz).length();
    if (length > 0) this.way.divideScalar(length);
    else this.way.copy(UP);
    this.point(this.from.set(x, y, z), gap, this.way, length * scale);
  }
}

/** A path that grows behind a thing. It keeps points only as often as needed. */
export class Path extends Ribbon {
  spacing: number;
  private readonly last = new Vector3();
  private readonly here = new Vector3();
  private started = false;

  constructor(most: number, color: Color, width: number, spacing: number) {
    super(most, color, width);
    this.spacing = spacing;
  }

  restart(): void {
    this.empty();
    this.started = false;
  }
  /** Call this after each step of the physics. */
  grow(x: number, y: number, z: number): void {
    this.here.set(x, y, z);
    if (!this.started) this.last.copy(this.here);
    this.started = true;
    if (this.here.distanceTo(this.last) < this.spacing) return;
    this.addPiece(this.last, this.here);
    this.last.copy(this.here);
  }
  /** Call this for every picture, so the path reaches the thing itself. */
  reach(x: number, y: number, z: number): void {
    if (this.started) this.setLiveEnd(this.last, this.here.set(x, y, z));
  }
}

/** Shows one part of a lab: makes its scene, and draws it as often as needed. It never moves the physics itself. */
export class LabScene<P extends object, S extends object> {
  private readonly model: LabModel<P, S>;
  private readonly events: SceneEvents;
  private readonly stage: Stage;
  private readonly viewpoint: Viewpoint;
  private readonly kit: Kit;
  private readonly drawing: Drawing<P, S>;
  private readonly handles: Handles;
  private readonly ground: Color;
  private readonly unsubscribe: () => void;
  private launches = -1;
  /** Everything that stands over the scene, and what tells when it has another size. */
  private readonly over: Element[];
  private readonly watch: ResizeObserver;

  /** While "Sound" is on. */
  private player: SoundPlayer | null = null;
  private heard = -1;

  constructor(host: HTMLElement, model: LabModel<P, S>, ground: Ground, make: SceneMaker<P, S>, events: SceneEvents) {
    this.model = model;
    this.events = events;
    this.ground = token(`--${ground}`);
    this.stage = new Stage(host, {
      frame: (seconds) => this.draw(seconds),
      resize: (width, height) => {
        this.viewpoint.resize(width, height);
        this.measure();
        this.sizeLines();
      },
      lost: () => events.onLost(),
    });
    const { views, middle = [0, 0, 0], nearest, farthest = 20, fromBelow, ball } = model.part;
    const tell = () => events.onView(this.viewpoint.current, this.viewpoint.axes());
    this.viewpoint = new Viewpoint(
      this.stage.canvas,
      { views, middle, farthest, ...(nearest && { nearest }), ...(fromBelow && { fromBelow }), ...(ball && { ball }) },
      this.stage.invalidate,
      tell,
    );
    this.kit = new Kit(ground, new ArrowNames(host), this.viewpoint);
    this.kit.redraw = this.stage.invalidate;
    this.over = [...(host.parentElement?.querySelectorAll('.over > *, .slow, .views') ?? [])];
    this.watch = new ResizeObserver(() => {
      this.measure();
      this.stage.invalidate();
    });
    for (const part of this.over) this.watch.observe(part);
    this.measure();
    this.drawing = make(this.kit);
    if (this.kit.shadows) this.stage.allowShadows();
    if (this.kit.exposure) this.stage.film(this.kit.exposure);
    this.handles = new Handles(
      host,
      this.stage.canvas,
      this.kit.handles,
      () => this.kit.camera,
      (values, same) => {
        const { params } = model.getStatus();
        // biome-ignore lint/suspicious/noExplicitAny: which settings a part has is known only to the part itself
        const next: Record<string, number> = settle(model.part.controls as any, values);
        const now = params as Record<string, number>;
        if (Object.keys(next).some((key) => next[key] !== now[key])) model.change(next as Partial<P>, false, same);
      },
      this.kit.holds,
      // Nobody holds a pedal down to see nothing happen.
      () => {
        if (model.getStatus().paused) model.playOrPause();
      },
    );
    // Paths are drawn while they are flown. A run that began before this scene did would have half a path.
    if (model.runner.tick > 0) model.startOver();
    model.runner.onStep = (state) => this.drawing.step?.(state, model.getStatus().params, model.time);
    this.stage.canvas.addEventListener('pointerdown', this.skip);
    this.stage.canvas.addEventListener('wheel', this.skip, { passive: true });
    this.unsubscribe = model.subscribe(this.follow);
    this.show(0);
    this.follow();
  }

  /** Where the part's sound goes from now on, or nowhere. */
  listen(player: SoundPlayer | null): void {
    this.player = player;
    this.heard = -1;
    this.stage.invalidate();
  }

  show(view: number): void {
    if (this.viewpoint.away) this.skip();
    this.viewpoint.show(view);
    this.events.onView(view, this.viewpoint.axes());
  }

  /** Whoever takes hold of the scene wants to look for themselves. */
  private readonly skip = (): void => {
    if (!this.viewpoint.away) return;
    this.viewpoint.comeBack();
    this.model.skipMoment();
  };

  dispose(): void {
    this.stage.canvas.removeEventListener('pointerdown', this.skip);
    this.stage.canvas.removeEventListener('wheel', this.skip);
    this.unsubscribe();
    this.watch.disconnect();
    this.model.runner.onStep = null;
    this.handles.dispose();
    this.viewpoint.dispose();
    this.kit.dispose();
    this.stage.dispose();
  }

  private readonly follow = (): void => {
    const { launches, params } = this.model.getStatus();
    if (launches !== this.launches) this.drawing.begin?.(this.model.runner.curr, params);
    this.launches = launches;
    this.stage.playing = this.model.running;
    // At once: a run that has stopped may draw no more pictures.
    if (!this.model.running) this.player?.quiet();
  };

  /** How much of the picture is free. */
  private measure(): void {
    // The stage has a size before there is a kit.
    if (!this.kit) return;
    const all = this.stage.canvas.getBoundingClientRect();
    const room = { wide: this.stage.width, tall: this.stage.height, top: 0, bottom: 0, corner: this.stage.width };
    for (const part of this.over) {
      const { top, bottom, right, height } = part.getBoundingClientRect();
      if (height === 0) continue;
      if (part.parentElement?.classList.contains('over')) {
        room.top = Math.max(room.top, bottom - all.top);
        room.corner = Math.min(room.corner, all.right - right);
      } else room.bottom = Math.max(room.bottom, all.bottom - top);
    }
    this.kit.room = room;
  }

  private sizeLines(): void {
    this.kit.scene.traverse((object) => {
      if (object instanceof Ribbon) object.resize(this.stage.width, this.stage.height);
    });
  }

  private draw(seconds: number): void {
    const { model, kit } = this;
    model.advance(seconds);
    const { moment } = model.getStatus();
    kit.close = moment && (this.viewpoint.away || this.viewpoint.current === 0);
    if (!moment) this.viewpoint.comeBack();
    this.drawing.draw(model.now, model.getStatus().params, model.time);
    const { sound } = model.part;
    if (this.player && sound) {
      const { params, launches } = model.getStatus();
      const tick = model.runner.tick;
      // From the latest step, not from the blend that is drawn: a number that starts as "none yet" would blend into nonsense.
      this.player.draw(sound(model.runner.curr, params), launches, model.running, tick !== this.heard);
      this.heard = tick;
    }
    this.stage.shading = kit.shading;
    this.viewpoint.shoot((camera) => {
      this.stage.render(kit.scene, camera, this.ground);
      kit.names.draw(camera, this.stage.width, this.stage.height, kit.turning);
    });
  }
}
