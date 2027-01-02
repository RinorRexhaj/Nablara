import type { ViewAxes } from '@nablara/controls/directions';
import { blendStates, FixedStepRunner } from '@nablara/sim';
import type { Part } from './define.ts';
import { settle } from './settle.ts';

/** What the page shows. It changes when something changes in kind, never once per frame. */
export interface Status<P> {
  params: Readonly<P>;
  paused: boolean;
  /** Nothing moves any more, until it is started again. */
  ended: boolean;
  /** Goes up by one at every start. */
  launches: number;
  /** Set while the goal just reached is the most useful thing to say. */
  praise: string | null;
  /** Numbers of the goals that were reached. */
  done: ReadonlySet<number>;
  /** What is happening. */
  words: string;
  /** The part's moment is on: time runs slower. */
  moment: boolean;
}

const SEED = 1;
const NO_VIEW = null;

/** Runs one part of a lab, with no DOM and no three.js: its physics, its settings, its goals and its words. */
export class LabModel<P extends object, S extends object> {
  readonly part: Part<P, S>;
  readonly runner: FixedStepRunner<P, S>;
  /** What to draw: a blend of the two latest steps. */
  readonly now = {} as S;
  /** Whether time passes at all. Where it doesn't, a change shows its result at once. */
  readonly moves: boolean;
  private status: Status<P>;
  /** What the time label said in each view when the page last heard about a change. */
  /** When the last praise came, in the run's own seconds. */
  private praisedAt = 0;
  private labels = '';
  /** Goals count from the first run the learner starts, so the one that runs on arrival can't reach one. */
  private steered = false;
  /** This run shows no moment, or no more of it. */
  private skipped = false;
  /** For people who turn motion off, no run does. */
  private readonly calm: boolean;
  private readonly dt: number;
  private readonly live: ReadonlySet<string>;
  /** The settings that count presses, as they are before the first press. Every start begins with these. */
  private readonly unpressed: Partial<P>;
  private readonly listeners = new Set<() => void>();
  /** Real seconds since the page opened, while its first settings still move to where they start. */
  private arriving: number | null = null;

  /** Start paused for people who turn motion off. With `arrive`, the part begins with its arrival, if it has one. */
  constructor(part: Part<P, S>, { paused = false, arrive = false, calm = false } = {}) {
    this.part = part;
    this.calm = calm;
    this.moves = part.pace > 0;
    this.live = new Set(part.controls.flatMap(({ kind, key, live }) => (kind === 'button' || live ? [key] : [])));
    this.unpressed = Object.fromEntries(
      part.controls.flatMap(({ kind, key }) => (kind === 'button' ? [[key, part.start[key]]] : [])),
    ) as Partial<P>;
    if (arrive && !paused && part.arrival) this.arriving = 0;
    const params = { ...part.start, ...(this.arriving === 0 && part.arrival?.from) };
    const solver = part.solver();
    this.dt = solver.dt;
    this.runner = new FixedStepRunner(solver, { ...params }, SEED, () => ({}) as S);
    this.runner.timeScale = part.pace;
    this.status = {
      params,
      paused: paused && this.moves,
      ended: false,
      launches: 1,
      praise: null,
      done: new Set(),
      words: '',
      moment: false,
    };
    this.runner.playing = this.running;
    this.look();
    this.status.words = this.say(NO_VIEW);
  }

  readonly getStatus = (): Status<P> => this.status;
  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  /** Something is moving, so the picture must keep up. */
  get running(): boolean {
    return this.moves && !this.status.paused && !this.status.ended;
  }

  get finished(): boolean {
    return this.status.done.size === this.part.goals.length;
  }

  /** Simulated seconds since the start. */
  get time(): number {
    return this.runner.tick * this.dt;
  }

  /** Every setting is as it was at the start. Buttons don't count. */
  get atStart(): boolean {
    if (this.arriving !== null) return true;
    const { params } = this.status;
    return this.part.controls.every((control) => {
      const [now, start] = [Number(params[control.key]), Number(this.part.start[control.key])];
      if (control.kind === 'button') return true;
      return Math.abs(now - start) < (control.kind === 'slider' ? (control.step * (control.size ?? 1)) / 2 : 0.5);
    });
  }

