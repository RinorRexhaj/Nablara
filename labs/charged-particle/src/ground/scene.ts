import { disposeOf, Stage, type View } from '@nablara/scene';
import { type LandModel, loadLand } from '@nablara/scene/land';
import { Fog, MathUtils, Scene, Vector3 } from 'three';
import type { SceneEvents } from '../flight-scene.ts';
import { AirScene, cloudPicture, HEIGHTS, NIGHT } from './air.ts';
import { Curtains, FIRST } from './curtains.ts';
import { LOW, NightLake } from './lake.ts';
import { LookAround } from './look-around.ts';
import { FASTER, type GroundModel, type Kind } from './model.ts';
import { GasNames, HeightMarks } from './names.ts';

/** Where the viewer looks at first, in degrees from +x toward +z: over the lowest part of the hills. */
const HEADING = 212;
/** Metres. The viewer stands on the ice. */
const EYE = new Vector3(13.2, 1.6, 5);
/** Degrees. The lights are tall, so this view shows more of the sky than those of the other labs, and looks up a little. */
const [FIELD, TILT] = [50, 14];
/** In the haze of the sky, the hills far away are as dark as this. */
const FAR = LOW.clone().multiplyScalar(0.75);
/** Where the names stand: three places on the line that the first curtain hangs from. */
const [RED_AT, GREEN_AT, PURPLE_AT] = [FIRST[6], FIRST[5], FIRST[4]] as [Place, Place, Place];
type Place = readonly [number, number];
/** Seconds until the camera has come down out of the light, and the longest frame that counts. */
const [ARRIVES, LONGEST_FRAME] = [2.2, 0.05];
/** Seconds on the ground until the air inside the lights is made ready, when the camera has long come to rest. */
const SETTLED = 3;

/** Seconds from one picture to the other, and how much of that is over when they change places. */
const [GOES, SWAPS] = [1.7, 0.5];
/** How much closer the camera is at first, inside the lights. */
const CLOSER = 1.9;

export const VIEWS: readonly View[] = ['From the ground', 'Up close'].map((name) => ({
  name,
  from: [0, 0, 1],
  fit: [1, 1],
}));

/** Fetches the hills and trees, or gives those that are here already. Called early, they are there when someone comes down. */
export const fetchLand = (): Promise<LandModel | null> => loadLand('alps');

const smooth = (share: number) => share * share * (3 - 2 * share);
const motionIsOff = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Draws "From the ground": the northern lights over a frozen lake, 400 km away. And "Up close": the air inside them. Both share
 * one canvas, and the camera goes from one to the other through the light.
 */
export class GroundScene {
  private readonly model: GroundModel;
  private readonly events: SceneEvents;
  private readonly scene = new Scene();
  private readonly stage: Stage;
  private readonly look: LookAround;
  private readonly names: GasNames;
  private readonly lake = new NightLake(HEADING);
  private readonly curtains = new Curtains(HEADING);
  private readonly unsubscribe: () => void;
  /** Which light of the model is in the picture. */
  private shown = -1;
  /** The camera is on its way down out of the light. */
  private arrival: { seconds: number; there: (() => void) | null } | null = null;
  /** The air inside the lights, once someone has looked at it. */
  private air: { scene: AirScene; marks: HeightMarks } | null = null;
  /** The camera is on its way there or back. */
  private going: { close: boolean; seconds: number } | null = null;
  /** The light that hides how one picture takes the place of the other. */
  private readonly veil = document.createElement('div');
  private gone = false;
  private readonly later: ReturnType<typeof setTimeout>;

