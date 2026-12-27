import { useCallback, useEffect, useRef, useState } from 'react';
import { FLIGHT } from './world/scene.ts';

/**
 * Where the learner is on the way down to the lights. `soon`: it is announced. `by-itself` and `asked`: the camera flies.
 * `covered`: the light fills the picture and hides that one scene takes the place of the other. `clearing`: it fades.
 */
export type Phase = 'soon' | 'by-itself' | 'asked' | 'covered' | 'clearing';

/** Seconds between the announcement and the flight, so that there is time to read it and to stay. */
const NOTICE = 2.5;

export interface WayDownOptions {
  /** A particle has landed, and everything after that has come to rest. */
  landed: boolean;
  ended: boolean;
  /** The ground is here, and the learner is in space. */
  ready: boolean;
  motionIsOff: () => boolean;
  /** Shows the ground. `flown`: the camera comes out of the light. */
  arrive: (flown: boolean) => void;
}

/**
 * After the first landing the camera goes down by itself, once the lights have come up all around the poles. Anything that
 * the learner does before that, or during it, keeps them in space, and from then on it takes the button.
 */
export function useWayDown({ landed, ended, ready, motionIsOff, arrive }: WayDownOptions) {
  const [phase, setPhase] = useState<Phase | null>(null);
  /** Whether it has gone by itself, or won't any more. */
  const spent = useRef(false);
  const latest = useRef(arrive);
  latest.current = arrive;

  useEffect(() => {
    if (!landed) {
      setPhase(null); // a new launch has put the lights out
      return;
    }
    if (spent.current) return;
    const spend = () => {
      spent.current = true;
    };
    if (!ended) return onAnyPress(spend);
    spend();
    if (ready && !motionIsOff()) setPhase('soon');
  }, [landed, ended, ready, motionIsOff]);

  useEffect(() => {
    if (phase !== 'soon' && phase !== 'by-itself') return;
    const stay = onAnyPress(() => setPhase(null));
    const timer = phase === 'soon' ? setTimeout(() => setPhase('by-itself'), NOTICE * 1000) : 0;
    return () => {
      stay();
      clearTimeout(timer);
    };
  }, [phase]);

  /** For the scene in space: the light fills the picture. */
  const there = useCallback(() => {
    setPhase('covered');
    latest.current(true);
  }, []);
  const flying = phase === 'by-itself' || phase === 'asked';
  useEffect(() => {
    if (!flying) return;
    // A scene that is scrolled out of view stands still, and its camera would never get there.
    const timer = setTimeout(there, (FLIGHT + 1) * 1000);
    return () => clearTimeout(timer);
  }, [flying, there]);
  /** For the scene on the ground: it has drawn its first picture. */
  const clear = useCallback(() => setPhase((now) => (now === 'covered' ? 'clearing' : now)), []);
  const stop = useCallback(() => setPhase(null), []);
  /** The button was pressed. Pressed again on the way, it leads there at once. */
  const go = () => {
    spent.current = true;
    if (phase !== 'asked' && !motionIsOff() && sceneIsInView()) setPhase('asked');
    else {
      setPhase(null);
      arrive(false);
    }
  };
  return { phase, flying, there, clear, stop, go };
}

/** On a very small screen the whole page scrolls, and the button can be in view without the scene. */
function sceneIsInView(): boolean {
  const { top = 0, bottom = 0 } = document.querySelector('.stage:not([hidden])')?.getBoundingClientRect() ?? {};
  return bottom > 0 && top < innerHeight;
}

/** Runs `then` at the next key, press or turn of the wheel. The button for the way down doesn't count: it says yes. */
function onAnyPress(then: () => void): () => void {
  const listen = (event: Event) => {
    const isButton = event.target instanceof Element && !!event.target.closest('.go');
    if (isButton && (event.type.startsWith('pointer') || (event as KeyboardEvent).key === 'Enter')) return;
    if (event.type === 'pointermove' && !(event as PointerEvent).buttons) return;
    then();
  };
  const kinds = ['keydown', 'pointerdown', 'pointermove', 'wheel'];
  for (const kind of kinds) addEventListener(kind, listen, { capture: true, passive: true });
  return () => {
    for (const kind of kinds) removeEventListener(kind, listen, { capture: true });
  };
}
