import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CHAMBER, EARTH_R, START_L, fieldAt, gyroRadius, type State } from '../../../charged-particle/solver.ts';
import { airMaterial, needleMaterial } from '../scene/materials.ts';
import { Arrow, Labels, Ribbon, Stage, dipoleLine, disposeScene, heads, lines, token, updateShaders } from '../scene/kit.ts';
import { Fleet, seeded } from '../scene/fleet.ts';
import { globe } from '../scene/globe.ts';
import { Glow } from '../scene/glow.ts';
import type { Lab1, Part } from './model.ts';

export type Look = 'drawn' | 'filings' | 'tracks';
export const VIEWS: Record<Part, { name: string; at: [number, number, number] }[]> = {
  idea: [{ name: '3D', at: [-1.62, 1.0, 2.6] }, { name: 'From the side', at: [0, 0.02, 3.5] }, { name: 'Along the lines', at: [-3.6, 0.02, 0] }],
  world: [{ name: '3D', at: [4.2, 4.3, 7.5] }, { name: 'From the side', at: [0, 0.4, 10.4] }, { name: 'Above the pole', at: [0.6, 10.2, 2.4] }],
};
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

interface Set { scene: THREE.Scene; ground: THREE.Color; plus: THREE.Color; minus: THREE.Color; ball: THREE.Mesh; glyph: THREE.Sprite; signs: Record<string, THREE.Texture>; going: Arrow; push: Arrow; dial: THREE.LineSegments; trail: Ribbon; ghost: Ribbon; trailMesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; ghostMesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; extra: (pos: THREE.Vector3) => void }

/** Draws lab 1. It reads states from the model and never steps the physics itself. */
export class LabView {
  readonly stage: Stage; private orbit: OrbitControls; private sets: Partial<Record<Part, Set>> = {}; private labels: Labels;
  private pos = v(0, 0, 0); private vel = v(0, 0, 0); private dir = v(0, 0, 0); private last = v(0, 0, 0); private fresh = true; private now = 0; private lastLaunch = -9;
  private glow = new Glow(160); private fleet?: Fleet; private others = new Ribbon(9000); private showPush = false; private showGoing = false;
  view = 0; onView: () => void = () => {};

  constructor(host: HTMLElement, canvas: HTMLCanvasElement, labels: HTMLElement, private lab: Lab1, private look: Look = 'drawn', private zoom = 1) {
    this.stage = new Stage(host, canvas, 34); this.orbit = new OrbitControls(this.stage.camera, canvas); this.labels = new Labels(labels);
    this.orbit.enablePan = false; this.orbit.minPolarAngle = 0.2; this.orbit.maxPolarAngle = Math.PI - 0.2;
    this.orbit.addEventListener('start', () => { this.view = -1; this.onView(); }); this.orbit.addEventListener('change', this.stage.invalidate);
    this.stage.onFrame = dt => this.frame(dt); this.stage.onResize = () => { if (this.view >= 0) this.setView(this.view); };
    lab.on(e => { if (e === 'part') this.enter(); if (e === 'launch') this.launch(); if (e === 'landed') this.landed(); if (e === 'pause') { this.stage.playing = !lab.paused; } });
    this.enter(); this.launch(); this.stage.resize();
  }
  private get set() { return this.sets[this.lab.part]!; }

