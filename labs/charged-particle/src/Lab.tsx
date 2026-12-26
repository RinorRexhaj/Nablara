import { type PartName, Parts } from '@nablara/controls';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import { IdeaModel } from './idea/model.ts';
import { IDEA } from './idea/words.tsx';
import { Part } from './Part.tsx';
import { WorldModel } from './world/model.ts';
import { WORLD } from './world/words.tsx';

export interface LabProps {
  /** What the lab answers. */
  question: string;
  /** Each part has an address and a page title of its own. */
  pages: Record<PartName, { url: string; title: string }>;
  /** The page of labs. */
  allLabs: string;
}

/** Both parts of the lab in one frame. Moving between them changes the scene and the words, and nothing else moves. */
export function Lab({ question, pages, allLabs }: LabProps) {
  const [{ part, focus }, setOpen] = useState(() => ({ part: partHere(pages), focus: false }));
  const [idea] = useState(() => new IdeaModel({ paused: motionIsOff() }));
  const [world] = useState(() => new WorldModel({ paused: motionIsOff() }));
  useSyncExternalStore(idea.subscribe, idea.getStatus);
  const { done } = useSyncExternalStore(world.subscribe, world.getStatus);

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

  const open = (to: PartName, focus = false) => {
    if (to === part) return;
    history.pushState(null, '', pages[to].url);
    flushSync(() => setOpen({ part: to, focus }));
  };

  return (
    <div className="lab">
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
          focus={focus}
          next={done.has('glow') ? { label: 'See all labs', url: allLabs } : null}
        />
      )}
    </div>
  );
}

/** The address can also have the name of the file in it, "index.html". */
const partHere = (pages: LabProps['pages']): PartName =>
  location.pathname.startsWith(pages.world.url) ? 'world' : 'idea';
const motionIsOff = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
