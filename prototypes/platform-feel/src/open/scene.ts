import * as THREE from 'three';
import { EARTH_R, START_L, fieldAt, type Params } from '../../../charged-particle/solver.ts';
import { earth } from '../lab/view.ts';
import { Fleet, seeded, type Flyer } from '../scene/fleet.ts';
import { globe } from '../scene/globe.ts';
import { Glow } from '../scene/glow.ts';
import { Arrow, Labels, Ribbon, Stage, dipoleLine, disposeScene, heads, lines, token, updateShaders } from '../scene/kit.ts';

const COUNT = 38, WARM_UP = 8;               // particles in flight; seconds of flight worked out before the first picture
type Half = { scene: THREE.Scene; ground: THREE.Color; going: Arrow; push: Arrow };

/** One calculation, drawn twice: as a diagram left of the line and as the real sky right of it. */
export class OpenScene {
  readonly stage: Stage; readonly fleet: Fleet; split = 0.62;
  private drawn: Half; private real: Half; private tracks = new Ribbon(9000); private hero = new Ribbon(2600); private glow = new Glow(420); private dots: THREE.InstancedMesh[] = []; private labels: Labels;
  private now = 0; private p = new THREE.Vector3(); private v = new THREE.Vector3(); private f = new THREE.Vector3(); private m = new THREE.Matrix4(); private labelEls: HTMLElement[];
  onDraw: () => void = () => {};

  /** `place` says where Earth sits on the page and how much of the page the dark half may cover. */
  constructor(host: HTMLElement, canvas: HTMLCanvasElement, labels: HTMLElement, private place: () => { x: number; y: number; radius: number; top: number }, firstLon = 0.42) {
    this.stage = new Stage(host, canvas, 30); this.labels = new Labels(labels); const rand = seeded(12);
    // The first is followed closely and stays trapped. Of the rest, two in three are aimed at the poles, so that the glow builds up in seconds.
    this.fleet = new Fleet(COUNT, i => i === 0 ? { aim: 42, lon: firstLon, wait: 0, life: 26 } : { aim: i % 3 ? (rand() < 0.5 ? 0 : 180) + 12 * (rand() - 0.5) * 2 : 25 + rand() * 130, lon: rand() * Math.PI * 2, wait: rand() * 1.4 }, 8, 0.03);
    this.fleet.onSegment = (f, a, b) => (f === this.first ? this.hero : this.tracks).add(a[0], a[1], a[2], b[0], b[1], b[2], this.now);
    this.fleet.onLand = (_, at) => this.glow.add(at, this.now);
    const a = this.half('bench'), b = this.half('world'); this.drawn = a; this.real = b;

    const ink = token('--bench-ink'), hull = new THREE.Mesh(new THREE.SphereGeometry(1.014, 64, 40), new THREE.MeshBasicMaterial({ color: ink, side: THREE.BackSide })), facing = 15, body = globe({ facing, sea: token('--bench-body'), land: token('--bench-land'), edge: ink, grid: token('--bench-soft'), gridOpacity: 0.35, paint: map => new THREE.MeshBasicMaterial({ map }) });
    a.scene.add(hull, body, this.glow.mesh(ink, ink, { ink: true, life: 22 }));
    b.scene.add(...earth(new THREE.Vector3(7, 2.2, -3.2), facing), this.glow.mesh(token('--phys-glow'), token('--phys-glow-high'), { life: 22 }));
    this.labelEls = [this.labels.add('Going', 'going', () => this.first.live ? this.real.going.beyond : null, { from: this.real.going.group.position }), this.labels.add('Push', 'push', () => this.first.live ? this.real.push.beyond : null, { from: this.real.push.group.position })];
    this.stage.onFrame = dt => this.frame(dt);
  }
  get first(): Flyer { return this.fleet.flyers[0]; }