  // ---------- building
  private base(ground: 'bench' | 'world', part: Part): Set {
    const scene = new THREE.Scene(), c = (n: string) => token(`--phys-${n}-${ground}`), size = part === 'idea' ? 0.72 : 1.9, dots = this.look === 'tracks';
    const plus = c('plus'), minus = c('minus');
    const ball = new THREE.Mesh(new THREE.SphereGeometry(part === 'idea' ? 0.036 : 0.085, 24, 16), new THREE.MeshBasicMaterial({ color: plus })); ball.renderOrder = 6; (ball.material as THREE.Material).depthTest = part === 'world';
    const signs = { '1': glyph('+', token(`--${ground}`)), '-1': glyph('−', token(`--${ground}`)) };
    const g = new THREE.Sprite(new THREE.SpriteMaterial({ map: signs['1'], depthTest: false })); g.scale.setScalar(part === 'idea' ? 0.062 : 0.15); g.renderOrder = 7;
    const going = new Arrow(c('going'), 0.42 * size), push = new Arrow(c('push'), 0.42 * size, true);
    const trail = new Ribbon(16000), ghost = new Ribbon(16000), trailMesh = trail.mesh({ color: plus.clone(), width: dots ? 1.9 : 3.5, dots }), ghostMesh = ghost.mesh({ color: plus.clone(), width: dots ? 1.1 : 1.5, opacity: 0.5, dots });
    ghostMesh.renderOrder = 1; trailMesh.renderOrder = 2;
    const dial = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: token(`--${ground}-soft`) }));
    scene.add(trailMesh, ghostMesh, ball, g, going.group, push.group, dial);
    return { scene, ground: token(`--${ground}`), plus, minus, ball, glyph: g, signs, going, push, dial, trail, ghost, trailMesh, ghostMesh, extra: () => {} };
  }

  private buildIdea(): Set {
    const dark = this.look === 'tracks', ground = dark ? 'world' : 'bench', set = this.base(ground, 'idea'), { scene } = set, field = token(`--phys-field-${ground}`), ink = token(`--${ground}-ink`), H = 0.34, floorY = -0.66;
    const rows: THREE.Vector3[][] = [], cones: [THREE.Vector3, THREE.Vector3][] = [];
    [-H, 0, H].forEach((y, i) => [-H, 0, H].forEach((z, k) => { rows.push([v(-1.12, y, z), v(1.12, y, z)]); cones.push([v(-0.45 + ((i + k) % 3) * 0.5, y, z), v(1, 0, 0)]); }));
    scene.add(lines(rows, field, dark ? 0.7 : 0.85), heads(cones, 0.05, field));
    if (dark) { // reference crosses, as etched on the window of a detector
      const marks: THREE.Vector3[][] = []; for (const x of [-0.9, -0.3, 0.3, 0.9]) for (const y of [-0.55, 0.55]) marks.push([v(x - 0.035, y, -0.5), v(x + 0.035, y, -0.5)], [v(x, y - 0.035, -0.5), v(x, y + 0.035, -0.5)]);
      scene.add(lines(marks, ink)); return set;
    }
    // two quiet coils that make the field, standing on a bench
    scene.add(new THREE.HemisphereLight(0xffffff, 0xaab4b8, 2.4)); const lamp = new THREE.DirectionalLight(0xffffff, 1.6); lamp.position.set(-2, 4, 3); scene.add(lamp);
    const body = new THREE.MeshLambertMaterial({ color: token('--bench-body') });
    for (const x of [-1, 1]) { const ring = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.024, 14, 72), body); ring.rotation.y = Math.PI / 2; ring.position.x = x; const foot = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.09, 0.42), body); foot.position.set(x, floorY + 0.045, 0); scene.add(ring, foot); }
    if (this.look === 'filings') { // a tray of needles under the field: all point the same way, because this field is even
      const rand = seeded(4), at: number[] = [], angle: number[] = [], weight: number[] = [];
      for (let x = -1.5; x <= 1.5; x += 0.062) for (let y = -0.75; y <= 0.75; y += 0.062) { at.push(x + (rand() - 0.5) * 0.05, y + (rand() - 0.5) * 0.05); angle.push((rand() - 0.5) * 0.16); weight.push(rand()); }
      const tray = needles(at, angle, weight, ink); tray.rotation.x = -Math.PI / 2; tray.position.y = floorY; (tray.material as THREE.ShaderMaterial).uniforms.len.value = 0.052; (tray.material as THREE.ShaderMaterial).uniforms.wid.value = 0.009; scene.add(tray);
    } else {
      const grid: THREE.Vector3[][] = []; for (let x = -1.5; x <= 1.501; x += 0.25) grid.push([v(x, floorY, -0.75), v(x, floorY, 0.75)]); for (let z = -0.75; z <= 0.751; z += 0.25) grid.push([v(-1.5, floorY, z), v(1.5, floorY, z)]);
      scene.add(lines(grid, token('--bench-line')));
    }
    // drop line and shadow, so the eye can tell how high and how far away the particle is
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.05, 28), new THREE.MeshBasicMaterial({ color: ink, transparent: true, opacity: 0.35, depthWrite: false })); shadow.rotation.x = -Math.PI / 2;
    const drop = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints([v(0, 0, 0), v(0, 1, 0)]), new THREE.LineBasicMaterial({ color: ink, transparent: true, opacity: 0.35 })); drop.frustumCulled = false; scene.add(shadow, drop);
    set.extra = p => { shadow.position.set(p.x, floorY + 0.004, p.z); drop.position.set(p.x, floorY, p.z); drop.scale.y = p.y - floorY; };
    return set;
  }

  private buildWorld(): Set {
    const set = this.base('world', 'world'), { scene } = set, field = token('--phys-field-world'), sun = v(-6, 2.5, 3);
    scene.add(...earth(sun, 15));
    const inner = Array.from({ length: 8 }, (_, k) => dipoleLine(2, k * Math.PI / 4)), outer = Array.from({ length: 8 }, (_, k) => dipoleLine(START_L, k * Math.PI / 4));
    scene.add(lines(inner, field, 0.35), lines(outer.slice(1), field, 0.6), heads(outer.map(l => [l[36], l[37].clone().sub(l[36])] as [THREE.Vector3, THREE.Vector3]), 0.15, field));
    const own = new Ribbon(80); outer[0].forEach((p, i, l) => { if (i) own.add(l[i - 1].x, l[i - 1].y, l[i - 1].z, p.x, p.y, p.z); }); scene.add(own.mesh({ color: field, width: 2 })); // the line this particle follows
    scene.add(this.others.mesh({ color: token('--phys-plus-world'), width: 1.5, life: 0.9, opacity: 0.8 }), this.glow.mesh(token('--phys-glow'), token('--phys-glow-high')));
    return set;
  }

  // ---------- reacting to the model
  private enter() {
    this.sets[this.lab.part] ??= this.lab.part === 'idea' ? this.buildIdea() : this.buildWorld();
    this.labels.clear(); this.labels.add('Going', 'going', () => this.showGoing ? this.set.going.beyond : null, { from: this.set.going.group.position }); this.labels.add('Push', 'push', () => this.showPush ? this.set.push.beyond : null, { from: this.set.push.group.position });
    if (this.lab.part === 'world') { const N = v(0, 1.3, 0), S = v(0, -1.3, 0); const seen = (p: THREE.Vector3) => { const c = this.stage.camera.position, d = p.clone().sub(c).normalize(), along = -c.dot(d); return c.distanceTo(p) > along && c.clone().addScaledVector(d, along).length() < 1 ? null : p; }; // not through the Earth
      this.labels.add('North', 'place', () => seen(N)); this.labels.add('South', 'place', () => seen(S)); }
    this.set.trail.clear(); this.set.ghost.clear(); this.setView(0);
  }
  private launch() {
    const s = this.set, p = this.lab.p, world = this.lab.part === 'world', color = p.sign > 0 ? s.plus : s.minus;
    if (this.now - this.lastLaunch > 0.6 && s.trail.n > 12) { s.ghost.copy(s.trail); s.ghostMesh.material.uniforms.color.value.copy(s.trailMesh.material.uniforms.color.value); } // keep the last path to compare, but not on every tick of a drag
    this.lastLaunch = this.now; s.trail.clear(); this.fresh = true; s.trailMesh.material.uniforms.color.value.copy(color); (s.ball.material as THREE.MeshBasicMaterial).color.copy(color); s.glyph.material.map = s.signs[p.sign];
    // the aim, drawn where the particle starts: a quarter circle from "along the lines" to "across them"
    const a = p.aim * Math.PI / 180, R = world ? 0.62 : 0.24, o = world ? v(START_L, 0, 0) : v(-CHAMBER, -p.sign * gyroRadius(p, p.field), 0), at = (t: number, r = R) => world ? v(o.x, r * Math.cos(t), r * Math.sin(t)) : v(o.x + r * Math.cos(t), o.y, r * Math.sin(t)), pts: THREE.Vector3[] = [];
    for (let i = 0; i < 18; i++) pts.push(at(i * Math.PI / 36), at((i + 1) * Math.PI / 36)); pts.push(o, at(a, R * 1.12), o, at(0)); s.dial.geometry.dispose(); s.dial.geometry = new THREE.BufferGeometry().setFromPoints(pts);
    this.glow.clear(); this.others.clear(); this.fleet = undefined; this.stage.invalidate();
  }
  /** One particle has reached the air. Send more the same way from every side, and let their landings draw the ring. */
  private landed() {
    if (this.lab.part !== 'world' || this.lab.s.status !== 'air') return;
    this.glow.add(this.pos.fromArray(this.lab.s.x).divideScalar(EARTH_R).toArray(), this.now);
    const N = 56, rand = seeded(9), aim = this.lab.p.aim; let sent = 0;
    this.fleet = new Fleet(N, i => sent++ < N ? { aim: i % 2 ? 180 - aim * rand() : aim * rand(), lon: (i + 0.5) / N * Math.PI * 2, wait: 0.5 + rand() * 1.2 } : null, 12, 0.03);
    this.fleet.onSegment = (_, a, b) => this.others.add(a[0], a[1], a[2], b[0], b[1], b[2], this.now); this.fleet.onLand = (_, at) => this.glow.add(at, this.now);
  }
  setView(i: number) {
    this.view = i; const world = this.lab.part === 'world', { camera, width, height } = this.stage, wide = Math.max(1, (world ? 1.25 : 1.4) / (width / height)) * this.zoom;
    camera.position.set(...VIEWS[this.lab.part][i].at).multiplyScalar(wide); this.orbit.target.set(0, world ? 0 : -0.08, 0); this.orbit.minDistance = world ? 4 : 1.5; this.orbit.maxDistance = world ? 30 : 12; this.orbit.update(); this.onView(); this.stage.invalidate();
  }

  // ---------- drawing
  private sample = (s: State) => {
    const unit = this.lab.part === 'idea' ? 1 : EARTH_R, min = this.lab.part === 'idea' ? 0.004 : 0.006, p = this.pos.fromArray(s.x).divideScalar(unit);
    if (this.fresh) { this.fresh = false; this.last.copy(p); return; }
    if (p.distanceTo(this.last) < min && s.status === 'flying') return;
    this.set.trail.add(this.last.x, this.last.y, this.last.z, p.x, p.y, p.z, this.set.trail.n); this.last.copy(p);
  };
  private frame(dt: number) {
    const { lab, stage } = this, s = this.set, world = lab.part === 'world', { renderer, camera, width, height } = stage;
    this.now += dt; lab.advance(dt, this.sample);
    if (this.fleet && dt) this.fleet.advance(dt, 5);
    this.pos.fromArray(lab.s.x).divideScalar(world ? EARTH_R : 1); this.vel.fromArray(lab.s.v); const speed = this.vel.length(); this.vel.normalize();
    const alive = lab.s.status !== 'air'; s.ball.visible = s.glyph.visible = alive; s.dial.visible = lab.elapsed < 1.4; s.ball.position.copy(this.pos); s.glyph.position.copy(this.pos);
    const b = fieldAt(lab.p, lab.s.x[0], lab.s.x[1], lab.s.x[2], [0, 0, 0]); this.dir.crossVectors(this.vel, v(b[0], b[1], b[2])).multiplyScalar(lab.p.sign).normalize();
    // Arrow length shows size. In the idea it is a straight scale. Around Earth the push varies too much for that, so it is a cube root.
    const f = lab.push(), pushLen = world ? THREE.MathUtils.clamp(1.0 * Math.cbrt(f / 6), 0.45, 1.3) : THREE.MathUtils.clamp(0.24 * f, 0.13, 0.62), goLen = world ? 0.95 : 0.3 * speed / 1e4;
    this.showGoing = alive; this.showPush = alive && f > 0.02; s.going.group.visible = this.showGoing; s.push.group.visible = this.showPush;
    s.going.set(this.pos, this.vel, goLen); if (this.showPush) s.push.set(this.pos, this.dir, pushLen);
    s.extra(this.pos); updateShaders(s.scene, width, height, this.now);
    renderer.setClearColor(s.ground); renderer.clear(); renderer.render(s.scene, camera); this.labels.draw(camera, width, height);
  }
  dispose() { this.orbit.dispose(); for (const s of Object.values(this.sets)) { disposeScene(s.scene); Object.values(s.signs).forEach(t => t.dispose()); } this.stage.dispose(); }
}

