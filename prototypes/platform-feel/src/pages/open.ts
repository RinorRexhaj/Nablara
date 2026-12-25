import type { OpenScene } from '../open/scene.ts';
import { pauseLabel } from '../lab/ui.ts';

/** The words and the button are plain HTML and never wait for this file. */
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T, q = new URLSearchParams(location.search);
const hero = $('hero'), wipe = $<HTMLInputElement>('wipe'), pause = $('pause'), text = $('text'), still = q.has('still') || matchMedia('(prefers-reduced-motion: reduce)').matches;
let scene: OpenScene | undefined;

/** Where Earth sits. Wide pages: beside the words. Narrow pages: below them. */
function place() {
  const W = hero.clientWidth, H = hero.clientHeight, narrow = W < 600;
  if (narrow) { const top = text.offsetTop + text.offsetHeight + 20, room = $('foot').offsetTop - top; return { x: W / 2, y: top + room * 0.52, radius: Math.min(W * 0.21, room * 0.29), top }; }
  return { x: W * 0.62, y: H * (H < 520 ? 0.47 : 0.49), radius: Math.min(H * 0.19, W * 0.125), top: 0 };
}
function drawLine() { const at = place(); hero.style.setProperty('--split', `${wipe.value}%`); hero.style.setProperty('--top', `${at.top}px`); hero.style.setProperty('--mid', `${at.y}px`); if (scene) { scene.split = +wipe.value / 100; scene.stage.invalidate(); } }
function limits() { const narrow = hero.clientWidth < 600; wipe.min = narrow ? '4' : '48'; wipe.max = '96'; if (!wipe.dataset.moved) wipe.value = narrow ? '50' : '62'; drawLine(); }
wipe.addEventListener('input', () => { wipe.dataset.moved = '1'; drawLine(); });
// Press or drag anywhere on the picture to move the line. The slider does the same from the keyboard.
const move = (e: PointerEvent) => { const at = place(); if (e.clientY < at.top) return; wipe.value = String(e.clientX / hero.clientWidth * 100); wipe.dataset.moved = '1'; drawLine(); };
$('picture').addEventListener('pointerdown', e => { move(e); if (e.currentTarget instanceof Element) e.currentTarget.setPointerCapture(e.pointerId); }); $('picture').addEventListener('pointermove', e => { if (e.buttons) move(e); });
new ResizeObserver(limits).observe(hero); limits();

// The explanation closes with Escape or a press outside it, like any other pop-up.
const about = document.querySelector<HTMLDetailsElement>('.tools details')!;
addEventListener('keydown', e => { if (e.key === 'Escape' && about.open) { about.open = false; about.querySelector('summary')!.focus(); } });
addEventListener('pointerdown', e => { if (!about.contains(e.target as Node)) about.open = false; });

const number = new Intl.NumberFormat('en');
let shown = 0;
function values() { // read straight from the running calculation, a few times a second
  if (!scene || performance.now() - shown < 180) return; shown = performance.now(); const f = scene.first; if (!f.live) return;
  $('height').textContent = number.format(Math.round((Math.hypot(...f.pos) - 1) * 6371 / 10) * 10); $('speed').textContent = number.format(Math.round(Math.hypot(...f.vel) / 1e6) * 1000);
  $('landed').textContent = number.format(scene.fleet.landed); $('launched').textContent = number.format(scene.fleet.launched);
}
const setPlaying = (p: boolean) => { shown = 0; scene!.stage.playing = p; scene!.stage.invalidate(); // the last picture and its numbers must agree
  pause.innerHTML = pauseLabel(!p); };

function fallback() { hero.classList.add('flat'); $('values').hidden = true; pause.hidden = true; $('line').hidden = true; wipe.disabled = true; $('flat-note').hidden = false; }
async function begin() {
  try {
    const { OpenScene } = await import('../open/scene.ts'); scene = new OpenScene($('picture'), $<HTMLCanvasElement>('view'), $('labels'), place, hero.clientWidth < 600 ? -0.75 : 0.42);
  } catch { return fallback(); }
  scene.stage.playing = false; scene.stage.onLost = fallback; scene.onDraw = values; await scene.warmUp(); drawLine();
  scene.stage.resize(); setPlaying(!still); hero.classList.add('ready'); $('values').hidden = false; pause.hidden = false;
  pause.addEventListener('click', () => setPlaying(!scene!.stage.playing));
}
void begin();
