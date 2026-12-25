import * as THREE from 'three';
import { graticule, lines } from './kit.ts';
import { mapTurn, place, rings } from './map.ts';

/** Land and sea as two flat colours. Drawn once, in the page, from the outlines. */
function picture(sea: THREE.Color, land: THREE.Color) {
  const c = document.createElement('canvas'), W = c.width = 2048, H = c.height = 1024, x = c.getContext('2d')!; x.fillStyle = `#${sea.getHexString()}`; x.fillRect(0, 0, W, H); x.fillStyle = `#${land.getHexString()}`; x.beginPath();
  for (const r of rings()) { r.forEach(([lon, lat], i) => { const px = (lon + 180) / 360 * W, py = (90 - lat) / 180 * H; if (i) x.lineTo(px, py); else x.moveTo(px, py); }); x.closePath(); }
  x.fill('evenodd'); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

/** Earth with its land, the edge of the land, and the map's grid. `paint` makes the surface from the land-and-sea picture. */
export function globe(o: { facing: number; sea: THREE.Color; land: THREE.Color; edge: THREE.Color; grid: THREE.Color; gridOpacity: number; paint: (map: THREE.Texture) => THREE.Material }) {
  const g = new THREE.Group(), edges: THREE.Vector3[][] = []; g.quaternion.copy(mapTurn(o.facing));
  for (const r of rings()) for (let i = 1; i < r.length; i++) { const a = r[i - 1], b = r[i]; if (Math.abs(a[0]) > 179.8 && Math.abs(b[0]) > 179.8 || a[1] < -89 || b[1] < -89) continue; edges.push([place(a[1], a[0], 1.004), place(b[1], b[0], 1.004)]); } // the map's own cut edges are not coast
  g.add(new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), o.paint(picture(o.sea, o.land))), lines(edges, o.edge, 0.75), graticule(1.002, o.grid, o.gridOpacity)); return g;
}
