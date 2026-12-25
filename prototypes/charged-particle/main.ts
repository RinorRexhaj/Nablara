import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { FixedStepRunner } from '../../reference-kit/simulation.ts';
import { CHAMBER, EARTH_R, ParticleSolver, START_L, fieldAt, gyroRadius, type Params, type State } from './solver.ts';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
type Place = Params['place'];
const COLOR = { night: 0x0b1220, line: 0x5f78a5, trail: 0x8fd0ff, push: 0xffb454, aurora: 0x6ef0ad };

// ---------- state
const params: Record<Place, Params> = {
  chamber: { place: 'chamber', field: 1e-3, speed: 1e4, aim: 65, sign: 1 },
  earth: { place: 'earth', field: 0, speed: 5.6e7, aim: 50, sign: 1 },
};
const slowdown = { chamber: 30_000, earth: 8 };
const metresPerUnit = { chamber: 1, earth: EARTH_R };
const makeState = (): State => ({ x: [0, 0, 0], v: [0, 0, 0], status: 'flying' });
const makeRunner = (p: Place) => { const r = new FixedStepRunner<Params, State>(new ParticleSolver(p), params[p], 1, makeState); r.timeScale = 1 / slowdown[p]; return r; };
let place: Place = 'earth', runner = makeRunner(place), started = false, paused = false, landed = false, crossings = 0, lastSide = 1;
const done = new Set<string>();

// ---------- scene
const canvas = $<HTMLCanvasElement>('view'), stage = $('stage');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true }); renderer.setClearColor(COLOR.night);
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(38, 1, 0.01, 100), orbit = new OrbitControls(camera, canvas);
orbit.enablePan = false; orbit.minPolarAngle = 0.25; orbit.maxPolarAngle = Math.PI - 0.25;
scene.add(new THREE.HemisphereLight(0xcfe0ff, 0x24304a, 2.2)); const sun = new THREE.DirectionalLight(0xffffff, 2); sun.position.set(3, 4, 5); scene.add(sun);
const groups = { chamber: new THREE.Group(), earth: new THREE.Group() }; scene.add(groups.chamber, groups.earth);

const lineMat = new THREE.LineBasicMaterial({ color: COLOR.line, transparent: true, opacity: 0.75 });
const coneMat = new THREE.MeshBasicMaterial({ color: COLOR.line }), UP = new THREE.Vector3(0, 1, 0);
function fieldLine(pts: THREE.Vector3[], heads: number[], parent: THREE.Object3D, size: number) {
  parent.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), lineMat));
  for (const h of heads) { const i = Math.floor(h * (pts.length - 2)), c = new THREE.Mesh(new THREE.ConeGeometry(size * 0.4, size, 10), coneMat);
    c.position.copy(pts[i]); c.quaternion.setFromUnitVectors(UP, pts[i + 1].clone().sub(pts[i]).normalize()); parent.add(c); }
}
for (const y of [-0.36, 0, 0.36]) for (const z of [-0.36, 0, 0.36]) // chamber: straight, evenly spaced
  fieldLine([-1, -0.5, 0, 0.5, 1].map(x => new THREE.Vector3(x * CHAMBER, y, z)), [0.35, 0.99], groups.chamber, 0.045);
const frame = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(2, 0.9, 0.9)), new THREE.LineBasicMaterial({ color: 0x30405c })); groups.chamber.add(frame);

