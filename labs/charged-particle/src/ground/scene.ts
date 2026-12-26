import { disposeOf, Stage, type View } from '@nablara/scene';
import { type LandModel, loadLand } from '@nablara/scene/land';
import { Fog, Scene, Vector3 } from 'three';
import type { SceneEvents } from '../flight-scene.ts';
import { Curtains, FIRST } from './curtains.ts';
import { LOW, NightLake } from './lake.ts';
import { LookAround } from './look-around.ts';
import { FASTER, type GroundModel, type Kind } from './model.ts';
import { GasNames } from './names.ts';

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

export const VIEWS: readonly View[] = [{ name: 'From the ground', from: [0, 0, 1], fit: [1, 1] }];

/** Fetches the hills and trees, or gives those that are here already. Called early, they are there when someone comes down. */
export const fetchLand = (): Promise<LandModel | null> => loadLand('alps');

/** Draws "From the ground": the northern lights over a frozen lake, 400 km away. */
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
  private gone = false;

  constructor(host: HTMLElement, model: GroundModel, events: SceneEvents) {
    this.model = model;
    this.events = events;
    this.stage = new Stage(host, {
      frame: (seconds) => this.draw(seconds),
      resize: (width, height) => this.look.resize(width, height),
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
    this.unsubscribe = model.subscribe(this.follow);
    this.follow();
    this.tell();
  }

  /** Looks at the lights again. There is only one view here. */
  show(_view: number): void {
    this.look.back();
    this.tell();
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
    return !this.model.getStatus().paused || !!this.arrival;
  }

  dispose(): void {
    this.gone = true;
    this.unsubscribe();
    this.look.dispose();
    this.names.dispose();
    this.curtains.forget();
    disposeOf(this.scene);
    this.stage.dispose();
  }

  private readonly tell = (): void => {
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
    }
    stage.render(this.scene, look.camera, LOW);
    this.names.draw(look.camera, stage.width, stage.height);
  }
}
