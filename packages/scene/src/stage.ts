import {
  ACESFilmicToneMapping,
  type Camera,
  type Color,
  type Mesh,
  PCFShadowMap,
  type Scene,
  type Texture,
  WebGLRenderer,
} from 'three';

/** This browser can't draw 3D at all. */
export class NoWebGL extends Error {}

export interface StageEvents {
  /** Draw one frame. `seconds` is 0 when nothing should move, for example after a resize. */
  frame(seconds: number): void;
  resize(width: number, height: number): void;
  /** The browser took the graphics memory away. Dispose of the stage and make a new one to start again. */
  lost(): void;
}

/** What a scene is drawn on: the pale bench, the real world at night, or by day. Every colour has a value for each. */
export type Ground = 'bench' | 'world' | 'day';

/** Above this the picture gets slower, not visibly sharper. */
const MAX_PIXEL_RATIO = 1.5;

/** One scene's canvas and frame loop. It runs only while playing, on screen and in a visible tab. */
export class Stage {
  /** Made here and never reused: a canvas that lost its context can't get another one. */
  readonly canvas = document.createElement('canvas');
  width = 1;
  height = 1;
  private readonly host: HTMLElement;
  private readonly events: StageEvents;
  private readonly renderer: WebGLRenderer;
  private readonly sizes: ResizeObserver;
  private readonly sight: IntersectionObserver;
  /** Matches as long as the screen has as many pixels as now. */
  private sharpness: MediaQueryList | null = null;
  private request = 0;
  /** Time of the last frame, or null after a break, so that a break doesn't count as a long frame. */
  private last: number | null = null;
  private running = false;
  private onScreen = true;
  private disposed = false;

  constructor(host: HTMLElement, events: StageEvents) {
    this.host = host;
    this.events = events;
    // Ask for the context first, because three.js logs an error of its own when there is none.
    const context = this.canvas.getContext('webgl2', { antialias: true, alpha: false });
    if (!context) throw new NoWebGL('WebGL 2 is not available');
    this.renderer = new WebGLRenderer({ canvas: this.canvas, context });
    // So that a scene can cut a body open.
    this.renderer.localClippingEnabled = true;
    this.watchSharpness();
    this.canvas.setAttribute('aria-hidden', 'true'); // the page says the same in words
    this.canvas.addEventListener('webglcontextlost', this.lose);
    host.prepend(this.canvas);
    this.sizes = new ResizeObserver(() => this.fit());
    this.sizes.observe(host);
    this.sight = new IntersectionObserver(([entry]) => {
      this.onScreen = entry?.isIntersecting ?? true;
      this.invalidate();
    });
    this.sight.observe(host);
    document.addEventListener('visibilitychange', this.invalidate);
  }

  /** Things may stand in each other's light. It costs a second drawing of everything that does. */
  allowShadows(): void {
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
  }

  /** Whether the next picture works its shadows out again, or keeps those of the last one. */
  set shading(again: boolean) {
    this.renderer.shadowMap.autoUpdate = again;
  }

  /**
   * Bright light fades out softly toward white, as on film, instead of being cut off. `exposure` makes all of it lighter or darker.
   * Haze and whatever has `toneMapped` off keep their colours.
   */
  film(exposure: number): void {
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = exposure;
  }

  set playing(playing: boolean) {
    this.running = playing;
    this.invalidate();
  }

  /** Draws one more frame, even while paused. */
  readonly invalidate = (): void => {
    if (!this.request && !this.disposed) this.request = requestAnimationFrame(this.tick);
  };

  /** Draws this frame at once, for a page that moves together with the picture. `now` is the time the browser gave its frame. */
  drawNow(now: number): void {
    if (this.disposed) return;
    cancelAnimationFrame(this.request);
    this.tick(now);
  }

  /** Draws a scene on its ground. `from` and `to` limit it to an upright strip, as shares of the width from the left. */
  render(scene: Scene, camera: Camera, ground: Color, from = 0, to = 1): void {
    this.renderer.setScissorTest(from > 0 || to < 1);
    this.renderer.setScissor(from * this.width, 0, (to - from) * this.width, this.height);
    this.renderer.setClearColor(ground);
    this.renderer.render(scene, camera);
  }

  /** Gets a scene ready that will be drawn later: its programs and pictures go to the graphics chip now. */
  ready(scene: Scene, camera: Camera): void {
    if (this.disposed) return;
    this.renderer.compile(scene, camera);
    scene.traverse((object) => {
      const { map } = ((object as Mesh).material ?? {}) as { map?: Texture | null };
      if (map) this.renderer.initTexture(map);
    });
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.request);
    this.sizes.disconnect();
    this.sight.disconnect();
    this.sharpness?.removeEventListener('change', this.resharpen);
    document.removeEventListener('visibilitychange', this.invalidate);
    this.canvas.removeEventListener('webglcontextlost', this.lose);
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.canvas.remove();
  }

  private readonly tick = (now: number): void => {
    this.request = 0;
    const seconds = this.running && this.last !== null ? (now - this.last) / 1000 : 0;
    this.events.frame(seconds);
    const goOn = this.running && this.onScreen && !document.hidden;
    this.last = goOn ? now : null;
    if (goOn) this.invalidate();
  };

  /** The page was zoomed, or moved to another screen. That can leave its size as it was. */
  private readonly resharpen = (): void => {
    this.watchSharpness();
    this.fit();
  };

  /** A question about one number of pixels, so every change needs a new one. */
  private watchSharpness(): void {
    this.sharpness?.removeEventListener('change', this.resharpen);
    this.sharpness = matchMedia(`(resolution: ${devicePixelRatio}dppx)`);
    this.sharpness.addEventListener('change', this.resharpen);
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, MAX_PIXEL_RATIO));
  }

  private fit(): void {
    const { clientWidth, clientHeight } = this.host;
    if (!clientWidth || !clientHeight) return;
    this.width = clientWidth;
    this.height = clientHeight;
    this.renderer.setSize(clientWidth, clientHeight, false);
    this.events.resize(clientWidth, clientHeight);
    this.events.frame(0); // at once: resizing clears the canvas, and waiting a frame would flash
  }

  private readonly lose = (event: Event): void => {
    event.preventDefault();
    this.running = false;
    this.events.lost();
  };
}
