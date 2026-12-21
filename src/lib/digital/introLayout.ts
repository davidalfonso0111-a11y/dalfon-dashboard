/**
 * Maten die de 3D-intro en de DOM moeten delen, zodat het deeltjeslogo, het HTML-woordmerk en het
 * logo in de navbalk exact op elkaar passen. Metrieken komen uit Orbitron Black (unitsPerEm 1000).
 */

/** Gezichtsveld van de camera (verticaal, in graden). */
export const CAMERA_FOV = 45;
/** Camera-afstand waarop het deeltjeslogo gemeten wordt (fase ASSEMBLY en HUD). */
export const INTRO_CAM_Z = 6;

/** Letterafstand van "DALFON" in het woordmerk, in em. */
export const MARK_TRACKING_EM = 0.16;
/** "DIGITAL TECHNOLOGIES": grootte en letterafstand t.o.v. "DALFON", zodat beide even breed zijn. */
export const MARK_SUB_RATIO = 0.425;
export const MARK_SUB_TRACKING_EM = 0.22;
export const MARK_SUB_GAP_RATIO = 0.2;
/** Grootte van "DALFON" in de navbalk (px). */
export const NAV_MARK_PX = 20;

/** Orbitron Black: breedte van de inkt van "DALFON" zonder letterafstand, en de zijkanten. */
export const INK_EM = 4.718;
export const INK_LEFT_EM = 0.058;
/** Afstand van de bovenkant van de regel (line-height 1) tot het midden van de hoofdletters. */
export const CAP_CENTER_EM = 0.5235;

/** Inktbreedte van "DALFON" met letterafstand, in em. */
export const MARK_INK_EM = INK_EM + 5 * MARK_TRACKING_EM;
/** Hoeveel em het midden van de inkt links van het midden van de tekstregel ligt (letterafstand na de N). */
export const INK_SHIFT_EM = (INK_EM + 6 * MARK_TRACKING_EM + 0.056 + INK_LEFT_EM) / 2 - (INK_LEFT_EM + MARK_INK_EM / 2);

/** Pixels per wereldeenheid op het vlak z = 0, gezien vanaf afstand z. */
export function pxPerUnit(viewportHeight: number, z = INTRO_CAM_Z, fov = CAMERA_FOV): number {
  return viewportHeight / (2 * z * Math.tan((fov * Math.PI) / 360));
}

/**
 * Breedte van het logo tijdens de intro, in pixels. Op brede schermen blijft er plaats voor de
 * HUD-panelen links en rechts (die staan vanaf 1280 px naast het logo).
 */
export function introLogoPx(width: number, height: number): number {
  const hud = width >= 1280;
  const byWidth = hud ? width - 680 : width * 0.84;
  return Math.max(120, Math.min(byWidth, 940, height * 1.15));
}

/** Lettergrootte (px) van "DALFON" in de DOM zodat de inkt even breed is als het deeltjeslogo. */
export function introMarkFontPx(width: number, height: number): number {
  return introLogoPx(width, height) / MARK_INK_EM;
}
