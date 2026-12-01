import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import {
  groupByDay,
  imageName,
  MAX_BYTES_PER_PART,
  MAX_IMAGES_PER_PART,
  needsNewPart,
  pdfFileName,
  periodFileBase,
  toMarkdown,
  usdText,
} from "../src/lib/trading/export";
import { sanitizeForPdf, TradePdf, wrapText } from "../src/lib/trading/pdf";
import type { Trade } from "../src/lib/trading/logic";

function trade(date: string, pnl: number, note: string | null, images = 0, created = "10:00", breakeven = false): Trade {
  return {
    id: `${date}-${pnl}-${created}`,
    trade_date: date,
    pnl_cents: pnl,
    breakeven,
    note,
    images: Array.from({ length: images }, (_, i) => ({ id: `img-${date}-${created}-${i}` })),
    created_at: `${date}T${created}:00Z`,
  };
}

// 1x1 PNG
const PNG = Uint8Array.from(
  Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
    "base64",
  ),
);

describe("export: tekst", () => {
  const trades = [
    trade("2026-10-14", 12050, "Breakout met volume\nStop onder de low", 2, "09:00"),
    trade("2026-10-14", -4500, null, 0, "11:00"),
    trade("2026-10-02", 0, "Geen setup", 1),
  ];

  it("zet bedragen in dollar met een gewoon min-teken", () => {
    expect(usdText(12050)).toBe("+$120,50");
    expect(usdText(-4500)).toBe("-$45,00");
    expect(usdText(0)).toBe("$0,00");
  });

  it("groepeert per dag, oudste eerst, met dagtotaal", () => {
    const days = groupByDay(trades);
    expect(days.map((d) => d.date)).toEqual(["2026-10-02", "2026-10-14"]);
    expect(days[1].total).toBe(7550);
    expect(days[1].trades.map((t) => t.pnl_cents)).toEqual([12050, -4500]);
  });

  it("maakt een leesbaar Markdown-bestand met exacte beschrijvingen", () => {
    const md = toMarkdown(trades, { kind: "month", ym: "2026-10" });
    expect(md).toContain("# Trading-journal: oktober 2026");
    expect(md).toContain("Totaal: 3 trades, resultaat +$75,50.");
    expect(md).toContain("## 2026-10-14");
    expect(md).toContain("dagtotaal +$75,50");
    expect(md).toContain("### Trade 1: +$120,50 (TP)");
    expect(md).toContain("Breakout met volume\nStop onder de low");
    expect(md).toContain("(geen beschrijving)");
    expect(md).toContain(`"${imageName("2026-10-14", 1, 2)}"`);
    expect(md.indexOf("2026-10-02")).toBeLessThan(md.indexOf("2026-10-14"));
  });

  it("werkt voor alles en met één trade", () => {
    const md = toMarkdown([trade("2026-01-05", 100, "x")], { kind: "all" });
    expect(md).toContain("# Trading-journal: alle trades");
    expect(md).toContain("Totaal: 1 trade, resultaat +$1,00.");
  });
});

describe("export: bestanden en delen", () => {
  it("geeft duidelijke bestandsnamen", () => {
    expect(periodFileBase({ kind: "month", ym: "2026-10" })).toBe("trading-2026-10");
    expect(periodFileBase({ kind: "all" })).toBe("trading-alles");
    expect(pdfFileName({ kind: "all" }, 1, 1)).toBe("trading-alles.pdf");
    expect(pdfFileName({ kind: "all" }, 2, 3)).toBe("trading-alles-deel-2.pdf");
  });

  it("begint een nieuw deel bij te veel afbeeldingen of te veel bytes, nooit bij een leeg deel", () => {
    expect(needsNewPart({ images: 0, bytes: 0 }, { images: 6, bytes: 99_999_999 })).toBe(false);
    expect(needsNewPart({ images: 10, bytes: 1000 }, { images: 3, bytes: 1000 })).toBe(false);
    expect(needsNewPart({ images: MAX_IMAGES_PER_PART - 2, bytes: 0 }, { images: 3, bytes: 0 })).toBe(true);
    expect(needsNewPart({ images: 5, bytes: MAX_BYTES_PER_PART - 10 }, { images: 1, bytes: 100 })).toBe(true);
  });
});

describe("export: PDF", () => {
  it("vervangt tekens die een PDF niet kent door een vraagteken", () => {
    const supported = new Set([..."abc é\n".split("").map((c) => c.codePointAt(0) as number)]);
    expect(sanitizeForPdf("abc é 🚀", supported)).toBe("abc é ?");
  });

  it("breekt tekst af op de breedte, ook lange woorden", () => {
    const measure = (s: string) => s.length * 10;
    expect(wrapText("aa bb cc", 50, measure)).toEqual(["aa bb", "cc"]);
    expect(wrapText("x".repeat(12), 50, measure).every((l) => l.length <= 5)).toBe(true);
    expect(wrapText("a\n\nb", 50, measure)).toEqual(["a", "", "b"]);
  });

  it("bouwt een geldige PDF met tekst en afbeeldingen", async () => {
    const pdf = await TradePdf.create("Test");
    pdf.title("Trading-journal: oktober 2026");
    pdf.day("2026-10-14 (woensdag)", "+$75,50");
    await pdf.trade(1, "+$120,50", true, "Breakout met é en 🚀\n".repeat(40), [
      { bytes: PNG, kind: "png", caption: "2026-10-14 trade 1 afbeelding 1" },
      { bytes: PNG, kind: "png", caption: "2026-10-14 trade 1 afbeelding 2" },
    ]);
    await pdf.trade(2, "-$45,00", false, null, []);
    const bytes = await pdf.finish();
    expect(Buffer.from(bytes.slice(0, 5)).toString()).toBe("%PDF-");
    const loaded = await PDFDocument.load(bytes);
    expect(loaded.getPageCount()).toBeGreaterThanOrEqual(1);
  });
});

describe("export: uitkomst per trade", () => {
  it("zet TP, SL of BE achter elke trade", () => {
    const md = toMarkdown(
      [
        trade("2026-10-05", 12050, "win"),
        trade("2026-10-05", -100000, "stop", 0, "11:00"),
        trade("2026-10-05", -15000, "lelijke be", 0, "12:00", true),
      ],
      { kind: "month", ym: "2026-10" },
    );
    expect(md).toContain("(TP)");
    expect(md).toContain("-$1.000,00 (SL)");
    expect(md).toContain("-$150,00 (BE)");
    expect(md).toContain("BE = breakeven");
  });
});
