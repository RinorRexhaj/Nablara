import { artIdea, artWorld } from '../art.ts';
import { LABS, labUrl, type LabInfo } from '../labs.ts';
import { COPY, GOALS, Lab1, SLIDERS, type Part } from '../lab/model.ts';
import { KEY, TICK, bindLab, pauseLabel } from '../lab/ui.ts';
import type { LabView } from '../lab/view.ts';
import { mountShell } from '../shell.ts';
import ideaStill from '../stills/idea.jpg';
import worldStill from '../stills/world.jpg';

/** One page for every lab and every state: start, loading, running, error, not built yet, and the embed. */
type State = 'start' | 'loading' | 'run' | 'error' | 'stopped';
const url = new URL(location.href), q = url.searchParams, embed = q.has('embed'), main = document.getElementById('main')!;
const info = LABS.find(l => l.id === Number(q.get('lab') ?? 1)) ?? LABS[0];
let part: Part = q.get('part') === 'world' ? 'world' : 'idea', view: LabView | undefined, lab: Lab1 | undefined;
const ground = (p: Part) => p === 'idea' ? 'bench' : 'world', still = (p: Part) => p === 'idea' ? ideaStill : worldStill, NAME: Record<Part, string> = { idea: 'The idea', world: 'In the real world' };

document.title = `${info.name} | Nablara prototype`;
if (embed) document.body.classList.add('embed'); else { mountShell({ here: info.id, startOpen: false }); document.querySelector('.where')!.textContent = info.name; }

const parts = (current?: Part) => `<nav class="parts" aria-label="Parts of this lab">${(['idea', 'world'] as Part[]).map((p, i) => `<a href="${address(p)}" data-part="${p}" data-ground="${ground(p)}" ${current === p ? 'aria-current="page"' : ''}><span class="step" aria-hidden="true">${lab?.partDone(p) ? TICK : i + 1}</span>${NAME[p]}${lab?.partDone(p) ? '<span class="sr"> (done)</span>' : ''}</a>`).join('')}</nav>`;
function address(p?: Part, state?: State) { const u = new URLSearchParams({ lab: String(info.id) }); if (p) u.set('part', p); if (state && state !== 'start') u.set('state', state); if (embed) u.set('embed', '1'); if (new URLSearchParams(location.search).has('timing')) u.set('timing', '1'); return `./lab.html?${u}`; }
const home = `<p class="home"><b>Nablara</b><a href="./lab.html?lab=${info.id}" target="_blank" rel="noopener">Open in new tab<span class="sr"> (the full lab)</span></a></p>`;

function start() {
  main.innerHTML = `<div class="lab split">${parts()}
    <div class="stage"><div class="half" data-ground="bench"><img src="${ideaStill}" alt="A particle winding along a magnet’s lines"></div><div class="half" data-ground="world"><img src="${worldStill}" alt="Earth with a glowing ring around each pole"></div></div>
    <section class="panel">${home}<h1>${info.question}</h1><p>Tiny charged particles from space light up the sky. Launch one and find out what steers it.</p>
      <div class="actions"><button type="button" class="btn main" id="begin">Launch a particle</button></div></section></div>`;
  document.getElementById('begin')!.addEventListener('click', () => run('idea', true)); links();
}

function later(l: LabInfo) {
  main.innerHTML = `<div class="lab split">${parts()}
    <div class="stage"><div class="half" data-ground="bench">${artIdea(l.id)}</div><div class="half" data-ground="world">${artWorld(l.id)}</div></div>
    <section class="panel">${home}<p class="tag">Not built yet</p><h1>${l.question}</h1>
      <dl class="plan"><div><dt>The idea</dt><dd>${l.plan[0]}</dd></div><div><dt>In the real world</dt><dd>${l.plan[1]}</dd></div></dl>
      <p>This lab is planned. The pictures are drawings, not a simulation.${l.note ? ` ${l.note}` : ''}</p>
      <div class="actions"><a class="btn main" href="${labUrl(1)}">Try the lab that is ready</a><a class="btn" href="./explore.html">See all labs</a></div></section></div>`;
  main.querySelectorAll('.parts a').forEach(a => { a.removeAttribute('href'); });
}

const frame = (inner: string, busy = false) => `<div class="lab" ${busy ? 'aria-busy="true"' : ''}>${parts(part)}
  <section class="stage" data-ground="${ground(part)}" aria-label="Simulation">${inner}</section>
  <div class="bar"><div class="run"><button type="button" class="btn" data-ui="launch">Launch again</button><button type="button" class="btn" id="pause" data-ui="pause">${pauseLabel(false)}</button></div><p id="now" data-ui="now" role="status"></p></div>
  <section class="panel" aria-label="Controls and goals">${home}<h1 data-ui="title">${COPY[part].title}</h1><p data-ui="intro">${COPY[part].intro}</p>
    <div class="controls" data-ui="controls"></div>
    <div class="goals"><h2>Try to</h2><ul data-ui="goals"></ul></div><div class="next" data-ui="next" aria-live="polite" hidden></div>
    <details><summary>What’s simplified here?</summary><ul data-ui="simplified"></ul></details>
    <details><summary>The rule behind it</summary><p data-ui="rule"></p><p class="eq"><i>F</i> = <i>q</i> <b>v</b> × <b>B</b></p></details></section></div>`;