  /** What is happening, in words. With a view, it can say where things point from there. */
  say(view: ViewAxes | null): string {
    return this.part.say(this.now, this.status.params, this.time, view);
  }

  /** How time runs in this view right now, for a part that says it in its own words. */
  timeLabel(view: number): string | undefined {
    const { timeLabel } = this.part;
    return typeof timeLabel === 'function' ? timeLabel(this.runner.curr, view) : timeLabel;
  }

  /** Starts again with the current settings, and plays. */
  launch(): void {
    this.arrive();
    this.steered = true;
    this.restart({ ...this.status, paused: false });
  }

  /**
   * Changes settings. Some take effect while it runs, and the others start it again. If it is paused, it stays paused.
   * While someone is `sliding` through values, a new run waits at its start until they settle on one. With `same`, this belongs to
   * what they did before, such as letting go of a pedal. Then the praise for that stays.
   */
  change(params: Partial<P>, sliding = false, same = false): void {
    this.arrive();
    this.steered = true;
    const status = { ...this.status, params: { ...this.status.params, ...params } };
    if (this.moves && Object.keys(params).every((key) => this.live.has(key))) {
      this.runner.setParams(params);
      this.look();
      this.update({ ...status, praise: same ? status.praise : null, ended: this.hasEnded(status.params) });
      this.check();
    } else {
      this.restart(status);
      if (sliding) this.runner.waitUntilSettled();
    }
  }

  /** The slider was let go, so a run that waits can set off. */
  letGo(): void {
    this.runner.settled();
  }

  /** Presses a button of the part. */
  press(key: keyof P & string): void {
    if (this.status.ended) this.restart({ ...this.status, paused: false });
    this.change({ [key]: Number(this.status.params[key]) + 1 } as Partial<P>);
    if (this.status.paused) this.playOrPause();
  }

  /** Time runs on as before, for the rest of this run. */
  skipMoment(): void {
    this.skipped = true;
    if (this.status.moment) this.update({ ...this.status, moment: false });
  }

  /** Goes back to the start without the learner having done anything. */
  startOver(): void {
    this.restart(this.status);
  }

  playOrPause(): void {
    this.arrive();
    this.letGo();
    if (this.status.ended) this.launch();
    else {
      if (this.status.paused) this.startByHand();
      this.update({ ...this.status, paused: !this.status.paused, praise: null });
    }
  }

  /** Pauses, then moves on by a visible amount. */
  stepForward(): void {
    this.arrive();
    if (this.status.ended) this.restart({ ...this.status, paused: true });
    this.startByHand();
    const { stepTime = this.part.pace * 0.1 } = this.part;
    const long = typeof stepTime === 'function' ? stepTime(this.runner.curr) : stepTime;
    const steps = Math.max(1, Math.round(long / this.dt));
    for (let i = 0; i < steps && !this.hasEnded(this.status.params); i++) this.runner.stepOnce();
    this.look();
    this.update({ ...this.status, paused: true, praise: null });
    this.check();
  }

  /** Goes to the moment that the part picked for its picture, and waits there. */
  pose(): void {
    this.arrive();
    const { picture, pace } = this.part;
    this.restart({ ...this.status, params: { ...this.status.params, ...picture?.set }, paused: true });
    // A start forgets how often buttons were pressed, so they are pressed after it.
    if (picture?.set) this.runner.setParams(picture.set as Partial<P>);
    const steps = Math.round(((picture?.seconds ?? 0) * pace) / this.dt);
    for (let i = 0; i < steps && !this.hasEnded(this.status.params); i++) this.runner.stepOnce();
    this.look();
    this.update({ ...this.status, paused: this.moves });
    this.check();
  }

