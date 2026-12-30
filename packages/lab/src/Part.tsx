import { Choice, Goals, type NextStep, RunBar, Slider, StageMessage, type ViewAxes } from '@nablara/controls';
import { type Ground, NoWebGL } from '@nablara/scene';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import type { Control } from './define.ts';
import { LabScene, type SceneMaker } from './kit.ts';
import type { LabModel } from './model.ts';
import { SoundPlayer } from './sound.ts';
import { ChartLine, FormulaNow, Key, Readouts, Rule } from './Words.tsx';

type Values = Record<string, number>;
/** The page treats every part alike. What a setting or a state means is known only to the part itself. */
// biome-ignore lint/suspicious/noExplicitAny: see above
export type AnyModel = LabModel<any, any>;
// biome-ignore lint/suspicious/noExplicitAny: see above
export type AnyScene = SceneMaker<any, any>;

export interface PartProps {
  model: AnyModel;
  scene: AnyScene;
  ground: Ground;
  question: string;
  /** What comes after this part, once the learner has got that far. */
  next: NextStep | null;
  /** The learner came here with a button that is gone now, so the keyboard goes to the first control. */
  focus: boolean;
}

type Trouble = 'no-webgl' | 'lost';

/**
 * One part of a lab: its scene, the panel beside it and the bar under both. The bar comes last, so the keyboard goes from
 * the controls to the next step.
 */
