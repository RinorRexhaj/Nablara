import { artIdea, artWorld } from '../art.ts';
import { LABS, SUBJECT, labUrl, type LabInfo } from '../labs.ts';
import { mountShell } from '../shell.ts';
import ideaStill from '../stills/idea.jpg';
import worldStill from '../stills/world.jpg';

/** Five labs today. `?slots=50` fills the rest with empty, clearly marked slots to test the layout at that size. */
const slots = Math.max(0, Math.min(200, Number(new URLSearchParams(location.search).get('slots')) || 0)), many = slots > LABS.length;
mountShell({ here: 'explore', startOpen: true, slots });
document.querySelector('.where')!.textContent = 'Explore';
const list = document.getElementById('list')!, find = document.getElementById('find')!;

const halves = (l: LabInfo) => l.ready
  ? `<span class="half" data-ground="bench"><img src="${ideaStill}" alt=""></span><span class="half" data-ground="world"><img src="${worldStill}" alt=""></span>`
  : `<span class="half" data-ground="bench">${artIdea(l.id)}</span><span class="half" data-ground="world">${artWorld(l.id)}</span>`;
/** The picture and the words share two columns: the idea on the left, the real world on the right. */
const card = (l: LabInfo) => `<li class="card ${l.ready ? 'ready' : ''}">
  <div class="pair" aria-hidden="true">${halves(l)}</div>
  <div class="words"><p class="tag ${l.ready ? 'ready' : ''}">${l.ready ? 'Ready to play' : 'Not built yet'}</p><h2><a href="${labUrl(l.id)}">${l.question}</a></h2></div>
  <dl><div><dt>The idea</dt><dd>${l.idea}</dd></div><div><dt>In the real world</dt><dd>${l.world}</dd></div></dl></li>`;
const row = (l: LabInfo) => `<li class="row"><a href="${labUrl(l.id)}"><span class="pair" aria-hidden="true">${halves(l)}</span><span><b>${l.question}</b><span class="sub">${l.name} · ${l.world}</span></span><span class="tag ${l.ready ? 'ready' : ''}">${l.ready ? 'Ready to play' : 'Not built yet'}</span></a></li>`;
const empty = (n: number) => `<li class="row empty"><div><span class="pair" aria-hidden="true"><span class="half" data-ground="bench"></span><span class="half" data-ground="world"></span></span><span><b>[QUESTION ${n}]</b><span class="sub">[LAB NAME] · [REAL PLACE]</span></span></div></li>`;

function draw() {
  if (!many) { list.innerHTML = `<ul class="cards">${LABS.map(card).join('')}</ul>`; return; }
  const words = (find.querySelector<HTMLInputElement>('#q')?.value ?? '').trim().toLowerCase(), readyOnly = !!find.querySelector<HTMLInputElement>('#ready')?.checked;
  const hits = LABS.filter(l => (!readyOnly || l.ready) && (!words || `${l.question} ${l.name} ${l.idea} ${l.world}`.toLowerCase().includes(words))), blank = !words && !readyOnly;
  const per = 9, groups = Math.ceil((slots - LABS.length) / per);
  list.innerHTML = (hits.length ? `<section aria-labelledby="g1"><h2 id="g1">${SUBJECT}</h2><ul class="rows">${hits.map(row).join('')}</ul></section>` : '<p class="none">No lab matches that yet. Try another word.</p>')
    + (blank ? Array.from({ length: groups }, (_, g) => `<section aria-labelledby="g${g + 2}"><h2 id="g${g + 2}">[SUBJECT ${g + 2}]</h2><ul class="rows">${Array.from({ length: Math.min(per, slots - LABS.length - g * per) }, (_, i) => empty(LABS.length + g * per + i + 1)).join('')}</ul></section>`).join('') : '');
  find.querySelector('#count')!.textContent = blank ? `Layout test: ${LABS.length} real labs and ${slots - LABS.length} empty slots` : `${hits.length} ${hits.length === 1 ? 'lab' : 'labs'}`;
}
if (many) {
  find.hidden = false; find.innerHTML = `<label class="search"><span>Find a lab</span><input type="search" id="q" autocomplete="off" placeholder="Try “telescope”"></label><label class="check"><input type="checkbox" id="ready"> Ready to play</label><p id="count" role="status"></p>`;
  find.addEventListener('input', draw);
}
draw();
