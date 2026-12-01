import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";

/**
 * Bouwt een PDF van je trades, met tekst en afbeeldingen. Draait in je browser: er gaat niets
 * naar een server. Alleen JPG en PNG kunnen erin; de pagina zet andere typen eerst om.
 */

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MARGIN = 48;
const CONTENT_W = PAGE_W - 2 * MARGIN;
const MAX_IMAGE_H = 340;

export type PdfImage = { bytes: Uint8Array; kind: "jpg" | "png"; caption: string };

const GRAY = rgb(0.4, 0.4, 0.45);
const BLACK = rgb(0.08, 0.09, 0.12);
const GREEN = rgb(0.05, 0.45, 0.3);
const RED = rgb(0.75, 0.2, 0.17);

/** De standaardletters van een PDF kennen geen emoji's of bijzondere tekens: die worden een "?". */
export function sanitizeForPdf(text: string, supported: ReadonlySet<number>): string {
  let out = "";
  for (const ch of text.replace(/\r\n?/g, "\n").replace(/\t/g, "    ")) {
    const cp = ch.codePointAt(0) as number;
    out += ch === "\n" || supported.has(cp) ? ch : "?";
  }
  return out;
}

export function wrapText(
  text: string,
  maxWidth: number,
  measure: (s: string) => number,
): string[] {
  const result: string[] = [];
  for (const paragraph of text.split("\n")) {
    if (paragraph.trim() === "") {
      result.push("");
      continue;
    }
    let line = "";
    for (const word of paragraph.split(" ")) {
      const candidate = line === "" ? word : `${line} ${word}`;
      if (measure(candidate) <= maxWidth) {
        line = candidate;
        continue;
      }
      if (line !== "") result.push(line);
      // Heel lang woord zonder spaties: opbreken per teken.
      let rest = word;
      while (measure(rest) > maxWidth && rest.length > 1) {
        let cut = rest.length - 1;
        while (cut > 1 && measure(rest.slice(0, cut)) > maxWidth) cut--;
        result.push(rest.slice(0, cut));
        rest = rest.slice(cut);
      }
      line = rest;
    }
    result.push(line);
  }
  return result;
}

export class TradePdf {
  private page: PDFPage;
  private y = PAGE_H - MARGIN;
  private supported: Set<number>;

  private constructor(
    private doc: PDFDocument,
    private font: PDFFont,
    private bold: PDFFont,
  ) {
    this.page = doc.addPage([PAGE_W, PAGE_H]);
    this.supported = new Set(font.getCharacterSet());
  }

  static async create(title: string): Promise<TradePdf> {
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const bold = await doc.embedFont(StandardFonts.HelveticaBold);
    const pdf = new TradePdf(doc, font, bold);
    doc.setTitle(sanitizeForPdf(title, pdf.supported));
    return pdf;
  }

  get pageCount(): number {
    return this.doc.getPageCount();
  }

  private ensure(height: number) {
    if (this.y - height < MARGIN) {
      this.page = this.doc.addPage([PAGE_W, PAGE_H]);
      this.y = PAGE_H - MARGIN;
    }
  }

  /** Een of meer regels tekst, automatisch afgebroken. */
  text(
    raw: string,
    opts: { size?: number; bold?: boolean; color?: ReturnType<typeof rgb>; gapAfter?: number } = {},
  ) {
    const size = opts.size ?? 11;
    const font = opts.bold ? this.bold : this.font;
    const lineHeight = size * 1.35;
    const clean = sanitizeForPdf(raw, this.supported);
    const lines = wrapText(clean, CONTENT_W, (s) => font.widthOfTextAtSize(s, size));
    for (const line of lines) {
      this.ensure(lineHeight);
      this.y -= lineHeight;
      if (line !== "") {
        this.page.drawText(line, { x: MARGIN, y: this.y, size, font, color: opts.color ?? BLACK });
      }
    }
    this.y -= opts.gapAfter ?? 0;
  }

  title(raw: string) {
    this.text(raw, { size: 18, bold: true, gapAfter: 6 });
  }

  day(label: string, totalLabel: string) {
    this.ensure(60);
    this.y -= 10;
    this.text(`${label}, dagtotaal ${totalLabel}`, { size: 13, bold: true, gapAfter: 4 });
  }

  async trade(n: number, pnlLabel: string, positive: boolean | null, note: string | null, images: PdfImage[]) {
    this.ensure(50);
    this.text(`Trade ${n}: ${pnlLabel}`, {
      size: 12,
      bold: true,
      color: positive === null ? BLACK : positive ? GREEN : RED,
    });
    this.text(note && note.trim() !== "" ? note : "(geen beschrijving)", { size: 11, gapAfter: 6 });

    for (const image of images) {
      const embedded =
        image.kind === "png" ? await this.doc.embedPng(image.bytes) : await this.doc.embedJpg(image.bytes);
      const scale = Math.min(CONTENT_W / embedded.width, MAX_IMAGE_H / embedded.height, 1);
      const w = embedded.width * scale;
      const h = embedded.height * scale;
      this.ensure(h + 24);
      this.text(image.caption, { size: 9, color: GRAY, gapAfter: 2 });
      this.y -= h;
      this.page.drawImage(embedded, { x: MARGIN, y: this.y, width: w, height: h });
      this.y -= 8;
    }
    this.y -= 8;
  }

  async finish(): Promise<Uint8Array> {
    return this.doc.save();
  }
}