export function Part({ model, scene: make, ground, question, next, focus }: PartProps) {
  const { part } = model;
  const status = useSyncExternalStore(model.subscribe, model.getStatus);
  const [view, setView] = useState<{ index: number; axes: ViewAxes } | null>(null);
  /** The named view that was chosen last. It stays when the scene is turned by hand. */
  const chosen = useRef(0);
  const [trouble, setTrouble] = useState<Trouble | null>(null);
  /** How often the values were reset. Each time the sliders are new, so none still talks about a number typed before. */
  const [resets, setResets] = useState(0);
  /** Open only while "Sound" is pressed. Leaving the part closes it. */
  const player = useRef<SoundPlayer | null>(null);
  const [sounds, setSounds] = useState(false);
  useEffect(() => () => player.current?.close(), []);
  const stage = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLElement>(null);
  const scene = useRef<LabScene<object, object>>(null);

  useEffect(() => {
    if (trouble || !stage.current) return;
    try {
      scene.current = new LabScene(stage.current, model, ground, make, {
        onView: (index, axes) => {
          if (index >= 0) chosen.current = index;
          setView({ index, axes });
        },
        onLost: () => {
          player.current?.quiet();
          setTrouble('lost');
        },
      });
      scene.current.listen(player.current);
    } catch (error) {
      if (!(error instanceof NoWebGL)) throw error;
      setTrouble('no-webgl');
    }
    return () => {
      scene.current?.dispose();
      scene.current = null;
    };
  }, [model, ground, make, trouble]);

  const firstControl = () =>
    panel.current?.querySelector<HTMLElement>('.controls input[type=range], .controls :is(input, button)');
  useEffect(() => {
    if (focus) firstControl()?.focus();
  }, [focus]);

  const { params, paused, ended, praise, done, words, moment } = status;
  /** The keyboard is on the button that skips the moment. */
  const onSkip = useRef(false);
  const look = useRef<HTMLFieldSetElement>(null);
  useEffect(() => {
    if (!moment) return;
    const onKey = ({ key }: KeyboardEvent) => key === 'Escape' && model.skipMoment();
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      // The button goes away, so the keyboard needs another place in the scene.
      if (onSkip.current) look.current?.querySelector('button')?.focus();
      onSkip.current = false;
    };
  }, [moment, model]);
  const values = params as Values;
  const { atStart } = model;
  const reset = () => {
    if (atStart) return;
    setResets(resets + 1);
    model.change(part.start);
  };
  const again = () => {
    flushSync(() => setTrouble(null));
    model.launch();
    firstControl()?.focus({ preventScroll: true }); // the button that was pressed is gone
  };
  const goals = part.goals.map(({ text }, i) => ({ id: `${i}`, text }));
  const reached = new Set([...done].map(String));
  const toggleSound = () => {
    if (player.current) {
      player.current.close();
      player.current = null;
    } else {
      try {
        player.current = new SoundPlayer();
      } catch {
        return; // this browser can't make sounds
      }
    }
    scene.current?.listen(player.current);
    setSounds(player.current !== null);
  };
  const slow = model.timeLabel(chosen.current) ?? timeLabel((moment && part.moment?.pace) || part.pace);
  /** In the scene, or in the panel on screens too small for that. */
  const key = <Key items={part.key} />;

  return (
    <>
      <section className="stage" data-ground={ground} aria-label="Simulation">
        {/* The scene adds its own canvas and names here. */}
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
            <div className="over">
              {key}
              <Readouts model={model} />
            </div>
            <ChartLine model={model} />
            {model.moves && <p className="slow">{slow}</p>}
            {part.sound ? (
              <div className="under">
                <fieldset className="views" ref={look}>
                  <legend className="sr">Look from</legend>
                  {part.views.map(({ name }, index) => (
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
                <button type="button" className="hear" aria-pressed={sounds} onClick={toggleSound}>
                  <Speaker on={sounds} />
                  Sound
                </button>
                {/* Said aloud when it appears, for people who press it while nothing moves. */}
                <p className="hear-note" role="status">
                  {sounds && (paused || ended) ? 'You hear it while the run plays.' : ''}
                </p>
              </div>
            ) : (
              <fieldset className="views" ref={look}>
                <legend className="sr">Look from</legend>
                {part.views.map(({ name }, index) => (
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
            )}
            {moment && (
              <button
                type="button"
                className="skip-moment"
                onFocus={() => {
                  onSkip.current = true;
                }}
                onBlur={() => {
                  onSkip.current = false;
                }}
                onClick={() => model.skipMoment()}
              >
                {part.moment?.skip} <kbd>Esc</kbd>
              </button>
            )}
          </>
        )}
      </section>

      {/* biome-ignore lint/a11y/noNoninteractiveTabindex: a scrolling area must be reachable from the keyboard */}
      <section className="panel" aria-label="Controls and goals" tabIndex={0} ref={panel}>
        <h1>{question}</h1>
        <h2 className="title">{part.title}</h2>
        <p>{part.intro}</p>
        {trouble ? (
          <>
            <h2>What you would see</h2>
            <p>{part.unseen}</p>
          </>
        ) : (
          <>
            <div className="controls">
              {part.controls.map((control) => (
                <ControlOf
                  key={`${control.key} ${resets}`}
                  control={control}
                  value={Number(values[control.key])}
                  onChange={(value, sliding) => model.change({ [control.key]: value }, sliding)}
                  onLetGo={() => model.letGo()}
                  onPress={() => model.press(control.key)}
                />
              ))}
              {part.controls.some(({ kind }) => kind !== 'button') && (
                <button
                  type="button"
                  className="text-btn"
                  aria-disabled={atStart}
                  title={atStart ? 'These are the starting values' : undefined}
                  onClick={reset}
                >
                  Reset values
                </button>
              )}
            </div>
            <Goals goals={goals} done={reached} />
            <FormulaNow model={model} />
            <details className="key-fold">
              <summary>What the lines and colours mean</summary>
              <div data-ground={ground}>{key}</div>
            </details>
          </>
        )}
        <details>
          <summary>What’s simplified here?</summary>
          <ul>
            {part.simplified.map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ul>
        </details>
        <details>
          <summary>The rule behind it</summary>
          <Rule lines={part.rule} />
        </details>
      </section>

      {!trouble && (
        <RunBar
          launch={part.again ?? 'Start'}
          still={!model.moves}
          playing={!paused && !ended}
          onAgain={() => model.launch()}
          onPlayOrPause={() => model.playOrPause()}
          onStep={() => model.stepForward()}
          next={next}
        >
          {praise ?? (paused && view ? model.say(view.axes) : words)}
        </RunBar>
      )}
    </>
  );
}

/** A loudspeaker: with waves when it is on, crossed out when it is off. */
function Speaker({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 20 16" width="20" height="16" aria-hidden="true">
      <path d="M1 5h3l4-4v14l-4-4H1z" fill="currentColor" />
      <path
        d={on ? 'M11 5q2 3 0 6M13.5 2.5q4 5.5 0 11' : 'M11.5 5.5l6 5M17.5 5.5l-6 5'}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
      />
    </svg>
  );
}

interface ControlProps {
  control: Control<Values>;
  value: number;
  onChange: (value: number, sliding?: boolean) => void;
  onLetGo: () => void;
  onPress: () => void;
}
function ControlOf({ control, value, onChange, onLetGo, onPress }: ControlProps) {
  if (control.kind === 'button')
    return (
      <button type="button" className="btn act" onClick={onPress}>
        {control.label}
      </button>
    );
  if (control.kind === 'choice')
    return (
      <Choice label={control.label} options={control.options} value={value} onChange={(chosen) => onChange(chosen)} />
    );
  const { kind: _, key: __, live: ___, size = 1, zero = 0, ...slider } = control;
  return (
    <Slider
      {...slider}
      value={(value - zero) / size}
      onChange={(shown, sliding) => onChange(shown * size + zero, sliding)}
      onLetGo={onLetGo}
    />
  );
}

/** How far time is from real time. */
export function timeLabel(pace: number): string {
  const times = (factor: number) => Number(factor.toPrecision(2)).toLocaleString('en');
  if (Math.abs(pace - 1) < 0.01) return 'Real time';
  return pace < 1 ? `Slowed ${times(1 / pace)} times` : `Sped up ${times(pace)} times`;
}
