"use client";

import { useState } from "react";
import { cx } from "@/components/ui";
import { formatLongDate } from "@/lib/dates";
import {
  groupByDay,
  imageName,
  introText,
  needsNewPart,
  pdfFileName,
  periodFileBase,
  toMarkdown,
  usdText,
  type ExportPeriod,
} from "@/lib/trading/export";
import { OUTCOME_LABEL, monthLabel, outcomeOf, type Trade } from "@/lib/trading/logic";
import { shrink } from "./shrink-image";

/** Haalt iets op van je eigen app (alleen onder /trading/, alleen lezen). */
async function readOwn(path: string): Promise<Response> {
  if (!path.startsWith("/trading/")) throw new Error("Alleen eigen adressen");
  return fetch(path, { method: "GET", credentials: "same-origin" });
}

function download(name: string, data: BlobPart, type: string) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

type LoadedImage = { bytes: Uint8Array; kind: "jpg" | "png"; caption: string };

/** Haalt één afbeelding op; zet alles wat geen JPG/PNG is om naar JPG. */
async function loadImage(id: string, caption: string): Promise<LoadedImage | null> {
  const response = await readOwn(`/trading/image/${id}`);
  if (!response.ok) return null;
  const type = response.headers.get("content-type") ?? "";
  const blob = await response.blob();
  if (type === "image/jpeg" || type === "image/png") {
    return {
      bytes: new Uint8Array(await blob.arrayBuffer()),
      kind: type === "image/png" ? "png" : "jpg",
      caption,
    };
  }
  const converted = await shrink(new File([blob], "afbeelding", { type }));
  return { bytes: new Uint8Array(await converted.arrayBuffer()), kind: "jpg", caption };
}

