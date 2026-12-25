/** Original drawings for labs that don't exist yet. Left: the idea, on the bench. Right: the real place. Drawn by hand in code. */
let uid = 0;
const svg = (label: string, body: string) => `<svg viewBox="0 0 320 320" role="img" aria-label="${label}" fill="none" stroke="var(--on-ground)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="overflow:visible">${body}</svg>`;
const soft = 'stroke="var(--on-ground-soft)" stroke-width="1.5"', ink = 'fill="var(--on-ground)" stroke="none"';
/** A straight arrow with a filled head. */
function arrow(x1: number, y1: number, x2: number, y2: number, color = 'var(--going)', w = 3, head = 12) {
  const a = Math.atan2(y2 - y1, x2 - x1), c = Math.cos(a), s = Math.sin(a), bx = x2 - c * head, by = y2 - s * head, k = head * 0.5;
  return `<path d="M${x1} ${y1}L${bx.toFixed(1)} ${by.toFixed(1)}" stroke="${color}" stroke-width="${w}"/><path d="M${x2} ${y2}L${(bx - s * k).toFixed(1)} ${(by + c * k).toFixed(1)}L${(bx + s * k).toFixed(1)} ${(by - c * k).toFixed(1)}z" fill="${color}" stroke="none"/>`;
}

