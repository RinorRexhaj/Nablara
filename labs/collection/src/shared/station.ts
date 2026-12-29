import { type BufferGeometry, Color, Group, Mesh, MeshLambertMaterial, MeshPhongMaterial } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** The pieces in the order that the file counts in, and their colours. Yellow, orange and bright blue already have a meaning here. */
export const PIECES = {
  shell: '#e9edee',
  cloth: '#b7bfc3',
  seam: '#6f7a81',
  metal: '#98a2a8',
  dark: '#3c464d',
  window: '#0d1114',
  cell: '#17314a',
  cell2: '#1d3a56',
  strip: '#8493a0',
  cooler: '#8f999f',
  floor: '#1b2228',
  cut: '#8e999f',
  frame: '#566168',
  rim: '#87929a',
  spoke: '#4b565d',
  back: '#68737a',
  wall: '#79848b',
};
/** Where the solar wings stand along the beam, m. There is one on each side. */
export const WINGS = [-48.6, -34.4, 34.4, 48.6];
/** What the hull is made of. */
export const HULL = ['body', 'cells', 'beam', 'wing', 'wingcells'] as const;

/** One shape out of several, with `unit` metres for each unit of the scene. */
export const joined = (shapes: BufferGeometry[], unit: number): BufferGeometry => {
  const all = mergeGeometries(shapes);
  for (const shape of shapes) shape.dispose();
  return all.scale(1 / unit, 1 / unit, 1 / unit);
};

/** The station without its wheels. A file has one half of the beam and one wing, and here they get their copies. */
export function hull(model: Record<(typeof HULL)[number], BufferGeometry>, unit: number): Group {
  const wings = (wing: BufferGeometry) =>
    WINGS.flatMap((x) => [0, Math.PI].map((turn) => wing.clone().rotateY(turn).translate(x, 0, 0)));
  return new Group().add(
    new Mesh(
      joined([model.body.clone(), model.beam.clone(), model.beam.clone().rotateY(Math.PI), ...wings(model.wing)], unit),
      new MeshLambertMaterial({ vertexColors: true }),
    ),
    // Glass over the cells gives back some of the Sun.
    new Mesh(
      joined([model.cells.clone(), ...wings(model.wingcells)], unit),
      new MeshPhongMaterial({ vertexColors: true, specular: new Color('#5b6b78'), shininess: 22 }),
    ),
  );
}
