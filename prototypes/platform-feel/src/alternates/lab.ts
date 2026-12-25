import { Lab1 } from '../lab/model.ts';
import { bindLab } from '../lab/ui.ts';
import { LabView, type Look } from '../lab/view.ts';

/** The one lab screen each alternative direction needs. Same model and controls as the recommended direction, different page and drawing. */
const root = document.body, lab = new Lab1(), $ = (s: string) => root.querySelector<HTMLElement>(s)!;
bindLab(lab, root, { onNext: () => { location.href = './lab.html?lab=1&part=world&state=run'; } });
try { new LabView($('.stage'), $('canvas') as HTMLCanvasElement, $('.labels'), lab, root.dataset.direction as Look, root.dataset.direction === 'filings' ? 0.92 : 0.9); lab.launch(); } catch { $('.stage').textContent = 'This browser can’t show the 3D scene. Try an up-to-date Chrome, Edge, Firefox or Safari.'; }
