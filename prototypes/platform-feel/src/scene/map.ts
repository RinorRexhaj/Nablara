import * as THREE from 'three';
import { LAND } from '../land.ts';

/** Where the axis of Earth's magnet comes out in the north, in 2025: 80.79 N, 72.76 W.
 *  Source: NOAA, https://www.ncei.noaa.gov/products/wandering-geomagnetic-poles */
export const MAGNET_POLE = [80.79, -72.76] as const;
const RAD = Math.PI / 180, UP = new THREE.Vector3(0, 1, 0);

/** A place on the map as a direction, with the map's north pole up. East runs anticlockwise seen from above. */
export const place = (lat: number, lon: number, r = 1) => new THREE.Vector3(Math.cos(lat * RAD) * Math.cos(lon * RAD), Math.sin(lat * RAD), -Math.cos(lat * RAD) * Math.sin(lon * RAD)).multiplyScalar(r);

/** The solver's magnet stands straight up. So the map is turned to fit the magnet, with the line of longitude `facing` toward the viewer (+z). */
export function mapTurn(facing: number) {
  const q = new THREE.Quaternion().setFromUnitVectors(place(...MAGNET_POLE), UP), f = place(0, facing).applyQuaternion(q);
  return new THREE.Quaternion().setFromAxisAngle(UP, -Math.atan2(f.x, f.z)).multiply(q);
}

/** The outlines as [lon, lat] points in degrees. */
export function rings() { return LAND.map(steps => { let lon = 0, lat = 0; const out: [number, number][] = []; for (let i = 0; i < steps.length; i += 2) { lon += steps[i]; lat += steps[i + 1]; out.push([lon / 10, lat / 10]); } return out; }); }
