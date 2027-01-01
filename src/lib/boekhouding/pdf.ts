/** Het kwartaalbestand als pdf: tabellen en daarna de bonfoto's. */
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { sanitizeForPdf, wrapText } from "@/lib/trading/pdf";
import type { Cell, Report } from "./report";

const W = 595.28;
const H = 841.89;
const M = 40;
const INK = rgb(0.06, 0.07, 0.1);
const GRAY = rgb(0.38, 0.42, 0.5);
const LINE = rgb(0.86, 0.88, 0.91);
const BLUE = rgb(0.18, 0.44, 0.93);

export type ReceiptFile = { bytes: Uint8Array; kind: "jpg" | "png" | "pdf"; caption: string };

const money = new Intl.NumberFormat("nl-BE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export async function reportPdf(report: Report, files: ReceiptFile[]): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(report.title);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const supported = new Set(font.getCharacterSet());
  const clean = (s: string) => sanitizeForPdf(s, supported).replace(/\n/g, " ");
  let page: PDFPage = doc.addPage([W, H]);
  let y = H - M;

  const space = (need: number) => {
    if (y - need >= M) return false;
    page = doc.addPage([W, H]);
    y = H - M;
    return true;
  };
  const text = (s: string, x: number, size: number, f: PDFFont = font, color = INK) => page.drawText(clean(s), { x, y, size, font: f, color });

  text(report.title, M, 20, bold);
  y -= 18;
  text(`Dalfon Digital Technologies · ${report.period}`, M, 10, font, GRAY);
  y -= 10;
  page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 2, color: BLUE });
  y -= 24;

  for (const [n, s] of report.sections.entries()) {
    const wide = s.head.length >= 6;
    // Kolombreedtes: de eerste (of de omschrijving) krijgt de meeste plaats.
    const dated = s.head[0] === "Datum";
    const weights = s.head.map((_, i) => (wide ? [1.1, 2.6, 1.8, 0.9, 0.5, 1][i] : dated ? [1, 4, 1.2][i] : i === 0 ? 2.4 : 1));
    const unit = (W - 2 * M) / weights.reduce((a, b) => a + b, 0);
    const widths = weights.map((w) => w * unit);
    const right = s.head.map((_, i) => i > 0 && s.rows.concat(s.total ? [s.total] : []).some((r) => typeof r[i] === "number"));

    const row = (cells: Cell[], f: PDFFont, color = INK) => {
      const parts = cells.map((c, i) => wrapText(clean(typeof c === "number" ? money.format(c) : c), widths[i] - 6, (t) => f.widthOfTextAtSize(t, 9)));
      const height = Math.max(...parts.map((p) => p.length)) * 11 + 5;
      const broke = space(height);
      let x = M;
      parts.forEach((lines, i) => {
        lines.forEach((l, k) => {
          const lead = typeof cells[i] === "string" && (cells[i] as string).startsWith("   ") && k === 0 ? 10 : 0;
          const lx = right[i] ? x + widths[i] - f.widthOfTextAtSize(l, 9) - 2 : x + lead;
          page.drawText(l, { x: lx, y: y - k * 11, size: 9, font: f, color });
        });
        x += widths[i];
      });
      y -= height;
      page.drawLine({ start: { x: M, y: y + 9 }, end: { x: W - M, y: y + 9 }, thickness: 0.5, color: LINE });
      return broke;
    };

    space(70);
    text(`${n + 1}. ${s.title}`, M, 12, bold);
    y -= 17;
    row(s.head, bold, GRAY);
    if (s.rows.length === 0) row(["Niets in dit kwartaal", ...s.head.slice(1).map(() => "")], font, GRAY);
    for (const r of s.rows) row(r, font);
    if (s.total) row(s.total, bold);
    if (s.note) {
      space(14);
      text(s.note, M, 8.5, font, GRAY);
      y -= 12;
    }
    y -= 14;
  }

  space(30);
  text("Dit is een overzicht om zelf te volgen en aan een boekhouder te geven. Het is geen officiële boekhouding of aangifte.", M, 8.5, font, GRAY);

  for (const file of files) {
    try {
      if (file.kind === "pdf") {
        const src = await PDFDocument.load(file.bytes);
        const pages = await doc.copyPages(src, src.getPageIndices().slice(0, 5));
        pages.forEach((p) => doc.addPage(p));
        continue;
      }
      const image = file.kind === "png" ? await doc.embedPng(file.bytes) : await doc.embedJpg(file.bytes);
      page = doc.addPage([W, H]);
      y = H - M;
      text(file.caption, M, 11, bold);
      const scale = Math.min((W - 2 * M) / image.width, (H - 2 * M - 24) / image.height, 1);
      page.drawImage(image, { x: M, y: H - M - 16 - image.height * scale, width: image.width * scale, height: image.height * scale });
    } catch {
      page = doc.addPage([W, H]);
      y = H - M;
      text(`${file.caption}: dit bestand kon niet in de pdf gezet worden.`, M, 11, font);
    }
  }
  return doc.save();
}
