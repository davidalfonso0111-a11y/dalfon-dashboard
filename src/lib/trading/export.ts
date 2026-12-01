import { formatLongDate } from "@/lib/dates";
import { OUTCOME_LABEL, formatUsd, monthLabel, outcomeOf, type Trade } from "./logic";

/**
 * Export van je trading-journal voor gebruik in een andere chat: pure functies, getest zonder netwerk.
 * Resultaten staan in dollar; bedragen gebruiken een gewoon min-teken zodat elk programma ze leest.
 */

export type ExportPeriod = { kind: "month"; ym: string } | { kind: "all" };

export function periodLabel(period: ExportPeriod): string {
  return period.kind === "all" ? "alle trades" : monthLabel(period.ym);
}

/** Bestandsnaam zonder extensie: "trading-2026-10" of "trading-alles". */
export function periodFileBase(period: ExportPeriod): string {
  return period.kind === "all" ? "trading-alles" : `trading-${period.ym}`;
}

/** "+$120,50" met een gewoon min-teken ("-$45,00"). */
export function usdText(cents: number): string {
  return formatUsd(cents).replace("−", "-");
}

/** Oudste dag eerst, binnen een dag op volgorde van invoer. */
export function sortForExport(trades: Trade[]): Trade[] {
  return [...trades].sort(
    (a, b) => a.trade_date.localeCompare(b.trade_date) || a.created_at.localeCompare(b.created_at),
  );
}

export type DayGroup = { date: string; total: number; trades: Trade[] };

export function groupByDay(trades: Trade[]): DayGroup[] {
  const days: DayGroup[] = [];
  for (const trade of sortForExport(trades)) {
    let day = days[days.length - 1];
    if (!day || day.date !== trade.trade_date) {
      day = { date: trade.trade_date, total: 0, trades: [] };
      days.push(day);
    }
    day.total += trade.pnl_cents;
    day.trades.push(trade);
  }
  return days;
}

/** Naam waarmee een afbeelding in de tekst en in de PDF wordt aangeduid. */
export function imageName(date: string, tradeNumber: number, imageNumber: number): string {
  return `${date} trade ${tradeNumber} afbeelding ${imageNumber}`;
}

export function introText(period: ExportPeriod): string {
  return `Trading-journal (${periodLabel(period)}). Per trade: datum, resultaat in USD met uitkomst (TP = winst, SL = stop loss, BE = breakeven), mijn beschrijving en mijn screenshots.`;
}

/** De volledige tekst (Markdown), met exacte beschrijvingen. */
export function toMarkdown(trades: Trade[], period: ExportPeriod): string {
  const days = groupByDay(trades);
  const total = trades.reduce((sum, t) => sum + t.pnl_cents, 0);
  const lines: string[] = [];
  lines.push(`# Trading-journal: ${periodLabel(period)}`, "");
  lines.push(introText(period), "");
  lines.push(`Totaal: ${trades.length} trade${trades.length === 1 ? "" : "s"}, resultaat ${usdText(total)}.`, "");

  for (const day of days) {
    lines.push(`## ${day.date} (${formatLongDate(day.date).split(" ")[0]}), dagtotaal ${usdText(day.total)}`, "");
    day.trades.forEach((trade, index) => {
      const n = index + 1;
      lines.push(`### Trade ${n}: ${usdText(trade.pnl_cents)} (${OUTCOME_LABEL[outcomeOf(trade.pnl_cents, trade.breakeven)]})`);
      lines.push(trade.note ? trade.note : "(geen beschrijving)");
      if (trade.images.length > 0) {
        const names = trade.images.map((_, i) => `"${imageName(day.date, n, i + 1)}"`).join(", ");
        lines.push("", `Afbeeldingen (staan in de PDF): ${names}`);
      }
      lines.push("");
    });
  }
  return lines.join("\n").trimEnd() + "\n";
}

/** Hoeveel afbeeldingen mogen er maximaal in één PDF-deel, zodat het bestand klein genoeg blijft voor een chat. */
export const MAX_IMAGES_PER_PART = 60;
/** Ongeveer de grens (in bytes) waarna een nieuw PDF-deel begint. */
export const MAX_BYTES_PER_PART = 20 * 1024 * 1024;

/** Moet er een nieuw PDF-deel beginnen voordat deze trade erbij komt? */
export function needsNewPart(
  current: { images: number; bytes: number },
  adding: { images: number; bytes: number },
): boolean {
  if (current.images === 0) return false;
  return (
    current.images + adding.images > MAX_IMAGES_PER_PART ||
    current.bytes + adding.bytes > MAX_BYTES_PER_PART
  );
}

/** "trading-alles-deel-1.pdf" of "trading-2026-10.pdf" (zonder deel-nummer als er één deel is). */
export function pdfFileName(period: ExportPeriod, part: number, totalParts: number): string {
  const base = periodFileBase(period);
  return totalParts > 1 ? `${base}-deel-${part}.pdf` : `${base}.pdf`;
}
