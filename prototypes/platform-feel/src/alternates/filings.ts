import * as THREE from 'three';
import { needles } from '../lab/view.ts';
import { pauseLabel } from '../lab/ui.ts';
import { Fleet } from '../scene/fleet.ts';
import { Labels, Ribbon, Stage, reducedMotion, token, updateShaders } from '../scene/kit.ts';
import { Needles } from './needles.ts';

const $ = (id: string) => document.getElementById(id)!;
try {
  const stage = new Stage($('picture'), $('view') as HTMLCanvasElement, 30), scene = new THREE.Scene(), ink = token('--bench-ink'), red = token('--phys-plus-bench');
  const sheet = new Needles(-6.6, 6.6, -4.2, 4.2, 0.135), mesh = needles(sheet.at, [...sheet.angle], sheet.weight, ink), angle = mesh.geometry.getAttribute('angle') as THREE.BufferAttribute; scene.add(mesh);
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(1.03, 64, 40), new THREE.MeshBasicMaterial({ color: ink, side: THREE.BackSide })), new THREE.Mesh(new THREE.SphereGeometry(1, 64, 40), new THREE.MeshBasicMaterial({ color: 0xffffff })));
  const path = new Ribbon(5000), shade = new Ribbon(5000), ball = new THREE.Mesh(new THREE.SphereGeometry(0.1, 24, 16), new THREE.MeshBasicMaterial({ color: red })); scene.add(shade.mesh({ color: ink, width: 9, opacity: 0.12, life: 9 }), path.mesh({ color: red, width: 5, life: 9 }), ball);
  let now = 0, shown = 0;
  const one = new Fleet(1, () => ({ aim: 38, lon: 0, wait: 0, life: 30 }), 30, 0.012); one.onSegment = (_, a, b) => { path.add(a[0], a[1], a[2], b[0], b[1], b[2], now); shade.add(a[0], a[1], 0.01, b[0], b[1], 0.01, now); };
  const labels = new Labels($('labels')); const middle = new THREE.Vector3(0, 0, 1); labels.add('Earth', 'earth', () => middle); labels.add('One proton', '', () => ball.position, { dy: -24 });
  stage.onFrame = dt => {
    now += dt; if (dt) { sheet.advance(dt); one.advance(dt, 12); } angle.array.set(sheet.angle); angle.needsUpdate = true; const f = one.flyers[0]; ball.position.fromArray(f.pos); updateShaders(scene, stage.width, stage.height, now);
    stage.renderer.setClearColor(token('--bench')); stage.renderer.clear(); stage.renderer.render(scene, stage.camera); labels.draw(stage.camera, stage.width, stage.height);
    if (now - shown > 0.2 || !dt) { shown = now; $('line').textContent = `${Math.round(sheet.inLine() * 100)}%`; $('height').textContent = `${new Intl.NumberFormat('en').format(Math.round((Math.hypot(...f.pos) - 1) * 637.1) * 10)} km`; }
  };
  stage.onResize = () => { const tall = stage.width < stage.height; stage.camera.position.set(tall ? 0.6 : -0.6, -4.6, tall ? 13 : 8.8); stage.camera.lookAt(tall ? 0.6 : -0.9, tall ? 0.2 : -0.15, 0); stage.camera.setViewOffset(stage.width, stage.height, tall ? 0 : -stage.width * 0.035, 0, stage.width, stage.height); };
  $('count').textContent = new Intl.NumberFormat('en').format(sheet.angle.length); stage.resize();
  const pause = $('pause'), set = (p: boolean) => { stage.playing = p; pause.innerHTML = pauseLabel(!p); }; pause.addEventListener('click', () => set(!stage.playing)); $('shake').addEventListener('click', () => { sheet.shake(); set(true); });
  if (reducedMotion()) { for (let i = 0; i < 120; i++) { sheet.advance(0.1); now += 0.05; one.advance(0.05, 12); } } set(!reducedMotion()); stage.invalidate();
} catch { $('labels').textContent = ''; $('pause').hidden = $('shake').hidden = true; }
