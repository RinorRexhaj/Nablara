import { COPY, GOALS, SLIDERS, type Lab1, type Part } from './model.ts';

export const TICK = '<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M1.5 6.5 4.5 9.5 10.5 2.5"/></svg>';
const PLAY = '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M3 1.5v13l11-6.5z"/></svg>', PAUSE = '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M3 2h3.5v12H3zM9.5 2H13v12H9.5z"/></svg>';
export const pauseLabel = (paused: boolean) => paused ? `${PLAY}Play` : `${PAUSE}Pause`;
const $ = (root: ParentNode, sel: string) => root.querySelector<HTMLElement>(sel);

/** The legend uses the same line styles as the scene. */
export const KEY = [
  ['<path d="M0 6h30" stroke="var(--field)" stroke-width="1.5"/><path d="m13 2.5 8 3.5-8 3.5z" fill="var(--field)"/>', 'The magnet’s lines'],
  ['<path d="M0 6h22" stroke="var(--going)" stroke-width="2"/><path d="m21 2.5 9 3.5-9 3.5z" fill="var(--going)"/>', 'Where it’s going'],
  ['<path d="M0 6h18" stroke="var(--push)" stroke-width="4.5"/><path d="m17 0 12 6-12 6z" fill="var(--push)"/>', 'Push from the magnet'],
  ['<path d="M0 8q7-8 15-2t15-2" stroke="var(--sign, var(--plus))" stroke-width="3.5" fill="none"/>', 'Its path'],
  ['<path d="M0 8q7-8 15-2t15-2" stroke="var(--sign, var(--plus))" stroke-width="1.5" fill="none" opacity=".6"/>', 'The path before'],
].map(([d, t]) => `<li><svg viewBox="0 0 30 12" aria-hidden="true">${d}</svg>${t}</li>`).join('');

/** Fills the controls with real DOM inputs and keeps them, the goals and the sentence in step with the model. */
export function bindLab(lab: Lab1, root: HTMLElement, o: { onNext?: (to: Part | 'explore') => void } = {}) {
  const controls = $(root, '[data-ui="controls"]')!, goals = $(root, '[data-ui="goals"]'), now = $(root, '[data-ui="now"]')!, pause = $(root, '[data-ui="pause"]')!, next = $(root, '[data-ui="next"]'); let timer = 0;

  function build() {
    const { part, p } = lab, copy = COPY[part];
    for (const k of ['title', 'intro', 'rule'] as const) { const e = $(root, `[data-ui="${k}"]`); if (e) e.textContent = copy[k]; }
    const simple = $(root, '[data-ui="simplified"]'); if (simple) simple.innerHTML = copy.simplified.map(t => `<li>${t}</li>`).join('');
    controls.replaceChildren(...SLIDERS[part].map(s => {
      const box = document.createElement('div'); box.className = 'slider';
      box.innerHTML = `<label for="s-${s.key}">${s.label}</label><output for="s-${s.key}"></output><input type="range" id="s-${s.key}" min="${s.min}" max="${s.max}" step="${s.step}" value="${p[s.key]}"><span class="ends" aria-hidden="true"><span>${s.ends[0]}</span><span>${s.ends[1]}</span></span>`;
      const input = box.querySelector('input')!, out = box.querySelector('output')!;
      const show = () => { const text = s.show(+input.value); out.textContent = text; input.setAttribute('aria-valuetext', s.key === 'aim' ? `${text}, ${+input.value === 0 ? 'along the lines' : +input.value === 90 ? 'across the lines' : 'between along and across'}` : text); input.style.setProperty('--at', `${(+input.value - s.min) / (s.max - s.min) * 100}%`); };
      input.addEventListener('input', () => { show(); lab.set({ [s.key]: +input.value }); }); show(); return box;
    }));
    if (part === 'idea') {
      const f = document.createElement('fieldset'); f.className = 'choice';
      f.innerHTML = `<legend>Charge</legend><div class="row"><label><input type="radio" name="sign" value="1">+ Positive</label><label><input type="radio" name="sign" value="-1">− Negative</label></div>`;
      f.querySelectorAll('input').forEach(r => { r.checked = +r.value === p.sign; r.addEventListener('change', () => { lab.set({ sign: +r.value as 1 | -1 }); sign(); }); }); controls.append(f);
    }
    sign(); drawGoals(); say(lab.now);
  }
  const sign = () => $(root, '.stage')!.style.setProperty('--sign', lab.p.sign > 0 ? 'var(--plus)' : 'var(--minus)');
  function drawGoals() {
    if (goals) goals.innerHTML = GOALS[lab.part].map(g => { const d = lab.done.has(g.id); return `<li class="${d ? 'done' : ''}"><span class="box" aria-hidden="true">${d ? TICK : ''}</span><span>${g.text}${d ? '<span class="sr"> (done)</span>' : ''}</span></li>`; }).join('');
    if (!next) return; const finished = lab.part === 'idea' ? lab.partDone('idea') : lab.done.has('aurora'); next.hidden = !finished; if (!finished) return;
    next.innerHTML = lab.part === 'idea' ? '<p>You can steer it. Now try it with a magnet the size of Earth.</p><button type="button" class="btn main">Go to In the real world</button>'
      : '<p>That is why the northern lights appear near the poles, and almost nowhere else.</p><button type="button" class="btn main">Choose another lab</button>';
    next.querySelector('button')!.addEventListener('click', () => o.onNext?.(lab.part === 'idea' ? 'world' : 'explore'));
  }
  function say(text: string, praise = false) { now.classList.toggle('praise', praise); now.innerHTML = praise ? TICK : ''; now.append(text); }
  const setPause = () => { pause.innerHTML = pauseLabel(lab.paused); };

  lab.on(e => {
    if (e === 'part') { clearTimeout(timer); timer = 0; build(); }
    if (e === 'say' && !timer) say(lab.now);
    if (e === 'launch') { clearTimeout(timer); timer = 0; say(lab.now); }
    if (e === 'goal') { drawGoals(); say(lab.lastGoal, true); clearTimeout(timer); timer = window.setTimeout(() => { timer = 0; say(lab.now); }, 3200); }
    if (e === 'pause') setPause();
  });
  $(root, '[data-ui="launch"]')!.addEventListener('click', () => lab.launch()); pause.addEventListener('click', () => lab.setPaused(!lab.paused));
  build(); setPause();
}
