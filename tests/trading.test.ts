import { describe, expect, it } from "vitest";
import {
  centsToInput,
  formatUsd,
  isoWeek,
  lastDayOfMonth,
  monthGrid,
  flipSign,
  monthStats,
  outcomeOf,
  outcomeSummary,
  outcomesByDay,
  parseMonth,
  pnlTone,
  shiftMonth,
  storedBreakeven,
  totalsByDay,
  weekRows,
  type Trade,
} from "../src/lib/trading/logic";
import { createTradeSchema, parsePnlToCents, tradeOutcomeChoice, tradeOutcomeSchema } from "../src/lib/trading/schema";
import {
  detectImage,
  imagePath,
  isOwnPath,
  MAX_IMAGES_PER_TRADE,
  mimeForPath,
  remainingSlots,
} from "../src/lib/trading/image";

function trade(date: string, pnl: number, id = `${date}-${pnl}`): Trade {
  return { id, trade_date: date, pnl_cents: pnl, breakeven: false, note: null, images: [], created_at: `${date}T10:00:00Z` };
}

describe("maanden", () => {
  it("leest een geldige maand of valt terug op vandaag", () => {
    expect(parseMonth("2026-03", "2026-10-12")).toBe("2026-03");
    expect(parseMonth("2026-13", "2026-10-12")).toBe("2026-10");
    expect(parseMonth("onzin", "2026-10-12")).toBe("2026-10");
    expect(parseMonth(undefined, "2026-10-12")).toBe("2026-10");
    expect(parseMonth("1999-01", "2026-10-12")).toBe("2026-10");
  });

  it("schuift een maand op over het jaareinde", () => {
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
    expect(shiftMonth("2026-10", 0)).toBe("2026-10");
  });

  it("kent de laatste dag, ook in een schrikkeljaar", () => {
    expect(lastDayOfMonth("2026-02")).toBe("2026-02-28");
    expect(lastDayOfMonth("2028-02")).toBe("2028-02-29");
    expect(lastDayOfMonth("2026-10")).toBe("2026-10-31");
  });
});

describe("kalenderraster", () => {
  it("begint op maandag en bedekt de hele maand", () => {
    const grid = monthGrid("2026-10"); // 1 okt 2026 is een donderdag
    expect(grid[0][0]).toEqual({ date: "2026-09-28", inMonth: false });
    expect(grid[0][3]).toEqual({ date: "2026-10-01", inMonth: true });
    expect(grid).toHaveLength(5);
    expect(grid.every((w) => w.length === 7)).toBe(true);
    const inMonth = grid.flat().filter((d) => d.inMonth);
    expect(inMonth).toHaveLength(31);
    expect(inMonth[30].date).toBe("2026-10-31");
  });

  it("februari die precies op maandag begint heeft vier weken", () => {
    const grid = monthGrid("2027-02"); // 1 feb 2027 is een maandag
    expect(grid).toHaveLength(4);
    expect(grid[0][0]).toEqual({ date: "2027-02-01", inMonth: true });
  });

  it("een maand kan zes weken beslaan", () => {
    expect(monthGrid("2026-08")).toHaveLength(6); // 1 aug 2026 is een zaterdag
  });
});

describe("weeknummers", () => {
  it("volgt ISO 8601", () => {
    expect(isoWeek("2026-01-01")).toBe(1);
    expect(isoWeek("2025-12-29")).toBe(1);
    expect(isoWeek("2026-12-31")).toBe(53);
    expect(isoWeek("2026-10-12")).toBe(42);
    expect(isoWeek("2027-01-03")).toBe(53);
  });
});

describe("totalen", () => {
  const trades = [
    trade("2026-10-01", 10000),
    trade("2026-10-01", -2500),
    trade("2026-10-02", -4000),
    trade("2026-10-06", 5050),
    trade("2026-10-30", 0),
  ];

  it("telt meerdere trades per dag samen", () => {
    const totals = totalsByDay(trades);
    expect(totals.get("2026-10-01")).toEqual({ sum: 7500, count: 2 });
    expect(totals.get("2026-10-02")).toEqual({ sum: -4000, count: 1 });
  });

  it("geeft maandstatistieken", () => {
    const stats = monthStats(totalsByDay(trades), "2026-10");
    expect(stats).toEqual({ sum: 8550, count: 5, greenDays: 2, redDays: 1 });
  });

  it("negeert dagen buiten de maand", () => {
    const stats = monthStats(totalsByDay([trade("2026-09-30", 99999), ...trades]), "2026-10");
    expect(stats.sum).toBe(8550);
  });

  it("geeft weektotalen voor alleen de dagen binnen de maand", () => {
    const grid = monthGrid("2026-10");
    const rows = weekRows(grid, totalsByDay([trade("2026-09-30", 99999), ...trades]));
    expect(rows).toHaveLength(5);
    expect(rows[0]).toMatchObject({ week: 40, from: "2026-10-01", to: "2026-10-04", sum: 3500, count: 3 });
    expect(rows[1]).toMatchObject({ week: 41, sum: 5050, count: 1 });
    expect(rows[4]).toMatchObject({ week: 44, from: "2026-10-26", to: "2026-10-31", count: 1, sum: 0 });
  });
});

