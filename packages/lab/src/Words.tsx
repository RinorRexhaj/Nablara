import { Fragment, type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import type { AnyPart, KeyItem } from './define.ts';
import { shown } from './number.ts';
import type { AnyModel } from './Part.tsx';

/** `*x*` becomes slanted, `**x**` bold, `_x_` low and `^x^` high. That is all a formula here needs. */
function marked(text: string): ReactNode {
  return text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|_[^_]+_|\^[^^]+\^)/).map((piece, i) => {
    const inside = piece.replace(/^(\*\*|[*_^])|(\*\*|[*_^])$/g, '');
    const key = `${i} ${piece}`;
    if (piece.length > 4 && piece.startsWith('**')) return <b key={key}>{inside}</b>;
    if (piece.length > 2 && piece.startsWith('*')) return <i key={key}>{inside}</i>;
    if (piece.length > 2 && piece.startsWith('_')) return <sub key={key}>{inside}</sub>;
    if (piece.length > 2 && piece.startsWith('^')) return <sup key={key}>{inside}</sup>;
    return <Fragment key={key}>{piece}</Fragment>;
  });
}

/** The rule behind a part. A line that starts with `=` is a formula. */
export const Rule = ({ lines }: { lines: AnyPart['rule'] }) =>
  lines.map((line) =>
    line.startsWith('=') ? (
      <p key={line} className="eq">
        {marked(line.slice(1).trim())}
      </p>
    ) : (
      <p key={line}>{marked(line)}</p>
    ),
  );

const cssColor = ({ color }: KeyItem) => (color.startsWith('#') ? color : `var(--${color})`);

/** Drawn with the same line styles as the scene. */
export function Key({ items }: { items: readonly KeyItem[] }) {
  return (
    <ul className="key" aria-label="What the lines and colours mean">
      {items.map((item) => (
        <li key={item.text}>
          <svg viewBox="0 0 30 12" aria-hidden="true">
            <Mark mark={item.mark} color={cssColor(item)} />
          </svg>
          {item.text}
        </li>
      ))}
    </ul>
  );
}

function Mark({ mark, color }: { mark: KeyItem['mark']; color: string }) {
  switch (mark) {
    case 'line':
      return <path d="M0 6h30" stroke={color} strokeWidth="2" />;
    case 'streak':
      return (
        <>
          <path d="M1 6h28" stroke="#5b7285" strokeWidth="5" strokeLinecap="round" />
          <path d="M1 6h28" stroke={color} strokeWidth="3" strokeLinecap="round" />
        </>
      );
    case 'pane':
      return <rect x="10" y="1" width="10" height="10" fill={color} stroke="#5b7285" strokeWidth="1.5" />;
    case 'dash':
      return <path d="M0 6h30" stroke={color} strokeWidth="2" strokeDasharray="5 4" />;
    case 'arrows':
      return (
        <>
          <path d="M0 6h30" stroke={color} strokeWidth="1.5" />
          <path d="m13 2.5 8 3.5-8 3.5z" fill={color} />
        </>
      );
    case 'going':
      return (
        <>
          <path d="M0 6h22" stroke={color} strokeWidth="2" />
          <path d="m21 2.5 9 3.5-9 3.5z" fill={color} />
        </>
      );
    case 'push':
      return (
        <>
          <path d="M0 6h18" stroke={color} strokeWidth="4" />
          <path d="m17 0 12 6-12 6z" fill={color} />
        </>
      );
    case 'path':
      return <path d="M0 8q7-8 15-2t15-2" stroke={color} strokeWidth="3.5" fill="none" />;
    case 'dot':
      return <circle cx="15" cy="6" r="5" fill={color} />;
    case 'cone':
      return <path d="M9 0.5h12L15 12z" fill={color} />;
    case 'sun':
      return (
        <>
          <circle cx="15" cy="6" r="3" fill={color} />
          <path
            d="M15 0v1.8M15 10.2V12M9 6h1.8M19.2 6H21M10.8 1.8 12 3M18 9l1.2 1.2M19.2 1.8 18 3M12 9l-1.2 1.2"
            stroke={color}
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </>
      );
    case 'area':
      return <path d="M2 0h26v12H2z" fill={color} />;
  }
}

/** The page writes these numbers itself, because React would be too slow to do it for every picture. */
const TIMES_A_SECOND = 8;

/** Runs `write` whenever something changes, and a few times a second while anything moves. */
function useNumbers(model: AnyModel, write: () => void): void {
  useEffect(() => {
    let last = 0;
    let request = 0;
    const often = (now: number) => {
      request = 0;
      if (now - last > 1000 / TIMES_A_SECOND) {
        last = now;
        write();
      }
      follow();
    };
    const follow = () => {
      if (model.running && !request) request = requestAnimationFrame(often);
    };
    const changed = () => {
      write();
      follow();
    };
    changed();
    const stop = model.subscribe(changed);
    return () => {
      stop();
      cancelAnimationFrame(request);
    };
  }, [model, write]);
}

