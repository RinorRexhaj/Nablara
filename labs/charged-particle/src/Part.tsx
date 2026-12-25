import { Choice, Goals, RunBar, Slider, StageMessage, type ViewAxes } from '@nablara/controls';
import { NoWebGL, type View } from '@nablara/scene';
import { type ComponentType, type ReactNode, useEffect, useRef, useState, useSyncExternalStore } from 'react';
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
  next: ReactNode;
  /** The learner came here with a button that is gone now, so the keyboard goes to the first control. */
  focus: boolean;
}

type Trouble = 'no-webgl' | 'lost';
const CHARGES = [
  { value: 1, text: '+ Positive' },
  { value: -1, text: '− Negative' },
] as const;

/** One part of the lab: its scene, the bar under it and the panel beside it. */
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

  const focusFirst = () => panel.current?.querySelector('input')?.focus({ preventScroll: true });
  useEffect(() => {
    if (focus) panel.current?.querySelector('input')?.focus();
  }, [focus]);

  // The note with the next step stays at the bottom of the panel. It must not cover the control that was just used.
  const isDone = Boolean(next);
  useEffect(() => {
    if (!isDone) return;
    const sliders = [...(panel.current?.querySelectorAll('.slider') ?? [])];
    const used = sliders.find((slider) => slider.contains(document.activeElement)) ?? sliders[0];
    used?.scrollIntoView({ block: 'nearest' });
  }, [isDone]);

  const { params, paused, ended, praise, done } = status;
  const again = () => {
    flushSync(() => {
      setTrouble(null);
      setBefore(null);
    });
    model.launch();
    focusFirst(); // the button that was pressed is gone
  };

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
            <Key before={before} light={words.light?.(model) ?? false} />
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

      {!trouble && (
        <RunBar
          again="Launch again"
          playing={!paused && !ended}
          onAgain={() => model.launch()}
          onPlayOrPause={() => model.playOrPause()}
          onStep={() => model.stepForward()}
        >
          {praise ?? words.say(model, paused && !ended && view ? view.axes : null)}
        </RunBar>
      )}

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
              {words.sliders.map(({ key, ...slider }) => (
                <Slider
                  key={key}
                  {...slider}
                  value={params[key]}
                  onChange={(value) => model.change({ [key]: value })}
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
            </div>
            <Goals goals={model.rules.goals} done={done} />
          </>
        )}
        <div className="next" role="status">
          {next && <div className="next-note">{next}</div>}
        </div>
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
    </>
  );
}