  /** Ends the arrival at once: everything is where it starts. Afterwards this does nothing. */
  arrive(): void {
    if (this.arriving === null) return;
    this.arriving = null;
    this.restart({ ...this.status, params: this.part.start });
  }
  /** One frame of the arrival. The physics waits meanwhile. */
  private comeCloser(frameSeconds: number): void {
    const { arrival, start, controls } = this.part;
    this.arriving = (this.arriving ?? 0) + frameSeconds;
    const share = this.arriving / (arrival?.seconds ?? 0);
    if (!(share < 1)) {
      this.arrive();
      return;
    }
    const [from, to] = [arrival?.from, start] as [Record<string, number>, Record<string, number>];
    const eased = share * share * (3 - 2 * share);
    const now = Object.fromEntries(
      Object.entries(from).map(([key, value]) => [key, value + ((to[key] ?? 0) - value) * eased]),
    );
    this.runner.reset({ ...start, ...now });
    this.look();
    // The sliders follow in steps of their own.
    // biome-ignore lint/suspicious/noExplicitAny: which settings a part has is known only to the part itself
    const steps = settle(controls as any, now) as Partial<P>;
    const { params } = this.status;
    if (Object.entries(steps).some(([key, value]) => params[key as keyof P] !== value))
      this.update({ ...this.status, params: { ...params, ...steps } });
  }

  /** Moves on by one frame. */
  advance(frameSeconds: number): void {
    if (!this.running) return;
    if (this.arriving !== null) this.comeCloser(frameSeconds);
    else {
      this.runner.timeScale = this.pace;
      this.look(this.runner.advance(frameSeconds));
      this.check();
    }
  }

  /** A run that waits at its start, as every first one does for people who turn motion off, is theirs once they start it. */
  private startByHand(): void {
    this.steered ||= this.runner.tick === 0;
  }

  private look(share = 1): void {
    blendStates(this.runner.prev, this.runner.curr, share, this.now);
  }

  private hasEnded(params: Readonly<P>): boolean {
    return this.part.ended?.(this.runner.curr, params, this.time) ?? false;
  }

  /** Looks for what has changed in kind since the last look: the end, a goal, the words or the time label. */
  private check(): void {
    const { params, done, praise } = this.status;
    const ended = this.hasEnded(params);
    if (ended && !this.status.ended) this.look();
    const { goals, whatNow } = this.part;
    const reached = this.steered
      ? goals.flatMap(({ reached }, i) => (!done.has(i) && reached(this.runner.curr, params, this.time) ? [i] : []))
      : [];
    const words = this.say(NO_VIEW);
    const moment = !this.calm && !this.skipped && !ended && (this.part.moment?.is(this.runner.curr) ?? false);
    const goal = reached[0];
    const { praiseFor = Number.POSITIVE_INFINITY } = this.part;
    if (goal === undefined && praise !== null && this.time > this.praisedAt + praiseFor)
      this.update({ ...this.status, praise: null });
    if (goal === undefined) {
      const labels = this.part.views.map((_, view) => this.timeLabel(view)).join();
      if (
        words !== this.status.words ||
        ended !== this.status.ended ||
        moment !== this.status.moment ||
        labels !== this.labels
      ) {
        this.labels = labels;
        this.update({ ...this.status, ended, words, moment });
      }
      return;
    }
    const all = new Set([...done, ...reached]);
    const now = all.size === goals.length && whatNow ? ` ${whatNow}` : '';
    this.praisedAt = this.time;
    const { result, praise: said = praise } = goals[goal] ?? {};
    const first = result ? `${result(this.runner.curr)} ` : '';
    this.update({ ...this.status, ended, words, moment, done: all, praise: `${first}${said}${now}` });
  }

  /** Simulated seconds in one real second, now. */
  private get pace(): number {
    const { moment, pace, rest } = this.part;
    const usual = (this.status.moment && moment?.pace) || pace;
    if (!rest) return usual;
    // Like a thing that slides to a stop: with the root of what is left. A little stays, so that it does get there.
    const at = typeof rest.at === 'function' ? rest.at(this.status.params) : rest.at;
    const left = (at - this.time) / ((usual * rest.seconds) / 2);
    return usual * Math.min(1, Math.max(0.04, Math.sqrt(Math.max(0, left))));
  }

  private restart(status: Status<P>): void {
    const params = { ...status.params, ...this.unpressed };
    this.runner.reset({ ...params });
    this.skipped = false;
    this.look();
    this.update({ ...status, params, moment: false, ended: false, praise: null, launches: status.launches + 1 });
    this.check();
  }

  private update(status: Status<P>): void {
    this.status = status;
    this.runner.timeScale = this.pace;
    this.runner.playing = this.running;
    for (const listener of this.listeners) listener();
  }
}
