import "server-only";
import { todayISO } from "@/lib/dates";
import { loadBtcPriceEur } from "@/lib/finance/btc-price";
import { loadBtcWallet } from "@/lib/btcwallet/client";
import { SATS_PER_BTC } from "@/lib/finance/logic";
import type { CryptoChange } from "@/lib/finance/auto";
import { reportPdf, type ReceiptFile } from "./pdf";
import { buildReport, type BtcData } from "./report";
import type { Debt, Line, Receipt } from "./logic";
import { reportXlsx } from "./xlsx";

const MAX_PHOTOS_BYTES = 3_500_000;

/** Bitcoin in en uit: je wallet als die gekoppeld is, anders je aanpassingen in Financiën. */
export async function loadBtcData(changes: CryptoChange[], asOwner = false): Promise<BtcData> {
  const [wallet, price] = await Promise.all([loadBtcWallet({ asOwner }), loadBtcPriceEur()]);
  const value = (sats: number, at: number | null) => ((at ?? price) === null ? null : Math.round((sats / SATS_PER_BTC) * ((at ?? price) as number) * 100));
  if (wallet.state === "ok") {
    return {
      nowSats: wallet.data.sats,
      flows: wallet.data.txs.map((t) => ({
        date: todayISO(t.time === null ? new Date() : new Date(t.time * 1000)),
        deltaSats: t.deltaSats,
        eurCents: value(t.deltaSats, t.priceEur),
      })),
    };
  }
  return {
    nowSats: null,
    flows: changes
      .filter((c) => !c.is_start && c.delta_sats !== 0)
      .map((c) => ({ date: todayISO(new Date(c.changed_at)), deltaSats: Number(c.delta_sats), eurCents: value(Number(c.delta_sats), c.price_eur) })),
  };
}

/** Maakt de pdf of het Excel-bestand. `download` haalt een bonfoto op. */
export async function quarterFile(
  quarter: string,
  format: "pdf" | "xlsx",
  data: { lines: Line[]; receipts: Receipt[]; debts: Debt[]; changes: CryptoChange[] },
  download: (path: string) => Promise<Uint8Array | null>,
  asOwner = false,
): Promise<Response | null> {
  const report = buildReport(quarter, { ...data, btc: await loadBtcData(data.changes, asOwner), today: todayISO() });
  if (!report) return null;
  let body: Uint8Array;
  if (format === "xlsx") body = reportXlsx(report);
  else {
    const files: ReceiptFile[] = [];
    let size = 0;
    let skipped = 0;
    const photos = data.receipts.filter((r) => r.image_path && r.status === "booked" && r.receipt_date >= report.from && r.receipt_date <= report.to);
    for (const r of [...photos].sort((a, b) => a.receipt_date.localeCompare(b.receipt_date))) {
      const path = r.image_path as string;
      const kind = path.endsWith(".pdf") ? "pdf" : path.endsWith(".png") ? "png" : /\.jpe?g$/.test(path) ? "jpg" : null;
      const bytes = kind ? await download(path) : null;
      // Vercel stuurt hooguit 4,5 MB terug: wat er niet in past, blijft in het dashboard staan.
      if (!kind || !bytes || size + bytes.length > MAX_PHOTOS_BYTES) {
        skipped++;
        continue;
      }
      size += bytes.length;
      files.push({ bytes, kind, caption: `${r.receipt_date} · ${r.merchant} · € ${(r.total_cents / 100).toFixed(2).replace(".", ",")}` });
    }
    if (skipped) report.sections.at(-1)!.note = `${skipped} bonfoto('s) pasten niet in dit bestand; ze staan in het dashboard.`;
    body = await reportPdf(report, files);
  }
  return new Response(Buffer.from(body), {
    headers: {
      "Content-Type": format === "pdf" ? "application/pdf" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="dalfon-${quarter}.${format}"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
