import { type Color, ShaderMaterial, Vector2 } from 'three';

/** Every custom shader lives in this file. Keep it to about six, so a later move to WebGPU stays small. */

/** A line with the same width on screen everywhere, in CSS pixels. Each instance is one segment, from `a` to `b`. */
export function ribbonMaterial(color: Color, width: number): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { color: { value: color }, width: { value: width }, halfScreen: { value: new Vector2(1, 1) } },
    vertexShader: `
      attribute vec3 a, b;
      uniform vec2 halfScreen;
      uniform float width;
      void main() {
        vec4 start = projectionMatrix * modelViewMatrix * vec4(a, 1.0);
        vec4 end = projectionMatrix * modelViewMatrix * vec4(b, 1.0);
        vec2 along = (end.xy / end.w - start.xy / start.w) * halfScreen;
        float size = length(along);
        along = size > 0.001 ? along / size : vec2(1.0, 0.0);
        // position.x picks the end, position.y the side. Reaching half a width past both ends closes the corners.
        vec4 here = position.x < 0.5 ? start : end;
        vec2 offset = vec2(-along.y, along.x) * position.y + along * (position.x * 2.0 - 1.0);
        here.xy += offset * 0.5 * width / halfScreen * here.w;
        gl_Position = here;
      }`,
    fragmentShader: `
      uniform vec3 color;
      void main() {
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}
