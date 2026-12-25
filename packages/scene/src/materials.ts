import { AdditiveBlending, BackSide, type Color, DoubleSide, ShaderMaterial, Vector2, type Vector3 } from 'three';

/** Every custom shader lives in this file. Keep it to about six, so a later move to WebGPU stays small. */

/** Makes a path fade away behind the thing that draws it. */
export interface Fade {
  /** Seconds until a piece is gone. */
  life: number;
  /** How solid a new piece is, from 0 to 1. */
  opacity: number;
}

/**
 * A line with the same width on screen everywhere, in CSS pixels. Each instance is one segment, from `a` to `b`. With a
 * `fade`, each segment also has the time of its `birth`, on the same clock as `now`.
 */
export function ribbonMaterial(color: Color, width: number, fade: Fade | null = null): ShaderMaterial {
  return new ShaderMaterial({
    transparent: fade !== null,
    depthWrite: fade === null,
    side: DoubleSide,
    defines: fade ? { FADE: '' } : {},
    uniforms: {
      color: { value: color },
      width: { value: width },
      halfScreen: { value: new Vector2(1, 1) },
      now: { value: 0 },
      life: { value: fade?.life ?? 0 },
      opacity: { value: fade?.opacity ?? 1 },
    },
    vertexShader: `
      attribute vec3 a, b;
      attribute float birth;
      uniform vec2 halfScreen;
      uniform float width, now, life, opacity;
      varying float strength;
      void main() {
        vec4 start = projectionMatrix * modelViewMatrix * vec4(a, 1.0);
        vec4 end = projectionMatrix * modelViewMatrix * vec4(b, 1.0);
        vec2 along = (end.xy / end.w - start.xy / start.w) * halfScreen;
        float size = length(along);
        along = size > 0.001 ? along / size : vec2(1.0, 0.0);
        // position.x picks the end, position.y the side. Reaching half a width past both ends closes the corners.
        float reach = 1.0;
        strength = 1.0;
        #ifdef FADE
          reach = 0.0; // see-through pieces must not overlap, or every joint shows as a darker dot
          strength = opacity * (1.0 - (now - birth) / life);
        #endif
        vec4 here = position.x < 0.5 ? start : end;
        vec2 offset = vec2(-along.y, along.x) * position.y + along * (position.x * 2.0 - 1.0) * reach;
        here.xy += offset * 0.5 * width / halfScreen * here.w;
        gl_Position = strength > 0.0 ? here : vec4(2.0, 2.0, 2.0, 1.0); // gone: outside the picture
      }`,
    fragmentShader: `
      uniform vec3 color;
      varying float strength;
      void main() {
        gl_FragColor = vec4(color, strength);
        #include <colorspace_fragment>
      }`,
  });
}

/**
 * Sheets of light in the sky, one per instance. Each stands on the point `at` and leans along `along`, a unit vector. It
 * comes up in half a second, then dims over the last part of its `life`. Without a `life` it stays. It runs from east to
 * west, or with `own` set to 1 it is brighter and faces the viewer.
 */
export function curtainMaterial(low: Color, high: Color, width: number, height: number, life = 0): ShaderMaterial {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
    uniforms: {
      low: { value: low },
      high: { value: high },
      size: { value: new Vector2(width / 2, height) },
      now: { value: 0 },
      life: { value: life },
    },
    vertexShader: `
      attribute vec3 at, along;
      attribute float birth, own;
      uniform float now, life;
      uniform vec2 size;
      varying vec2 place;
      varying float strength;
      void main() {
        float age = now - birth;
        place = position.xy;
        strength = (1.0 + 1.5 * own) * smoothstep(0.0, 0.5, age) * (life > 0.0 ? 1.0 - smoothstep(life * 0.4, life, age) : 1.0);
        vec3 east = normalize(cross(vec3(0.0, 1.0, 0.0), at));
        vec3 facing = normalize(cross(along, cameraPosition - at));
        vec3 point = at + mix(east, facing, own) * position.x * size.x + along * position.y * size.y;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(point, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 low, high;
      varying vec2 place;
      varying float strength;
      void main() {
        float across = exp(-place.x * place.x * 5.0) * (1.0 - place.x * place.x);
        float up = smoothstep(0.0, 0.08, place.y) * pow(1.0 - place.y, 1.7);
        gl_FragColor = vec4(mix(low, high, smoothstep(0.25, 0.8, place.y)), across * up * strength * 0.6);
        #include <colorspace_fragment>
      }`,
  });
}

/** The thin bright edge of the air around a planet, brighter on the side of the sun. Use it on a ball a little bigger. */
export function airMaterial(color: Color, sun: Vector3): ShaderMaterial {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: BackSide,
    blending: AdditiveBlending,
    uniforms: { color: { value: color }, sun: { value: sun.clone().normalize() } },
    vertexShader: `
      varying vec3 facing, outward;
      void main() {
        facing = normalize(normalMatrix * normal);
        outward = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 color, sun;
      varying vec3 facing, outward;
      void main() {
        float rim = pow(clamp(-facing.z * 2.6, 0.0, 1.0), 2.4);
        float lit = 0.12 + 0.88 * smoothstep(-0.35, 0.8, dot(outward, sun));
        gl_FragColor = vec4(color, rim * lit);
        #include <colorspace_fragment>
      }`,
  });
}
