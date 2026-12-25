import * as THREE from 'three';
import { ribbonMaterial } from './materials.ts';

export const UP = new THREE.Vector3(0, 1, 0);
export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The 3D scene reads its colours from tokens.css, so the canvas and the page can't drift apart. */
export function token(name: string, from: Element = document.body) {
  const v = getComputedStyle(from).getPropertyValue(name).trim();
  if (!v) throw new Error(`tokens.css has no ${name}`);
  return new THREE.Color(v);
}

export class NoWebGL extends Error {}
export interface Timing { work: number[]; gap: number[] }

/** Owns the canvas, the camera and the frame loop. Draws only while playing, on screen and in a visible tab. */
export class Stage {
  readonly renderer: THREE.WebGLRenderer; readonly camera: THREE.PerspectiveCamera;
  width = 1; height = 1; timing?: Timing; frames = 0;
  private raf = 0; private then = 0; private onScreen = true; private playing_ = true; private gone = false; private watchers: { disconnect(): void }[] = [];
  onFrame: (dt: number) => void = () => {}; onResize: () => void = () => {}; onLost: () => void = () => {};

  constructor(readonly host: HTMLElement, readonly canvas: HTMLCanvasElement, fov: number, dprCap = 1.5) {
    // Ask for the context first: three.js logs an error of its own when there is none.
    const context = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'default' });
    if (!context) throw new NoWebGL('WebGL 2 is not available');
    this.renderer = new THREE.WebGLRenderer({ canvas, context, antialias: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, dprCap)); this.renderer.autoClear = false;
    this.camera = new THREE.PerspectiveCamera(fov, 1, 0.05, 200);
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); if (!this.gone) { this.stop(); this.onLost(); } });
    const size = new ResizeObserver(() => this.resize()); size.observe(host); this.watchers.push(size);
    const seen = new IntersectionObserver(([e]) => { this.onScreen = e.isIntersecting; this.schedule(); }); seen.observe(host); this.watchers.push(seen);
    document.addEventListener('visibilitychange', this.schedule);
    if (new URLSearchParams(location.search).has('timing')) { this.timing = { work: [], gap: [] }; (window as unknown as { stageTiming: Timing }).stageTiming = this.timing; }
  }
  get playing() { return this.playing_; }
  set playing(p: boolean) { this.playing_ = p; this.schedule(); }
  /** Draw one frame even while paused, for example after the camera moves. */
  invalidate = () => { if (!this.raf && !this.gone) this.raf = requestAnimationFrame(this.tick); };
  private schedule = () => { if (this.playing_ && this.onScreen && !document.hidden) this.invalidate(); };
  private tick = (now: number) => {
    this.raf = 0; if (this.gone) return;
    const gap = now - this.then, dt = gap > 250 ? 1 / 60 : gap / 1000; this.then = now; // coming back from a pause is not a long frame
    const t0 = performance.now(); this.onFrame(this.playing_ ? dt : 0); this.frames++;
    if (this.timing) { this.timing.work.push(performance.now() - t0); this.timing.gap.push(gap); }
    this.schedule();
  };
  resize() {
    const w = this.host.clientWidth, h = this.host.clientHeight; if (!w || !h) return;
    this.width = w; this.height = h; this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.onResize(); this.camera.updateProjectionMatrix(); this.invalidate();
  }
  private stop() { cancelAnimationFrame(this.raf); this.raf = 0; this.playing_ = false; }
  dispose() { this.stop(); this.gone = true; this.watchers.forEach(w => w.disconnect()); document.removeEventListener('visibilitychange', this.schedule); this.renderer.dispose(); if (!this.renderer.getContext().isContextLost()) this.renderer.forceContextLoss(); }
}

/** Frees every geometry and material under an object. Whoever built the scene calls this. */
export function disposeScene(root: THREE.Object3D) {
  root.traverse(o => { const m = o as THREE.Mesh; m.geometry?.dispose(); for (const x of [m.material].flat()) if (x) { (x as THREE.SpriteMaterial).map?.dispose(); x.dispose(); } });
}