/** The frame, the text and the controls appear at once. Only the picture waits for the 3D code. */
function loading(message = 'Setting up the 3D scene…') {
  main.innerHTML = frame(`<img class="still" src="${still(part)}" alt=""><div class="message" role="status"><h2>${message}</h2><p>The controls will wake up in a moment.</p><div class="progress"><i></i></div></div>`, true);
  main.querySelector('[data-ui="controls"]')!.innerHTML = SLIDERS[part].map(s => `<div class="slider"><label>${s.label}</label><output>–</output><input type="range" disabled aria-label="${s.label}" min="0" max="2" value="1"></div>`).join('');
  main.querySelector('[data-ui="goals"]')!.innerHTML = GOALS[part].map(g => `<li><span class="box"></span><span>${g.text}</span></li>`).join(''); main.querySelectorAll<HTMLButtonElement>('.bar button').forEach(b => { b.disabled = true; }); links();
}

function broken(kind: 'error' | 'stopped') {
  view?.dispose(); view = undefined; loading(); main.querySelector('.lab')!.removeAttribute('aria-busy'); main.querySelector('.lab')!.classList.add('broken'); const m = main.querySelector('.message')!;
  m.innerHTML = kind === 'error'
    ? '<h2>This browser can’t show the 3D scene</h2><p>Nothing is wrong with your device. The browser’s 3D drawing is turned off or missing.</p><ol><li>Open this page in an up-to-date Chrome, Edge, Firefox or Safari.</li><li>If it is up to date, turn on “hardware acceleration” in its settings.</li></ol><button type="button" class="btn main">Try again</button>'
    : '<h2>The 3D scene stopped</h2><p>The browser needed the graphics memory for something else. Your settings are safe.</p><p style="margin-top:12px"><button type="button" class="btn main">Start it again</button></p>';
  m.setAttribute('role', 'alert'); m.querySelector('button')!.addEventListener('click', () => run(part, true)); main.querySelector('.controls')!.remove(); main.querySelector('.bar')!.setAttribute('hidden', '');
  const g = main.querySelector('.goals')!; g.innerHTML = `<h2>What you would see</h2><p>${part === 'idea' ? 'Aim the particle along the lines and it flies straight. Aim it across them and it goes round in a circle. Anything in between makes a spiral.' : 'Aim across the lines and the particle bounces between north and south. Aim along them and it reaches the air near a pole, which makes the air glow.'}</p>`; links();
}

async function run(to: Part, focus = false) {
  part = to; history.replaceState(null, '', address(part, 'run')); if (!lab) loading();
  let LabViewClass: typeof LabView; try { LabViewClass = (await import('../lab/view.ts')).LabView; } catch { return broken('error'); }
  const old = lab; lab = new Lab1(); if (old) { lab.done = old.done; lab.params = old.params; } view?.dispose(); view = undefined; // a new model, so no old listeners stay attached
  main.innerHTML = frame(`<canvas class="new" aria-hidden="true"></canvas><div class="labels"></div><ul class="key" aria-label="What the lines and arrows mean">${KEY}</ul><div class="views" role="group" aria-label="Look from"></div>`);
  const root = main.querySelector<HTMLElement>('.lab')!, stage = root.querySelector<HTMLElement>('.stage')!, canvas = root.querySelector('canvas')!; lab.part = part; lab.launch();
  const { VIEWS } = await import('../lab/view.ts');
  try { view = new LabViewClass(stage, canvas, root.querySelector<HTMLElement>('.labels')!, lab); } catch { return broken('error'); }
  view.stage.onLost = () => broken('stopped'); canvas.classList.remove('new');
  const views = root.querySelector('.views')!;
  const drawViews = () => { views.innerHTML = VIEWS[part].map((v, i) => `<button type="button" aria-pressed="${view!.view === i}">${v.name}</button>`).join(''); views.querySelectorAll('button').forEach((b, i) => b.addEventListener('click', () => { view!.setView(i); (views.children[i] as HTMLElement).focus(); })); };
  view.onView = drawViews; drawViews();
  bindLab(lab, root, { onNext: n => { if (n === 'explore') location.href = './explore.html'; else change(n, 's-aim'); } });
  lab.on(e => { if (e === 'goal') tick(); }); links(); if (focus) document.getElementById('s-aim')?.focus({ preventScroll: true });
}
function tick() { main.querySelectorAll<HTMLElement>('.parts a').forEach(a => { if (lab!.partDone(a.dataset.part as Part)) a.querySelector('.step')!.innerHTML = TICK; }); }
/** Moving between the parts keeps the frame. Only the ground, the scene and the words change. */
function change(to: Part, focusId?: string) {
  if (!lab || !view) return void run(to, true);
  part = to; history.replaceState(null, '', address(part, 'run')); const stage = main.querySelector<HTMLElement>('.stage')!; stage.dataset.ground = ground(part); lab.setPart(part);
  main.querySelectorAll<HTMLElement>('.parts a').forEach(a => { if (a.dataset.part === part) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  main.querySelector('.panel')!.scrollTop = 0; if (focusId) document.getElementById(focusId)?.focus({ preventScroll: true });
}
function links() { main.querySelectorAll<HTMLAnchorElement>('.parts a').forEach(a => a.addEventListener('click', e => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); if (part !== a.dataset.part || !view) change(a.dataset.part as Part); })); }

const state = (q.get('state') ?? 'start') as State;
if (!info.ready) later(info); else if (state === 'run') run(part); else if (state === 'loading') loading(); else if (state === 'error' || state === 'stopped') broken(state); else start();
