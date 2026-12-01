/** Regels voor afbeeldingen bij trades: pure functies, getest zonder netwerk. */

export const BUCKET = "trade-images";
export const MAX_IMAGE_BYTES = 3 * 1024 * 1024; // 3 MB, zelfde grens als in de bucket
/** Maximaal aantal afbeeldingen per trade. */
export const MAX_IMAGES_PER_TRADE = 6;

/** Hoeveel afbeeldingen er nog bij mogen, gegeven het huidige aantal. */
export function remainingSlots(current: number): number {
  return Math.max(0, MAX_IMAGES_PER_TRADE - Math.max(0, current));
}

export type ImageKind = { mime: "image/jpeg" | "image/png" | "image/webp"; ext: "jpg" | "png" | "webp" };

/** Herkent het echte bestandstype aan de eerste bytes; vertrouwt nooit de bestandsnaam. */
export function detectImage(bytes: Uint8Array): ImageKind | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { mime: "image/jpeg", ext: "jpg" };
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { mime: "image/png", ext: "png" };
  }
  if (
    bytes.length >= 12 &&
    String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
    String.fromCharCode(...bytes.slice(8, 12)) === "WEBP"
  ) {
    return { mime: "image/webp", ext: "webp" };
  }
  return null;
}

/** Pad in de bucket: altijd onder de eigen gebruikersmap. */
export function imagePath(userId: string, tradeId: string, uuid: string, ext: string): string {
  return `${userId}/${tradeId}/${uuid}.${ext}`;
}

const EXT_MIME: Record<string, ImageKind["mime"]> = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

/** Content-type op basis van de bewaarde extensie; onbekend → null. */
export function mimeForPath(path: string): ImageKind["mime"] | null {
  const ext = path.split(".").pop()?.toLowerCase() ?? "";
  return EXT_MIME[ext] ?? null;
}

/** Hoort dit pad bij deze gebruiker? Extra controle bovenop Row Level Security. */
export function isOwnPath(path: string, userId: string): boolean {
  return path.startsWith(`${userId}/`) && !path.includes("..") && !path.includes("//");
}
