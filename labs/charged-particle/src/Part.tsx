import { Choice, Goals, type NextStep, RunBar, Slider, StageMessage, type ViewAxes } from '@nablara/controls';
import { NoWebGL, type View } from '@nablara/scene';
import { type ComponentType, type ReactNode, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import type { SliderCopy } from './aim.ts';
import type { SceneEvents } from './flight-scene.ts';
import type { Playable, Status } from './part-model.ts';

/** What the page needs from a scene. */
export interface PartScene {
  show(view: number): void;
  dispose(): void;
  /** Flies the camera by itself, and calls `there` when the page can go on. What it returns ends the flight. */
  fly?(there: () => void): () => void;
}

/** Everything that differs between the parts on the page. `P` is what the learner can change, and each value is a number. */
export interface PartWords<P, M> {
  ground: 'bench' | 'world';
  title: string;
  intro: string;
  sliders: readonly SliderCopy<P>[];
  /** Whether the learner can choose the charge. */
  charge: boolean;
  /** What the first button does. Where there is room it says "again" too. */
  launch: string;
  /** How far time is from real time. */
  pace: (model: M) => string;
  /** Says what the scene would show, for a browser that can't draw it. */
  unseen: string;
  simplified: readonly string[];
  Rule: ComponentType;
  views: readonly View[];
  Scene: new (host: HTMLElement, model: M, events: SceneEvents) => PartScene;
  /** What is happening. With a `view`, the part is paused and the words say where the arrows point from there. */
  say: (model: M, view: ViewAxes | null) => string;
  /** What the lines and colours mean. `before` is the charge of the launch before this one, once there is one to see. */
  key: (model: M, before: 1 | -1 | null) => ReactNode;
  /** Its name where it is a fold in the panel. */
  keyName: string;
  /** What it says instead of some of that, while the model shows something else. */
  instead?: (model: M) => Partial<Pick<PartWords<P, M>, 'title' | 'intro' | 'simplified' | 'unseen'>> | null;
}

export interface PartProps<P, M> {
  model: M;
  words: PartWords<P, M>;
  question: string;
  /** What comes after this part, once the learner has got that far. */
  next: NextStep | null;
  /** The learner came here with a button that is gone now, so the keyboard goes to the first control. */
  focus: boolean;
  /** A way out of this scene that stands beside its views. */
  leave?: { name: string; onPress: () => void };
  /** Something else is shown in its place. It stays as it is and waits. */
  away?: boolean;
  /** As long as this is set, the camera flies by itself. It is called when the page can go on. */
  fly?: (() => void) | null;
}

type Trouble = 'no-webgl' | 'lost';
const CHARGES = [
  { value: 1, text: '+ Positive' },
  { value: -1, text: '− Negative' },
] as const;

/**
 * One part of the lab: its scene, the panel beside it and the bar under both. The bar comes last, so the keyboard goes from
 * the controls to the next step.
 */
export function Part<P extends object, S extends Status<P>, M extends Playable<P, S>>({
  model,
  words,
  question,
  next,
  focus,
  leave,
  away = false,
  fly = null,
}: PartProps<P, M> & { model: Playable<P, S> }) {
  const status = useSyncExternalStore(model.subscribe, model.getStatus);
  const [view, setView] = useState<{ index: number; axes: ViewAxes } | null>(null);
  const [trouble, setTrouble] = useState<Trouble | null>(null);
  const [before, setBefore] = useState<1 | -1 | null>(null);
  /** How often the values were reset. Each time the sliders are new, so none still talks about a number typed before. */
  const [resets, setResets] = useState(0);
  const stage = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLElement>(null);
  const scene = useRef<PartScene>(null);

  useEffect(() => {
    if (trouble || !stage.current) return;
    try {
      scene.current = new words.Scene(stage.current, model, {
        onView: (index, axes) => setView({ index, axes }),
        onPathBefore: setBefore,
        onLost: () => setTrouble('lost'),
      });
    } catch (error) {
      if (!(error instanceof NoWebGL)) throw error;
      setTrouble('no-webgl');
    }
    return () => {
      scene.current?.dispose();
      scene.current = null;
    };
  }, [model, words, trouble]);

  useEffect(() => {
    if (!fly) return;
    if (!trouble && scene.current?.fly) return scene.current.fly(fly);
    fly(); // without a scene there is nothing to wait for
  }, [fly, trouble]);

  const firstSlider = () => panel.current?.querySelector<HTMLElement>('[type=range]');
  useEffect(() => {
    if (focus) firstSlider()?.focus();
  }, [focus]);

  const { params, paused, ended, praise, done } = status;
  const { title, intro, simplified, unseen } = { ...words, ...words.instead?.(model) };
  const { start, goals } = model.rules;
  const numberIn = (from: Readonly<P>, key: string) => (from as Record<string, number>)[key] ?? 0;
  const sign = numberIn(params, 'sign') as 1 | -1 | 0;
  const change = (key: string, value: number, sliding?: boolean) =>
    model.change({ [key]: value } as unknown as Partial<P>, sliding);
  const atStart =
    sign === numberIn(start, 'sign') &&
    words.sliders.every(
      ({ key, size, step }) => Math.abs(numberIn(params, key) - numberIn(start, key)) < (size * step) / 2,
    );
  const reset = () => {
    if (atStart) return;
    setResets(resets + 1);
    model.change(start);
  };
  const again = () => {
    flushSync(() => {
      setTrouble(null);
      setBefore(null);
    });
    model.launch();
    firstSlider()?.focus({ preventScroll: true }); // the button that was pressed is gone
  };

  /** In the scene, or in the panel on screens too small for that. */
  const key = words.key(model, before);
  const wayOut = leave && (
    <button type="button" className={trouble ? 'text-btn' : undefined} onClick={leave.onPress}>
      {leave.name}
    </button>
  );

  return (
    <>
      <section
        className="stage"
        data-ground={words.ground}
        data-sign={sign || undefined}
        aria-label="Simulation"
        hidden={away}
      >
        {/* The scene adds its own canvas and arrow names here. */}
        <div className="scene" ref={stage} />
        {trouble === 'no-webgl' && (
          <StageMessage title="This browser can’t show the 3D scene" button="Try again" onPress={again}>
            <p>Nothing is wrong with your device. The browser’s 3D drawing is turned off or missing.</p>
            <ol>
              <li>Open this page in an up-to-date Chrome, Edge, Firefox or Safari.</li>
              <li>If it is up to date, turn on “hardware acceleration” in its settings.</li>
            </ol>
            {wayOut}
          </StageMessage>
        )}
        {trouble === 'lost' && (
          <StageMessage title="The 3D scene stopped" button="Start it again" onPress={again}>
            <p>The browser needed the graphics memory for something else. Your settings are safe.</p>
            {wayOut}
          </StageMessage>
        )}
        {!trouble && (
          <>
            {key}
            <p className="slow">{words.pace(model)}</p>
            <fieldset className="views">
              <legend className="sr">Look from</legend>
              {wayOut}
              {words.views.map(({ name }, index) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={view?.index === index}
                  onClick={() => scene.current?.show(index)}
                >
                  {name}
                </button>
              ))}
            </fieldset>
          </>
        )}
      </section>

      {/* biome-ignore lint/a11y/noNoninteractiveTabindex: a scrolling area must be reachable from the keyboard */}
      <section className="panel" aria-label="Controls and goals" tabIndex={0} ref={panel} hidden={away}>
        <h1>{question}</h1>
        <h2 className="title">{title}</h2>
        <p>{intro}</p>
        {trouble ? (
          <>
            <h2>What you would see</h2>
            <p>{unseen}</p>
          </>
        ) : (
          <>
            <div className="controls">
              {words.sliders.map(({ key, size, ...slider }) => (
                <Slider
                  key={`${key} ${resets}`}
                  {...slider}
                  value={numberIn(params, key) / size}
                  onChange={(value, sliding) => change(key, value * size, sliding)}
                  onLetGo={() => model.letGo()}
                />
              ))}
              {words.charge && (
                <Choice label="Charge" options={CHARGES} value={sign || 1} onChange={(sign) => change('sign', sign)} />
              )}
              <button
                type="button"
                className="text-btn"
                aria-disabled={atStart}
                title={atStart ? 'These are the starting values' : undefined}
                onClick={reset}
              >
                Reset values
              </button>
            </div>
            <Goals goals={goals} done={done} />
            <details className="key-fold">
              <summary>{words.keyName}</summary>
              <div data-ground={words.ground} data-sign={sign || undefined}>
                {key}
              </div>
            </details>
          </>
        )}
        <details>
          <summary>What’s simplified here?</summary>
          <ul>
            {simplified.map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ul>
        </details>
        <details>
          <summary>The rule behind it</summary>
          <words.Rule />
        </details>
      </section>

      {!trouble && !away && (
        <RunBar
          launch={words.launch}
          playing={!paused && !ended}
          onAgain={() => model.launch()}
          onPlayOrPause={() => model.playOrPause()}
          onStep={() => model.stepForward()}
          next={next}
        >
          {praise ?? words.say(model, paused && !ended && view ? view.axes : null)}
        </RunBar>
      )}
    </>
  );
}
