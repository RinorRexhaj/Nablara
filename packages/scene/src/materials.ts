import {
  AdditiveBlending,
  BackSide,
  type Color,
  CustomBlending,
  DataTexture,
  DoubleSide,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix3,
  OneFactor,
  OneMinusSrcAlphaFactor,
  OneMinusSrcColorFactor,
  RepeatWrapping,
  ShaderMaterial,
  type Texture,
  Vector2,
  Vector3,
  Vector4,
  ZeroFactor,
} from 'three';

/** Every custom shader lives in this file. Keep it to about eight, so a later move to WebGPU stays small. */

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

/** How big a piece of curtain is. Angles are in radians around Earth, and the height is in scene units. */
export interface CurtainSize {
  /** From its middle to where it has faded out, to the east and to the west. */
  reach: number;
  height: number;
  /** Half the width of the soft glow on the air under it, from north to south. */
  glow: number;
}

/**
 * Northern and southern lights around a ball at the middle of the scene, whose magnet stands along y. Each instance is a
 * piece of curtain that hangs through the point `at`. It runs around the pole and stands along the magnet's lines, sharp and
 * green at its lower edge and fading to red at the top. All pieces have the same folds and rays at the same place around
 * the pole, so neighbours join into one curtain. It comes up in half a second, then dims over the last part of its `life`.
 * Without a `life` it stays. With `own` set to 1 it is brighter.
 *
 * In `position`, x runs along the curtain from -1 to 1, y up from 0 to 1, and z is 1 for the glow lying under it.
 */
export function curtainMaterial(low: Color, high: Color, size: CurtainSize, life = 0): ShaderMaterial {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    // Light adds up where pieces overlap, but only ever comes closer to full brightness. Plain adding burns out to white.
    blending: CustomBlending,
    blendSrc: OneFactor,
    blendDst: OneMinusSrcColorFactor,
    blendSrcAlpha: ZeroFactor,
    blendDstAlpha: OneFactor,
    uniforms: {
      low: { value: low },
      high: { value: high },
      size: { value: new Vector3(size.reach, size.height, size.glow) },
      now: { value: 0 },
      life: { value: life },
    },
    vertexShader: `
      attribute vec3 at;
      attribute float birth, own;
      uniform float now, life;
      uniform vec3 size;
      varying vec3 place;
      varying float around, strength;
      // How far the curtain swings east and north at each place around the pole. Whole numbers of waves, so that it closes.
      vec2 folds(float turn) {
        float big = 13.0 * turn + 1.0 + now * 0.12;
        float small = 34.0 * turn + 0.4 - now * 0.21;
        return vec2(0.06 * sin(big) + 0.018 * sin(small), 0.03 * cos(5.0 * turn + 0.6) + 0.028 * cos(big) + 0.007 * cos(small));
      }
      void main() {
        float age = now - birth;
        strength = (1.0 + 1.5 * own) * smoothstep(0.0, 0.5, age) * (life > 0.0 ? 1.0 - smoothstep(life * 0.4, life, age) : 1.0);
        place = position;
        float pole = sign(at.y);
        float middle = atan(at.z, at.x);
        around = middle + position.x * size.x;
        vec2 fold = folds(around) - folds(middle); // nothing at the middle, so it hangs exactly where the particle landed
        float turn = around + fold.x;
        float tilt = asin(abs(at.y) / length(at)) + fold.y + position.z * (position.y * 2.0 - 1.0) * size.z;
        vec3 outward = vec3(cos(tilt) * cos(turn), pole * sin(tilt), cos(tilt) * sin(turn));
        vec3 up = normalize(3.0 * sin(tilt) * outward - vec3(0.0, pole, 0.0)); // along the magnet's line
        vec3 point = outward * length(at) + up * position.y * size.y * (1.0 - position.z);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(point, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 low, high;
      uniform float now;
      varying vec3 place;
      varying float around, strength;
      // From 0 to 1. Whole numbers only, so that every graphics chip gets the same.
      float chance(float n) {
        uint x = uint(n + 0.5) * 1664525u + 1013904223u;
        x = (x ^ (x >> 15)) * 2246822519u;
        return float((x ^ (x >> 13)) & 65535u) / 65535.0;
      }
      // Smooth random numbers, this many around the pole.
      float uneven(float many) {
        float n = around / 6.2831853 * many;
        float i = floor(n);
        return mix(chance(mod(i, many)), chance(mod(i + 1.0, many)), smoothstep(0.0, 1.0, n - i));
      }
      void main() {
        float across = exp(-2.2 * place.x * place.x) * (1.0 - place.x * place.x);
        float light;
        float red = 0.0;
        if (place.z > 0.5) {
          float off = place.y * 2.0 - 1.0;
          light = 0.34 * (1.0 - off * off) * exp(-3.0 * off * off);
        } else {
          float ray = 0.55 * uneven(150.0) + 0.45 * uneven(61.0);
          float top = mix(0.3, 1.15, ray); // rays reach different heights
          float y = place.y / top;
          light = smoothstep(0.0, 0.06, place.y) * (0.5 + 1.5 * ray) * exp(-3.4 * y);
          light *= (1.0 - smoothstep(0.2, 1.0, y)) * (1.0 - smoothstep(0.8, 1.0, place.y));
          red = smoothstep(0.2, 0.75, y);
        }
        gl_FragColor = vec4(mix(low, high, red), 1.0);
        #include <colorspace_fragment>
        // One piece alone is a deeper green. Where many overlap, it comes up to the full colour.
        gl_FragColor.rgb *= mix(gl_FragColor.rgb, vec3(1.0), 0.25) * min(1.0, across * light * strength);
      }`,
  });
}

/** What a sheet of northern lights shows, seen from the ground. */
export type SkyLight =
  /** The curtain itself, with rays that reach different heights. */
  | 'curtain'
  /** Light without rays around it, and the red high up, which comes so long after the hit that it has no shape left. */
  | 'haze'
  /** All of it thrown back by rough ice, which draws it out into long streaks. */
  | 'ice';

export interface SkyLightLooks {
  kind: SkyLight;
  /**
   * The colour of the light at each height, evenly spaced from the first of `heights` to the last, in km. The lower row has the
   * light that comes at once, and the upper one the light that comes later.
   */
  colors: Texture;
  heights: readonly [number, number];
  /** One row of random numbers, for the rays. */
  chance: Texture;
  /** Where the viewer looks at the start, level, and what is to the right of that. */
  ahead: Vector3;
  right: Vector3;
}