  private half(ground: 'bench' | 'world'): Half {
    const scene = new THREE.Scene(), c = (n: string) => token(`--phys-${n}-${ground}`), field = c('field'), all = [2, START_L].map(L => Array.from({ length: 8 }, (_, k) => dipoleLine(L, k * Math.PI / 4 + 0.42)));
    scene.add(lines(all[0], field, 0.45), lines(all[1], field, 0.8), heads(all[1].map(l => [l[36], l[37].clone().sub(l[36])] as [THREE.Vector3, THREE.Vector3]), 0.13, field));
    scene.add(this.tracks.mesh({ color: c('plus'), width: 1.8, life: 1.7, opacity: ground === 'bench' ? 0.75 : 0.85 }), this.hero.mesh({ color: c('plus'), width: 3.5, life: 6 }));
    const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshBasicMaterial({ color: c('plus') }), COUNT); dots.frustumCulled = false; if (this.dots[0]) dots.instanceMatrix = this.dots[0].instanceMatrix; this.dots.push(dots);
    const going = new Arrow(c('going'), 1.0), push = new Arrow(c('push'), 1.0, true); scene.add(dots, going.group, push.group);
    return { scene, ground: token(`--${ground}`), going, push };
  }

  /** Work out the first seconds in short pieces, so the page stays responsive, then hand over to the frame loop. */
  async warmUp() { for (let t = 0; t < WARM_UP; t += 0.05) { this.now += 0.05; this.fleet.advance(0.05, 12); if (Math.round(t * 20) % 8 === 7) await new Promise(r => setTimeout(r)); } }

  private frame(dt: number) {
    const { stage, fleet, first } = this, { renderer, camera, width: W, height: H } = stage, at = this.place(), S = this.split * W;
    this.now += dt; if (dt) fleet.advance(dt);
    const swing = -0.1 + 0.16 * Math.sin(this.now * 0.12), tilt = 0.4, dist = H / (2 * Math.tan(camera.fov * Math.PI / 360) * at.radius);
    camera.position.set(Math.sin(swing) * Math.cos(tilt), Math.sin(tilt), Math.cos(swing) * Math.cos(tilt)).multiplyScalar(dist); camera.lookAt(0, 0, 0); camera.setViewOffset(W, H, W / 2 - at.x, H / 2 - at.y, W, H);
    fleet.flyers.forEach((f, i) => { const s = f.live ? (f === first ? 0.06 : 0.026) : 0; this.dots[0].setMatrixAt(i, this.m.makeScale(s, s, s).setPosition(f.pos[0], f.pos[1], f.pos[2])); }); this.dots[0].instanceMatrix.needsUpdate = true;
    this.p.fromArray(first.pos); this.v.fromArray(first.vel).normalize();
    const b = fieldAt({ place: 'earth' } as Params, first.pos[0] * EARTH_R, first.pos[1] * EARTH_R, first.pos[2] * EARTH_R, [0, 0, 0]); this.f.crossVectors(this.v, new THREE.Vector3(b[0], b[1], b[2]));
    const size = THREE.MathUtils.clamp(0.62 * Math.cbrt(this.f.length() / 1.0e-6), 0.34, 0.95); this.f.normalize();
    for (const h of [this.drawn, this.real]) { h.going.group.visible = h.push.group.visible = first.live; h.going.set(this.p, this.v, 0.7); h.push.set(this.p, this.f, size); updateShaders(h.scene, W, H, this.now); }
    // the same camera and the same particles, two ways of drawing them
    const top = Math.round(at.top); renderer.setScissorTest(true);
    renderer.setScissor(0, 0, W, H); renderer.setClearColor(this.drawn.ground); renderer.clear(); renderer.setScissor(0, 0, top ? W : S, H); renderer.render(this.drawn.scene, camera);
    renderer.setScissor(S, 0, W - S, H - top); renderer.setClearColor(this.real.ground); renderer.clear(); renderer.render(this.real.scene, camera);
    this.labels.draw(camera, W, H); for (const [el, arrow] of [[this.labelEls[0], this.real.going], [this.labelEls[1], this.real.push]] as const) { const x = (this.p.copy(arrow.beyond).project(camera).x + 1) / 2 * W; el.dataset.ground = x > S ? 'world' : 'bench'; }
    this.onDraw();
  }
  dispose() { disposeScene(this.drawn.scene); disposeScene(this.real.scene); this.stage.dispose(); }
}