for (const L of [2, 3]) for (let k = 0; k < 8; k++) { // Earth: dipole lines r = L cos²(latitude)
  const lon = k * Math.PI / 4, end = Math.acos(Math.sqrt(1 / L)), pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 80; i++) { const a = -end + 2 * end * i / 80, r = L * Math.cos(a) ** 2; pts.push(new THREE.Vector3(r * Math.cos(a) * Math.cos(lon), r * Math.sin(a), r * Math.cos(a) * Math.sin(lon))); }
  fieldLine(pts, L === 3 ? [0.5] : [], groups.earth, 0.12);
}
const globe = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 40), new THREE.MeshStandardMaterial({ color: 0x24598f, roughness: 0.9 })); groups.earth.add(globe);
const grid: THREE.Vector3[] = [], onGlobe = (lat: number, lon: number, r = 1.002) => new THREE.Vector3(r * Math.cos(lat) * Math.cos(lon), r * Math.sin(lat), r * Math.cos(lat) * Math.sin(lon));
for (let lat = -60; lat <= 60; lat += 30) for (let i = 0; i < 96; i++) grid.push(onGlobe(lat * Math.PI / 180, i * Math.PI / 48), onGlobe(lat * Math.PI / 180, (i + 1) * Math.PI / 48));
for (let m = 0; m < 12; m++) for (let i = -24; i < 24; i++) grid.push(onGlobe(i * Math.PI / 48, m * Math.PI / 6), onGlobe((i + 1) * Math.PI / 48, m * Math.PI / 6));
groups.earth.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(grid), new THREE.LineBasicMaterial({ color: 0x86b4de, transparent: true, opacity: 0.35 })));

// glow where the particle meets the air, then the ring that many particles would make
const dot = document.createElement('canvas'); dot.width = dot.height = 128; { const c = dot.getContext('2d')!, g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, '#d8ffec'); g.addColorStop(0.25, '#6ef0ad'); g.addColorStop(1, '#6ef0ad00'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); }
const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(dot), blending: THREE.AdditiveBlending, depthWrite: false })); glow.visible = false; groups.earth.add(glow);
const ringMat = new THREE.MeshBasicMaterial({ color: COLOR.aurora, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
const ring = new THREE.Group(); groups.earth.add(ring);
function placeRing(lat: number) { ring.clear(); for (const s of [1, -1]) { const a = s * lat, m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 96, 1, true), ringMat), r0 = Math.cos(lat) * 1.01, r1 = Math.cos(lat) * 1.09;
  m.geometry.dispose(); m.geometry = new THREE.CylinderGeometry(s > 0 ? r1 : r0, s > 0 ? r0 : r1, Math.sin(lat) * 0.08, 96, 1, true); m.position.y = Math.sin(a) * 1.05; ring.add(m); } }

// particle, trail and arrows
const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.MeshBasicMaterial({ color: 0xffffff })); scene.add(ball);
class Trail {
  static CAP = 16000; geo = new LineSegmentsGeometry(); line: LineSegments2; n = 0; last = new THREE.Vector3(); fresh = true; private data: Float32Array;
  constructor(color: number, width: number, opacity = 1) {
    this.data = new Float32Array(Trail.CAP * 6); this.geo.setPositions(this.data); this.geo.instanceCount = 0;
    this.line = new LineSegments2(this.geo, new LineMaterial({ color, linewidth: width, transparent: opacity < 1, opacity })); this.line.frustumCulled = false; scene.add(this.line);
  }
  private get buffer() { return (this.geo.attributes.instanceStart as THREE.InterleavedBufferAttribute).data; }
  add(p: THREE.Vector3) { if (this.fresh) { this.fresh = false; this.last.copy(p); return; } const i = (this.n % Trail.CAP) * 6, a = this.buffer.array as Float32Array; this.last.toArray(a, i); p.toArray(a, i + 3); this.last.copy(p); this.n++; this.geo.instanceCount = Math.min(this.n, Trail.CAP); this.buffer.needsUpdate = true; }
  clear() { this.n = 0; this.fresh = true; this.geo.instanceCount = 0; }
  copy(o: Trail) { (this.buffer.array as Float32Array).set(o.buffer.array as Float32Array); this.n = o.n; this.geo.instanceCount = Math.min(o.n, Trail.CAP); this.buffer.needsUpdate = true; }
}
const ghost = new Trail(0x62779c, 1.5, 0.5), trail = new Trail(COLOR.trail, 3);
function arrow(color: number) { const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color, depthTest: false }), shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.75, 10), m), head = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.25, 14), m);
  shaft.position.y = 0.375; head.position.y = 0.875; g.add(shaft, head); g.renderOrder = 5; shaft.renderOrder = head.renderOrder = 5; scene.add(g); return g; }
