import { type JetParams, type JetState, jetArriving } from '@nablara/sim/sound';

/** How loud the roar of the jet is at the village, from 0 to 1, and how high it sounds. */
export function roar(x: number, p: Readonly<JetParams>): { loud: number; pitch: number } {
  const waves = jetArriving(x, p);
  const loud = waves.reduce((sum, { far, crowd }) => sum + (6000 / far) * Math.sqrt(Math.min(4, crowd)), 0);
  const pitch = waves.length ? Math.min(2, Math.max(0.6, waves[0]?.crowd ?? 1)) : 1;
  return { loud: Math.min(1, loud), pitch };
}

/** What the village has, in words: nothing yet, the bang, or the roar. */
export function villageHears(s: Readonly<JetState>, p: Readonly<JetParams>): 'Quiet' | 'Boom!' | 'Rumble' {
  if (s.boom >= 0) return s.boom < 4 ? 'Boom!' : 'Rumble';
  // With a cone nothing comes before the boom. Else the roar counts once it is loud enough to notice.
  return p.mach <= 1 && roar(s.x, p).loud > 0.2 ? 'Rumble' : 'Quiet';
}
