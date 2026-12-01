/** Regels voor certificaten: pure functies, getest zonder netwerk of database. */

export type Certificate = {
  id: string;
  title: string;
  body: string | null;
  /** Datum van het certificaat, YYYY-MM-DD. */
  cert_date: string;
  image_path: string | null;
  created_at: string;
};

/** Meest recente datum eerst; bij dezelfde datum staat het laatst toegevoegde bovenaan. */
export function sortCertificates(items: Certificate[]): Certificate[] {
  return [...items].sort(
    (a, b) => b.cert_date.localeCompare(a.cert_date) || b.created_at.localeCompare(a.created_at),
  );
}

/** "27 oktober 2026" */
export function formatCertDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("nl-BE", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(y, m - 1, d)));
}
