import { SIMPLEX } from "./noise";

/** Energiekern: plasma met lichtbogen (geribde ruis) en een fresnelrand. Origineel ontwerp. */
export const coreVertex = /* glsl */ `
varying vec3 vNormal;
varying vec3 vPos;
varying vec3 vView;
void main() {
  vNormal = normalize(normalMatrix * normal);
  vPos = position;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vView = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}
`;

export const coreFragment = /* glsl */ `
uniform float uTime;
uniform float uPower;
uniform vec3 uCyan;
uniform vec3 uGold;
varying vec3 vNormal;
varying vec3 vPos;
varying vec3 vView;
${SIMPLEX}
float ridge(float n) { return 1.0 - abs(n); }
void main() {
  vec3 p = normalize(vPos);
  float t = uTime * 0.35;
  // plasma: zachte, bewegende ruis
  float plasma = snoise(p * 2.2 + vec3(0.0, t, t * 0.6)) * 0.5 + 0.5;
  // lichtbogen: dunne, scherpe ribbels die over de bol kruipen
  float arcs = pow(ridge(snoise(p * 3.4 + vec3(t * 1.6, -t, t * 0.8))), 14.0);
  arcs += pow(ridge(snoise(p * 5.1 - vec3(t, t * 1.3, 0.0))), 22.0) * 0.7;
  float fres = pow(1.0 - max(dot(vNormal, vView), 0.0), 2.2);
  vec3 col = mix(uCyan * 0.35, uCyan, plasma);
  col += vec3(0.85, 1.0, 1.0) * arcs * 2.2;
  col += uGold * pow(arcs, 3.0) * 0.6;
  col += uCyan * fres * 1.6;
  // hete kern in het midden van het beeld
  col += vec3(1.0) * pow(max(dot(vNormal, vView), 0.0), 6.0) * 0.9;
  gl_FragColor = vec4(col * uPower, 1.0);
}
`;

/** Zachte, additieve gloed rond de kern (billboard): goedkope "volumetrische" gloed. */
export const glowVertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const glowFragment = /* glsl */ `
uniform float uPower;
uniform vec3 uColor;
varying vec2 vUv;
void main() {
  float d = length(vUv - 0.5) * 2.0;
  float g = pow(max(1.0 - d, 0.0), 2.6);
  float halo = smoothstep(1.0, 0.55, d) * 0.15;
  gl_FragColor = vec4(uColor * (g * 1.4 + halo) * uPower, 1.0);
}
`;
