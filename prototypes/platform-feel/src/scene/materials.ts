import * as THREE from 'three';

/** The only custom shaders in the prototype: path, glow, air and needle. No onBeforeCompile. */
const COLOUR_OUT = '\n#include <colorspace_fragment>\n';

/** A line of constant width on screen that can fade with age, or be drawn as a row of dots. */
export function ribbonMaterial(o: { color: THREE.Color; width: number; opacity?: number; life?: number; dots?: boolean }) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, defines: o.dots ? { DOTS: '' } : {},
    uniforms: { color: { value: o.color }, width: { value: o.width }, opacity: { value: o.opacity ?? 1 }, life: { value: o.life ?? 0 }, now: { value: 0 }, half_: { value: new THREE.Vector2(1, 1) } },
    vertexShader: `
      attribute vec3 a, b; attribute float birth; uniform vec2 half_; uniform float width, now, life; varying float vFade; varying vec2 vUv;
      void main() {
        vec4 A = projectionMatrix * modelViewMatrix * vec4(a, 1.0), B = projectionMatrix * modelViewMatrix * vec4(b, 1.0);
        vFade = life > 0.0 ? clamp(1.0 - (now - birth) / life, 0.0, 1.0) : 1.0; vUv = position.xy;
        #ifdef DOTS
          vec4 P = B; vec2 off = vec2(position.x * 2.0 - 1.0, position.y) * width * (0.75 + 0.5 * fract(birth * 91.7));
        #else
          vec2 d = (B.xy / B.w - A.xy / A.w) * half_; float l = length(d); d = l > 1e-3 ? d / l : vec2(1.0, 0.0);
          vec4 P = position.x < 0.5 ? A : B; vec2 off = (vec2(-d.y, d.x) * position.y + d * (position.x - 0.5)) * width * 0.5;
        #endif
        if (vFade <= 0.0) P = vec4(2.0, 2.0, 2.0, 1.0); else P.xy += off / half_ * P.w;
        gl_Position = P;
      }`,
    fragmentShader: `
      uniform vec3 color; uniform float opacity; varying float vFade; varying vec2 vUv;
      void main() {
        #ifdef DOTS
          if (length(vec2(vUv.x * 2.0 - 1.0, vUv.y)) > 1.0) discard;
        #endif
        gl_FragColor = vec4(color, opacity * vFade); ${COLOUR_OUT}
      }`,
  });
}

/** One upright sheet of light, or an ink tick, per landing point. It leans along the magnetic line it came down. */
export function glowMaterial(o: { low: THREE.Color; high: THREE.Color; ink?: boolean }) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: o.ink ? THREE.NormalBlending : THREE.AdditiveBlending, defines: o.ink ? { INK: '' } : {},
    uniforms: { low: { value: o.low }, high: { value: o.high }, now: { value: 0 }, life: { value: 0 }, size: { value: new THREE.Vector2(0.27, 0.34) } },
    vertexShader: `
      attribute vec3 at, along; attribute float birth; uniform float now, life; uniform vec2 size; varying vec2 vUv; varying float vA;
      void main() {
        float age = now - birth; vUv = position.xy;
        vA = smoothstep(0.0, 0.5, age) * (life > 0.0 ? 1.0 - smoothstep(life * 0.4, life, age) : 1.0) * (birth < 0.0 ? 0.0 : 1.0);
        vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), at));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(at + side * position.x * size.x + along * position.y * size.y, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 low, high; varying vec2 vUv; varying float vA;
      void main() {
        #ifdef INK
          float k = step(abs(vUv.x), 0.035) * step(vUv.y, 0.38); gl_FragColor = vec4(low, k * vA);
        #else
          float k = exp(-vUv.x * vUv.x * 5.0) * (1.0 - vUv.x * vUv.x) * smoothstep(0.0, 0.08, vUv.y) * pow(1.0 - vUv.y, 1.7);
          gl_FragColor = vec4(mix(low, high, smoothstep(0.25, 0.8, vUv.y)), k * vA * 0.6);
        #endif
        ${COLOUR_OUT}
      }`,
  });
}

/** The thin lit edge of the air around Earth. */
export function airMaterial(color: THREE.Color, sun: THREE.Vector3) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending, uniforms: { color: { value: color }, sun: { value: sun.clone().normalize() } },
    vertexShader: `varying vec3 vN, vW; void main() { vN = normalize(normalMatrix * normal); vW = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform vec3 color, sun; varying vec3 vN, vW;
      void main() { float rim = pow(clamp(-vN.z * 2.6, 0.0, 1.0), 2.4); float lit = 0.12 + 0.88 * smoothstep(-0.35, 0.8, dot(vW, sun)); gl_FragColor = vec4(color, rim * lit); ${COLOUR_OUT} }`,
  });
}

/** Thousands of compass needles in one draw call. The angle comes from the needle solver. */
export function needleMaterial(color: THREE.Color) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { color: { value: color }, len: { value: 0.1 }, wid: { value: 0.018 } },
    vertexShader: `
      attribute vec2 at; attribute float angle, weight; uniform float len, wid; varying float vTip;
      void main() { float c = cos(angle), s = sin(angle); vec2 q = position.xy * vec2(len * (0.75 + 0.25 * weight), wid * (0.45 + weight)); vTip = position.x;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(at + vec2(c * q.x - s * q.y, s * q.x + c * q.y), 0.0, 1.0); }`,
    fragmentShader: `uniform vec3 color; void main() { gl_FragColor = vec4(color, 1.0); ${COLOUR_OUT} }`,
  });
}
