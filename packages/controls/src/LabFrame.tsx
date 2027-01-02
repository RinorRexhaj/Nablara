import { type MouseEvent, type ReactNode, useEffect, useRef } from 'react';
import { PauseIcon, PlayIcon, RestartIcon, StepIcon, TickIcon } from './icons.tsx';

export type PartName = 'idea' | 'world';
/** The same words and order in every lab (docs/PRODUCT.md). */
const PARTS = [
  { part: 'idea', ground: 'bench', name: 'The idea' },
  { part: 'world', ground: 'world', name: 'In the real world' },
] as const;

export interface PartsProps {
  here: PartName;
  /** The real world is seen by day. */
  day?: boolean | undefined;
  pages: Record<PartName, { url: string }>;
  done: Record<PartName, boolean>;
  onOpen: (part: PartName) => void;
}

/** The two tabs above every lab. They are links, so each part can be opened in a new tab, shared and gone back to. */
export function Parts({ here, day, pages, done, onOpen }: PartsProps) {
  return (
    <nav className="parts" aria-label="Parts of this lab">
      {PARTS.map(({ part, ground, name }, i) => (
        <a
          key={part}
          href={pages[part].url}
          data-ground={day && part === 'world' ? 'day' : ground}
          aria-current={part === here ? 'page' : undefined}
          onClick={(event) => followHere(event, () => onOpen(part))}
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

/** Follows a link without loading a page, unless the learner asked for a new tab. */
function followHere(event: MouseEvent, open?: () => void) {
  if (!open || event.ctrlKey || event.metaKey || event.shiftKey) return;
  event.preventDefault();
  open();
}

export interface NextStep {
  label: string;
  url: string;
  /** Goes there without loading a page. */
  onOpen?: () => void;
}

export interface RunBarProps {
  /** What the first button does in this lab, such as "Launch". Where there is room it says "again" too, unless it already does. */
  launch: string;
  playing: boolean;
  /** Nothing moves by itself in this lab, so there is nothing to run or stop. */
  still?: boolean;
  onAgain: () => void;
  onPlayOrPause: () => void;
  onStep: () => void;
  /** Where to go now, once the learner has got that far. */
  next: NextStep | null;
  /** Says what is happening. Screen readers hear it when it changes, so change it only when something changes in kind. */
  children: ReactNode;
}

/** "Drive again" and "Start over" need no second "again". */
const saysAgain = /\b(again|over)$/i;

/**
 * Under the scene: run it, stop it, move it on a little, what is happening in words, and where to go next. Phones show the
 * words under the scene and the rest at the bottom of the screen, where a thumb reaches.
 */
export function RunBar({ launch, playing, still, onAgain, onPlayOrPause, onStep, next, children }: RunBarProps) {
  return (
    <div className="bar">
      <div className="run" hidden={still}>
        <button type="button" className="btn" onClick={onAgain}>
          <RestartIcon />
          <span>
            {launch}
            {!saysAgain.test(launch) && <span className="more"> again</span>}
          </span>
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
      {next && (
        <a className="btn main go" href={next.url} onClick={(event) => followHere(event, next.onOpen)}>
          {next.label} <span aria-hidden="true">→</span>
        </a>
      )}
    </div>
  );
}

export function Goals({ goals, done }: { goals: readonly { id: string; text: string }[]; done: ReadonlySet<string> }) {
  return (
    <section className="goals">
      <h2>
        Try to{' '}
        <span className="count">
          {done.size} of {goals.length}
          <span className="sr"> done</span>
        </span>
      </h2>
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