describe("bedragen", () => {
  it("toont USD in Belgische notatie", () => {
    expect(formatUsd(12050)).toBe("+$120,50");
    expect(formatUsd(-4500)).toBe("−$45,00");
    expect(formatUsd(0)).toBe("$0,00");
    expect(formatUsd(12050, true)).toBe("+$121");
    expect(formatUsd(-4549, true)).toBe("−$45");
  });

  it("kent winst, verlies en nul", () => {
    expect(pnlTone(1)).toBe("win");
    expect(pnlTone(-1)).toBe("loss");
    expect(pnlTone(0)).toBe("flat");
  });

  it("zet cent om naar invoertekst", () => {
    expect(centsToInput(12050)).toBe("120,50");
    expect(centsToInput(-4500)).toBe("-45,00");
  });
});

describe("invoer van het resultaat", () => {
  it("leest komma, punt, plus, min en dollarteken", () => {
    expect(parsePnlToCents("120,50")).toBe(12050);
    expect(parsePnlToCents("+120.5")).toBe(12050);
    expect(parsePnlToCents("-45")).toBe(-4500);
    expect(parsePnlToCents("−45")).toBe(-4500);
    expect(parsePnlToCents("$ 12")).toBe(1200);
    expect(parsePnlToCents("0")).toBe(0);
    expect(Object.is(parsePnlToCents("-0"), -0)).toBe(false);
  });

  it("weigert onzin", () => {
    for (const bad of ["", "abc", "1,234", "1.234,50", "12e3", "--5", "99999999", "1 2 3 4 5 6 7 8", "5,"]) {
      expect(parsePnlToCents(bad), bad).toBe("invalid");
    }
  });

  it("valideert een hele trade", () => {
    const ok = createTradeSchema.safeParse({ date: "2026-10-12", pnl: "-45,5", note: "  FOMC  " });
    expect(ok.success).toBe(true);
    if (ok.success) {
      expect(ok.data.pnl).toBe(-4550);
      expect(ok.data.note).toBe("FOMC");
    }
    expect(createTradeSchema.safeParse({ date: "2026-02-31", pnl: "1", note: "" }).success).toBe(false);
    expect(createTradeSchema.safeParse({ date: "2026-10-12", pnl: "x", note: "" }).success).toBe(false);
    expect(createTradeSchema.safeParse({ date: "2026-10-12", pnl: "1", note: "x".repeat(5001) }).success).toBe(false);
    const empty = createTradeSchema.safeParse({ date: "2026-10-12", pnl: "1", note: "   " });
    expect(empty.success && empty.data.note).toBeNull();
  });
});

describe("notitie-lengte", () => {
  it("laat tot 5000 tekens toe en weigert meer", () => {
    const ok = createTradeSchema.safeParse({ date: "2026-10-01", pnl: "10", note: "x".repeat(5000) });
    const tooLong = createTradeSchema.safeParse({ date: "2026-10-01", pnl: "10", note: "x".repeat(5001) });
    expect(ok.success).toBe(true);
    expect(tooLong.success).toBe(false);
  });
});

describe("afbeeldingen", () => {
  const jpeg = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 0]);
  const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]);
  const webp = Uint8Array.from([...Buffer.from("RIFF"), 0, 0, 0, 0, ...Buffer.from("WEBP")]);

  it("herkent het type aan de inhoud", () => {
    expect(detectImage(jpeg)?.mime).toBe("image/jpeg");
    expect(detectImage(png)?.ext).toBe("png");
    expect(detectImage(webp)?.mime).toBe("image/webp");
  });

  it("weigert alles wat geen afbeelding is, ook met een nette naam", () => {
    expect(detectImage(Uint8Array.from(Buffer.from("<svg onload=alert(1)>")))).toBeNull();
    expect(detectImage(Uint8Array.from(Buffer.from("GIF89a...")))).toBeNull();
    expect(detectImage(Uint8Array.from(Buffer.from("%PDF-1.7")))).toBeNull();
    expect(detectImage(new Uint8Array())).toBeNull();
  });

  it("bewaart altijd onder de eigen map", () => {
    const u = "11111111-1111-4111-8111-111111111111";
    const path = imagePath(u, "t1", "abc", "jpg");
    expect(path).toBe(`${u}/t1/abc.jpg`);
    expect(isOwnPath(path, u)).toBe(true);
    expect(isOwnPath(path, "22222222-2222-4222-8222-222222222222")).toBe(false);
    expect(isOwnPath(`${u}/../x.jpg`, u)).toBe(false);
    expect(isOwnPath("x.jpg", u)).toBe(false);
  });

  it("laat maximaal 6 afbeeldingen per trade toe", () => {
    expect(MAX_IMAGES_PER_TRADE).toBe(6);
    expect(remainingSlots(0)).toBe(6);
    expect(remainingSlots(2)).toBe(4);
    expect(remainingSlots(6)).toBe(0);
    expect(remainingSlots(9)).toBe(0);
    expect(remainingSlots(-1)).toBe(6);
  });

  it("kent het type op basis van de extensie", () => {
    expect(mimeForPath("a/b/c.jpg")).toBe("image/jpeg");
    expect(mimeForPath("a/b/c.PNG")).toBe("image/png");
    expect(mimeForPath("a/b/c.svg")).toBeNull();
    expect(mimeForPath("a/b/c")).toBeNull();
  });
});

