import type { SceneMaker } from '@nablara/lab/kit';
import { scatter } from '@nablara/scene/pieces';
import { CARGO, SHIP, type ShipParams, type ShipState, shipAt } from '@nablara/sim/float';
import { BoxGeometry, Group, InstancedMesh, Matrix4, MeshLambertMaterial, PlaneGeometry } from 'three';
import { plate } from '../shared/shapes.ts';

/** One scene unit is 20 m across the ship. Its length is drawn much too short, or it wouldn't fit. */
const UNIT = 20;
const WIDE = SHIP.wide / UNIT;
const HIGH = SHIP.high / UNIT;
/** Rows of drawn containers: across, along and upward. Each stands for many. */
const [ACROSS, ALONG, UP] = [11, 6, 13];
const LONG = 3.4;

const world: SceneMaker<ShipParams, ShipState> = (kit) => {
  kit.light([-3, 5, 5]);
  kit.stars(500);
  const ship = kit.add(new Group());
  // A slice of the hull, open in front, so that its load can be seen.
  const half = WIDE / 2;
  const skin = 0.07;
  const outer: [number, number][] = [
    [-half, HIGH],
    [-half, 0.3],
    [-half + 0.08, 0.09],
    [-half + 0.28, 0],
    [half - 0.28, 0],
    [half - 0.08, 0.09],
    [half, 0.3],
    [half, HIGH],
  ];
  const inner = outer
    .toReversed()
    .map(([x, y]): [number, number] => [x - Math.sign(x) * skin, y + (y < 0.31 ? skin * 1.6 : 0)]);
  const body = kit.solid(
    {
      shade: [plate([...outer, ...inner], LONG).translate(0, 0, -LONG / 2 + 0.4)],
      line: [new BoxGeometry(WIDE - skin, HIGH - 0.1, 0.06).translate(0, HIGH / 2 + 0.05, 0.4 - LONG)],
    },
    { edge: 'lit', edgeOpacity: 0.7 },
  );
  body.material.color.setScalar(1.6);
  ship.add(body);
  ship.add(
    kit.solid(
      {
        ink: [
          new BoxGeometry(WIDE * 0.98, 0.22, 0.16).translate(0, HIGH + 1.95, 0.3 - LONG),
          new BoxGeometry(0.6, 2, 0.14).translate(0, HIGH + 0.95, 0.3 - LONG),
        ],
      },
      { edge: null },
    ),
  );

  const cargo = new InstancedMesh(new BoxGeometry(0.238, 0.13, 0.46), new MeshLambertMaterial(), ACROSS * ALONG * UP);
  cargo.frustumCulled = false;
  ship.add(cargo);
  const [light, heavy] = [kit.color('lit'), kit.color('soft')];
  const matrix = new Matrix4();
  let loaded = '';
  const load = (p: Readonly<ShipParams>) => {
    const levels = Math.round((p.boxes / CARGO.most) * ACROSS * ALONG * UP);
    let n = 0;
    for (let up = 0; up < UP; up++)
      for (let i = 0; i < ACROSS * ALONG; i++) {
        if (n >= levels) break;
        const [a, b] = [i % ACROSS, Math.floor(i / ACROSS)];
        matrix.makeTranslation((a - (ACROSS - 1) / 2) * 0.262, 0.24 + up * 0.152, 0.12 - b * 0.5);
        cargo.setMatrixAt(n, matrix);
        const share = up / Math.max(1, Math.ceil(levels / (ACROSS * ALONG)) - 1);
        const low = p.top === 0.5 ? scatter(n, 3) : p.top > 0.5 ? 1 - share : share;
        cargo.setColorAt(n, low < 0.4 ? heavy : light);
        n++;
      }
    cargo.count = n;
    cargo.instanceMatrix.needsUpdate = true;
    if (cargo.instanceColor) cargo.instanceColor.needsUpdate = true;
  };

  // The sea: a sheet that waves, half see-through, so that the hull below shows.
  const sea = new PlaneGeometry(14, 9, 80, 1).rotateX(-Math.PI / 2);
  const surface = kit.mold('lit');
  surface.take(sea);
  surface.material.transparent = true;
  surface.material.opacity = 0.42;
  surface.material.depthWrite = false;
  surface.renderOrder = 3;
  const down = kit.arrow('push', 0.11);
  const up = kit.arrow('push', 0.11);
  return {
    draw(s, p) {
      const { draught, middle } = shipAt(p);
      const wanted = `${p.boxes} ${p.top}`;
      if (wanted !== loaded) load(p);
      loaded = wanted;
      // The ship leans about the middle of its width, at the surface.
      ship.rotation.z = -s.lean;
      const deep = draught / UNIT;
      ship.position.set(-deep * Math.sin(s.lean), -deep * Math.cos(s.lean), 0);
      const at = sea.attributes.position;
      const [tall, length] = [p.waves / 2 / UNIT, 300 / UNIT];
      for (let i = 0; i < (at?.count ?? 0); i++)
        at?.setY(i, tall * Math.sin((2 * Math.PI * (at?.getX(i) ?? 0)) / length - s.wave));
      if (at) at.needsUpdate = true;
      sea.computeVertexNormals();
      // The weight pulls at the middle of its mass. The water pushes at the middle of the hull that is under water.
      const [sin, cos] = [Math.sin(s.lean), Math.cos(s.lean)];
      const front = 0.55;
      const [gx, gy] = [((middle - draught) / UNIT) * sin, ((middle - draught) / UNIT) * cos];
      const out = ((SHIP.wide ** 2 / (12 * draught)) * Math.tan(s.lean)) / UNIT;
      const [bx, by] = [(-deep / 2) * sin + out * cos, (-deep / 2) * cos - out * sin];
      down.set(gx, gy, front, 0, -1, 0, 0.75);
      up.set(bx, by, front, 0, 1, 0, 0.75);
    },
  };
};
export default world;