const goArrow = arrow(0xffffff), pushArrow = arrow(COLOR.push);

const views: Record<Place, { name: string; at: [number, number, number] }[]> = {
  chamber: [{ name: '3D', at: [-1.9, 1.25, 2.5] }, { name: 'From the side', at: [0, 0.02, 3.4] }, { name: 'Along the field', at: [-3.3, 0.02, 0] }],
  earth: [{ name: '3D', at: [5, 4, 9] }, { name: 'From the side', at: [0, 0.4, 11] }, { name: 'Above the pole', at: [0.6, 10.5, 2.4] }],
};
let view = 0;
function setView(i: number) { view = i; const wide = Math.max(1, 1.15 / camera.aspect); camera.position.set(...views[place][i].at).multiplyScalar(wide); orbit.target.set(0, 0, 0); orbit.minDistance = place === 'earth' ? 4 : 1.5; orbit.maxDistance = place === 'earth' ? 22 : 9; orbit.update();
  [...$('cameras').children].forEach((b, k) => b.setAttribute('aria-pressed', String(k === i))); }
orbit.addEventListener('start', () => { [...$('cameras').children].forEach(b => b.setAttribute('aria-pressed', 'false')); });

const labels: Record<Place, [string, THREE.Vector3][]> = { chamber: [], earth: [['North', new THREE.Vector3(0, 1.22, 0)], ['South', new THREE.Vector3(0, -1.3, 0)]] };
function drawLabels() { const el = $('labels'), list = labels[place]; while (el.children.length < list.length) el.append(document.createElement('span'));
  [...el.children].forEach((s, i) => { const span = s as HTMLElement, l = list[i]; span.hidden = !l || !started; if (!l) return; const p = l[1].clone().project(camera); span.textContent = l[0];
    span.style.transform = `translate(${(p.x + 1) / 2 * stage.clientWidth}px, ${(1 - p.y) / 2 * stage.clientHeight}px) translate(-50%, -50%)`; }); }

// ---------- controls
const aimWords = (a: number) => a === 0 ? 'straight along the lines' : a === 90 ? 'straight across the lines' : `${a}° off the lines`;
const sliders: Record<Place, { key: 'aim' | 'field' | 'speed'; label: string; min: number; max: number; step: number; show: (v: number) => string }[]> = {
  chamber: [
    { key: 'aim', label: 'Aim', min: 0, max: 90, step: 1, show: aimWords },
    { key: 'field', label: 'Magnet strength', min: 5e-4, max: 2e-3, step: 1e-4, show: v => `${Math.round(v / 5e-5)} × Earth's` },
    { key: 'speed', label: 'Speed', min: 5e3, max: 1.5e4, step: 500, show: v => `${v / 1000} km per second` },
  ],
  earth: [{ key: 'aim', label: 'Aim', min: 0, max: 90, step: 1, show: aimWords }],
};
const goals: Record<Place, [string, string][]> = {
  chamber: [['straight', 'Make it fly dead straight'], ['circle', 'Make it circle without getting anywhere'], ['tight', 'Squeeze it into a very tight spiral']],
  earth: [['bounce', 'Trap it so it bounces between north and south'], ['aurora', 'Make the sky glow']],
};
const copy: Record<Place, [string, string, string]> = {
  chamber: ['Magnets push sideways', 'The thin lines show the direction of a magnetic field. Change one thing and see where the particle goes.',
    'This is a single proton in an empty box with a perfectly even field. It is slowed down 30,000 times. A real chamber is never this even or this empty.'],
  earth: ['Now the magnet is Earth', 'The particle starts high above the equator, three Earth radii from the centre. Aim it so it reaches the air.',
    "Distances are to scale and time is slowed 8 times. This proton is unusually fast, about a fifth of the speed of light, so its spiral is wide enough to see. Most northern lights come from much slower electrons, which get an extra push on the way down. They follow lines from farther out, so the real glow sits closer to the poles than it does here. Earth's field is also tilted and squashed by the solar wind."],
};

