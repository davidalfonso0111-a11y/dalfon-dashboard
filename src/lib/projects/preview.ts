/** Schermafbeelding van een publieke site via WordPress mShots (gratis, zonder sleutel). */
export const PREVIEW_ORIGIN = "https://s0.wp.com";

export function sitePreviewUrl(siteUrl: string): string | null {
  try {
    const u = new URL(siteUrl);
    if (u.protocol !== "https:" || u.username || u.password) return null;
    return `${PREVIEW_ORIGIN}/mshots/v1/${encodeURIComponent(u.toString())}?w=1200&h=750`;
  } catch {
    return null;
  }
}
