import {
  AdditiveBlending,
  BackSide,
  type Color,
  CustomBlending,
  DataTexture,
  DoubleSide,
  LinearFilter,
  LinearMipmapLinearFilter,
  OneFactor,
  OneMinusSrcColorFactor,
  RepeatWrapping,
  ShaderMaterial,
  type Texture,
  Vector2,
  Vector3,
  ZeroFactor,
} from 'three';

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
 * horizon. Use it on the cap of a ball around +y. `land` is a picture from `landBelow` that reaches as far as `reach`.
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
        // A little roughness hides how coarse the outlines are.
        vec2 rough = (vec2(fine, texture2D(cloud, place * 9.0 + 0.5).r) - 0.5) * 0.006;
        vec2 on = (place + rough) / reach * 0.5 + 0.5;
        float dry = smoothstep(0.35, 0.65, texture2D(map, vec2(on.x, 1.0 - on.y)).r);
        float near = smoothstep(0.02, 0.5, texture2D(map, vec2(on.x, 1.0 - on.y), 4.0).r);
        vec3 color = mix(mix(sea, shore, 0.16 + 0.4 * near), land * (0.62 + 0.5 * fine), dry);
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

/**
 * A black hole and the thin disc of glowing gas around it, as seen from far away. Use it on a flat square that faces the
 * viewer, with `position.xy` in radii of the hole. For each spot it looks up where the light came from: up to three times the
 * light has crossed the disc on its way. `axis` and `knot` are given as the viewer sees them: right, up and toward the viewer.
 */
export function holeMaterial(
  table: DataTexture,
  sizes: HoleTable,
  colors: readonly [Color, Color, Color],
): ShaderMaterial {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      table: { value: table },
      size: { value: new Vector2(table.image.width, table.image.height) },
      critical: { value: sizes.critical },
      inner: { value: sizes.inner },
      narrow: { value: sizes.narrow },
      wide: { value: sizes.wide },
      around: { value: sizes.around },
      axis: { value: new Vector3(0, 1, 0) },
      knot: { value: new Vector3(4, 0, 0) },
      bright: { value: 1 },
      dim: { value: colors[0] },
      warm: { value: colors[1] },
      hot: { value: colors[2] },
    },
    vertexShader: `
      varying vec2 place;
      void main() {
        place = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform sampler2D table;
      uniform vec2 size;
      uniform vec3 axis, knot, dim, warm, hot;
      uniform float critical, inner, narrow, wide, around, bright;
      varying vec2 place;
      const float HALF_TURN = 3.14159265;
      // 1/r where light that arrives here has gone this far around the hole, and how fast it changes.
      vec2 look(float beside, float angle) {
        float column = beside < critical
          ? inner * (1.0 - log(1.0 + (critical - beside) / narrow) / log(1.0 + critical / narrow))
          : inner + (1.0 - inner) * log(1.0 + (beside - critical) / narrow) / log(1.0 + (wide - critical) / narrow);
        return texture2D(table, (vec2(column, angle / around) * (size - 1.0) + 0.5) / size).rg;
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
        if (beside >= wide) discard;
        vec2 way = place / beside;
        float spin = axis.x * place.y - axis.y * place.x;
        float angle = atan(-axis.z, dot(axis.xy, way));
        if (angle < 0.0) angle += HALF_TURN;
        float light = 0.0;
        for (int n = 0; n < 3; n++) {
          vec2 found = look(beside, angle);
          if (found.x > 1.0 / wide && found.x < 0.995) {
            float r = 1.0 / found.x;
            vec3 off = vec3(way * sin(angle), cos(angle)) * r - knot;
            float gas = (1.0 - smoothstep(0.7, 1.0, r / wide)) / (r * r * r) * (1.0 + 9.0 * exp(-2.2 * dot(off, off)));
            float energy = kept(r, spin, beside * found.y);
            light += gas * energy * energy * energy;
          }
          angle += HALF_TURN;
        }
        float shine = 1.0 - exp(-1.5 * light / bright);
        vec3 color = shine < 0.5 ? mix(vec3(0.0), dim, shine * 2.0) : mix(dim, warm, shine * 2.0 - 1.0);
        color = mix(color, hot, smoothstep(0.75, 1.0, shine));
        // Nothing shines through the hole itself. Farther out, the stars do.
        float solid = max(shine, 1.0 - smoothstep(critical * 0.98, critical * 1.02, beside));
        gl_FragColor = vec4(color / max(solid, 0.001), solid);
        #include <colorspace_fragment>
      }`,
  });
}