function buildPanel() {
  const [title, intro, notes] = copy[place]; $('title').textContent = title; $('intro').textContent = intro; $('notes').textContent = notes;
  document.querySelectorAll<HTMLElement>('[data-place]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.place === place)));
  $('charge').hidden = place === 'earth';
  $('sliders').replaceChildren(...sliders[place].map(s => {
    const box = document.createElement('div'), label = document.createElement('label'), out = document.createElement('output'), input = document.createElement('input'), p = params[place]; box.className = 'slider';
    Object.assign(input, { type: 'range', id: `s-${s.key}`, min: String(s.min), max: String(s.max), step: String(s.step) }); input.value = String(p[s.key]);
    label.htmlFor = input.id; label.append(s.label, out);
    const show = () => { out.textContent = s.show(p[s.key]); input.setAttribute('aria-valuetext', out.textContent); };
    input.addEventListener('input', () => { p[s.key] = +input.value; show(); launch(); }); show(); box.append(label, input); return box;
  }));
  $('cameras').replaceChildren(...views[place].map((v, i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = v.name; b.addEventListener('click', () => setView(i)); return b; }));
  drawGoals();
}
function drawGoals() { $('goals').replaceChildren(...goals[place].map(([id, text]) => { const li = document.createElement('li'); li.textContent = text; if (done.has(id)) { li.className = 'done'; li.append(Object.assign(document.createElement('span'), { textContent: ' (done)' })); } return li; }));
  $('next').hidden = !(place === 'chamber' && goals.chamber.every(([id]) => done.has(id))); }
let toastTimer = 0;
function achieve(id: string, text: string) { if (done.has(id) || !started) return; done.add(id); drawGoals(); const t = $('toast'); t.textContent = text; t.hidden = false; clearTimeout(toastTimer); toastTimer = window.setTimeout(() => { t.hidden = true; }, 6000); }
function say(text: string) { const n = $('now'); if (n.textContent !== text) n.textContent = text; }

let lastLaunch = 0;
function launch() {
  if (performance.now() - lastLaunch > 600 && trail.n > 20) ghost.copy(trail); // keep the previous path for comparison, but not every tick of a drag
  lastLaunch = performance.now(); trail.clear(); runner = makeRunner(place); landed = false; crossings = 0; lastSide = 1; elapsed = 0;
  glow.visible = false; ringMat.opacity = 0; setPaused(false); describe();
}
function setPaused(p: boolean) { paused = p; runner.playing = !p; $('pause').textContent = p ? 'Play' : 'Pause'; }
function go(p: Place) { place = p; groups.chamber.visible = p === 'chamber'; groups.earth.visible = p === 'earth'; trail.clear(); ghost.clear(); buildPanel(); setView(0); launch(); }

/** A pure reading of the situation in everyday words. */
function describe() {
  const p = params[place], s = runner.curr.status;
  if (place === 'chamber') {
    if (p.aim === 0) return say('It flies straight. Moving along the lines, the particle feels no push at all.');
    if (p.aim === 90) return say('It goes round in a circle. The push is always sideways, so it turns the particle but never speeds it up.');
    return say(s === 'left' ? 'It spiralled along the lines and out of the box. The magnet turned it the whole way but never let it wander off.' : 'It spirals. The sideways push turns it in circles while it drifts along the lines.');
  }
  if (s === 'air') return say("It reached the air, and the sky glows. The lines only come down near the poles, so that's where the lights are. Many particles, arriving from every side, light up a whole ring.");
  if (crossings > 0) return say('It bounced back. The lines squeeze together near the poles, and that turns the particle around. Aim closer to the lines to get it through.');
  say('It spirals along one of Earth’s field lines, towards the north.');
}

// ---------- loop
const pos = new THREE.Vector3(), vel = new THREE.Vector3(), push = new THREE.Vector3(), b = [0, 0, 0]; let elapsed = 0, then = performance.now();
const SLICES = 24;
function tick(now: number) {
  const dt = Math.min((now - then) / 1000, 0.1); then = now; const p = params[place], unit = metresPerUnit[place];
  if (started && !paused && runner.curr.status === 'flying') { elapsed += dt;
    for (let i = 0; i < SLICES; i++) { runner.advance(dt / SLICES); trail.add(pos.fromArray(runner.curr.x).divideScalar(unit)); if (runner.curr.status !== 'flying') break; }
    if (place === 'earth') { const side = Math.sign(runner.curr.x[1]) || 1; if (side !== lastSide) { lastSide = side; crossings++; describe(); if (crossings === 2) achieve('bounce', "Trapped! It can bounce like this for a very long time."); } }
    else if (elapsed > 1.5) { if (p.aim === 0) achieve('straight', 'Dead straight. No sideways motion, no push.'); if (p.aim === 90) achieve('circle', 'Round and round. It never gets anywhere.');
      if (p.aim >= 30 && p.aim < 90 && gyroRadius(p, p.field) < 0.04) achieve('tight', 'Strong magnet, slow particle: a tight spiral.'); }
  }
  const s = runner.curr;
  if (s.status !== 'flying' && !landed) { landed = true; describe();
    if (s.status === 'air') { pos.fromArray(s.x).divideScalar(unit); glow.position.copy(pos).multiplyScalar(1.03); glow.visible = true; placeRing(Math.abs(Math.asin(pos.y / pos.length()))); achieve('aurora', 'You made an aurora!'); } }
  if (!started) ringMat.opacity = 0.75;
  if (glow.visible) { glow.scale.setScalar(0.9); ringMat.opacity = Math.min(0.75, ringMat.opacity + dt * 0.35); }
  pos.fromArray(s.x).divideScalar(unit); vel.fromArray(s.v).normalize();
  const size = place === 'earth' ? 0.055 : 0.022; ball.position.copy(pos); ball.scale.setScalar(size); ball.visible = goArrow.visible = started && s.status !== 'air';
  fieldAt(p, s.x[0], s.x[1], s.x[2], b); push.crossVectors(vel, new THREE.Vector3(...b).normalize()).multiplyScalar(p.sign);
  const len = place === 'earth' ? 0.75 : 0.26; goArrow.position.copy(pos); goArrow.quaternion.setFromUnitVectors(UP, vel); goArrow.scale.setScalar(len);
  const f = push.length(); pushArrow.visible = goArrow.visible && f > 0.02; pushArrow.position.copy(pos); if (f > 0.02) { pushArrow.quaternion.setFromUnitVectors(UP, push.normalize()); pushArrow.scale.set(len, len * Math.max(f, 0.25), len); }
  renderer.render(scene, camera); drawLabels(); requestAnimationFrame(tick);
}
function resize() { const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h;
  if (!started && w > 600) camera.setViewOffset(w, h, -w * 0.24, 0, w, h); else camera.clearViewOffset(); // the opening shows Earth beside the question
  camera.updateProjectionMatrix(); setView(view); }
new ResizeObserver(resize).observe(stage);

document.querySelectorAll<HTMLElement>('[data-place]').forEach(e => e.addEventListener('click', () => go(e.dataset.place as Place)));
document.querySelectorAll<HTMLInputElement>('[name=sign]').forEach(r => r.addEventListener('change', () => { params.chamber.sign = +r.value as 1 | -1; launch(); }));
$('launch').addEventListener('click', launch); $('pause').addEventListener('click', () => setPaused(!paused));
$('next').addEventListener('click', () => { go('earth'); $('s-aim').focus(); });
$('begin').addEventListener('click', () => { started = true; $('start').hidden = true; $('lab').classList.remove('waiting'); resize(); go('chamber'); $('s-aim').focus(); });
go('earth'); placeRing(Math.acos(Math.sqrt(1 / START_L))); resize(); requestAnimationFrame(tick);
