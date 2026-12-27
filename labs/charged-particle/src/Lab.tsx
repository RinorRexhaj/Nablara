import { type PartName, Parts } from '@nablara/controls';
import { type CSSProperties, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import type { GroundModel } from './ground/index.ts';
import { IdeaModel } from './idea/model.ts';
import { IDEA } from './idea/words.tsx';
import { Part } from './Part.tsx';
import { useWayDown } from './way-down.ts';
import { WorldModel } from './world/model.ts';
import { FLIGHT } from './world/scene.ts';
import { WORLD } from './world/words.tsx';

export interface LabProps {
  /** What the lab answers. */
  question: string;
  /** Each part has an address and a page title of its own. */
  pages: Record<PartName, { url: string; title: string }>;
  /** The page of labs. */
  allLabs: string;
}

/** Part 2 seen from the ground: its words and scene, which are fetched late, and what it remembers. */
interface Below {
  words: typeof import('./ground/index.ts')['GROUND'];
  model: GroundModel;
}

/** What is on the page. */
interface Open {
  part: PartName;
  /** The keyboard goes to the first control, because what it was on is gone. */
  focus: boolean;
  /** Part 2 is seen from the ground. */
  down: boolean;
  /** The camera flew there, so it comes out of the light. */
  flown?: boolean;
}

/** Both parts of the lab in one frame. Moving between them changes the scene and the words, and nothing else moves. */
export function Lab({ question, pages, allLabs }: LabProps) {
  const [{ part, focus, down, flown }, setOpen] = useState<Open>(() => ({
    part: partHere(pages),
    focus: false,
    down: false,
  }));
  /** `null` before a particle has landed or while it is on its way, and `false` if it can't be fetched. */
  const [below, setBelow] = useState<Below | null | false>(null);
  const lab = useRef<HTMLDivElement>(null);
  const [idea] = useState(() => new IdeaModel({ paused: motionIsOff() }));
  const [world] = useState(() => new WorldModel({ paused: motionIsOff() }));
  useSyncExternalStore(idea.subscribe, idea.getStatus);
  const { done, landed, ended } = useSyncExternalStore(world.subscribe, world.getStatus);
  // The sky over the ground glows only where a particle has landed.
  const onGround = part === 'world' && down && landed && !!below;
  /** Down to the ground is a step of its own for the browser's Back, but it has no address: it needs a particle that landed. */
  const arrive = (flown: boolean) => {
    const focus = way.phase === 'asked' || inPart();
    history.pushState({ down: true }, '', pages.world.url);
    flushSync(() => setOpen({ part: 'world', focus, down: true, flown }));
  };
  const ready = part === 'world' && !down && !!below;
  const way = useWayDown({ landed, ended, ready, motionIsOff, arrive });
  const { stop } = way;

  useEffect(() => {
    if (!landed || below !== null) return;
    import('./ground/index.ts').then(
      ({ GROUND, GroundModel, fetchLand, paintAhead }) => {
        fetchLand();
        paintAhead();
        setBelow({ words: GROUND, model: new GroundModel({ paused: motionIsOff() }) });
      },
      () => setBelow(false),
    );
  }, [landed, below]);

  useEffect(() => {
    // The page was loaded anew at the step that was on the ground. No particle has landed yet, so it is an ordinary step now.
    if (isDown()) history.replaceState(null, '');
    const goThere = () => {
      stop();
      const focus = inPart();
      const to = partHere(pages);
      setOpen((open) => {
        // The lights are only there while a landed particle is: not after the other part, nor after a new launch.
        const down = open.part === to && world.getStatus().landed && isDown();
        if (!down && isDown()) history.replaceState(null, ''); // or the way back up would lead here again
        return open.part === to && open.down === down
          ? open
          : { part: to, focus: down || (open.part !== to && focus), down };
      });
    };
    addEventListener('popstate', goThere); // the browser's Back and Forward
    return () => removeEventListener('popstate', goThere);
  }, [pages, world, stop]);
  useEffect(() => {
    document.title = pages[part].title;
  }, [pages, part]);

  const open = (to: PartName, focus = false) => {
    if (to === part) {
      if (onGround) history.back(); // the tab leads to where its part begins
      return;
    }
    stop();
    history.pushState(null, '', pages[to].url);
    flushSync(() => setOpen({ part: to, focus, down: false }));
  };
  const wasDown = useRef(false);
  useEffect(() => {
    // The button that was pressed is gone, so the keyboard goes to the one that leads down again.
    if (wasDown.current && !onGround && part === 'world' && document.activeElement === document.body)
      lab.current?.querySelector<HTMLElement>('.go')?.focus({ preventScroll: true });
    wasDown.current = onGround;
  }, [onGround, part]);

  const allDone = done.has('glow') ? { label: 'See all labs', url: allLabs } : null;
  const toGround = { label: 'From the ground', url: pages.world.url, onOpen: way.go };

  return (
    <div className="lab" ref={lab} data-flying={way.flying || undefined}>
      <Parts here={part} pages={pages} done={{ idea: idea.finished, world: world.finished }} onOpen={open} />
      {part === 'idea' ? (
        <Part
          key="idea"
          model={idea}
          words={IDEA}
          question={question}
          focus={focus}
          next={idea.finished ? { label: 'Next part', url: pages.world.url, onOpen: () => open('world', true) } : null}
        />
      ) : (
        <Part
          key="world"
          model={world}
          words={WORLD}
          question={question}
          focus={focus && !down}
          // While the ground is on its way there is no next step at all, so that none changes under the learner's finger.
          next={landed && below !== false ? below && toGround : allDone}
          away={onGround}
          fly={way.flying ? way.there : null}
        />
      )}
      {onGround && (
        <Part
          key="ground"
          model={below.model}
          words={below.words}
          question={question}
          focus={focus}
          // It takes the place of the button that led here, so it waits until nobody can press that one again.
          next={way.phase ? null : { label: 'See all labs', url: allLabs }}
          leave={{ name: 'Back to space', onPress: () => history.back() }}
          fly={flown ? way.clear : null}
        />
      )}
      {part === 'world' && !onGround && (
        <div className="notice" role="status">
          {(way.phase === 'soon' || way.phase === 'by-itself') && (
            <p>Going down to the lights. Press anything to stay.</p>
          )}
        </div>
      )}
      {way.phase && way.phase !== 'soon' && (
        // biome-ignore lint/a11y/noStaticElementInteractions lint/a11y/useKeyWithClickEvents: the button does the same
        <div
          className="cover"
          data-phase={way.phase}
          style={{ '--flight': `${FLIGHT}s` } as CSSProperties}
          onClick={way.phase === 'asked' ? way.go : undefined}
          onAnimationEnd={way.phase === 'clearing' ? stop : undefined}
        />
      )}
    </div>
  );
}

/** The address can also have the name of the file in it, "index.html". */
const partHere = (pages: LabProps['pages']): PartName =>
  location.pathname.startsWith(pages.world.url) ? 'world' : 'idea';
/** Whether the learner had gone down to the ground at this step of the browser's history. */
const isDown = () => !!(history.state as { down?: boolean } | null)?.down;
/** Whether the keyboard is on a control inside a part, which goes when the part does. The tabs stay. */
const inPart = () => !!document.activeElement?.closest('.lab > :not(.parts)');
const motionIsOff = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