/** Numbers beside the scene. They change all the time, so screen readers read them only when asked. */
export function Readouts({ model }: { model: AnyModel }) {
  const list = useRef<HTMLDListElement>(null);
  const widest = useRef<number[]>([]);
  const { readouts } = model.part;
  useNumbers(
    model,
    useCallback(() => {
      const places = list.current?.querySelectorAll('dd') ?? [];
      for (const [i, { value }] of (readouts ?? []).entries()) {
        const place = places[i];
        const text = value(model.now, model.getStatus().params, model.time);
        if (!place || place.textContent === text) continue;
        place.textContent = text;
        // The box never gets narrower again, or the legend beside it would jump between one line and two.
        if (text.length > (widest.current[i] ?? 0)) {
          const words = document.createRange();
          words.selectNodeContents(place);
          const wide = words.getBoundingClientRect().width;
          if (!wide) continue;
          widest.current[i] = text.length;
          // In em, because the letters are smaller in a small window.
          const { style } = place as HTMLElement;
          style.minWidth = `${(wide / Number.parseFloat(getComputedStyle(place).fontSize)).toFixed(2)}em`;
        }
      }
    }, [model, readouts]),
  );
  if (!readouts?.length) return null;
  return (
    <dl className="readouts" ref={list}>
      {readouts.map(({ label }) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd />
        </div>
      ))}
    </dl>
  );
}

/** The formula of a part. Under each quantity stands what it is right now. It can be folded away. */
export function FormulaNow({ model }: { model: AnyModel }) {
  const [signs, setSigns] = useState(false);
  const line = useRef<HTMLParagraphElement>(null);
  const { formula } = model.part;
  useNumbers(
    model,
    useCallback(() => {
      for (const place of line.current?.querySelectorAll<HTMLElement>('[data-term]') ?? []) {
        const term = formula?.terms[place.dataset.term ?? ''];
        if (!term) continue;
        const text = shown(term, term.value(model.now, model.getStatus().params, model.time));
        if (place.textContent === text) continue;
        place.textContent = text;
        // It only ever gets wider, so the line doesn't break somewhere else each time a number changes.
        const wide = Math.max(Number(place.dataset.wide ?? 0), text.length);
        place.dataset.wide = `${wide}`;
        place.style.minWidth = `${wide * 0.5}em`;
      }
    }, [model, formula]),
  );
  if (!formula) return null;
  const pieces = formula.line.split(/(\{\w+\}[²³]?)/).filter((piece) => piece.trim());
  return (
    <details className="formula" open>
      <summary>The formula, right now</summary>
      <p ref={line}>
        {pieces.map((piece, i) => {
          const [, name = '', power = ''] = piece.match(/^\{(\w+)\}(.?)$/) ?? [];
          const term = formula.terms[name];
          const key = `${i} ${piece}`;
          if (!term) return <span key={key}>{piece.trim()}</span>;
          return (
            <span key={key} className="term">
              <span>
                {signs ? <i>{term.sign}</i> : term.word}
                {power}{' '}
              </span>
              <span data-term={name} />
            </span>
          );
        })}
      </p>
      <button type="button" className="text-btn" onClick={() => setSigns(!signs)}>
        {signs ? 'Show words' : 'Show symbols'}
      </button>
    </details>
  );
}

const CHART = { width: 200, height: 56, points: 200 };

/** A line of how one number has changed. Screen readers get the number itself from the readouts. */
export function ChartLine({ model }: { model: AnyModel }) {
  const line = useRef<SVGPathElement>(null);
  const { chart } = model.part;
  useEffect(() => {
    if (!chart) return;
    const { from, to, seconds, value } = chart;
    let points: [time: number, y: number][] = [];
    let launches = -1;
    let request = 0;
    const draw = () => {
      const { launches: now, params } = model.getStatus();
      if (now !== launches) points = [];
      launches = now;
      const time = model.time;
      const last = points.at(-1);
      if (!last || time - last[0] >= seconds / CHART.points) points.push([time, value(model.now, params)]);
      while (points.length > 1 && (points[0]?.[0] ?? 0) < time - seconds) points.shift();
      const start = Math.max(0, time - seconds);
      const path = points.map(([t, y]) => {
        const across = ((t - start) / seconds) * CHART.width;
        const up = Math.min(1, Math.max(0, (y - from) / (to - from)));
        return `${across.toFixed(1)} ${((1 - up) * CHART.height).toFixed(1)}`;
      });
      line.current?.setAttribute('d', path.length > 1 ? `M${path.join('L')}` : '');
    };
    const follow = () => {
      if (model.running && !request)
        request = requestAnimationFrame(() => {
          request = 0;
          draw();
          follow();
        });
    };
    const changed = () => {
      draw();
      follow();
    };
    changed();
    const stop = model.subscribe(changed);
    return () => {
      stop();
      cancelAnimationFrame(request);
    };
  }, [model, chart]);
  if (!chart) return null;
  return (
    <figure className="chart" aria-hidden="true">
      <figcaption>{chart.label}</figcaption>
      <svg viewBox={`0 -2 ${CHART.width} ${CHART.height + 4}`} preserveAspectRatio="none" aria-hidden="true">
        <path d={`M0 ${CHART.height}H${CHART.width}`} className="floor" />
        <path ref={line} />
      </svg>
    </figure>
  );
}
