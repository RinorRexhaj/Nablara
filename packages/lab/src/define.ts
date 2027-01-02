import type { ViewAxes } from '@nablara/controls/directions';
import type { Ball, View } from '@nablara/scene';
import type { Solver } from '@nablara/sim';
import type { SceneMaker } from './kit.ts';

/**
 * What a lab is: two parts, each with its physics, its words, its controls, things to try and a scene. Everything here is
 * plain data and small functions, with no three.js and no page. So tests can play a lab, and pages have its words before any
 * script runs. The scenes are separate files, loaded when the lab opens.
 */
export interface Lab {
  /** Its folder and its address. */
  id: string;
  name: string;
  /** What the lab answers. */
  question: string;
  /** What the learner does in part 1, and then in part 2: "Fire a cannon", "steer the space station". */
  card: readonly [idea: string, andThen: string];
  idea: AnyPart;
  world: AnyPart;
}
// biome-ignore lint/suspicious/noExplicitAny: each part has settings and a state of its own, and only that part uses them
export type AnyPart = Part<any, any>;

export interface Part<P extends object, S extends object> {
  title: string;
  /** One sentence. */
  intro: string;
  /** The name of the real place or thing, as a page title. Only for part 2. */
  place?: string;
  /** By day, a real place has a sky, the sun and shadows. Without this it is night. */
  day?: boolean;
  solver: () => Solver<P, S>;
  /** The settings at the start. A choice is a number too, and a button counts its presses. */
  start: NoInfer<P>;
  controls: readonly Control<NoInfer<P>>[];
  /**
   * What the page opens with. Within so many real seconds these settings move to where they start, once. Any key or touch ends
   * it, and people who turn motion off never see it.
   */
  arrival?: { from: Partial<NoInfer<P>>; seconds: number };
  /** Simulated seconds in one real second. 0 when nothing moves by itself: then a change shows its result at once. */
  pace: number;
  /** How time runs, where "Slowed 30 times" says too little. It may depend on the state and on the view that was chosen last. */
  timeLabel?: string | ((s: NoInfer<S>, view: number) => string);
  /**
   * Something that is over too soon to see. While it `is` on, time runs at this pace, and the scene can bring the camera closer. The
   * learner can skip it, and people who turn motion off never get it.
   */
  moment?: { is: (s: NoInfer<S>) => boolean; pace: number; skip: string };
  /** Simulated seconds in one press of Step. It may depend on the state, to skip a moment in which little happens. */
  stepTime?: number | ((s: NoInfer<S>) => number);
  /** What the first button does, such as "Launch". */
  again?: string;
  /**
   * Before a run stops at this time, everything slows down evenly for so many real seconds, instead of freezing. The time may
   * depend on the settings.
   */
  rest?: { at: number | ((p: NoInfer<P>) => number); seconds: number };
  /**
   * What would be heard at this moment, for a part with a button "Sound". Everything in it must be seen or read too. The page says
   * how the notes belong to the time on the screen.
   */
  sound?: (s: NoInfer<S>, p: NoInfer<P>) => Heard;
  /** Nothing moves any more. */
  ended?: (s: NoInfer<S>, p: NoInfer<P>, time: number) => boolean;
  goals: readonly Goal<NoInfer<P>, NoInfer<S>>[];
  /** For a run that goes on after a goal: after so many of its seconds, the praise gives way to the usual words. */
  praiseFor?: number;
  /** Said after the praise for the last goal: what to do now. */
  whatNow?: string;
  /**
   * What is happening, in one or two sentences. Screen readers hear it whenever it changes, so it changes only in kind and
   * never with every number. `view` says where the viewer stands, while it is paused.
   */
  say: (s: NoInfer<S>, p: NoInfer<P>, time: number, view: ViewAxes | null) => string;
  /** Numbers that belong beside the scene. Three at most. */
  readouts?: readonly Readout<NoInfer<P>, NoInfer<S>>[];
  chart?: Chart<NoInfer<P>, NoInfer<S>>;
  formula?: Formula<NoInfer<P>, NoInfer<S>>;
  key: readonly KeyItem[];
  /** The first is the 3D view that the part opens with. */
  views: readonly View[];
  /** What the camera looks at. If it goes along with something (`kit.follow`), this is how far that is from the thing. */
  middle?: readonly [number, number, number];
  nearest?: number;
  /** Something round beside the middle that nobody should zoom into. */
  ball?: Ball;
  farthest?: number;
  /** Whether the scene can be seen from under its middle. Not when it stands on a floor. */
  fromBelow?: boolean;
  /** Says what the scene would show, for a browser that can't draw it. */
  unseen: string;
  simplified: readonly string[];
  /** The rule behind it. `*x*` is slanted like a letter in a formula, `**x**` bold, and a line that starts with `=` a formula. */
  rule: readonly string[];
  /**
   * The moment for the picture on the lab's card. The picture is a square from the middle of the scene. `frame` moves it: how
   * far to the right and down, in shares of half the scene, and how large it is compared with the scene's height.
   */
  picture?: {
    seconds: number;
    set?: Partial<NoInfer<P>>;
    frame?: readonly [right: number, down: number, size: number];
  };
  scene: () => Promise<{ default: SceneMaker<NoInfer<P>, NoInfer<S>> }>;
}

