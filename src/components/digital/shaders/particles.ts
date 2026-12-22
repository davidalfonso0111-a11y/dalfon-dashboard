import { CURL, SIMPLEX } from "./noise";

/**
 * Datastorm en logo in één GPU-deeltjessysteem. Elk deeltje kent drie plekken: in de kern (aStart),
 * in de zwerm (aDir, met curl noise) en in het logo (aLogo). De uniforms van de intro mengen ertussen.
 */
export const particleVertex = /* glsl */ `
uniform float uTime;
uniform float uBurst;
uniform float uMorph;
uniform float uImplode;
uniform float uSize;
uniform float uPixelRatio;
attribute vec3 aStart;
attribute vec3 aDir;
attribute vec3 aLogo;
attribute vec4 aRand;
varying vec3 vColor;
varying float vFade;
${SIMPLEX}
${CURL}
void main() {
  vec3 core = aStart * (1.0 - uImplode * 0.92);
  float radius = uBurst * (1.8 + aRand.y * 4.6);
  vec3 storm = core + aDir * radius;
  float m = smoothstep(aRand.x * 0.5, aRand.x * 0.5 + 0.5, uMorph);
  if (uBurst > 0.001 && m < 0.999) {
    storm += curlNoise(storm * 0.32 + vec3(uTime * 0.07) + aRand.w * 3.0) * (0.5 + aRand.y * 0.9) * uBurst;
  }
  vec3 logo = aLogo + vec3(0.0, 0.0, sin(uTime * 2.0 + aRand.w * 30.0) * 0.015);
  vec3 pos = mix(storm, logo, m);
  vec4 mv = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mv;
  float size = uSize * (0.55 + aRand.y * 0.9) * mix(1.0, 0.75, m);
  gl_PointSize = size * uPixelRatio / -mv.z;
  vec3 cyan = vec3(0.0, 0.9, 1.0);
  vec3 blue = vec3(0.23, 0.51, 0.96);
  vec3 gold = vec3(1.0, 0.71, 0.28);
  vColor = mix(cyan, blue, smoothstep(0.55, 1.0, aRand.z));
  vColor = mix(vColor, gold, step(0.965, aRand.z));
  vColor = mix(vColor, vec3(0.85, 0.98, 1.0), m * 0.45);
  vFade = 0.55 + 0.45 * m;
}
`;

export const particleFragment = /* glsl */ `
uniform float uOpacity;
varying vec3 vColor;
varying float vFade;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d);
  if (a < 0.02) discard;
  gl_FragColor = vec4(vColor * 0.95, a * uOpacity * vFade);
}
`;

/** Codeglyphs (</>, {}, =>, def …) uit een tekstatlas. */
export const glyphVertex = /* glsl */ `
attribute float aCell;
uniform float uCols;
varying vec2 vUv;
void main() {
  vUv = vec2((uv.x + mod(aCell, uCols)) / uCols, uv.y);
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
}
`;

export const glyphFragment = /* glsl */ `
uniform sampler2D uAtlas;
uniform float uOpacity;
varying vec2 vUv;
void main() {
  float a = texture2D(uAtlas, vUv).a;
  if (a < 0.05) discard;
  gl_FragColor = vec4(vec3(0.6, 1.0, 1.0) * 0.9, a * uOpacity);
}
`;

/** Schokgolf: een zachte ring die uitdijt en vervaagt. */
export const shockFragment = /* glsl */ `
uniform float uProgress;
varying vec2 vUv;
void main() {
  float d = length(vUv - 0.5) * 2.0;
  float r = uProgress;
  float w = 0.025 + 0.05 * uProgress;
  float ring = smoothstep(w, 0.0, abs(d - r));
  float inner = smoothstep(r, 0.0, d) * 0.012;
  float fade = (1.0 - uProgress);
  gl_FragColor = vec4(vec3(0.0, 0.9, 1.0) * 2.0 * (ring + inner) * fade, 1.0);
}
`;