/**
 * Northern lights in the sky of someone who stands on the ground. All lengths are kilometres, and the viewer is at 0. Each sheet
 * hangs from a line over the ground, and swings around it in two waves that move along it: a wide one and a small one. The
 * lights are behind everything else, however far away that is drawn.
 *
 * In `position`, x is to the right, z is ahead and y goes from 0 at the lower edge to 1 at the top. `way` is where the line
 * goes there and how far along it that is. `swing` has how far the two waves swing it across and along, and `wave` where in
 * the wave it is and how fast that changes. `own` has how bright it is, how uneven the lower edge is, and a fade at both
 * ends. Each instance is one layer of the sheet: how far to one side, and how bright.
 */
export function skyLightMaterial({ kind, colors, heights, chance, ahead, right }: SkyLightLooks): ShaderMaterial {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: kind !== 'ice',
    side: DoubleSide,
    blending: CustomBlending,
    blendSrc: OneFactor,
    blendDst: OneMinusSrcColorFactor,
    blendSrcAlpha: ZeroFactor,
    blendDstAlpha: OneFactor,
    defines: { [kind.toUpperCase()]: '' },
    uniforms: {
      colors: { value: colors },
      heights: { value: new Vector2(...heights) },
      chance: { value: chance },
      ahead: { value: ahead },
      right: { value: right },
      /** From the lowest light to the highest that can be seen, km. */
      reach: { value: new Vector2(...heights) },
      /** Of all the light together. For the ice only. */
      tint: { value: new Vector3(1, 1, 1) },
      time: { value: 0 },
    },
    vertexShader: `
      attribute vec3 way, own;
      attribute vec4 swing;
      attribute vec2 wave, layer;
      uniform vec3 ahead, right;
      uniform vec2 reach;
      uniform float time;
      varying float km, along, strong, rise, face, high;
      varying vec2 look;
      // How fast the wide wave and the small one go along the curtain, km/s, and how long they are, km for one radian.
      const vec2 SPEED = vec2(1.6, 1.0), LONG = vec2(27.0, 5.3);
      void main() {
        vec2 turn = (wave.x - SPEED * time) / LONG;
        // Folds grow and go flat again, here and there along the curtain.
        vec4 swing = swing * (0.72 + 0.5 * sin(vec2(wave.x / 61.0 + time * 0.045, wave.x / 23.0 - time * 0.08))).xyxy;
        vec2 across = swing.xy * sin(turn), beside = swing.zw * sin(2.0 * turn + vec2(0.8, 0.0));
        vec2 slopeAcross = swing.xy * cos(turn) / LONG, slopeBeside = 2.0 * swing.zw * cos(2.0 * turn + vec2(0.8, 0.0)) / LONG;
        vec2 side = vec2(-way.y, way.x);
        vec2 goes = way.xy * (1.0 + wave.y * (slopeBeside.x + slopeBeside.y)) + side * wave.y * (slopeAcross.x + slopeAcross.y);
        goes /= max(length(goes), 0.001);
        vec2 off = vec2(-goes.y, goes.x);
        vec2 on = position.xz + way.xy * (beside.x + beside.y) + side * (across.x + across.y) + off * layer.x;
        high = position.y;
        km = mix(reach.x, reach.y, high);
        on.y -= (km - 100.0) * 0.2126; // the magnet's lines lean 12 degrees from upright
        float drop = dot(on, on) / (2.0 * 6371.0); // Earth is round
        rise = (km - drop) / length(on);
        along = way.z;
        look = own.xy;
        face = dot(off, normalize(on));
        strong = layer.y * own.z;
        float up = km - drop;
        #ifdef ICE
          up = -up;
        #endif
        gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * (right * on.x + ahead * on.y + vec3(0.0, up, 0.0)), 1.0);
        gl_Position.z = gl_Position.w * 0.99999; // behind everything
      }`,
    fragmentShader: `
      uniform sampler2D colors, chance;
      uniform vec3 tint;
      uniform vec2 heights;
      uniform float time;
      varying float km, along, strong, rise, face, high;
      varying vec2 look;
      vec3 lightAt(float height, float row) {
        return texture2D(colors, vec2((height - heights.x) / (heights.y - heights.x), row)).rgb;
      }
      void main() {
        vec3 color;
        float share = 0.26 * strong;
        #ifdef ICE
          share *= smoothstep(0.03, 0.17, rise) * smoothstep(20.0, 105.0, km) * exp(-max(0.0, km - 105.0) / 80.0);
          color = tint * look.x * share * 0.52;
        #else
          share *= smoothstep(0.02, 0.16, rise); // dimmer through the long way of air at the horizon
          share *= 1.0 - smoothstep(0.55, 1.0, high); // the sheet ends where hardly any light is left, and not with an edge
          // How much light lies one behind the other: more where one looks along the curtain, and none past its last fold.
          float path = abs(face) / (face * face + 0.04);
          share *= pow(path, 0.75);
          // Brighter and dimmer patches run along it, both ways.
          share *= 0.8 + 0.34 * sin(along / 55.0 - time * 0.07) + 0.24 * sin(along / 21.0 + time * 0.05);
        #endif
        #ifdef CURTAIN
          float height = km - look.y;
          // Two rows of rays that pass through each other, so each of them flares up and fades.
          float ray = 0.35 * texture2D(chance, vec2((along + 0.6 * time) / 1740.0, 0.5)).r
            + 0.65 * texture2D(chance, vec2((along - 1.1 * time) / 6650.0, 0.5)).r;
          ray = mix(ray, 0.55, 0.75 * smoothstep(1.8, 5.0, path)); // where one looks along it, its rays run together
          color = lightAt(height, 0.25);
          float most = max(color.r, max(color.g, color.b));
          // The light of a strong ray reaches higher, and that of a weak one stays low.
          color *= pow(max(most, 0.0001), mix(0.9, -0.45, pow(ray, 1.3))) * (0.3 + 1.25 * ray * ray) * (0.22 + 1.1 * look.x * look.x);
          most = max(color.r, max(color.g, color.b));
          color = mix(color, vec3(0.84, 1.0, 0.7) * most, clamp(most * share * 0.5 - 0.1, 0.0, 0.45)) * share;
        #endif
        #ifdef HAZE
          color = (lightAt(km, 0.75) * (0.3 + 0.12 * look.x) + lightAt(km, 0.25) * (0.045 + 0.027 * look.x)) * share * 1.6;
        #endif
        color = 1.0 - exp(-color * 1.25);
        color *= mix(color, vec3(1.0), 0.45); // where it is dim its colour is deeper
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

/** The light of a place in the open, for `coatMaterial`. Give the same as the lamps of the scene have: colour times strength. */
export interface CoatLight {
  /** Where the sun stands, and its light. */
  sun: Vector3;
  shine: Color;
  /** The light of the whole sky from above, and what comes back from the ground. */
  above: Color;
  below: Color;
  /** What is mirrored: the sky low over the hills, the sky straight up, the hills and the ground. */
  low: Color;
  high: Color;
  hills: Color;
  ground: Color;
}

/**
 * Paint under a clear coat, or a pane of glass, in the open. Seen from the front it shows its own colour, and at a slant it
 * mirrors more and more of a sky and hills that are worked out here, as every smooth surface does. `flakes` is how much
 * bits of metal in the paint mirror as well. For `glass`, each corner's colour has a fourth number: how much of what lies
 * behind is kept away. What the glass mirrors is added to that.
 */
export function coatMaterial(light: CoatLight, { flakes = 0, glass = false } = {}): ShaderMaterial {
  return new ShaderMaterial({
    side: DoubleSide,
    vertexColors: true,
    defines: glass ? { GLASS: '' } : {},
    ...(glass && {
      transparent: true,
      forceSinglePass: true,
      depthWrite: false,
      blending: CustomBlending,
      blendSrc: OneFactor,
      blendDst: OneMinusSrcAlphaFactor,
    }),
    uniforms: {
      ...Object.fromEntries(Object.entries(light).map(([name, value]) => [name, { value }])),
      sun: { value: light.sun.clone().normalize() },
      flakes: { value: flakes },
    },
    vertexShader: `
      varying vec3 lean, toEye;
      varying vec4 paint;
      void main() {
        #ifdef GLASS
          paint = color;
        #else
          paint = vec4(color, 1.0);
        #endif
        vec4 at = modelMatrix * vec4(position, 1.0);
        lean = mat3(modelMatrix) * normal;
        toEye = cameraPosition - at.xyz;
        gl_Position = projectionMatrix * viewMatrix * at;
      }`,
    fragmentShader: `
      uniform vec3 sun, shine, above, below, low, high, hills, ground;
      uniform float flakes;
      varying vec3 lean, toEye;
      varying vec4 paint;
      void main() {
        vec3 eye = normalize(toEye);
        // Both sides of the skin turn toward the viewer.
        vec3 n = normalize(lean) * (dot(lean, eye) < 0.0 ? -1.0 : 1.0);
        vec3 way = reflect(-eye, n);
        // Around the place stand soft hills. Low over them the sky is bright with haze.
        float turn = atan(way.z, way.x);
        float hill = 0.07 + 0.045 * sin(3.0 * turn + 1.0) + 0.03 * sin(7.0 * turn);
        vec3 sky = mix(low, high, pow(clamp(way.y * 1.7, 0.0, 1.0), 0.75)) * (1.15 + 0.75 * exp(-9.0 * max(0.0, way.y - hill)));
        vec3 land = mix(ground, hills, smoothstep(-0.07, 0.01, way.y));
        vec3 seen = mix(land, sky, smoothstep(hill - 0.035, hill + 0.035, way.y));
        // Schlick's rule for how much a smooth clear surface mirrors. Glass has two such surfaces.
        float slant = 1.0 - clamp(dot(n, eye), 0.0, 1.0);
        float own = slant * slant * slant * slant * slant;
        #ifdef GLASS
          float mirror = mix(0.08, 1.0, own), haze = 0.0;
        #else
          float mirror = mix(0.04, 1.0, own), haze = 0.025;
        #endif
        // The lamps light the paint as they light everything else in the scene.
        vec3 lit = 0.31831 * (max(0.0, dot(n, sun)) * shine + mix(below, above, 0.5 + 0.5 * n.y));
        float near = max(0.0, dot(way, sun));
        // The sun is a small bright spot with a soft edge of light, not a disc.
        vec3 glint = shine * (0.8 * pow(near, 40000.0) + 0.07 * pow(near, 2200.0) + haze * pow(near, 160.0)) * (1.0 + 9.0 * own);
        // The flakes lie at all angles, so they mirror a blur of everything on that side, and a wide patch around the sun.
        vec3 blur = mix(ground, 0.75 * sky + 0.1 * (sky.r + sky.g + sky.b), smoothstep(-0.45, 0.55, way.y)) + 0.35 * shine * pow(near, 14.0);
        vec3 shown = paint.rgb * mix(lit, blur, flakes);
        gl_FragColor = vec4(shown * (1.0 - mirror) + mirror * seen + glint, mix(paint.a, 1.0, mirror));
        #include <tonemapping_fragment>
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
        outward = mat3(modelMatrix) * normalize(position); // the air may be moved, turned and scaled with its planet
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 color, sun;
      varying vec3 facing, outward;
      void main() {
        float rim = pow(clamp(-facing.z * 2.6, 0.0, 1.0), 2.4);
        float lit = 0.12 + 0.88 * smoothstep(-0.35, 0.8, dot(normalize(outward), sun));
        gl_FragColor = vec4(color, rim * lit);
        #include <colorspace_fragment>
      }`,
  });
}

export interface OrbitColors {
  sea: Color;
  shore: Color;
  land: Color;
  air: Color;
}

/** Soft random patches that repeat without a seam, for clouds. */
function patches(size = 256): DataTexture {
  const data = new Uint8Array(size * size * 4);
  let random = 7;
  const next = () => {
    random = (Math.imul(random, 1103515245) + 12345) & 0x7fffffff;
    return random / 0x7fffffff;
  };
  const layers = [4, 8, 16, 32, 64].map((many) => ({ many, all: Float32Array.from({ length: many * many }, next) }));
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      let [sum, weight] = [0, 0.5];
      for (const { many, all } of layers) {
        const [u, v] = [(x / size) * many, (y / size) * many];
        const [i, j] = [Math.floor(u), Math.floor(v)];
        const ease = (t: number) => t * t * (3 - 2 * t);
        const [a, b] = [ease(u - i), ease(v - j)];
        const at = (p: number, q: number) => all[(q % many) * many + (p % many)] ?? 0;
        sum +=
          weight *
          ((at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b);
        weight /= 2;
      }
      data.fill(Math.round((sum / 0.97) * 255), (y * size + x) * 4, (y * size + x) * 4 + 4);
    }
  const picture = new DataTexture(data, size, size);
  picture.wrapS = picture.wrapT = RepeatWrapping;
  picture.magFilter = LinearFilter;
  picture.minFilter = LinearMipmapLinearFilter;
  picture.anisotropy = 4;
  picture.generateMipmaps = true;
  picture.needsUpdate = true;
  return picture;
}

/**
 * The part of Earth that a spacecraft sees: sea, land, drawn clouds, the glint of the sun, and more and more air toward the
 * horizon. Use it on the cap of a ball around +y. `land` is a picture from `landBelow` that reaches as far as `reach`. The sun
 * on the slopes is already in that picture.
 */
export function orbitMaterial(land: Texture, reach: number, sun: Vector3, colors: OrbitColors): ShaderMaterial {
  const cloud = patches();
  const material = new ShaderMaterial({
    depthWrite: false,
    uniforms: {
      map: { value: land },
      cloud: { value: cloud },
      reach: { value: reach },
      sun: { value: sun.clone().normalize() },
      sea: { value: colors.sea },
      shore: { value: colors.shore },
      land: { value: colors.land },
      air: { value: colors.air },
    },
    vertexShader: `
      varying vec3 way, toViewer;
      void main() {
        way = normalize(position);
        vec4 there = modelMatrix * vec4(position, 1.0);
        toViewer = cameraPosition - there.xyz;
        gl_Position = projectionMatrix * viewMatrix * there;
      }`,
    fragmentShader: `
      uniform sampler2D map, cloud;
      uniform vec3 sun, sea, shore, land, air;
      uniform float reach;
      varying vec3 way, toViewer;
      void main() {
        vec3 up = normalize(way);
        vec3 eye = normalize(toViewer);
        vec2 place = up.xz / max(length(up.xz), 0.00001) * acos(clamp(up.y, -1.0, 1.0));
        float fine = texture2D(cloud, place * 9.0).r;
        float broad = texture2D(cloud, place * 1.7 + 0.31).r;
        vec2 on = place / reach * 0.5 + 0.5;
        float seen = texture2D(map, vec2(on.x, 1.0 - on.y)).r;
        float dry = smoothstep(0.34, 0.48, seen);
        float shallow = min(seen / 0.3, 1.0);
        float ground = max(seen - 0.4, 0.0) / 0.6;
        vec3 color = mix(mix(sea, shore, 0.16 + 0.4 * shallow), land * (0.14 + 1.5 * ground) * (0.85 + 0.3 * fine), dry);
        float glint = pow(max(dot(reflect(-sun, up), eye), 0.0), 24.0);
        color += (1.0 - dry) * glint * 0.3;
        float cover = smoothstep(0.5, 0.72, 0.62 * broad + 0.38 * fine) * 0.9;
        color = mix(color, vec3(0.93), cover);
        color *= 0.25 + 0.85 * max(dot(up, sun), 0.0);
        float haze = pow(1.0 - max(dot(up, eye), 0.0), 3.0);
        gl_FragColor = vec4(mix(color, mix(air, vec3(1.0), 0.35 * haze), 0.85 * haze), 1.0);
        #include <colorspace_fragment>
      }`,
  });
  material.addEventListener('dispose', () => cloud.dispose());
  return material;
}

/** What `table` in `holeMaterial` holds: how light near a black hole is bent. The physics gives these numbers. */
export interface HoleTable {
  /** Light that aims closer than this falls in, in radii of the hole. */
  critical: number;
  /** The part of the columns that is for light which falls in, and how dense they are near the critical one. */
  inner: number;
  narrow: number;
  /** How far beside the middle the columns reach, and how far around the hole the rows do. */
  wide: number;
  around: number;
}

/** The sky behind the hole. */
export interface HoleSky {
  /** How far light turns that gets away, for the columns from `critical` to `wide`, and what follows beyond: a/b + b/b² + … */
  bend: DataTexture;
  beyond: readonly [number, number, number, number];
  /** Far things all around. The middle of the picture is toward +x, and its upper edge is up. */
  picture: Texture | null;
  /** The even light of all the stars that are too far to be told apart: where it is weakest and strongest, and where that is. */
  low: Color;
  high: Color;
  toward: Vector3;
}

/**
 * A black hole, the thin disc of glowing gas around it, and the whole sky behind, as seen from far away. Use it on a square from −1 to 1,
 * which it stretches over the screen. `reach` says where the corner of the screen is, in radii of the hole, on a sheet through its
 * middle, and `far` how far away the eye is. For each spot it looks up where the light came from: up to three times the light has crossed the
 * disc on its way, and light that gets away comes from another place in the sky than it seems to. `turn` leads from the viewer's
 * directions to the scene's. `axis` and `knot` are given as the viewer sees them: right, up and toward the viewer.
 */
export function holeMaterial(
  table: DataTexture,
  sizes: HoleTable,
  colors: readonly [Color, Color, Color],
  sky: HoleSky,
): ShaderMaterial {
  const { picture } = sky;
  const image = picture?.image as { width: number } | undefined;
  return new ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    defines: picture ? { PICTURE: '' } : {},
    uniforms: {
      table: { value: table },
      size: { value: new Vector2(table.image.width, table.image.height) },
      critical: { value: sizes.critical },
      inner: { value: sizes.inner },
      narrow: { value: sizes.narrow },
      wide: { value: sizes.wide },
      around: { value: sizes.around },
      bend: { value: sky.bend },
      beyond: { value: new Vector4(...sky.beyond) },
      picture: { value: picture },
      // Dots of the picture in one radian.
      dots: { value: (image?.width ?? 0) / (2 * Math.PI) },
      low: { value: sky.low },
      high: { value: sky.high },
      toward: { value: sky.toward },
      reach: { value: new Vector2(1, 1) },
      far: { value: 20 },
      turn: { value: new Matrix3() },
      axis: { value: new Vector3(0, 1, 0) },
      knot: { value: new Vector3(4, 0, 0) },
      bright: { value: 1 },
      dim: { value: colors[0] },
      warm: { value: colors[1] },
      hot: { value: colors[2] },
    },
    vertexShader: `
      uniform vec2 reach;
      varying vec2 place;
      void main() {
        place = position.xy * reach;
        gl_Position = vec4(position.xy, 1.0, 1.0);
      }`,
    fragmentShader: `
      uniform sampler2D table, bend, picture;
      uniform vec2 size;
      uniform vec3 axis, knot, dim, warm, hot, low, high, toward;
      uniform vec4 beyond;
      uniform mat3 turn;
      uniform float critical, inner, narrow, wide, around, bright, far, dots;
      varying vec2 place;
      const float HALF_TURN = 3.14159265;
      // 1/r where light that arrives here has gone this far around the hole, and how fast it changes. The table has both times \`beside\`,
      // and the second one stays so.
      vec2 look(float beside, float angle) {
        float column = beside < critical
          ? inner * (1.0 - log(1.0 + (critical - beside) / narrow) / log(1.0 + critical / narrow))
          : inner + (1.0 - inner) * log(1.0 + (beside - critical) / narrow) / log(1.0 + (wide - critical) / narrow);
        return texture2D(table, (vec2(column, angle / around) * (size - 1.0) + 0.5) / size).rg / vec2(beside, 1.0);
      }
      // How far the light has turned on its way past the hole.
      float turned(float beside) {
        float near = 1.0 / beside;
        if (beside >= wide) return near * (beyond.x + near * (beyond.y + near * (beyond.z + near * beyond.w)));
        float column = log(1.0 + max(beside - critical, 0.0) / narrow) / log(1.0 + (wide - critical) / narrow);
        float count = float(textureSize(bend, 0).x);
        return texture2D(bend, vec2((column * (count - 1.0) + 0.5) / count, 0.5)).r;
      }
      // Star clusters: small round spots, one at most in each field of a cube around the viewer. Far smaller than a dot of the
      // picture, so they are worked out here. A dot of the screen covers so much of the sky.
      vec3 clusters(vec3 way, float covered) {
        vec3 size = abs(way);
        bool x = size.x >= size.y && size.x >= size.z, y = !x && size.y >= size.z;
        float side = x ? way.x : y ? way.y : way.z;
        vec2 on = (x ? way.yz : y ? way.zx : way.xy) / abs(side);
        // Even fields for the eye, not for the cube.
        const float FIELDS = 15.0;
        vec2 field = atan(on) * (4.0 / HALF_TURN) * FIELDS;
        vec2 id = floor(field);
        // Four numbers that look like dice, always the same for one field.
        vec4 seed = fract(vec4(id + 40.0, (x ? 3.0 : y ? 5.0 : 7.0) + sign(side), id.x) * vec4(0.1031, 0.1030, 0.0973, 0.1099));
        seed += dot(seed, seed.wzxy + 33.33);
        vec4 dice = fract((seed.xxyz + seed.yzzw) * seed.zywx);
        vec2 off = (fract(field) - 0.15 - 0.7 * dice.xy) * (HALF_TURN / 4.0 / FIELDS);
        float strong = dice.z * dice.z * dice.z;
        float girth = mix(0.0007, 0.0017, strong);
        float seen = girth * girth + 0.2 * covered;
        float light = (0.1 + 1.1 * strong) * girth * girth / seen * exp(-0.5 * dot(off, off) / seen);
        return light * mix(vec3(1.0, 0.8, 0.55), vec3(0.85, 0.92, 1.0), step(0.72, dice.w));
      }
      // The sky where the light came from that arrives from \`beside\` the middle.
      vec3 behind(float beside, vec2 way) {
        float off = atan(beside, far) - turned(beside);
        vec3 from = turn * vec3(way * sin(off), -cos(off));
        vec3 a = dFdx(from), b = dFdy(from);
        float covered = sqrt(dot(a, a) * dot(b, b));
        float share = 0.5 + 0.5 * dot(from, toward);
        vec3 sky = mix(low, high, share * share) + clusters(from, covered);
        #ifdef PICTURE
          vec2 at = vec2(atan(-from.z, from.x) / (2.0 * HALF_TURN) + 0.5, 0.5 + asin(clamp(from.y, -1.0, 1.0)) / HALF_TURN);
          sky += textureLod(picture, at, 0.5 * log2(max(covered, 1e-12)) + log2(dots)).rgb;
        #endif
        return sky;
      }
      // How much of its energy the light keeps. Gas circles the hole down to three radii, and then falls in.
      float kept(float r, float spin, float outward) {
        float lapse = 1.0 - 1.0 / r;
        if (r >= 3.0) return sqrt(1.0 - 1.5 / r) / (1.0 - sqrt(0.5 / (r * r * r)) * spin);
        float inward = sqrt(max(0.0, 8.0 / 9.0 - lapse * (1.0 + 3.0 / (r * r))));
        return 1.0 / ((sqrt(8.0 / 9.0) + outward * inward) / lapse - sqrt(3.0) / (r * r) * spin);
      }
      void main() {
        float beside = max(length(place), 0.0001);
        vec2 way = place / beside;
        vec3 sky = linearToOutputTexel(vec4(behind(beside, way), 1.0)).rgb;
        float fine = length(fwidth(place));
        float solid = 0.0;
        vec3 color = vec3(0.0);
        if (beside < wide) {
          float spin = axis.x * place.y - axis.y * place.x;
          // Exactly from its edge the thin disc is nothing. One row of dots would show it all the same.
          float across = dot(axis.xy, way), least = fine / beside;
          if (abs(axis.z) < least && abs(across) < least) across = across < 0.0 ? -least : least;
          float angle = atan(-axis.z, across);
          if (angle < 0.0) angle += HALF_TURN;
          float light = 0.0;
          for (int n = 0; n < 3; n++) {
            vec2 found = look(beside, angle);
            if (found.x > 1.0 / wide && found.x < 0.995) {
              float r = 1.0 / found.x;
              vec3 off = vec3(way * sin(angle), cos(angle)) * r - knot;
              float gas = (1.0 - smoothstep(0.7, 1.0, r / wide)) / (r * r * r) * (1.0 + 9.0 * exp(-2.2 * dot(off, off)));
              float energy = kept(r, spin, found.y);
              light += gas * energy * energy * energy;
            }
            angle += HALF_TURN;
          }
          float shine = 1.0 - exp(-1.5 * light / bright);
          color = shine < 0.5 ? mix(vec3(0.0), dim, shine * 2.0) : mix(dim, warm, shine * 2.0 - 1.0);
          color = mix(color, hot, smoothstep(0.75, 1.0, shine));
          // Nothing shines through the hole itself. Farther out, the sky does.
          solid = max(shine, 1.0 - smoothstep(critical * 0.98, critical * 1.02, beside));
          color = linearToOutputTexel(vec4(color / max(solid, 0.001), 1.0)).rgb;
        }
        // The dark sky has fewer steps of light than the eye can see, so its dots are a little uneven.
        float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;
        gl_FragColor = vec4(mix(sky + grain / 255.0, color, solid), 1.0);
      }`,
  });
}

/** How many large waves move the corners of the open sea. */
export const SEA_WAVES = 20;
/** Three sizes of ripples lie on them, all from one picture: how wide it is laid, m, and how far it is turned from the wind, radians. */
export const SEA_RIPPLES = [
  [97, 0.27],
  [31, -0.4],
  [7.1, 0.12],
] as const;

/** How many triangles can stand on the sea and show in it. */
export const SEA_THINGS = 4;

export interface SeaLooks {
  /** `ripples` in a tile: how the water slopes along and across the wind, the square of that, and how high it is. */
  ripples: Texture;
  /** How steep the ripples in the picture are at most, and the mean square of their slope. */
  steepest: number;
  square: number;
  /** The sky, straight up in the middle and the horizon on a circle round it. */
  sky: Texture;
  /** Where the wind is stronger or weaker. It repeats after `gustsAgain` scene units. */
  gusts: Texture;
  gustsAgain: number;
  /** Scene units in a metre. */
  metre: number;
  /** Which way the wind blows, as an angle from +z toward +x. */
  wind: number;
  /** A long wave of a solver runs under all others. */
  swell?: boolean;
  /** How far beside the middle of what stands on the water its mirror image can lie, as a share of its reach. */
  slim?: number;
  /**
   * A beach in the sea. Each place of the picture says how high the swell is there, in metres, how many waves earlier it comes there, how much
   * of it breaks, and how far out the place lies, in metres. `around` is how far the picture reaches from the middle, in scene units.
   */
  shore?: { map: Texture; around: readonly [number, number] };
  /** A bay whose water stands higher or lower than the sea outside: so much, in scene units, in a row from its mouth to its end. */
  tide?: Texture;
}

/** How much higher than the sea outside the water of a bay stands, between its mouth and its end. The numbers lie in a row. */
const FILLED = `
      uniform sampler2D tide;
      uniform vec4 bay;
      float filled(float x) {
        int last = textureSize(tide, 0).x - 1;
        float along = clamp((x - bay.x) / (bay.y - bay.x), 0.0, 1.0) * float(last);
        int left = min(int(along), last - 1);
        return mix(texelFetch(tide, ivec2(left, 0), 0).r, texelFetch(tide, ivec2(left + 1, 0), 0).r, along - float(left));
      }`;

/**
 * The open sea, as far as the horizon. Its corners lie on the screen, in even rows from the lower edge up to the horizon, and are put on
 * the water from there, so there is no edge and no corner is wasted. Large waves move them. Waves smaller than that are in a
 * picture, and those smaller than a dot on the screen make the water rough: it then mirrors the sky from higher up and spreads out
 * the light of the sun. So nothing is lost and nothing flickers, however far away it is.
 * `swell` adds its lines only where a scene asks for them, so the other scenes don't pay for it.
 */
export function seaMaterial(looks: SeaLooks): ShaderMaterial {
  const { swell, slim = 0.27, shore, tide } = looks;
  return new ShaderMaterial({
    toneMapped: false,
    uniforms: {
      ripples: { value: looks.ripples },
      steepest: { value: looks.steepest },
      square: { value: looks.square },
      sky: { value: looks.sky },
      gusts: { value: looks.gusts },
      gustsAgain: { value: looks.gustsAgain },
      gustsAt: { value: new Vector2() },
      metre: { value: looks.metre },
      level: { value: 0 },
      // Where the lower left corner of the grid is on the near and on the far side of what the camera sees, and how far it is from there
      // to the right and to the upper edge.
      near: { value: [new Vector3(), new Vector3(), new Vector3()] },
      far: { value: [new Vector3(), new Vector3(), new Vector3()] },
      /** How far apart the corners are, as an angle or, in a flat view, in scene units. */
      apart: { value: new Vector2() },
      /** Points to a flat view's camera, or is zero. */
      flatView: { value: new Vector3() },
      waves: { value: Array.from({ length: SEA_WAVES }, () => new Vector4()) },
      drift: { value: Array.from({ length: SEA_RIPPLES.length }, () => new Vector2()) },
      /** How the slopes of each size of ripples count, and the mean square of what is smaller than all of them. */
      share: { value: new Vector4() },
      sun: { value: new Vector3(0, 1, 0) },
      sunlight: { value: new Vector3(1, 1, 1) },
      deep: { value: new Vector3() },
      through: { value: new Vector3() },
      haze: { value: new Vector3() },
      /** Triangles that stand on the water, such as sails: three corners each, how bright each is, and where all of them are, with a reach. */
      things: { value: Array.from({ length: 3 * SEA_THINGS }, () => new Vector3()) },
      bright: { value: new Vector4() },
      near4: { value: new Vector4(0, 0, 0, 0) },
      hazeFar: { value: 60 },
      foam: { value: 1 },
      ...(swell && { swell: { value: new Vector4() } }),
      ...(tide && {
        tide: { value: tide },
        /** Where the bay begins and ends, which way it is cut open, and how far back it goes: x, x, z, z. */
        bay: { value: new Vector4(0, 1, 0, 0) },
      }),
      ...(shore && {
        shore: { value: shore.map },
        shoreAround: { value: new Vector2(...shore.around) },
        shoreTime: { value: 0 },
        froth: { value: new Vector3(1, 1, 1) },
        ground: { value: new Vector3() },
      }),
    },
    vertexShader: `
      uniform vec3 near[3], far[3], flatView;
      uniform vec2 apart, gustsAt;
      uniform vec4 waves[${SEA_WAVES}];
      uniform float level, metre, gustsAgain, hazeFar, square;
      uniform vec4 share;
      uniform sampler2D gusts;
      varying vec3 place;
      varying vec2 still;
      varying vec4 shape; // slope x and z, how much of it is lost, how close the crest is to breaking
      varying float gust, high, misty, instead;${swell ? '\n      uniform vec4 swell;' : ''}${tide ? FILLED : ''}${
        shore
          ? `
      uniform sampler2D shore;
      uniform vec2 shoreAround;
      uniform float shoreTime;
      varying vec3 surf; // which part of a wave is here, how much of it breaks, how far out this is
      // How high the swell stands. Out at sea it is round. Where it breaks its front is steep, and its back is long.
      float breaker(vec2 at, out vec4 here) {
        here = textureLod(shore, 0.5 + 0.5 * at / shoreAround, 0.0);
        float u = fract(shoreTime + here.g), back = 1.0 - u / 0.84;
        float steep = u > 0.84 ? smoothstep(0.84, 1.0, u) : back * back;
        return here.r * metre * (mix(0.5 + 0.5 * cos(6.2831853 * u), steep, here.b) - 0.35);
      }`
          : ''
      }
      void main() {
        vec3 from = near[0] + near[1] * position.x + near[2] * position.y;
        vec3 way = far[0] + far[1] * position.x + far[2] * position.y - from;
        float away = (level - from.y) / min(way.y, -1e-9);${
          tide
            ? `
        // In front of the cut there is no water. Corners from there slide along their line of sight to its edge.
        float stop = (bay.z - from.z) / (abs(way.z) < 1e-6 ? 1e-6 : way.z);
        if (way.z < 0.0) away = max(away, stop);
        else if (from.z < bay.z) away = min(away, stop);`
            : ''
        }
        vec3 at = from + way * away;${
          tide
            ? `
        at = vec3(at.x, level, min(at.z, bay.z));`
            : ''
        }
        still = at.xz;
        bool deepView = dot(flatView, flatView) < 0.5;
        float dist = length(way) * away;
        vec2 ahead = normalize(way.xz + vec2(1e-6, 0.0));
        // Corners get further apart with the distance, ahead much faster than sideways.
        float side = deepView ? dist * apart.x : apart.x;
        float deepApart = deepView ? dist * apart.y * dist / max(from.y - level, 1e-3) : apart.y;
        vec3 move = vec3(0.0);
        shape = vec4(0.0);
        for (int i = 0; i < ${SEA_WAVES}; i++) {
          vec4 w = waves[i];
          float turn = max(abs(dot(w.xy, ahead)) * deepApart, abs(w.x * ahead.y - w.y * ahead.x) * side);
          float keep = 1.0 - smoothstep(0.7, 1.9, turn);
          float k = length(w.xy);
          float phase = dot(w.xy, at.xz) + w.w;
          float s = sin(phase), c = cos(phase);
          float steep = w.z * k;
          move += keep * w.z * vec3(-w.x / k * s, c, -w.y / k * s);
          shape.xy -= keep * w.z * s * w.xy;
          shape.z += (1.0 - keep * keep) * steep * steep * 0.5;
          shape.w += keep * steep * c;
        }
        shape.xy /= 1.0 - min(shape.w, 0.6);
        high = move.y;${
          swell
            ? `
        // The solver's wave only goes up and down, so that the water is exactly as high as it says.
        float swellTurn = max(abs(dot(swell.xy, ahead)) * deepApart, abs(swell.x * ahead.y - swell.y * ahead.x) * side);
        float swellKeep = 1.0 - smoothstep(0.7, 1.9, swellTurn);
        float swellPhase = dot(swell.xy, at.xz) + swell.w;
        move.y += swellKeep * swell.z * cos(swellPhase);
        shape.xy -= swellKeep * swell.z * sin(swellPhase) * swell.xy;`
            : ''
        }
${
  shore
    ? `
        vec4 here, there;
        float swellHigh = breaker(at.xz, here), aside = 0.08 * metre;
        float carried = 1.0 - smoothstep(0.35, 1.1, max(side, deepApart) / metre);
        move.y += carried * swellHigh;
        shape.xy += carried * clamp(vec2(breaker(at.xz + vec2(aside, 0.0), there), breaker(at.xz + vec2(0.0, aside), there)) - swellHigh, -aside, aside) / aside;
        surf = vec3(shoreTime + here.g, here.b * smoothstep(0.0, 0.05, here.r), here.a);`
    : ''
}${
  tide
    ? `
        if (at.z > bay.w) {
          move.y += filled(at.x);
        }`
    : ''
}
        // What the corners are too far apart to carry, the picture with the widest ripples carries instead.
        instead = sqrt(share.x * share.x + shape.z / square);
        vec3 moved = at + move;${tide ? '\n        moved.z = min(moved.z, bay.z);' : ''}
        place = moved;
        // A gust as wide as a few corners can't be drawn as a patch any more.
        gust = (textureLod(gusts, (at.xz + gustsAt) / gustsAgain, 0.0).r * 2.0 - 1.0) * (1.0 - smoothstep(0.02, 0.09, max(side, deepApart) / gustsAgain));
        // And they end before anyone can see that they come again.
        if (deepView) gust *= 1.0 - smoothstep(0.3, 0.6, dist / gustsAgain);
        misty = deepView ? 0.5 - 0.5 * exp(-dist / hazeFar) : 0.0;
        gl_Position = projectionMatrix * viewMatrix * vec4(moved, 1.0);
        // The far side of what the camera sees is much closer than the horizon.
        gl_Position.z = min(gl_Position.z, gl_Position.w * 0.99999);
      }`,
    fragmentShader: `
      uniform sampler2D ripples, sky;
      uniform vec3 flatView, sun, sunlight, deep, through, haze;
      uniform vec2 drift[${SEA_RIPPLES.length}];
      uniform vec4 share;
      uniform float steepest, metre, foam;
      uniform vec3 things[12];
      uniform vec4 bright, near4;
      varying vec3 place;
      varying vec2 still;
      varying vec4 shape;
      varying float gust, high, misty, instead;${
        tide
          ? `${FILLED}
      uniform float level;`
          : ''
      }${
        shore
          ? `
      varying vec3 surf;
      uniform vec3 froth, ground;`
          : ''
      }
      const float PI = 3.14159265;
      vec2 slope = vec2(0.0);
      float rough = 0.0, bumps = 0.0;
      // What a flat mirror of water gives back, by Schlick's rule. Written out, because a power costs much without a graphics chip.
      float mirrored(float facing) {
        float low = 1.0 - facing, two = low * low;
        return 0.02 + 0.98 * two * two * low;
      }
      // How much of what stands on the water a ray meets, with soft edges: brightness, and how much of the sky it hides.
      vec2 meets(vec3 from, vec3 way) {
        vec2 found = vec2(0.0);
        for (int i = 0; i < ${SEA_THINGS}; i++) {
          vec3 a = things[3 * i], one = things[3 * i + 1] - a, two = things[3 * i + 2] - a;
          vec3 p = cross(way, two);
          float size = dot(one, p);
          if (abs(size) < 1e-7) continue;
          vec3 t = from - a, q = cross(t, one);
          float u = dot(t, p) / size, v = dot(way, q) / size;
          float hides = step(0.0, dot(two, q) / size) * smoothstep(-0.03, 0.05, min(min(u, v), 1.0 - u - v));
          found = mix(found, vec2(bright[i], 1.0), hides);
        }
        return found;
      }
      // Whether a ray from there, seen from above, goes toward the middle and by it closely enough.
      bool passes(vec2 from, vec2 way) {
        float beside = from.x * way.y - from.y * way.x, wide = ${slim.toFixed(2)} * near4.w;
        return dot(from, from) < wide * wide || (dot(from, way) < 0.0 && beside * beside < wide * wide * dot(way, way));
      }
      void add(int n, float wide, float c, float s, float strong) {
        mat2 turned = mat2(c, s, -s, c);
        vec4 dot4 = texture2D(ripples, turned * still / (wide * metre) + drift[n]);
        vec2 lean = (dot4.xy * 2.0 - 1.0) * steepest;
        slope += strong * (lean * turned);
        rough += strong * strong * max(0.0, dot4.z * 2.0 * steepest * steepest - dot(lean, lean));
        bumps += strong * (dot4.w - 0.5);
      }
      void main() {${
        tide
          ? `
        // Along the cut the corners can lie far apart. What is between two of them stands no higher or lower than the water.
        if (place.z > bay.z - 0.05 && abs(place.y - level - filled(place.x)) > 0.04) discard;`
          : ''
      }
        vec3 eye = dot(flatView, flatView) > 0.5 ? flatView : normalize(cameraPosition - place);
        slope = shape.xy;
        // A gust makes small ripples steeper first.
        float blows = 1.0 + gust;
        ${SEA_RIPPLES.map(([wide, turn], n) => `add(${n}, ${wide.toFixed(2)}, ${Math.cos(looks.wind + turn).toFixed(5)}, ${Math.sin(looks.wind + turn).toFixed(5)}, ${['instead', 'share.y * (1.0 + 0.5 * gust)', 'share.z * blows'][n]});`).join('\n        ')}
        rough += share.w * blows * blows;
        float spread = rough * 0.5; // along each of the two directions
        vec2 toEye = eye.xz / max(length(eye.xz), 1e-4);
        vec3 up = normalize(vec3(-slope.x, 1.0, -slope.y));
        // Of rough water one sees the sides that lean toward the eye, the more the lower one looks. This is their mean for slopes
        // that spread like a bell curve: exact from above, and exact along the water.
        float facing = max(dot(up, eye), 0.0);
        float lean = spread / (facing + 0.8 * sqrt(spread) + 1e-4);
        up = normalize(up + vec3(toEye.x, 0.0, toEye.y) * lean);
        facing = clamp(dot(up, eye), 0.0, 1.0);
        float mirrors = mirrored(facing);
        vec3 back = reflect(-eye, up);
        back.y = abs(back.y);
        back = normalize(back + vec3(0.0, 0.02, 0.0));
        vec3 seen = texture2D(sky, 0.5 + 0.5 * back.xz / (1.0 + back.y)).rgb;
        seen *= seen; // the picture holds roots
        vec2 thing = vec2(0.0);
        float shadow = 0.0;
        vec2 apart2 = place.xz - near4.xz;
        if (dot(apart2, apart2) < near4.w * near4.w) {
          // Most rays pass far beside everything that stands there. That is quick to see from above.
          if (passes(apart2, back.xz)) thing = meets(place, back);
          if (passes(apart2, sun.xz)) shadow = meets(place, sun).y;
          seen = mix(seen, vec3(thing.x), thing.y);
        }
        // Light that comes out of the water, more of it through a crest with the sun behind.
        float behind = max(0.0, dot(-eye.xz, sun.xz));
        vec3 inside = deep * (0.7 + 0.3 * up.y) + through * max(0.0, high / metre + 0.15) * (0.2 + 1.6 * behind * behind);
${
  shore
    ? `
        // Where it is shallow, the sand under the water shows.
        if (surf.z < 5.0) inside = mix(inside, ground, 0.8 * exp(-1.1 * max(surf.z, 0.0)));`
    : ''
}
        // Sides that lean toward the sun let more of its light in. Gusts make the water darker. How much is by eye.
        inside *= max(0.3, 1.0 + 1.3 * dot(slope, -sun.xz) - 0.42 * gust);
        inside *= 1.0 - 0.45 * shadow;
        vec3 light = mix(inside, seen * (1.0 - 0.3 * gust * (1.0 - thing.y)), mirrors);
        // The glitter of the sun: how many of the small sides lean just so that they mirror it.
        vec3 half3 = normalize(eye + sun);
        vec2 off = -half3.xz / half3.y - slope;
        float narrow = spread + 0.0004;
        float many = exp(-dot(off, off) / (2.0 * narrow)) / (2.0 * PI * narrow);
        float up4 = half3.y * half3.y;
        light += (1.0 - shadow) * sunlight * many * mirrored(max(dot(eye, half3), 0.0)) / (4.0 * up4 * up4 * max(eye.y, 0.12));
        // A crest breaks where it is steepest, and its foam is torn.
        float breaks = shape.w + 0.25 * bumps + 0.12 * gust;
        float white = foam * smoothstep(0.34, 0.5, breaks) * smoothstep(0.02, 0.3, bumps + 0.1);
        light = mix(light, vec3(0.82, 0.87, 0.9), clamp(white, 0.0, 0.9));
${
  shore
    ? `
        // The breaking front is all foam. Behind it the foam tears into a net, and close to the beach some of it stays.
        // Out at sea there is none of it, and nothing to work out.
        if (surf.y > 0.0 || surf.z < 1.3) {
        float part = fract(surf.x);
        float thick = max(smoothstep(0.9, 0.96, part), 0.95 * exp(-3.6 * part)) * surf.y + 0.34 * (1.0 - smoothstep(0.1, 1.3, surf.z));
        float net = texture2D(ripples, still / (3.1 * metre)).a + 0.7 * texture2D(ripples, still.yx / (1.3 * metre)).a - 0.85;
        light = mix(light, froth * (0.88 + 0.5 * net), 0.95 * smoothstep(0.3, 0.85, thick + 1.9 * net * min(1.0, 2.5 * thick)));
        }`
    : ''
}
        light = mix(light, haze, misty);
        // Too bright for a screen turns white softly. Up to a half nothing changes.
        vec3 over = max(light - 0.5, 0.0);
        light = min(light, 0.5) + over / (1.0 + 2.0 * over);
        // The screen's own curve, made of roots, which are cheap.
        vec3 root = sqrt(light);
        gl_FragColor = vec4(1.2737 * root + -0.0650 * sqrt(root) - 0.2149 * light, 1.0);
      }`,
  });
}
