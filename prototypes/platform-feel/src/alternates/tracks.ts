import * as THREE from 'three';
import { Q_OVER_M, type Params } from '../../../charged-particle/solver.ts';
import { makeRunner, type Runner } from '../lab/model.ts';
import { pauseLabel } from '../lab/ui.ts';
import { seeded } from '../scene/fleet.ts';
import { Arrow, Labels, Ribbon, Stage, lines, reducedMotion, token, updateShaders } from '../scene/kit.ts';

/** One "event": a burst of particles from a single point in an even field, each flown by lab 1's solver. */
interface Track { runner: Runner; from: number[]; c: number; s: number; pos: THREE.Vector3; vel: THREE.Vector3; last: THREE.Vector3; sign: number; field: number }
const COUNT = 30, SECONDS = 9, $ = (id: string) => document.getElementById(id)!, v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), VERTEX = v(-0.5, 0, 0);
try {
  const stage = new Stage($('picture'), $('view') as HTMLCanvasElement, 26), scene = new THREE.Scene(), chalk = token('--phys-plus-world'), plus = new Ribbon(26000), minus = new Ribbon(26000), push = new Arrow(token('--phys-push-world'), 0.3, true);
  scene.add(plus.mesh({ color: chalk, width: 1.7, dots: true }), minus.mesh({ color: token('--phys-minus-world'), width: 1.15, dots: true }), push.group);
  const marks: THREE.Vector3[][] = []; for (const z of [-1.05, -0.35, 0.35, 1.05]) for (const y of [-0.55, 0.05, 0.65]) marks.push([v(0.4, y, z - 0.03), v(0.4, y, z + 0.03)], [v(0.4, y - 0.03, z), v(0.4, y + 0.03, z)]); scene.add(lines(marks, token('--world-soft')));
  let tracks: Track[] = [], age = 0, event = 0, now = 0, shown = 0; const labels = new Labels($('labels')); labels.add('push', 'push', () => push.beyond, { from: push.group.position });
  // The field is the same everywhere, so sliding a path, or turning it about the field, gives another exact path. That lets every track start at one point.
  const read = (t: Track) => { const x = t.runner.curr.x, w = t.runner.curr.v, d = [x[0] - t.from[0], x[1] - t.from[1], x[2] - t.from[2]]; t.pos.set(d[0], d[1] * t.c - d[2] * t.s, d[1] * t.s + d[2] * t.c).add(VERTEX); t.vel.set(w[0], w[1] * t.c - w[2] * t.s, w[1] * t.s + w[2] * t.c); };
  function burst() {
    event++; age = 0; plus.clear(); minus.clear(); const rand = seeded(100 + event);
    tracks = Array.from({ length: COUNT }, (_, i) => { const p: Params = { place: 'chamber', field: 1e-3, speed: 4e3 + 2.4e4 * rand() ** 1.3, aim: 28 + rand() * 50, sign: i % 2 ? 1 : -1 }, runner = makeRunner('idea', p), a = rand() * Math.PI * 2, t = { runner, from: [...runner.curr.x], c: Math.cos(a), s: Math.sin(a), pos: v(0, 0, 0), vel: v(0, 0, 0), last: v(0, 0, 0), sign: p.sign, field: p.field }; read(t); t.last.copy(t.pos); return t; });
    $('event').textContent = String(event).padStart(3, '0');
  }
  function step(dt: number) {
    age += dt; if (age > SECONDS) burst();
    for (const t of tracks) for (let k = 0; k < 4 && t.runner.curr.status === 'flying'; k++) { t.runner.advance(dt / 4); read(t); if (t.pos.distanceTo(t.last) > 0.0075) { (t.sign > 0 ? plus : minus).add(t.last.x, t.last.y, t.last.z, t.pos.x, t.pos.y, t.pos.z, t.pos.y * 7 + t.pos.z); t.last.copy(t.pos); } }
  }
  stage.onFrame = dt => {
    now += dt; if (dt) step(dt); const t = tracks[1], f = v(0, 0, 0).crossVectors(t.vel, v(t.field, 0, 0)).multiplyScalar(t.sign); push.set(t.pos, f.normalize(), 0.2); push.group.visible = true; updateShaders(scene, stage.width, stage.height, now);
    stage.renderer.setClearColor(token('--world')); stage.renderer.clear(); stage.renderer.render(scene, stage.camera); labels.draw(stage.camera, stage.width, stage.height);
    if (now - shown > 0.2 || !dt) { shown = now; $('flying').textContent = String(tracks.filter(x => x.runner.curr.status === 'flying').length); $('radius').textContent = `${(t.vel.clone().setX(0).length() / (Q_OVER_M * t.field) * 100).toFixed(1)} cm`; }
  };
  stage.onResize = () => { const { width: W, height: H, camera } = stage, narrow = W < 600; camera.position.set(-3.3, 0.9, 2.5).multiplyScalar(narrow ? 1.15 : 0.74); camera.lookAt(-0.05, 0, 0); camera.setViewOffset(W, H, narrow ? 0 : -W * (W < 1000 ? 0.27 : 0.17), narrow ? H * 0.2 : H * (H < 520 ? 0.14 : 0.06), W, H); };
  burst(); stage.resize(); for (let i = 0; i < 50; i++) step(0.05); // the first plate is already half exposed
  const pause = $('pause'), set = (p: boolean) => { stage.playing = p; pause.innerHTML = pauseLabel(!p); }; pause.addEventListener('click', () => set(!stage.playing)); if (reducedMotion()) for (let i = 0; i < 110; i++) step(0.05); set(!reducedMotion()); stage.invalidate();
} catch { $('labels').textContent = ''; $('pause').hidden = true; }