interface Setting<P> {
  key: keyof P & string;
  label: string;
  /** A change takes effect while it runs. Without this, a change starts it again. */
  live?: boolean;
}
export interface SliderControl<P> extends Setting<P> {
  kind: 'slider';
  /** In the slider's own unit. `min` and `max` are whole steps. */
  min: number;
  max: number;
  step: number;
  /** What the two ends mean, in words. */
  ends: readonly [string, string];
  unit: string;
  /** How much one of the slider's own units is in the solver's, such as 1000 for kilometres. */
  size?: number;
  /** What the slider's 0 is in the solver's unit, such as 273.15 for a slider in °C. */
  zero?: number;
  say?: (value: number) => string;
}
export interface ChoiceControl<P> extends Setting<P> {
  kind: 'choice';
  options: readonly { value: number; text: string }[];
}
/** Does something once, while it runs. Its setting counts the presses. */
export interface ButtonControl<P> extends Setting<P> {
  kind: 'button';
}
export type Control<P> = SliderControl<P> | ChoiceControl<P> | ButtonControl<P>;

export interface Goal<P, S> {
  /** Comes after "Try to". */
  text: string;
  praise: string;
  /** What came out, such as a time. It is said before the praise. */
  result?: (s: NoInfer<S>) => string;
  reached: (s: S, p: P, time: number) => boolean;
  /** One way to get there, which the tests follow: settings to change, and real seconds to let it run. */
  by: readonly (Partial<P> | number)[];
}

export interface Readout<P, S> {
  label: string;
  value: (s: S, p: P, time: number) => string;
}

/**
 * The formula behind the part, with the numbers of the moment under it. In `line`, each `{name}` is one of the `terms`, and
 * the rest is written as it is: `{push} = ½ · {air} · {speed}²`. A test works out both sides, so the numbers always fit.
 */
export interface Formula<P, S> {
  line: string;
  terms: Record<string, Term<P, S>>;
}
export interface Term<P, S> {
  /** In words, and as the letter that people who know the formula expect. */
  word: string;
  sign: string;
  /** In the solver's own unit. Not a number when it means nothing now. */
  value: (s: S, p: P, time: number) => number;
  unit?: string;
  /** How much one of the units shown is in the solver's, such as 1000 for kilometres. */
  size?: number;
  /** How many decimals to show. Without it, about three digits. */
  decimals?: number;
  /** Said when the value has no end, such as the radius of a straight line. */
  endless?: string;
}

/** A line that shows how one number has changed. The same number is a readout too, for people who can't see the line. */
export interface Chart<P, S> {
  label: string;
  value: (s: S, p: P) => number;
  from: number;
  to: number;
  /** How many simulated seconds fit in it. */
  seconds: number;
}

/** The colours a scene can use. Each has one job (docs/DESIGN.md). */
export type Role =
  | 'field'
  | 'going'
  | 'push'
  | 'plus'
  | 'minus'
  | 'hot'
  | 'glow'
  | 'body'
  | 'line'
  | 'shade'
  | 'land'
  | 'lit'
  | 'soft'
  | 'ink';
/** A note: how high, Hz, and how loud, from 0 to 1. */
export interface Tone {
  hz: number;
  loud: number;
  /** Rounder, with hardly any high overtones. They are what makes a long note shrill. */
  soft?: boolean;
}
export interface Heard {
  /** Two at most, such as two waves that arrive at once. */
  tones?: readonly Tone[];
  /** A roar without a note. `pitch` makes it brighter above 1 and duller below. */
  rumble?: { loud: number; pitch: number };
  /** Whether the bang of this run has happened by now. It is heard at the moment when this turns true. */
  bang: boolean;
}

export interface KeyItem {
  /** `streak` and `pane` have a dark edge, for things that are as pale as the words' own ground. */
  mark: 'line' | 'arrows' | 'going' | 'push' | 'path' | 'dot' | 'area' | 'dash' | 'streak' | 'pane' | 'sun' | 'cone';
  /** One of the scene's colours, or for real light a colour of its own. */
  color: Role | `#${string}`;
  text: string;
}

/** These only help the compiler: they let it work out the types of a part from its solver. */
export const part = <P extends object, S extends object>(definition: Part<P, S>): Part<P, S> => definition;
export const lab = (definition: Lab): Lab => definition;
