/** Shaders van de kern en haar omgeving. Alles origineel; ruis komt uit een 3D-textuur (uNoise). */

/** Afsluiter voor eigen shaders: juiste kleuren, ook op toestellen zonder nabewerking. */
const OUT = /* glsl */ `
#include <tonemapping_fragment>
#include <colorspace_fragment>
`;

/** Plat vlak met uv: gloed en schokgolf. */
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
  float g = pow(max(1.0 - d, 0.0), 3.2);
  gl_FragColor = vec4(uColor * g * uPower, 1.0);
  ${OUT}
}
`;

/** Plasma: echt volume. Een straal loopt stap voor stap door de bol en telt het licht op. */
export const plasmaVertex = /* glsl */ `
varying vec3 vPos;
varying vec3 vCam;
void main() {
  vPos = position;
  vCam = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const plasmaFragment = /* glsl */ `
precision highp sampler3D;
uniform sampler3D uNoise;
uniform float uTime;
uniform float uPower;
uniform float uRadius;
varying vec3 vPos;
varying vec3 vCam;
mat2 rot(float a) { float s = sin(a), c = cos(a); return mat2(c, -s, s, c); }
void main() {
  vec3 rd = normalize(vPos - vCam);
  float b = dot(vCam, rd);
  float h = b * b - dot(vCam, vCam) + uRadius * uRadius;
  if (h < 0.0) discard;
  h = sqrt(h);
  float t0 = max(-b - h, 0.0);
  float t1 = -b + h;
  float dt = (t1 - t0) / float(STEPS);
  float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  vec3 sum = vec3(0.0);
  float trans = 1.0;
  for (int i = 0; i < STEPS; i++) {
    vec3 p = (vCam + rd * (t0 + dt * (float(i) + jitter))) / uRadius;
    float r = length(p);
    // wervel: het binnenste draait sneller dan de rand
    vec3 q = p;
    q.xz *= rot(uTime * 0.35 + (1.0 - r) * 3.2);
    q.xy *= rot(uTime * 0.17);
    float n1 = texture(uNoise, q * 0.34 + vec3(0.0, uTime * 0.03, 0.0)).r;
    float n2 = texture(uNoise, q * 0.8 + (n1 - 0.5) * 0.7 - vec3(uTime * 0.05, 0.0, uTime * 0.04)).r;
    float edge = smoothstep(1.0, 0.55, r);
    float cloud = smoothstep(0.46, 0.72, n1 * 0.55 + n2 * 0.5) * edge;
    // draden: dunne, hete lijnen waar de ruis net door het midden gaat
    float thread = pow(1.0 - min(abs(n2 - 0.5) * 2.0, 1.0), 16.0) * smoothstep(0.42, 0.6, n1) * edge;
    float heart = exp(-r * r * 22.0);
    vec3 cool = mix(vec3(0.01, 0.07, 0.42), vec3(0.0, 0.55, 1.0), smoothstep(0.9, 0.25, r));
    vec3 e = cool * cloud * 2.6 + vec3(0.35, 0.95, 1.0) * thread * 5.5 + vec3(1.0, 0.86, 0.66) * heart * 9.0;
    sum += e * trans * dt / uRadius;
    trans *= 1.0 - clamp(cloud * 0.9 * dt / uRadius, 0.0, 0.9);
  }
  gl_FragColor = vec4(sum * uPower * 0.85, 1.0);
  ${OUT}
}
`;

/** Pantser: beweging per plaat, toegevoegd aan het standaard metaalmateriaal van three.js. */
export const armorHead = /* glsl */ `
attribute vec3 aDir;
attribute float aRnd;
attribute float aEdge;
attribute float aDepth;
uniform float uTime;
uniform float uAssemble;
uniform float uExplode;
uniform float uAperture;
uniform float uRadius;
uniform vec3 uLook;
varying float vEdge;
varying float vDepth;
varying float vRnd;
varying float vOpen;
varying vec3 vDir;
varying vec3 vLocal;
vec3 turn(vec3 v, vec3 k, float a) {
  float c = cos(a), s = sin(a);
  return v * c + cross(k, v) * s + k * dot(k, v) * (1.0 - c);
}
`;

export const armorNormal = /* glsl */ `
vec3 pDir = aDir;
float pAng = acos(clamp(dot(aDir, uLook), -1.0, 1.0));
vec3 pAxis = normalize(cross(uLook, aDir) + vec3(1e-4, 2e-4, 0.0));
float pIn = clamp(pAng / uAperture, 0.0, 1.0);
// 1 in de opening, 0 erbuiten: platen schuiven naar de rand en stapelen daar op elkaar
float pOpen = 1.0 - smoothstep(0.86, 1.0, pIn);
float pNew = mix(pAng, uAperture * (0.98 + pIn * 0.1), pOpen);
float pFly = 1.0 - smoothstep(aRnd * 0.55, aRnd * 0.55 + 0.45, uAssemble);
float pPop = pow(0.5 + 0.5 * sin(uTime * 0.7 + aRnd * 57.0), 22.0) * 0.11 * (1.0 - pOpen);
float pWave = (0.5 + 0.5 * sin(dot(aDir, vec3(0.6, 1.0, 0.3)) * 5.0 - uTime * 1.1)) * 0.022;
float pLift = pPop + pWave + pOpen * (0.05 + (1.0 - pIn) * 0.2) + uExplode * (0.5 + aRnd * 0.75) + pFly * (2.0 + aRnd * 5.0);
float pTilt = pOpen * (0.35 + 0.35 * (1.0 - pIn)) + uExplode * (aRnd - 0.5) * 0.9 + pFly * (aRnd * 9.0 + 2.0);
float pSlide = pNew - pAng + pFly * 1.6;
objectNormal = turn(turn(objectNormal, pAxis, pTilt), pAxis, pSlide);
`;

export const armorPosition = /* glsl */ `
vec3 pLocal = position - aDir * uRadius;
pLocal *= (1.0 - pOpen * 0.16) * (1.0 - pFly * 0.6);
pLocal = turn(pLocal, pAxis, pTilt);
transformed = turn(aDir * (uRadius + pLift) + pLocal, pAxis, pSlide);
vEdge = aEdge; vDepth = aDepth; vRnd = aRnd; vOpen = pOpen; vDir = aDir; vLocal = position;
`;

export const armorFragHead = /* glsl */ `
uniform float uTime;
uniform float uPower;
varying float vEdge;
varying float vDepth;
varying float vRnd;
varying float vOpen;
varying vec3 vDir;
varying vec3 vLocal;
float grain(vec3 p) { return fract(sin(dot(floor(p), vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
`;

export const armorRoughness = /* glsl */ `
// geborsteld metaal en kleine verschillen per plaat
float brush = grain(vec3(vLocal.y * 260.0, vRnd * 90.0, 1.0));
roughnessFactor = clamp(roughnessFactor + (vRnd - 0.5) * 0.22 + (brush - 0.5) * 0.14, 0.12, 0.9);
diffuseColor.rgb *= 0.4 + vRnd * 0.75;
// fijne paneellijnen en donkere kieren, zodat het geen gladde tegels zijn
float outside = 1.0 - step(0.01, vDepth);
float cut = smoothstep(0.012, 0.0, abs(vEdge - 0.78)) * step(0.5, fract(vRnd * 13.0));
cut = max(cut, smoothstep(0.014, 0.0, abs(vEdge - 0.3)) * step(0.62, vRnd));
float plan = grain(floor(vLocal * 26.0) + vRnd * 40.0);
diffuseColor.rgb *= 1.0 - outside * (cut * 0.85 + step(0.8, plan) * step(vEdge, 0.55) * 0.35);
roughnessFactor = clamp(roughnessFactor + outside * (cut * 0.4 + step(0.8, plan) * step(vEdge, 0.55) * 0.18), 0.12, 0.95);
roughnessFactor = mix(roughnessFactor, 0.85, vDepth);
`;

/** Begrenst felle weerkaatsingen, anders worden het witte vlekken in de gloed. */
export const armorClamp = /* glsl */ `
outgoingLight = min(outgoingLight, vec3(2.4));
`;

export const ringClamp = /* glsl */ `
outgoingLight = min(outgoingLight, vec3(1.6));
`;

export const armorEmissive = /* glsl */ `
// licht van binnenuit: fel onderin de naden, wegstervend naar buiten, zwak op de onderkant
float seam = pow(smoothstep(0.3, 1.0, vDepth), 2.2) * step(0.895, vEdge);
float under = step(0.999, vDepth) * smoothstep(0.95, 0.1, vEdge);
totalEmissiveRadiance += vec3(0.02, 0.5, 1.0) * seam * uPower * 1.5 + vec3(0.0, 0.09, 0.2) * under * uPower * 0.35;
// signaal dat als een golf over het pantser loopt, zichtbaar in de groef rond het middenvlak
float groove = smoothstep(0.565, 0.58, vEdge) * smoothstep(0.625, 0.61, vEdge) * (1.0 - step(0.01, vDepth));
float sweep = pow(0.5 + 0.5 * sin(dot(vDir, vec3(0.5, 1.0, -0.4)) * 4.0 - uTime * 1.6 + vRnd * 1.4), 10.0);
float lit = step(0.35, vRnd);
totalEmissiveRadiance += mix(vec3(0.0, 0.8, 1.0), vec3(1.0, 0.55, 0.15), step(0.93, vRnd)) * groove * (0.12 + sweep * 3.4) * lit * uPower;
`;

/** Lichtgoten in de ringen: basisgloed met pulsen die rondlopen. */
export const channelVertex = /* glsl */ `
varying float vA;
void main() {
  vA = uv.x;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;
export const channelFragment = /* glsl */ `
uniform float uTime;
uniform float uPower;
uniform float uSpeed;
uniform vec3 uColor;
varying float vA;
void main() {
  float a = fract(vA * 3.0 - uTime * uSpeed);
  float pulse = pow(a, 9.0) * 5.0;
  float dash = 0.55 + 0.45 * step(0.12, fract(vA * 90.0));
  gl_FragColor = vec4(uColor * (0.5 + pulse) * dash * uPower + vec3(1.0) * pow(a, 40.0) * 3.0 * uPower, 1.0);
  ${OUT}
}
`;

/** Holografische schaal in het vlak van de kern: maatstreepjes, segmenten en een radarveeg. */
export const dialFragment = /* glsl */ `
uniform float uTime;
uniform float uPower;
uniform float uFlip;
varying vec2 vUv;
const float TAU = 6.2831853;
float band(float r, float at, float w) { float aa = fwidth(r); return smoothstep(w + aa, w, abs(r - at)); }
float seg(float a, float n, float duty) { float f = fract(a * n); float aa = fwidth(a * n); return smoothstep(0.0, aa, f) * smoothstep(duty + aa, duty, f); }
void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p);
  float a = atan(p.y, p.x) / TAU + 0.5;
  float t = uTime * 0.02 * uFlip;
  float v = 0.0;
  v += band(r, 0.97, 0.0015) * 0.8;
  v += band(r, 0.94, 0.012) * seg(a + t, 180.0, 0.22) * 0.7;
  v += band(r, 0.945, 0.02) * seg(a + t, 18.0, 0.02) * 1.2;
  v += band(r, 0.885, 0.006) * seg(a - t * 2.4, 5.0, 0.62) * 1.0;
  v += band(r, 0.86, 0.0015) * 0.5;
  float cells = floor((a - t * 1.3) * 96.0);
  float on = step(0.55, fract(sin(cells * 91.7 + floor(uTime * 1.5) * 0.37) * 4375.5));
  v += band(r, 0.825, 0.012) * seg(a - t * 1.3, 96.0, 0.6) * on * 0.55;
  v += band(r, 0.785, 0.0015) * seg(a + t * 3.0, 3.0, 0.8) * 0.9;
  float sweep = fract(a * uFlip - uTime * 0.06);
  v += pow(sweep, 14.0) * smoothstep(0.76, 0.8, r) * smoothstep(0.98, 0.96, r) * 0.28;
  gl_FragColor = vec4(vec3(0.03, 0.42, 0.75) * v * uPower * 0.3, 1.0);
  ${OUT}
}
`;

/** Bliksems tussen het plasma en het pantser: linten die elke paar tienden van een seconde verspringen. */
export const boltVertex = /* glsl */ `
attribute float aId;
uniform float uTime;
uniform float uReach;
varying float vSide;
varying float vLife;
varying float vT;
float h1(float n) { return fract(sin(n) * 43758.5453); }
vec3 dir(float s) {
  float z = h1(s) * 2.0 - 1.0; float a = h1(s + 1.7) * 6.2831;
  return vec3(sqrt(1.0 - z * z) * vec2(cos(a), sin(a)), z);
}
vec3 path(float t, float s, float j) {
  vec3 a = dir(s) * 0.3; vec3 b = normalize(dir(s) + dir(s + 9.1) * 0.55) * uReach;
  float amp = sin(t * 3.14159) * 0.13;
  float k = floor(t * 18.0 + 0.5);
  return mix(a, b, t) + (vec3(h1(k + s + j), h1(k * 1.3 + s + j + 4.0), h1(k * 1.7 + s + j + 8.0)) - 0.5) * 2.0 * amp;
}
void main() {
  float rate = 1.6 + h1(aId) * 1.8;
  float clock = uTime * rate + aId * 3.1;
  float s = floor(clock) * 7.13 + aId * 31.7;
  float life = fract(clock);
  float jit = floor(uTime * 24.0) * 0.61;
  float t = uv.x;
  vec4 p = modelViewMatrix * vec4(path(t, s, jit), 1.0);
  vec4 q = modelViewMatrix * vec4(path(min(t + 0.056, 1.056), s, jit), 1.0);
  vec2 d = normalize(q.xy - p.xy + 1e-5);
  p.xy += vec2(-d.y, d.x) * position.y * 0.02 * (1.0 - t * 0.55);
  vSide = position.y; vT = t;
  vLife = smoothstep(0.0, 0.05, life) * smoothstep(0.45, 0.12, life);
  gl_Position = projectionMatrix * p;
}
`;
export const boltFragment = /* glsl */ `
uniform float uPower;
varying float vSide;
varying float vLife;
varying float vT;
void main() {
  float c = max(1.0 - abs(vSide), 0.0); // MSAA kan net buiten het lint vallen: pow() van een negatief getal geeft NaN
  vec3 col = vec3(0.1, 0.5, 1.0) * pow(c, 2.0) * 1.2 + vec3(0.8, 0.97, 1.0) * pow(c, 9.0) * 2.6;
  gl_FragColor = vec4(col * vLife * uPower, 1.0);
  ${OUT}
}
`;

/** Datastromen: lichtpulsen die langs gebogen banen vanuit de ruimte naar de kern lopen. */
export const streamVertex = /* glsl */ `
attribute vec3 aFrom;
attribute vec3 aVia;
attribute vec3 aTo;
attribute vec2 aSeed;
varying float vT;
varying float vSide;
varying vec2 vSeed;
vec3 bez(float t) { return mix(mix(aFrom, aVia, t), mix(aVia, aTo, t), t); }
void main() {
  float t = uv.x;
  vec4 p = modelViewMatrix * vec4(bez(t), 1.0);
  vec4 q = modelViewMatrix * vec4(bez(t + 0.01), 1.0);
  vec2 d = normalize(q.xy - p.xy + 1e-6);
  p.xy += vec2(-d.y, d.x) * position.y * (0.012 + aSeed.x * 0.012);
  vT = t; vSide = position.y; vSeed = aSeed;
  gl_Position = projectionMatrix * p;
}
`;
export const streamFragment = /* glsl */ `
uniform float uTime;
uniform float uPower;
varying float vT;
varying float vSide;
varying vec2 vSeed;
void main() {
  float c = pow(max(1.0 - abs(vSide), 0.0), 1.6);
  float head = fract(uTime * (0.09 + vSeed.x * 0.14) + vSeed.y) * 1.35;
  float behind = head - vT;
  float tail = behind > 0.0 ? exp(-behind * 16.0) : 0.0;
  float tip = exp(-abs(behind) * 260.0);
  float ends = smoothstep(0.0, 0.25, vT) * smoothstep(1.0, 0.9, vT);
  vec3 tone = mix(vec3(0.0, 0.55, 1.0), vec3(1.0, 0.6, 0.2), step(0.86, vSeed.y));
  gl_FragColor = vec4((tone * (tail * 1.6 + 0.035) + vec3(1.0) * tip * 3.0) * c * ends * uPower, 1.0);
  ${OUT}
}
`;

/** Vloer: een printplaat zo groot als een zaal, met banen waar pulsen door lopen en ringen rond de voet. */
export const floorVertex = /* glsl */ `
varying vec2 vP;
varying float vDist;
void main() {
  vP = position.xy;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vDist = -mv.z;
  gl_Position = projectionMatrix * mv;
}
`;
export const floorFragment = /* glsl */ `
uniform float uTime;
uniform float uPower;
varying vec2 vP;
varying float vDist;
float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float ln(float d, float w) { float aa = fwidth(d) * 1.2; return smoothstep(w + aa, w, d) * min(1.0, w / max(aa, 1e-4) + 0.35); }
void main() {
  float r = length(vP);
  float a = atan(vP.y, vP.x);
  // banen in poolcoordinaten: spaken die af en toe naar een andere spaak verspringen
  float N = 72.0;
  float ring = floor(r * 0.9);
  float s = (a / 6.2831853 + 0.5) * N;
  float id = floor(s);
  float keep = step(0.42, h2(vec2(id, ring)));
  float along = fract(r * 0.9);
  float bend = (h2(vec2(id, ring + 7.0)) > 0.6) ? smoothstep(0.35, 0.65, along) : 0.0;
  float c = abs(fract(s - bend + 0.5) - 0.5) * r * 6.2831853 / N;
  float trace = ln(c, 0.006) * keep;
  float speed = 0.5 + h2(vec2(id, 3.0)) * 0.9;
  float pulse = pow(fract(-r * 0.16 + uTime * 0.16 * speed + h2(vec2(id, 1.0))), 18.0);
  float nodes = smoothstep(0.05, 0.035, length(vec2(c, (along - 0.5) / 0.9))) * step(0.8, h2(vec2(id, ring + 3.0)));
  float circ = ln(abs(fract(r * 0.9) - 0.0) / 0.9, 0.005) * step(2.0, r) * 0.35;
  float scan = pow(1.0 - min(abs(r - mod(uTime * 1.7, 16.0)), 1.0), 6.0) * 0.5;
  float fade = exp(-r * 0.24) * smoothstep(1.75, 2.1, r) * smoothstep(26.0, 6.0, vDist);
  vec3 col = vec3(0.0, 0.42, 0.85) * (trace * 0.55 + circ + nodes * 1.4) + vec3(0.25, 0.9, 1.0) * trace * pulse * 7.0;
  col += vec3(0.0, 0.6, 1.0) * (trace + circ) * scan * 2.5;
  // zacht licht van de kern op de vloer
  col += vec3(0.0, 0.07, 0.16) * exp(-r * r * 0.07) * 0.5;
  gl_FragColor = vec4(col * fade * uPower, 1.0);
  ${OUT}
}
`;

/** Achtergrond: traag bewegende nevel, zodat de ruimte diepte heeft zonder het zwart grijs te maken. */
export const hazeFragment = /* glsl */ `
precision highp sampler3D;
uniform sampler3D uNoise;
uniform float uTime;
uniform float uPower;
varying vec2 vUv;
void main() {
  vec2 p = (vUv - 0.5) * vec2(2.6, 1.5);
  float n = texture(uNoise, vec3(p * 0.16 + uTime * 0.004, uTime * 0.012)).r;
  float m = texture(uNoise, vec3(p * 0.4 - uTime * 0.006, 0.4 + uTime * 0.01)).r;
  float cloud = smoothstep(0.3, 0.95, n * 0.6 + m * 0.45);
  float d = length(p * vec2(0.9, 1.3));
  float fall = exp(-d * d * 1.7);
  vec3 col = mix(vec3(0.0, 0.012, 0.045), vec3(0.002, 0.035, 0.07), m) * cloud * fall;
  float dither = (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
  gl_FragColor = vec4(col * uPower + dither, 1.0);
  ${OUT}
}
`;

/** Zwevend stof met scherptediepte: dichtbij groot en zacht, ver weg klein en scherp. */
export const dustVertex = /* glsl */ `
attribute vec4 aSeed;
uniform float uTime;
uniform float uPixelRatio;
varying float vA;
varying float vWarm;
void main() {
  vec3 p = position;
  p.x += sin(uTime * 0.11 + aSeed.x * 40.0) * 0.7;
  p.y = mod(p.y + uTime * (0.03 + aSeed.y * 0.07) + 4.0, 9.0) - 4.0;
  p.z += cos(uTime * 0.09 + aSeed.z * 40.0) * 0.6;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  float z = -mv.z;
  float blur = clamp(abs(z - 9.0) / 9.0, 0.0, 1.0);
  gl_PointSize = min(uPixelRatio * (14.0 + aSeed.w * 20.0 + blur * 60.0) / max(z, 0.6), 42.0);
  vA = (0.2 + 0.8 * pow(0.5 + 0.5 * sin(uTime * (0.4 + aSeed.x) + aSeed.y * 30.0), 2.0)) * mix(1.0, 0.16, blur) * smoothstep(0.8, 2.5, z);
  vWarm = step(0.93, aSeed.z);
  gl_Position = projectionMatrix * mv;
}
`;
export const dustFragment = /* glsl */ `
uniform float uPower;
varying float vA;
varying float vWarm;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float s = smoothstep(1.0, 0.35, d);
  gl_FragColor = vec4(mix(vec3(0.25, 0.75, 1.0), vec3(1.0, 0.65, 0.3), vWarm) * s * vA * uPower, 1.0);
  ${OUT}
}
`;
