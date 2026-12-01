/**
 * Afbeeldingen bij certificaten gebruiken dezelfde regels als bij trades (type herkennen aan de
 * eerste bytes, maximaal 3 MB, alleen in je eigen map), maar in een eigen privé-bucket.
 */
export const CERT_BUCKET = "certificate-images";
export {
  detectImage,
  imagePath,
  isOwnPath,
  mimeForPath,
  MAX_IMAGE_BYTES,
} from "@/lib/trading/image";