/** A growing path. One buffer can be drawn by several scenes, each in its own colour. */
export class Ribbon {
  static quad = [0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0];
  readonly geo = new THREE.InstancedBufferGeometry(); n = 0;
  private data: Float32Array; private buf: THREE.InstancedInterleavedBuffer;
  constructor(readonly cap: number) {
    this.data = new Float32Array(cap * 7); this.buf = new THREE.InstancedInterleavedBuffer(this.data, 7).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedInterleavedBuffer;
    this.geo.setAttribute('position', new THREE.Float32BufferAttribute(Ribbon.quad, 3)); this.geo.setIndex([0, 1, 2, 0, 2, 3]);
    this.geo.setAttribute('a', new THREE.InterleavedBufferAttribute(this.buf, 3, 0)); this.geo.setAttribute('b', new THREE.InterleavedBufferAttribute(this.buf, 3, 3)); this.geo.setAttribute('birth', new THREE.InterleavedBufferAttribute(this.buf, 1, 6));
    this.geo.instanceCount = 0;
  }
  add(ax: number, ay: number, az: number, bx: number, by: number, bz: number, birth = 0) {
    const i = (this.n % this.cap) * 7, d = this.data; d[i] = ax; d[i + 1] = ay; d[i + 2] = az; d[i + 3] = bx; d[i + 4] = by; d[i + 5] = bz; d[i + 6] = birth;
    this.n++; this.geo.instanceCount = Math.min(this.n, this.cap); this.buf.addUpdateRange(i, 7); this.buf.needsUpdate = true;
  }
  clear() { this.n = 0; this.geo.instanceCount = 0; }
  copy(o: Ribbon) { this.data.set(o.data); this.n = o.n; this.geo.instanceCount = o.geo.instanceCount; this.buf.clearUpdateRanges(); this.buf.needsUpdate = true; }
  mesh(o: Parameters<typeof ribbonMaterial>[0]) { const m = new THREE.Mesh(this.geo, ribbonMaterial(o)); m.frustumCulled = false; return m as THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; }
}
/** Ribbon and glow shaders need the size of the picture and the time. */
export function updateShaders(root: THREE.Object3D, w: number, h: number, now: number) {
  root.traverse(o => { const u = ((o as THREE.Mesh).material as THREE.ShaderMaterial | undefined)?.uniforms; if (u?.half_) u.half_.value.set(w / 2, h / 2); if (u?.now) u.now.value = now; });
}

export function lines(points: THREE.Vector3[][], color: THREE.Color, opacity = 1) {
  const pairs: THREE.Vector3[] = []; for (const l of points) for (let i = 1; i < l.length; i++) pairs.push(l[i - 1], l[i]);
  return new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pairs), new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity }));
}
/** Small cones that show which way each line points. */
export function heads(at: [THREE.Vector3, THREE.Vector3][], size: number, color: THREE.Color) {
  const m = new THREE.InstancedMesh(new THREE.ConeGeometry(size * 0.38, size, 10), new THREE.MeshBasicMaterial({ color }), at.length), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
  at.forEach(([p, d], i) => m.setMatrixAt(i, new THREE.Matrix4().compose(p, q.setFromUnitVectors(UP, d.clone().normalize()), one))); m.frustumCulled = false; return m;
}
/** A dipole line, r = L cos²(latitude), from ground to ground. North is +y. */
export function dipoleLine(L: number, lon: number, steps = 72, from = 1) {
  const end = Math.acos(Math.sqrt(from / L)), out: THREE.Vector3[] = [];
  for (let i = 0; i <= steps; i++) { const a = -end + 2 * end * i / steps, r = L * Math.cos(a) ** 2; out.push(new THREE.Vector3(r * Math.cos(a) * Math.cos(lon), r * Math.sin(a), -r * Math.cos(a) * Math.sin(lon))); }
  return out;
}
export function graticule(r: number, color: THREE.Color, opacity: number) {
  const all: THREE.Vector3[][] = [], at = (lat: number, lon: number) => new THREE.Vector3(r * Math.cos(lat) * Math.cos(lon), r * Math.sin(lat), r * Math.cos(lat) * Math.sin(lon));
  for (let lat = -60; lat <= 60; lat += 30) all.push(Array.from({ length: 97 }, (_, i) => at(lat * Math.PI / 180, i * Math.PI / 48)));
  for (let m = 0; m < 12; m++) all.push(Array.from({ length: 41 }, (_, i) => at((-80 + i * 4) * Math.PI / 180, m * Math.PI / 6)));
  return lines(all, color, opacity);
}