/** Earth at night: a plain sphere, its grid, and the lit edge of the air. */
/** `facing` is the line of longitude turned toward the viewer when the camera looks along -z. */
export function earth(sun: THREE.Vector3, facing: number) {
  const ball = globe({ facing, sea: token('--world-lit'), land: token('--world-land'), edge: token('--world-coast'), grid: token('--world-lit'), gridOpacity: 0.38, paint: map => new THREE.MeshLambertMaterial({ map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.07 }) }), light = new THREE.DirectionalLight(0xffffff, 2.2); light.position.copy(sun);
  const air = new THREE.Mesh(new THREE.SphereGeometry(1.07, 64, 40), airMaterial(token('--world-lit'), sun));
  return [ball, light, air];
}
export function needles(at: number[], angle: number[], weight: number[], color: THREE.Color) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0, -0.5, 0, 0.5, 0, 0, 0, 0.5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('at', new THREE.InstancedBufferAttribute(new Float32Array(at), 2)); g.setAttribute('angle', new THREE.InstancedBufferAttribute(new Float32Array(angle), 1).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('weight', new THREE.InstancedBufferAttribute(new Float32Array(weight), 1));
  g.instanceCount = angle.length; const m = new THREE.Mesh(g, needleMaterial(color)); m.frustumCulled = false; return m;
}
function glyph(text: string, color: THREE.Color) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d')!; x.fillStyle = `#${color.getHexString()}`; x.font = '900 62px Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 32, 35);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
