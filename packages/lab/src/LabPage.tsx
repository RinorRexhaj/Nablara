import { type PartName, Parts } from '@nablara/controls';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import type { Lab } from './define.ts';
import { LabModel } from './model.ts';
import { type AnyScene, Part } from './Part.tsx';

export interface LabPageProps {
  lab: Lab;
  scenes: Record<PartName, AnyScene>;
  /** Each part has an address and a page title of its own. */
  pages: Record<PartName, { url: string; title: string }>;
  /** The page of labs, at the place where this lab is. */
  allLabs: string;
}

/** Both parts of a lab in one frame. Moving between them changes the scene and the words, and nothing else moves. */
export function LabPage({ lab, scenes, pages, allLabs }: LabPageProps) {
  const [{ part, focus }, setOpen] = useState(() => ({ part: partHere(pages), focus: false }));
  const [idea] = useState(() => new LabModel(lab.idea, { paused: motionIsOff(), calm: motionIsOff(), arrive: true }));
  const [world] = useState(() => new LabModel(lab.world, { paused: motionIsOff(), calm: motionIsOff(), arrive: true }));
  useSyncExternalStore(idea.subscribe, idea.getStatus);
  useSyncExternalStore(world.subscribe, world.getStatus);

  useEffect(() => {
    const goThere = () => {
      // The tabs stay. A control inside a part goes with it, so the keyboard goes to the first control of the other part.
      const focus = !!document.activeElement?.closest('.lab > :not(.parts)');
      const to = partHere(pages);
      setOpen((open) => (open.part === to ? open : { part: to, focus }));
    };
    addEventListener('popstate', goThere); // the browser's Back and Forward
    return () => removeEventListener('popstate', goThere);
  }, [pages]);
  useEffect(() => {
    document.title = pages[part].title;
  }, [pages, part]);
  useEffect(() => {
    // Whoever wants to begin doesn't have to wait for the arrival.
    const begin = () => {
      idea.arrive();
      world.arrive();
    };
    for (const kind of ['pointerdown', 'keydown'] as const) addEventListener(kind, begin, { capture: true });
    return () => {
      for (const kind of ['pointerdown', 'keydown'] as const) removeEventListener(kind, begin, { capture: true });
    };
  }, [idea, world]);
  useEffect(() => {
    // The pictures on the page of labs are taken here: see apps/web/stills.ts.
    if (location.hash === '#picture') (location.pathname.startsWith(pages.world.url) ? world : idea).pose();
  }, [pages, idea, world]);

  const open = (to: PartName, focus = false) => {
    if (to === part) return;
    history.pushState(null, '', pages[to].url);
    flushSync(() => setOpen({ part: to, focus }));
  };

  return (
    <div className="lab">
      <Parts
        here={part}
        day={lab.world.day}
        pages={pages}
        done={{ idea: idea.finished, world: world.finished }}
        onOpen={open}
      />
      {part === 'idea' ? (
        <Part
          key="idea"
          model={idea}
          scene={scenes.idea}
          ground="bench"
          question={lab.question}
          focus={focus}
          next={idea.finished ? { label: 'Next part', url: pages.world.url, onOpen: () => open('world', true) } : null}
        />
      ) : (
        <Part
          key="world"
          model={world}
          scene={scenes.world}
          ground={lab.world.day ? 'day' : 'world'}
          question={lab.question}
          focus={focus}
          next={world.finished ? { label: 'See all labs', url: allLabs } : null}
        />
      )}
    </div>
  );
}

/** The address can also have the name of the file in it, "index.html". */
const partHere = (pages: LabPageProps['pages']): PartName =>
  location.pathname.startsWith(pages.world.url) ? 'world' : 'idea';
const motionIsOff = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