/** A 3D arrow. The head keeps its size, so a short push still reads as an arrow. The push is thicker than the motion arrow. */
export class Arrow {
  readonly group = new THREE.Group(); readonly tip = new THREE.Vector3(); /** just past the tip, for a label */ readonly beyond = new THREE.Vector3(); private shaft: THREE.Mesh; private head: THREE.Mesh; private headLen: number;
  constructor(color: THREE.Color, size: number, broad = false) {
    const m = new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true }), r = size * (broad ? 0.055 : 0.026); this.headLen = size * (broad ? 0.34 : 0.26);
    this.shaft = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 10), m); this.head = new THREE.Mesh(new THREE.ConeGeometry(size * (broad ? 0.17 : 0.085), this.headLen, 16), m);
    this.shaft.renderOrder = this.head.renderOrder = 5; this.group.add(this.shaft, this.head);
  }
  set(at: THREE.Vector3, dir: THREE.Vector3, length: number) {
    const body = Math.max(length - this.headLen, 0.001); this.shaft.scale.y = body; this.shaft.position.y = body / 2; this.head.position.y = body + this.headLen / 2;
    this.group.position.copy(at); this.group.quaternion.setFromUnitVectors(UP, dir); this.tip.copy(at).addScaledVector(dir, body + this.headLen); this.beyond.copy(this.tip).addScaledVector(dir, this.headLen * 0.8);
  }
}

/** Words pinned to points in the scene. They repeat what the page already says in text, so they are hidden from screen readers. */
export class Labels {
  private items: { el: HTMLElement; at: () => THREE.Vector3 | null; from?: THREE.Vector3; dy: number; w: number }[] = []; private v = new THREE.Vector3();
  constructor(readonly host: HTMLElement) { host.setAttribute('aria-hidden', 'true'); }
  /** `from` is the foot of the arrow a label names. The label keeps clear of it even when the arrow points straight at the viewer. */
  add(text: string, cls: string, at: () => THREE.Vector3 | null, o: { from?: THREE.Vector3; dy?: number } = {}) { const el = document.createElement('span'); el.textContent = text; el.className = cls; this.host.append(el); this.items.push({ el, at, from: o.from, dy: o.dy ?? 0, w: 0 }); return el; }
  draw(camera: THREE.Camera, w: number, h: number) {
    let near: { x: number; y: number; half: number } | undefined;
    for (const i of this.items) {
      const p = i.at(); i.el.hidden = !p; if (!p) continue; i.w ||= i.el.offsetWidth; const half = i.w / 2;
      this.v.copy(p).project(camera); let x = (this.v.x + 1) / 2 * w, y = (1 - this.v.y) / 2 * h + i.dy; i.el.hidden = x < 0 || x > w || y < 0 || y > h;
      if (i.from) {
        this.v.copy(i.from).project(camera); const fx = (this.v.x + 1) / 2 * w, fy = (1 - this.v.y) / 2 * h, far = Math.hypot(x - fx, y - fy), ux = far > 1 ? (x - fx) / far : 0, uy = far > 1 ? (y - fy) / far : -1;
        const need = THREE.MathUtils.clamp(h * 0.05, 20, 40) + Math.abs(ux) * half + Math.abs(uy) * 8; if (far < need) { x = fx + ux * need; y = fy + uy * need; }
        if (near && Math.abs(x - near.x) < half + near.half + 4 && Math.abs(y - near.y) < 20) y = near.y + (y < near.y ? -20 : 20); // two arrows close together: keep both words readable
        if (!i.el.hidden) near = { x, y, half };
      }
      x = THREE.MathUtils.clamp(x, half + 6, w - half - 6); i.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
    }
  }
  clear() { this.host.replaceChildren(); this.items = []; }
}
