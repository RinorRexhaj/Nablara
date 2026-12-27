import { type CSSProperties, type KeyboardEvent, useId, useState } from 'react';

export interface SliderProps {
  label: string;
  /** In the unit the learner sees. */
  value: number;
  min: number;
  max: number;
  /** One press of an arrow key. `min` and `max` are whole steps. */
  step: number;
  /** What the two ends mean, in words. */
  ends: readonly [string, string];
  /** Stands after the number, such as "km per second". */
  unit: string;
  /** The value in words, for screen readers, when the number and its unit aren't enough. */
  say?: (value: number) => string;
  /** `sliding`: more values may follow at once, because the slider is being moved. A number that was typed is final. */
  onChange: (value: number, sliding: boolean) => void;
  /** The slider was let go. */
  onLetGo?: () => void;
}

/**
 * One value, set in either of two ways: a real range input, so arrow keys, Page Up, Page Down, Home and End all work, and
 * a box to type the number in.
 */
export function Slider({ label, value, min, max, step, ends, unit, say, onChange, onLetGo }: SliderProps) {
  const id = useId();
  const shown = toStep(value, step);
  /** What is in the box while the learner types. */
  const [typed, setTyped] = useState<string | null>(null);
  const [missed, setMissed] = useState(false);

  const change = (to: number, sliding: boolean) => {
    setMissed(false);
    if (to !== shown) onChange(to, sliding);
  };
  const apply = () => {
    if (typed === null) return;
    setTyped(null);
    const number = Number.parseFloat(typed.replace(',', '.'));
    change(Number.isNaN(number) ? shown : toStep(Math.min(max, Math.max(min, number)), step), false);
    setMissed(!(number >= min && number <= max));
  };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') apply();
    if (event.key === 'Escape') setTyped(null);
  };

  return (
    <div className="slider">
      <label htmlFor={id}>{label}</label>
      <label className="value">
        {/* Not the browser's number field: that one changes by accident when the page is scrolled. */}
        <input
          className="number"
          type="text"
          inputMode={Number.isInteger(step) ? 'numeric' : 'decimal'}
          autoComplete="off"
          aria-label={`${label} as a number`}
          aria-describedby={`${id}-unit ${id}-limits`}
          value={typed ?? shown}
          onFocus={(event) => event.target.select()}
          onChange={(event) => setTyped(event.target.value)}
          onBlur={apply}
          onKeyDown={onKeyDown}
        />
        <span id={`${id}-unit`}>{unit}</span>
      </label>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={shown}
        aria-valuetext={say?.(shown) ?? `${shown} ${unit}`}
        style={{ '--at': `${((shown - min) / (max - min)) * 100}%` } as CSSProperties}
        onChange={(event) => change(event.target.valueAsNumber, true)}
        onPointerUp={onLetGo}
      />
      {!missed && (
        <span className="ends" aria-hidden="true">
          <span>{ends[0]}</span>
          <span>{ends[1]}</span>
        </span>
      )}
      <span className="limits" id={`${id}-limits`} role="status">
        {missed && `${label} goes from ${min} to ${max}.`}
      </span>
    </div>
  );
}

/** The nearest whole step, without the stray digits that sums with 0.1 leave behind. */
const toStep = (value: number, step: number) => Number((Math.round(value / step) * step).toFixed(6));