describe("uitkomst SL / BE / TP", () => {
  it("winst is TP, verlies SL, tenzij als BE gemarkeerd, en 0 is altijd BE", () => {
    expect(outcomeOf(5000, false)).toBe("tp");
    expect(outcomeOf(10000, true)).toBe("be");
    expect(outcomeOf(-100000, false)).toBe("sl");
    expect(outcomeOf(-15000, true)).toBe("be");
    expect(outcomeOf(0, false)).toBe("be");
  });

  it("slaat BE op bij winst en verlies, nooit bij exact 0", () => {
    expect(storedBreakeven(-15000, true)).toBe(true);
    expect(storedBreakeven(-15000, false)).toBe(false);
    expect(storedBreakeven(0, true)).toBe(false);
    expect(storedBreakeven(10000, true)).toBe(true);
    expect(storedBreakeven(12000, false)).toBe(false);
  });

  it("telt de uitkomsten per dag en vat ze kort samen", () => {
    const list = [
      { ...trade("2026-10-01", 10000), breakeven: false },
      { ...trade("2026-10-01", -2500, "a"), breakeven: false },
      { ...trade("2026-10-01", -3000, "b"), breakeven: false },
      { ...trade("2026-10-01", -150, "c"), breakeven: true },
      { ...trade("2026-10-02", -4000), breakeven: true },
    ];
    const map = outcomesByDay(list);
    expect(map.get("2026-10-01")).toEqual({ tp: 1, sl: 2, be: 1 });
    expect(outcomeSummary(map.get("2026-10-01")!)).toBe("TP · 2 SL · BE");
    expect(outcomeSummary(map.get("2026-10-02")!)).toBe("BE");
  });

  it("de keuze in het formulier valt veilig terug op gewoon TP/SL", () => {
    expect(tradeOutcomeChoice.parse("be")).toBe("be");
    expect(tradeOutcomeChoice.parse("normal")).toBe("normal");
    expect(tradeOutcomeChoice.parse(null)).toBe("normal");
    expect(tradeOutcomeChoice.parse("iets")).toBe("normal");
    const id = "11111111-2222-4333-8444-555555555555";
    expect(tradeOutcomeSchema.safeParse({ id, outcome: "be" }).success).toBe(true);
    expect(tradeOutcomeSchema.safeParse({ id, outcome: "normal" }).success).toBe(true);
    expect(tradeOutcomeSchema.safeParse({ id, outcome: "tp" }).success).toBe(false);
  });
});

describe("minteken op gsm", () => {
  it("draait het teken om, ook bij een leeg veld of een plusteken", () => {
    expect(flipSign("120,50")).toBe("-120,50");
    expect(flipSign("-120,50")).toBe("120,50");
    expect(flipSign(" -45 ")).toBe("45");
    expect(flipSign("+30")).toBe("-30");
    expect(flipSign("")).toBe("-");
    expect(flipSign("-")).toBe("");
  });

  it("een omgedraaid bedrag wordt correct als verlies ingelezen", () => {
    expect(parsePnlToCents(flipSign("150"))).toBe(-15000);
    expect(parsePnlToCents(flipSign("-1000,25"))).toBe(100025);
  });
});

import { autoFlags, formatContracts, formatDuration, formatPrice } from "@/lib/trading/auto";

describe("automatische trades", () => {
  it("formatteert de duur", () => {
    expect(formatDuration(45)).toBe("45 sec");
    expect(formatDuration(312)).toBe("5 min 12 sec");
    expect(formatDuration(3900)).toBe("1 u 05 min");
    expect(formatDuration(null)).toBe("");
  });

  it("formatteert contracten en koersen", () => {
    expect(formatContracts(1)).toBe("1 contract");
    expect(formatContracts(3)).toBe("3 contracten");
    expect(formatPrice(21450.25)).toContain("21");
    expect(formatPrice(null)).toBe("");
  });

  it("toont alleen waarschuwingen voor wat niet volgens de regels was", () => {
    const base = {
      account: "A", instrument: "MNQ", direction: "long" as const, contracts: 1, entry_time: null, exit_time: null,
      duration_seconds: 10, entry_price: 1, exit_price: 2, be_threshold_usd: 75,
    };
    expect(autoFlags({ ...base, in_window: true, forced_close: false, announced: true })).toEqual([]);
    expect(autoFlags({ ...base, in_window: false, forced_close: true, announced: false })).toEqual([
      "Buiten je venster",
      "Niet vooraf gemeld",
      "Gedwongen gesloten",
    ]);
  });
});
