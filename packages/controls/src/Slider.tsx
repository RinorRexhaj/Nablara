import { type CSSProperties, useId } from 'react';

export interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  /** What the two ends mean, in words. */
  ends: readonly [string, string];
  /** The value with its unit. */
  show: (value: number) => string;
  /** A longer version for screen readers, when the shown value isn't enough by itself. */
  say?: (value: number) => string;
  onChange: (value: number) => void;
}

/** A real range input, so arrow keys, Page Up, Page Down, Home and End all work. */
export function Slider({ label, value, min, max, step, ends, show, say = show, onChange }: SliderProps) {
  const id = useId();
  return (
    <div className="slider">
      <label htmlFor={id}>{label}</label>
      <output htmlFor={id}>{show(value)}</output>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={say(value)}
        style={{ '--at': `${((value - min) / (max - min)) * 100}%` } as CSSProperties}
        onChange={(event) => onChange(event.target.valueAsNumber)}
      />
      <span className="ends" aria-hidden="true">
        <span>{ends[0]}</span>
        <span>{ends[1]}</span>
      </span>
    </div>
  );
}
