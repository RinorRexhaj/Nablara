import { Choice, Goals, Parts, RunBar, Slider, StageMessage, type ViewAxes } from '@nablara/controls';
import { NoWebGL } from '@nablara/scene';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import { CHARGES, Key, Rule, SIMPLIFIED, SLIDERS } from './copy.tsx';
import { describe, describeArrows, GOALS, IdeaModel } from './model.ts';
import { IdeaScene, VIEWS } from './scene.ts';

type Trouble = 'no-webgl' | 'lost';

/** Part 1 of the lab: steer one particle in an even field. */
export function Idea({ question }: { question: string }) {
  const [model] = useState(() => new IdeaModel({ paused: matchMedia('(prefers-reduced-motion: reduce)').matches }));
  const status = useSyncExternalStore(model.subscribe, model.getStatus);
  const [view, setView] = useState<{ index: number; axes: ViewAxes } | null>(null);
  const [trouble, setTrouble] = useState<Trouble | null>(null);
  const [before, setBefore] = useState<1 | -1 | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLElement>(null);
  const scene = useRef<IdeaScene>(null);

  useEffect(() => {
    if (trouble || !stage.current) return;
    try {
      scene.current = new IdeaScene(stage.current, model, {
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
  }, [model, trouble]);

  const { params, paused, ended, praise, done } = status;
  const finished = done.size === GOALS.length;
  const again = () => {
    flushSync(() => {
      setTrouble(null);
      setBefore(null);
    });
    model.launch();
    panel.current?.querySelector('input')?.focus({ preventScroll: true }); // the button that was pressed is gone
  };

  return (
    <div className="lab">
      <Parts ideaDone={finished} />

      <section className="stage" data-ground="bench" data-sign={params.sign} aria-label="Simulation">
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
            <Key before={before} />
            <fieldset className="views">
              <legend className="sr">Look from</legend>
              {VIEWS.map(({ name }, index) => (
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
          {praise ?? (paused && !ended && view ? describeArrows(params, model.state, view.axes) : describe(status))}
        </RunBar>
      )}

      {/* biome-ignore lint/a11y/noNoninteractiveTabindex: a scrolling area must be reachable from the keyboard */}
      <section className="panel" aria-label="Controls and goals" tabIndex={0} ref={panel}>
        <h1>{question}</h1>
        <h2 className="title">Magnets push sideways</h2>
        <p>The thin lines show which way the magnet points. Change one thing and see where the particle goes.</p>
        {trouble ? (
          <>
            <h2>What you would see</h2>
            <p>
              Aim the particle along the lines and it flies straight. Aim it across them and it goes round in a circle.
              Anything in between makes a spiral.
            </p>
          </>
        ) : (
          <>
            <div className="controls">
              {SLIDERS.map(({ key, ...slider }) => (
                <Slider
                  key={key}
                  {...slider}
                  value={params[key]}
                  onChange={(value) => model.change({ [key]: value })}
                />
              ))}
              <Choice
                label="Charge"
                options={CHARGES}
                value={params.sign}
                onChange={(sign) => model.change({ sign })}
              />
            </div>
            <Goals goals={GOALS} done={done} />
          </>
        )}
        <div className="next" role="status">
          {finished && (
            <p className="next-note">
              <b>You can steer it.</b> Next comes a magnet the size of Earth. That part isn’t built yet.
            </p>
          )}
        </div>
        <details>
          <summary>What’s simplified here?</summary>
          <ul>
            {SIMPLIFIED.map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ul>
        </details>
        <details>
          <summary>The rule behind it</summary>
          <Rule />
        </details>
      </section>
    </div>
  );
}
