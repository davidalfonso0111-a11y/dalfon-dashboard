/** Verkleint een afbeelding in de browser (client-kant), zodat ze klein genoeg is om te uploaden. */

const MAX_SIDE = 1600;
const MAX_BYTES = 2.5 * 1024 * 1024;

/** Verkleint een afbeelding in de browser tot een JPEG die zeker klein genoeg is. */
export async function shrink(file: File): Promise<File> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  for (const quality of [0.85, 0.7, 0.55]) {
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", quality),
    );
    if (blob && blob.size <= MAX_BYTES) {
      return new File([blob], "afbeelding.jpg", { type: "image/jpeg" });
    }
  }
  throw new Error("te groot");
}