  constructor(host: HTMLElement, model: GroundModel, events: SceneEvents) {
    this.model = model;
    this.events = events;
    this.stage = new Stage(host, {
      frame: (seconds) => this.draw(seconds),
      resize: (width, height) => {
        this.look.resize(width, height);
        this.air?.scene.resize(width, height);
        this.air?.marks.fit();
      },
      lost: () => events.onLost(),
    });
    const { canvas, invalidate } = this.stage;
    this.look = new LookAround(canvas, { at: EYE, heading: HEADING, tilt: TILT, field: FIELD }, invalidate, this.tell);
    this.names = new GasNames(host);
    this.names.add('red', 'oxygen', '--phys-glow-high');
    this.names.add('green', 'oxygen', '--phys-glow');
    this.names.add('purple', 'nitrogen', '--phys-glow-low');
    this.scene.fog = new Fog(FAR, 25, 190);
    this.scene.add(this.lake, this.curtains);
    fetchLand().then((hills) => {
      if (!hills || this.gone) return;
      this.lake.settle(hills);
      invalidate();
    });
    this.veil.className = 'veil';
    this.veil.hidden = true;
    host.append(this.veil);
    model.look(false);
    this.unsubscribe = model.subscribe(this.follow);
    this.follow();
    this.tell();
    this.later = setTimeout(this.readyAir, SETTLED * 1000);
  }

  /** So that nobody waits for the air when they ask for it: it is made before, and its pictures go to the graphics chip. */
  private readonly readyAir = async (): Promise<void> => {
    await cloudPicture.begin();
    if (this.gone || this.air || this.going) return;
    this.air = this.makeAir();
    this.air.scene.awake = false;
    this.air.marks.hidden = true;
    this.stage.ready(this.air.scene.scene, this.air.scene.camera);
  };

  /** Goes to the ground or into the light. Asked again on the way, it is there at once. */
  show(view: number): void {
    const close = view === 1;
    this.land();
    if (close !== this.close && !this.going && !motionIsOff()) {
      this.going = { close, seconds: 0 };
      this.veil.hidden = false;
      this.stage.playing = this.playing;
      return;
    }
    this.arrive();
    this.enter(close);
    if (close) this.air?.scene.show();
    else this.look.back();
    this.tell();
  }

  /** Whether the air inside the lights is in the picture, or will be when the camera is there. */
  private get close(): boolean {
    return this.model.getStatus().close;
  }

  /** Puts the other picture on the canvas. */
  private enter(close: boolean): void {
    if (close && !this.air) this.air = this.makeAir();
    this.look.asleep = close;
    this.names.hidden = close;
    if (this.air) {
      this.air.scene.awake = close;
      this.air.marks.hidden = !close;
      this.shown = -1;
    }
    this.model.look(close);
    // The page has the words for the new picture by then.
    requestAnimationFrame(() => {
      this.air?.marks.fit();
      this.stage.invalidate();
    });
  }

  private makeAir(): { scene: AirScene; marks: HeightMarks } {
    const { canvas, width, height } = this.stage;
    // Made ready ahead of time, it is not in the picture yet, so there is nothing to draw anew.
    const changed = () => {
      if (this.close) this.stage.invalidate();
    };
    const scene = new AirScene(canvas, changed, this.tell);
    scene.resize(width, height);
    scene.show();
    return { scene, marks: new HeightMarks(canvas.parentElement as HTMLElement, HEIGHTS) };
  }

  /** The camera is where it was going to. */
  private arrive(): void {
    if (!this.going || this.gone) return;
    const { close } = this.going;
    this.going = null;
    this.veil.hidden = true;
    this.look.peer(0, 0, 0);
    if (this.air) this.air.scene.zoom = 1;
    if (close !== this.close) this.enter(close);
    this.stage.playing = this.playing;
  }

