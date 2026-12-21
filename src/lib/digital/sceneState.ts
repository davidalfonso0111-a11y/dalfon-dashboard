/**
 * Gedeelde, veranderlijke toestand van de 3D-scène. GSAP-timelines (intro, scroll) schrijven hierin;
 * de renderlus leest het elke frame. Bewust geen React-state: dat zou elke frame een render kosten.
 */
export const scene = {
  /** Energiekern: 0 = uit, 1 = volledig ontstoken. */
  core: 0,
  /** Implosie van de kern vlak voor de datastorm. */
  implode: 0,
  /** Helderheid van de kern (dimt bij Contact). */
  coreDim: 0,
  /** Zichtbaarheid van de deeltjes. */
  particles: 0,
  /** Datastorm: 0 = in de kern, 1 = volledig uiteengespat. */
  burst: 0,
  /** 0 = zwerm, 1 = puntenwolk van "DALFON". */
  morph: 0,
  /** Zichtbaarheid van de codeglyphs. */
  glyphs: 0,
  /** Schokgolf: 0 → 1 trekt een ring door het beeld. */
  shock: 0,
  /** Extra chromatische aberratie (bij de schokgolf). */
  aberration: 0,
  /** Camera: positie, rol en het punt waar ze naar kijkt (intro en scroll schrijven hierin). */
  camX: 0,
  camY: 0,
  camZ: 12,
  roll: 0,
  lookX: 0,
  lookY: 0,
  /** Muisparallax aan of uit (uit tijdens de intro en bij minder beweging). */
  parallax: 0,
  /** Scrollvoortgang over de hele pagina, 0–1 (fase 3). */
  scroll: 0,
  /** Breedte van het deeltjeslogo in wereldeenheden (voor de DOM-overgang). */
  logoWidth: 6,
  /** Is de scène klaar om te tonen (lettertype gesampled, eerste frame gerenderd)? */
  ready: false,
};

export type SceneState = typeof scene;

/** Eindstand van de intro = beginstand van de hero: kern aan (wat gedimd achter de tekst), logo weg. */
export const HERO_POSE = { core: 1, coreDim: 0.72, camZ: 10, lookY: -0.55 } as const;

export function settleScene() {
  scene.core = HERO_POSE.core;
  scene.coreDim = HERO_POSE.coreDim;
  scene.implode = 0;
  scene.particles = 0;
  scene.burst = 1;
  scene.morph = 1;
  scene.glyphs = 0;
  scene.shock = 0;
  scene.aberration = 0;
  scene.camX = 0;
  scene.camY = 0;
  scene.camZ = HERO_POSE.camZ;
  scene.roll = 0;
  scene.lookX = 0;
  scene.lookY = HERO_POSE.lookY;
  scene.parallax = 1;
}