export function ExportPanel({ ym }: { ym: string }) {
  const [scope, setScope] = useState<"month" | "all">("month");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    setBusy(true);
    setError(null);
    setStatus("Trades ophalen…");
    try {
      const period: ExportPeriod = scope === "all" ? { kind: "all" } : { kind: "month", ym };
      const response = await readOwn(`/trading/export?m=${scope === "all" ? "all" : ym}`);
      if (!response.ok) throw new Error("Laden mislukt");
      const trades = ((await response.json()) as { trades: Trade[] }).trades;
      if (trades.length === 0) {
        setStatus(null);
        setError("Er zijn geen trades in deze periode.");
        return;
      }

      const base = periodFileBase(period);
      download(`${base}.md`, toMarkdown(trades, period), "text/markdown;charset=utf-8");

      const withImages = trades.some((t) => t.images.length > 0);
      if (!withImages) {
        setStatus("Klaar: de tekst is gedownload. Er zijn geen afbeeldingen in deze periode.");
        return;
      }

      // De delen worden gebouwd terwijl de afbeeldingen binnenkomen; de bestandsnamen volgen achteraf.
      const { TradePdf } = await import("@/lib/trading/pdf");
      const parts: Uint8Array[] = [];
      let pdf = await TradePdf.create(`Trading-journal: ${base}`);
      let usage = { images: 0, bytes: 0 };
      pdf.title(`Trading-journal: ${period.kind === "all" ? "alle trades" : monthLabel(period.ym)}`);
      pdf.text(introText(period), { size: 10, gapAfter: 4 });

      const total = trades.reduce((n, t) => n + t.images.length, 0);
      let done = 0;

      for (const day of groupByDay(trades)) {
        let dayHeaderDone = false;
        for (let i = 0; i < day.trades.length; i++) {
          const trade = day.trades[i];
          const loaded: LoadedImage[] = [];
          for (let k = 0; k < trade.images.length; k++) {
            setStatus(`Afbeelding ${done + 1} van ${total} ophalen…`);
            const image = await loadImage(trade.images[k].id, imageName(day.date, i + 1, k + 1));
            if (image) loaded.push(image);
            done++;
          }
          const add = { images: loaded.length, bytes: loaded.reduce((s, x) => s + x.bytes.length, 0) };
          if (needsNewPart(usage, add)) {
            parts.push(await pdf.finish());
            pdf = await TradePdf.create(`Trading-journal: ${base} (vervolg)`);
            pdf.title(`Trading-journal: ${period.kind === "all" ? "alle trades" : monthLabel(period.ym)} (vervolg)`);
            usage = { images: 0, bytes: 0 };
            dayHeaderDone = false;
          }
          if (!dayHeaderDone) {
            pdf.day(`${day.date} (${formatLongDate(day.date).split(" ")[0]})`, usdText(day.total));
            dayHeaderDone = true;
          }
          await pdf.trade(
            i + 1,
            `${usdText(trade.pnl_cents)} (${OUTCOME_LABEL[outcomeOf(trade.pnl_cents, trade.breakeven)]})`,
            trade.pnl_cents === 0 ? null : trade.pnl_cents > 0,
            trade.note,
            loaded,
          );
          usage = { images: usage.images + add.images, bytes: usage.bytes + add.bytes };
        }
      }
      parts.push(await pdf.finish());

      for (let i = 0; i < parts.length; i++) {
        setStatus(`PDF ${i + 1} van ${parts.length} downloaden…`);
        download(pdfFileName(period, i + 1, parts.length), parts[i] as BlobPart, "application/pdf");
        if (i < parts.length - 1) await new Promise((r) => setTimeout(r, 600));
      }
      setStatus(
        `Klaar: ${base}.md en ${parts.length === 1 ? "1 PDF" : `${parts.length} PDF's`} staan in je downloads.`,
      );
    } catch {
      setStatus(null);
      setError("De export is mislukt. Probeer het opnieuw, of kies een kleinere periode.");
    } finally {
      setBusy(false);
    }
  }

  const option =
    "h-10 rounded-lg border px-3 text-sm disabled:opacity-60";

  return (
    <details className="mt-10 card rounded-2xl border border-line bg-panel px-4 py-3">
      <summary className="cursor-pointer text-[15px] font-medium">Exporteren voor een andere chat</summary>
      <div className="mt-3 space-y-3">
        <p className="text-sm text-muted">
          Je krijgt een <strong className="font-medium text-text">PDF</strong> met per dag de trades,
          je beschrijving en je afbeeldingen, plus een <strong className="font-medium text-text">tekstbestand (.md)</strong>{" "}
          met alle tekst. Sleep ze samen in een nieuwe chat.
        </p>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Periode">
          <button
            type="button"
            onClick={() => setScope("month")}
            disabled={busy}
            aria-pressed={scope === "month"}
            className={cx(
              option,
              scope === "month"
                ? "border-accent bg-raised font-semibold text-text"
                : "border-line text-muted hover:border-line-strong hover:text-text",
            )}
          >
            Deze maand ({monthLabel(ym)})
          </button>
          <button
            type="button"
            onClick={() => setScope("all")}
            disabled={busy}
            aria-pressed={scope === "all"}
            className={cx(
              option,
              scope === "all"
                ? "border-accent bg-raised font-semibold text-text"
                : "border-line text-muted hover:border-line-strong hover:text-text",
            )}
          >
            Alles
          </button>
        </div>
        <button
          type="button"
          onClick={run}
          disabled={busy}
          className="inline-flex h-10 items-center rounded-lg bg-accent px-3.5 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-60"
        >
          {busy ? "Bezig…" : "Exporteren"}
        </button>
        {status ? (
          <p role="status" className="text-sm text-muted">
            {status}
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="text-sm text-bad">
            {error}
          </p>
        ) : null}
        <p className="text-xs text-faint">
          Bij &ldquo;Alles&rdquo; maakt de app automatisch meerdere PDF&rsquo;s als het te veel wordt voor één chat. Je browser
          vraagt mogelijk of meerdere downloads mogen. Let op: je trades en screenshots komen in een andere chat terecht.
        </p>
      </div>
    </details>
  );
}
