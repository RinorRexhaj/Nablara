import { type ReactNode, useEffect, useRef } from 'react';
import { PauseIcon, PlayIcon, RestartIcon, StepIcon, TickIcon } from './icons.tsx';

export type PartName = 'idea' | 'world';
/** The same words and order in every lab (docs/PRODUCT.md). */
const PARTS = [
  { part: 'idea', ground: 'bench', name: 'The idea' },
  { part: 'world', ground: 'world', name: 'In the real world' },
] as const;

export interface PartsProps {
  here: PartName;
  pages: Record<PartName, { url: string }>;
  done: Record<PartName, boolean>;
  onOpen: (part: PartName) => void;
}

/** The two tabs above every lab. They are links, so each part can be opened in a new tab, shared and gone back to. */
export function Parts({ here, pages, done, onOpen }: PartsProps) {
  return (
    <nav className="parts" aria-label="Parts of this lab">
      {PARTS.map(({ part, ground, name }, i) => (
        <a
          key={part}
          href={pages[part].url}
          data-ground={ground}
          aria-current={part === here ? 'page' : undefined}
          onClick={(event) => {
            if (event.ctrlKey || event.metaKey || event.shiftKey) return; // the learner asked for a new tab
            event.preventDefault();
            onOpen(part);
          }}
        >
          <span className="step">{done[part] ? <TickIcon /> : i + 1}</span>
          <span>
            {name}
            {done[part] && <span className="sr"> (done)</span>}
          </span>
        </a>
      ))}
    </nav>
  );
}

export interface RunBarProps {
  /** What the first button does in this lab, such as "Launch again". */
  again: string;
  playing: boolean;
  onAgain: () => void;
  onPlayOrPause: () => void;
  onStep: () => void;
  /** Says what is happening. Screen readers hear it when it changes, so change it only when something changes in kind. */
  children: ReactNode;
}

/** Under the scene: run it, stop it, move it on a little, and what is happening in words. */
export function RunBar({ again, playing, onAgain, onPlayOrPause, onStep, children }: RunBarProps) {
  return (
    <div className="bar">
      <div className="run">
        <button type="button" className="btn" onClick={onAgain}>
          <RestartIcon />
          {again}
        </button>
        <button type="button" className="btn play" onClick={onPlayOrPause}>
          {playing ? <PauseIcon /> : <PlayIcon />}
          {playing ? 'Pause' : 'Play'}
        </button>
        <button type="button" className="btn" onClick={onStep} title="Pause and move on a little">
          <StepIcon />
          Step
        </button>
      </div>
      <p className="now" role="status">
        {children}
      </p>
    </div>
  );
}

export function Goals({ goals, done }: { goals: readonly { id: string; text: string }[]; done: ReadonlySet<string> }) {
  return (
    <section className="goals">
      <h2>Try to</h2>
      <ul>
        {goals.map(({ id, text }) => (
          <li key={id} className={done.has(id) ? 'done' : undefined}>
            <span className="box">{done.has(id) && <TickIcon />}</span>
            <span>
              {text}
              {done.has(id) && <span className="sr"> (done)</span>}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * Something went wrong with the picture. Says what the learner can do next. If the control they were on has gone, the
 * keyboard moves to the button here.
 */
export function StageMessage({ title, button, onPress, children }: MessageProps) {
  const action = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (document.activeElement === document.body) action.current?.focus();
  }, []);
  return (
    <div className="message" role="alert">
      <h2>{title}</h2>
      {children}
      <button type="button" className="btn main" onClick={onPress} ref={action}>
        {button}
      </button>
    </div>
  );
}
interface MessageProps {
  title: string;
  button: string;
  onPress: () => void;
  children: ReactNode;
}