  /** One frame of the way into the light or out of it. */
  private go(seconds: number): void {
    if (!this.going) return;
    this.going.seconds += Math.min(seconds, LONGEST_FRAME);
    const { close } = this.going;
    const share = this.going.seconds / GOES;
    if (share >= 1) {
      this.arrive();
      this.tell();
      return;
    }
    if (share >= SWAPS && close !== this.close) {
      this.enter(close);
      this.tell();
    }
    // From 0 to 1 on the way to where they change places, and back to 0 after it.
    const [before, after] = [share / SWAPS, (1 - share) / (1 - SWAPS)];
    const near = Math.min(before, after);
    this.veil.style.opacity = `${smooth(MathUtils.clamp((near - 0.45) / 0.5, 0, 1))}`;
    if (this.close) {
      if (this.air) this.air.scene.zoom = CLOSER ** smooth(near);
    } else {
      const to = this.curtains.toward(GREEN_AT, this.model.heights.green);
      const heading = MathUtils.radToDeg(Math.atan2(to.z, to.x));
      this.look.peer(near, heading, MathUtils.radToDeg(Math.asin(to.y)));
    }
  }

  /** The camera comes down out of the light. `there` runs once the first picture is on the screen. */
  fly(there: () => void): () => void {
    this.model.headStart();
    this.arrival = { seconds: 0, there };
    this.look.lower(0);
    this.stage.playing = this.playing;
    return () => this.land();
  }

  private land(): void {
    if (!this.arrival || this.gone) return;
    this.arrival = null;
    this.look.lower(1);
    this.stage.playing = this.playing;
  }

  private get playing(): boolean {
    return !this.model.getStatus().paused || !!this.arrival || !!this.going;
  }

  dispose(): void {
    this.gone = true;
    clearTimeout(this.later);
    this.unsubscribe();
    this.look.dispose();
    this.names.dispose();
    this.air?.scene.dispose();
    this.air?.marks.dispose();
    this.veil.remove();
    this.curtains.forget();
    disposeOf(this.scene);
    this.stage.dispose();
  }

  private readonly tell = (): void => {
    const { air, close } = this;
    if (close && air) {
      this.events.onView(air.scene.turned ? -1 : 1, air.scene.axes());
      return;
    }
    const { matrixWorld } = this.look.camera;
    const column = (i: number) => new Vector3().setFromMatrixColumn(matrixWorld, i).toArray();
    this.events.onView(this.look.turned ? -1 : 0, { right: column(0), up: column(1), toward: column(2) });
  };

  private readonly follow = (): void => {
    const { model, curtains, names } = this;
    const { named } = model.getStatus();
    const { edge, green, red } = model.heights;
    const name = (color: Kind, gas: string, km: number, at: Place) =>
      names.set(
        color,
        `${gas}, ${Math.round(km / 5) * 5} km up`,
        named.includes(color) ? curtains.toward(at, km) : null,
      );
    name('red', 'Oxygen', red, RED_AT);
    name('green', 'Oxygen', green, GREEN_AT);
    name('purple', 'Nitrogen', edge, PURPLE_AT);
    this.stage.playing = this.playing;
    this.stage.invalidate();
  };

  private draw(seconds: number): void {
    const { model, stage, look, curtains, arrival } = this;
    model.advance(seconds);
    this.go(seconds);
    if (arrival) {
      arrival.seconds += Math.min(seconds, LONGEST_FRAME);
      look.lower(Math.min(1, arrival.seconds / ARRIVES));
      if (arrival.seconds >= ARRIVES) this.land();
      // The first picture takes longer, because everything is made ready for it. The next frame begins once it is on the screen.
      if (arrival.there) requestAnimationFrame(arrival.there);
      arrival.there = null;
    }
    curtains.time = model.time * FASTER;
    if (this.shown !== model.changes) {
      this.shown = model.changes;
      curtains.shine(model.sky);
      this.lake.light = curtains.tint;
      if (this.close) this.air?.scene.shine(model.sky, curtains.tint);
    }
    if (this.close && this.air) {
      const { scene, marks } = this.air;
      scene.draw(model.column, model.time, FASTER);
      stage.render(scene.scene, scene.camera, NIGHT);
      marks.draw(scene.camera, stage.height);
      return;
    }
    stage.render(this.scene, look.camera, LOW);
    this.names.draw(look.camera, stage.width, stage.height);
  }
}
