import { Choice, Goals, type NextStep, RunBar, Slider, StageMessage, type ViewAxes } from '@nablara/controls';
import { NoWebGL, type View } from '@nablara/scene';
import { type ComponentType, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import type { SliderCopy } from './aim.ts';
import type { FlightScene, SceneEvents } from './flight-scene.ts';
import { Key } from './Key.tsx';
import type { PartModel, Status } from './part-model.ts';

/** Everything that differs between the two parts on the page. */
export interface PartWords<M> {
  ground: 'bench' | 'world';
  title: string;
  intro: string;
  sliders: readonly SliderCopy[];
  /** Whether the learner can choose the charge. */
  charge: boolean;
  /** Says what the scene would show, for a browser that can't draw it. */
  unseen: string;
  simplified: readonly string[];
  Rule: ComponentType;
  views: readonly View[];
  Scene: new (host: HTMLElement, model: M, events: SceneEvents) => FlightScene;
  /** What is happening. With a `view`, the part is paused and the words say where the arrows point from there. */
  say: (model: M, view: ViewAxes | null) => string;
  /** Whether there is light in the sky for the key to explain. */
  light?: (model: M) => boolean;
}

export interface PartProps<S extends Status, M extends PartModel<S>> {
  model: M;
  words: PartWords<M>;
  question: string;
  /** What comes after this part, once the learner has got that far. */
  next: NextStep | null;
  /** The learner came here with a button that is gone now, so the keyboard goes to the first control. */
  focus: boolean;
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
export function Part<S extends Status, M extends PartModel<S>>({
  model,
  words,
  question,
  next,
  focus,
}: PartProps<S, M>) {
  const status = useSyncExternalStore(model.subscribe, model.getStatus);
  const [view, setView] = useState<{ index: number; axes: ViewAxes } | null>(null);
  const [trouble, setTrouble] = useState<Trouble | null>(null);
  const [before, setBefore] = useState<1 | -1 | null>(null);
  /** How often the values were reset. Each time the sliders are new, so none still talks about a number typed before. */
  const [resets, setResets] = useState(0);
  const stage = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLElement>(null);
  const scene = useRef<FlightScene>(null);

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

  const firstSlider = () => panel.current?.querySelector<HTMLElement>('[type=range]');
  useEffect(() => {
    if (focus) firstSlider()?.focus();
  }, [focus]);

  const { params, paused, ended, praise, done } = status;
  const { start, goals } = model.rules;
  const atStart =
    params.sign === start.sign &&
    words.sliders.every(({ key, size, step }) => Math.abs(params[key] - start[key]) < (size * step) / 2);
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
  const key = <Key before={before} light={words.light?.(model) ?? false} />;

  return (
    <>
      <section className="stage" data-ground={words.ground} data-sign={params.sign} aria-label="Simulation">
        {/* The scene adds its own canvas and arrow names here. */}
        <div className="scene" ref={stage} />
        {trouble === 'no-webgl' && (
          <StageMessage title="This browser can’t show the 3D scene" button="Try again" onPress={again}>
            <p>Nothing is wrong with your device. The browser’s 3D drawing is turned off or missing.</p>
            <ol>
              <li>Open this page in an up-to-date Chrome, Edge, Firefox or Safari.</li>
              <li>If it is up to date, turn on “hardware acceleration” in its settings.</li>
            </ol>
          </StageMessage>
        )}
        {trouble === 'lost' && (
          <StageMessage title="The 3D scene stopped" button="Start it again" onPress={again}>
            <p>The browser needed the graphics memory for something else. Your settings are safe.</p>
          </StageMessage>
        )}
        {!trouble && (
          <>
            {key}
            <p className="slow">Slowed {model.slowdown.toLocaleString('en')} times</p>
            <fieldset className="views">
              <legend className="sr">Look from</legend>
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
      <section className="panel" aria-label="Controls and goals" tabIndex={0} ref={panel}>
        <h1>{question}</h1>
        <h2 className="title">{words.title}</h2>
        <p>{words.intro}</p>
        {trouble ? (
          <>
            <h2>What you would see</h2>
            <p>{words.unseen}</p>
          </>
        ) : (
          <>
            <div className="controls">
              {words.sliders.map(({ key, size, ...slider }) => (
                <Slider
                  key={`${key} ${resets}`}
                  {...slider}
                  value={params[key] / size}
                  onChange={(value, sliding) => model.change({ [key]: value * size }, sliding)}
                  onLetGo={() => model.letGo()}
                />
              ))}
              {words.charge && (
                <Choice
                  label="Charge"
                  options={CHARGES}
                  value={params.sign}
                  onChange={(sign) => model.change({ sign })}
                />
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
              <summary>What the lines mean</summary>
              <div data-ground={words.ground} data-sign={params.sign}>
                {key}
              </div>
            </details>
          </>
        )}
        <details>
          <summary>What’s simplified here?</summary>
          <ul>
            {words.simplified.map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ul>
        </details>
        <details>
          <summary>The rule behind it</summary>
          <words.Rule />
        </details>
      </section>

      {!trouble && (
        <RunBar
          launch="Launch"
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