const idea: Record<number, () => string> = {
  2: () => svg('A spinning wheel on a stand, held at one end', `<path d="M40 276h110M95 276V160"/><path d="M95 160h170"/><circle cx="95" cy="160" r="5" ${ink}/>
    <ellipse cx="200" cy="160" rx="27" ry="82" fill="var(--bench-body)"/><ellipse cx="193" cy="160" rx="27" ry="82" fill="var(--bench)"/><path d="M193 78v164M171 118l44 84M171 202l44-84" ${soft}/><circle cx="193" cy="160" r="8" fill="var(--bench-body)"/>
    <path d="M216 72c18 12 28 44 28 84" stroke="var(--going)" stroke-width="2"/><path d="m244 164-6-11h12z" ${ink}/>${arrow(265, 160, 265, 232, 'var(--push)', 6, 20)}`),
  3: () => svg('Five straight rays of light meeting at a point after a lens', `<path d="M-60 160h440" ${soft} stroke-dasharray="3 7"/>${[96, 128, 160, 192, 224].map(y => `<path d="M-60 ${y}H140L256 160L372 ${(160 + (160 - y)).toFixed(0)}" stroke-width="2"/><path d="m66 ${y - 4} 9 4-9 4z" ${ink}/>`).join('')}
    <path d="M140 66q34 94 0 188q-34-94 0-188z" fill="var(--bench-body)" fill-opacity=".75"/><circle cx="256" cy="160" r="6" ${ink}/>`),
  4: () => svg('One cart rolling toward another on a track', `<path d="M-60 222h440"/><path d="M-60 230h440" ${soft}/>${[60, 210].map((x, i) => `<rect x="${x}" y="176" width="66" height="34" rx="3" fill="var(--bench-body)"/><circle cx="${x + 16}" cy="214" r="7" fill="var(--bench)"/><circle cx="${x + 50}" cy="214" r="7" fill="var(--bench)"/>${i ? '' : `<path d="M${x + 66} 192h10"/>`}`).join('')}
    ${arrow(68, 150, 142, 150)}<rect x="-4" y="176" width="66" height="34" rx="3" ${soft} stroke-dasharray="4 6"/>`),
  5: () => svg('Lines spreading from a positive charge and passing through a round surface', `${Array.from({ length: 12 }, (_, i) => { const a = i * Math.PI / 6 + 0.13, c = Math.cos(a), s = Math.sin(a); return arrow(160 + c * 24, 160 + s * 24, 160 + c * 148, 160 + s * 148, 'var(--field)', 2, 11); }).join('')}
    <circle cx="160" cy="160" r="92" stroke-dasharray="7 7"/><ellipse cx="160" cy="160" rx="92" ry="26" ${soft} stroke-dasharray="4 6"/><circle cx="160" cy="160" r="19" fill="var(--plus)" stroke="none"/><path d="M152 160h16M160 152v16" stroke="var(--bench)" stroke-width="3.5"/>`),
};
const world: Record<number, () => string> = {
  2: () => svg('A space telescope with a small wheel spinning inside it', `<g transform="rotate(-24 160 160)"><path d="M150 118V74M150 202v44" ${soft}/><rect x="116" y="26" width="68" height="48" fill="var(--world-body)"/><rect x="116" y="246" width="68" height="48" fill="var(--world-body)"/><path d="M133 26v48M150 26v48M167 26v48M133 246v48M150 246v48M167 246v48" ${soft}/>
    <path d="M78 122h150v76H78q-10-38 0-76z" fill="var(--ui-raised)"/><ellipse cx="228" cy="160" rx="14" ry="38" fill="var(--world)"/><path d="M234 124l34-26"/><ellipse cx="120" cy="160" rx="9" ry="24" fill="var(--world)"/><path d="M120 136v48" ${soft}/></g>
    <path d="M262 214a122 122 0 0 1-62 60" stroke="var(--going)"/><path d="m192 278 13-10 3 12z" ${ink}/>`),
  3: () => { const id = `art${++uid}`, lamps = [[18, 78, 20], [66, 112, 15], [104, 136, 11], [134, 153, 8], [302, 78, 20], [254, 112, 15], [216, 136, 11], [186, 153, 8], [44, 214, 17], [276, 214, 17], [92, 196, 11], [228, 196, 11], [-22, 160, 16], [342, 160, 16]], L = 'cx="96" cy="162" rx="54" ry="46"', R = 'cx="224" cy="162" rx="54" ry="46"';
    return svg('A blurred street at night that turns sharp inside a pair of glasses', `<defs><clipPath id="${id}"><ellipse ${L}/><ellipse ${R}/></clipPath></defs><g fill="var(--on-ground)" stroke="none">${lamps.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r * 1.35}" opacity=".26"/>`).join('')}</g>
      <g clip-path="url(#${id})"><path d="M0 0h320v320H0z" fill="var(--world)" stroke="none"/><path d="M160 164-60 330M160 164l220 166" ${soft}/>${lamps.map(([x, y, r]) => `<path d="M${x} ${y}V${y + r * 4}" ${soft}/><circle cx="${x}" cy="${y}" r="${Math.max(2.5, r / 4.5)}" ${ink}/>`).join('')}</g>
      <ellipse ${L} stroke-width="5"/><ellipse ${R} stroke-width="5"/><path d="M150 158q10-10 20 0M42 156-14 142M278 156l56-14" stroke-width="5"/>`); },
  4: () => { const P = [104, 138, 172, 206, 240], a = 0.56, n = 132, x0 = P[0] - n * Math.sin(a), y0 = 74 + n * Math.cos(a), x4 = P[4] + n * Math.sin(a);
    return svg('A row of five hanging balls with the first one lifted', `<path d="M66 74h212M66 74 44 266M278 74l22 192M30 266h284"/>${P.slice(1).map(x => `<path d="M${x} 74v${n - 17}" ${soft}/><circle cx="${x}" cy="${74 + n}" r="17" fill="var(--ui-raised)"/>`).join('')}<path d="M${P[0]} 74L${x0.toFixed(1)} ${y0.toFixed(1)}" ${soft}/><circle cx="${x0.toFixed(1)}" cy="${y0.toFixed(1)}" r="17" fill="var(--on-ground)"/>
      <path d="M${P[4]} 74L${x4.toFixed(1)} ${y0.toFixed(1)}" ${soft} stroke-dasharray="3 6"/><circle cx="${x4.toFixed(1)}" cy="${y0.toFixed(1)}" r="17" stroke-dasharray="4 6"/><path d="M${(x0 + 16).toFixed(0)} ${(y0 + 26).toFixed(0)}q12 12 28 14" stroke="var(--going)"/><path d="m${(x0 + 52).toFixed(0)} ${(y0 + 41).toFixed(0)}-11-7-1 11z" ${ink}/>`); },
  5: () => svg('Lightning striking a car while the person inside sits safely', `<path d="M-60 258h440" ${soft}/><path d="M214-40 176 46l24 4-36 58 20 4-24 44" stroke-width="4.5"/>${[[92, 170, -34, -30], [234, 172, 34, -30], [60, 206, -40, -6], [268, 206, 40, -6]].map(([x, y, dx, dy]) => arrow(x + dx, y + dy, x, y, 'var(--field)', 2, 10)).join('')}
    <path d="M46 244v-28q0-13 15-16l31-6q20-36 52-38h34q32 2 52 38l28 5q16 3 16 17v28z" fill="var(--ui-raised)"/><path d="M108 194q14-22 36-24h10v24zM166 194v-24h12q22 2 34 24z" fill="var(--world)"/><circle cx="184" cy="183" r="6" ${ink}/><circle cx="96" cy="246" r="18" fill="var(--world)"/><circle cx="226" cy="246" r="18" fill="var(--world)"/><circle cx="96" cy="246" r="6" ${soft}/><circle cx="226" cy="246" r="6" ${soft}/>`),
};
export const artIdea = (lab: number) => idea[lab]?.() ?? '', artWorld = (lab: number) => world[lab]?.() ?? '';
