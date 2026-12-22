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
  /** Lagen van de kern uit elkaar getrokken: 0 = dicht, 1 = volledig opengewerkt. */
  explode: 0,
  /** Hoe ver het pantser zich opent naar de bezoeker (0 = dicht, 1 = normaal). */
  aperture: 1,
  /** De ruimte eromheen: vloer, datastromen, nevel en stof. */
  lab: 0,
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
  lookZ: 0,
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

/** Meetwaarden die de kern elk frame doorgeeft, voor de HUD. Het zijn de echte waarden van het model. */
export const telemetry = { xw: 0, zw: 0, aperture: 0 };

/**
 * Eindstand van de intro = beginstand van de hero. Op brede schermen staat de kern rechts naast de
 * tekst, op smalle schermen erboven. (De camera schuift opzij, de kern zelf blijft in het midden.)
 */
export function heroPose(width = window.innerWidth, height = window.innerHeight) {
  const base = { core: 1, coreDim: 0, explode: 0, aperture: 1, roll: 0, lookZ: 0 };
  if (width >= 1024) {
    const camZ = 8.6;
    const halfW = camZ * 0.4142 * (width / height);
    const x = -halfW * (width >= 1280 ? 0.3 : 0.42);
    return { ...base, camX: x, camY: 0.55, camZ, lookX: x, lookY: -0.12 };
  }
  // De ringen vullen de breedte van het scherm; de kern staat in de bovenste helft.
  const camZ = Math.max(9.5, 3.25 / (0.4142 * (width / height)));
  return { ...base, camX: 0, camY: 0.5, camZ, lookX: 0, lookY: -camZ * 0.4142 * 0.5 };
}

export function settleScene() {
  Object.assign(scene, heroPose());
  scene.lab = 1;
  scene.implode = 0;
  scene.particles = 0;
  scene.burst = 1;
  scene.morph = 1;
  scene.glyphs = 0;
  scene.shock = 0;
  scene.aberration = 0;
  scene.parallax = 1;
}

// Testhulp buiten productie: de toestand van de scène bekijken vanuit de browser.
if (typeof window !== "undefined" && process.env.NODE_ENV !== "production") {
  (window as unknown as { __ddScene: SceneState }).__ddScene = scene;
}
