import { earth } from '@nablara/lab/earth';
import type { SceneMaker } from '@nablara/lab/kit';
import { EARTH, PHONE, SATELLITES, type SatParams, type SatState } from '@nablara/sim/satnav';
import { BoxGeometry, Group, SphereGeometry, Vector3 } from 'three';

/** Earth is one unit large. Mistakes are drawn 60 times larger than they are. */
const SMALL = 1 / EARTH;
const LARGER = 60;
/** Turns the solver's directions so that Europe looks at you. */
const TURN = (-73 * Math.PI) / 180;

const world: SceneMaker<SatParams, SatState> = (kit) => {
  kit.stars(1100);
  earth(kit, { up: 'pole', facing: -17, sun: [2, 2, 4] });
  const all = kit.add(new Group());
  all.rotation.y = TURN;
  const bodies = Array.from({ length: SATELLITES }, () => {
    const body = kit.solid(
      {
        ink: [new BoxGeometry(0.1, 0.1, 0.1)],
        line: [-0.16, 0.16].map((x) => new BoxGeometry(0.17, 0.01, 0.09).translate(x, 0, 0)),
      },
      { edge: null },
    );
    all.add(body);
    return body;
  });
  const signals = kit.moving(12, 'field', 0.8);
  const packets = kit.dots(12, 0.09, 'field');
  const phone = new Vector3(...PHONE).multiplyScalar(SMALL);
  const you = kit.solid({ ink: [new SphereGeometry(0.045, 18, 14).translate(...phone.toArray())] }, { edge: null });
  const wrong = kit.curve(1, 'push', 4);
  const place = kit.solid({ push: [new SphereGeometry(0.05, 18, 14)] }, { edge: null });
  // With a clock that is ahead, the phone believes to be deep inside Earth. Show it through the ground.
  for (const [n, mark] of [wrong, place].entries()) {
    mark.material.depthTest = false;
    mark.renderOrder = 5 + n;
  }
  all.add(signals, packets, you, wrong, place);
  const [at, to] = [new Vector3(), new Vector3()];
  return {
    draw(s, _, time) {
      signals.wipe();
      let n = 0;
      for (const [i, body] of bodies.entries()) {
        at.set(s.at[i * 3] ?? 0, s.at[i * 3 + 1] ?? 0, s.at[i * 3 + 2] ?? 0).multiplyScalar(SMALL);
        body.position.copy(at);
        body.lookAt(0, 0, 0);
        const used = s.used[i] ?? -1;
        body.scale.setScalar(used > 0.5 ? 1.5 : used > -0.5 ? 1 : 0.55);
        if (used <= 0.5 || n >= 12) continue;
        signals.line(at.x, at.y, at.z, phone.x, phone.y, phone.z);
        to.lerpVectors(at, phone, (time / 420 + i * 0.37) % 1);
        packets.put(n++, to.x, to.y, to.z);
      }
      signals.show();
      packets.show(n);
      to.set((s.found[0] ?? 0) - PHONE[0], (s.found[1] ?? 0) - PHONE[1], (s.found[2] ?? 0) - PHONE[2]).multiplyScalar(
        SMALL * LARGER,
      );
      // Never further than the picture is wide.
      if (to.length() > 2.6) to.setLength(2.6);
      place.position.copy(phone).add(to);
      place.visible = wrong.visible = to.length() > 0.03;
      if (wrong.visible) wrong.through([...phone.toArray(), ...place.position.toArray()]);
    },
  };
};
export default world;
