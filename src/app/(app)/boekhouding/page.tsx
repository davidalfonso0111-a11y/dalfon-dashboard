import type { Metadata } from "next";
import Link from "next/link";
import { requireFeature } from "@/lib/auth";
import { formatDayMonth, todayISO } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { CATEGORY_LABEL, countsInResult, formatSignedEuro, monthLabel, totalsOf, type Category } from "@/lib/ledger/logic";
import { formatEuro } from "@/lib/finance/logic";
import { PageHeader, cx } from "@/components/ui";
import { PeriodFilter } from "@/components/period-filter";
import { PERIOD_PHRASE, inRange, parsePeriod, periodRange } from "@/lib/period";
import { LoadError } from "@/components/load-error";
import { Books, CheckList } from "@/components/boekhouding/books";
import { AutoLedger } from "@/components/finance/auto-ledger";
import { loadBooks } from "@/lib/boekhouding/data";
import { badgeOf, lastMonths, openDebts, receivedByMonth } from "@/lib/boekhouding/logic";
import { parseQuarter, previousQuarter, quarterOf } from "@/lib/boekhouding/report";
import { loadCryptoChanges } from "@/lib/finance/crypto-data";
import { loadBtcPriceEur } from "@/lib/finance/btc-price";
import { loadBtcWallet } from "@/lib/btcwallet/client";
import { buildAuto } from "@/lib/finance/auto-data";
import { connectIng } from "./actions";

export const metadata: Metadata = { title: "Boekhouding" };

const card = "card rounded-2xl border border-line bg-panel p-4";
const URGENCY = { hoog: "bg-bad/15 text-bad-text", normaal: "bg-warn/15 text-warn", laag: "bg-raised text-muted" } as const;

export default async function LedgerPage({ searchParams }: { searchParams: Promise<{ periode?: string; ing?: string }> }) {
  const user = await requireFeature("accounting");
  const params = await searchParams;
  const period = parsePeriod(params.periode);
  const [books, crypto, btcPrice, wallet] = await Promise.all([loadBooks(), loadCryptoChanges(), loadBtcPriceEur(), loadBtcWallet()]);

  const header = (
    <PageHeader eyebrow="Verdienen" title="Boekhouding">
      Wat er binnenkwam en buitenging, met je bonnetjes. De Boekhouding telt niet mee in je vermogen.
    </PageHeader>
  );
  if (!books.ok) {
    return (
      <>
        {header}
        <LoadError what="Je boekhouding" />
      </>
    );
  }
  const { lines, receipts, debts, extended, ing, notes } = books.data;

  const today = todayISO();
  const range = periodRange(period, today);
  const shown = lines.filter((l) => inRange(l.date, range));
  const total = totalsOf(shown.map((l) => ({ amount_cents: l.cents, category: l.category })));
  const costs = shown.filter((l) => l.cents < 0 && countsInResult(l.category));
  const withReceipt = costs.filter((l) => badgeOf(l) === "bon").length;

  const byCategory = new Map<Category, number>();
  for (const l of costs) byCategory.set(l.category, (byCategory.get(l.category) ?? 0) - l.cents);
  const categories = [...byCategory].sort((a, b) => b[1] - a[1]);
  const top = Math.max(1, ...categories.map(([, v]) => v));

  const months = lastMonths(today.slice(0, 7), 3);
  const received = receivedByMonth(lines, months);
  const owed = openDebts(debts, today);
  const check = receipts.filter((r) => r.status === "check");

  const urls: Record<string, string> = {};
  const withImage = receipts.filter((r) => r.image_path).slice(0, 200);
  if (withImage.length) {
    const supabase = await createClient();
    const { data } = await supabase.storage.from("receipts").createSignedUrls(withImage.map((r) => r.image_path as string), 3600);
    withImage.forEach((r, i) => {
      const url = data?.[i]?.signedUrl;
      if (url) urls[r.id] = url;
    });
  }

  // Het lopende kwartaal en het vorige (afgesloten).
  const quarters = [quarterOf(today), previousQuarter(quarterOf(today))];
  const crypt = buildAuto({ state: "off", detail: "" }, crypto, btcPrice, wallet);
  const money = (cents: number) => (cents ? formatEuro(cents).replace("€", "").trim() : "–");

  return (
    <>
      {header}
      {params.ing ? (
        <p role="status" className="mb-4 rounded-lg border border-line bg-raised px-3 py-2 text-sm">
          {params.ing === "gekoppeld" ? "ING is gekoppeld." : "ING koppelen is niet gelukt. Probeer het opnieuw."}
        </p>
      ) : null}
      {!extended ? (
        <p role="status" className="mb-4 rounded-lg border border-warn/40 bg-warn/10 px-3 py-2 text-sm">
          Bonnetjes, klanten en ING werken na het uitvoeren van het SQL-bestand in Supabase.
        </p>
      ) : null}
      {notes.map((n) => (
        <p key={n} role="status" className="mb-2 text-sm text-muted">
          {n}
        </p>
      ))}
      <PeriodFilter path="/boekhouding" active={period} />

      <Books
        lines={shown}
        today={today}
        extended={extended}
        urls={urls}
        top={
          <>
            <section aria-label="Totalen" className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
              {[
                ["Uitgaven", formatSignedEuro(total.expenses), ""],
                ["Inkomsten", formatSignedEuro(total.income), "text-ok"],
                [`Netto ${PERIOD_PHRASE[period]}`, formatSignedEuro(total.net), total.net < 0 ? "text-bad-text" : ""],
                ["Uitgaven met bon", `${withReceipt} van ${costs.length}`, ""],
              ].map(([label, value, tone]) => (
                <div key={label} className={cx(card, "min-w-0")}>
                  <p className="text-sm text-muted">{label}</p>
                  <p className={cx("mt-1 truncate text-lg font-semibold tabular-nums sm:text-2xl", tone)}>{value}</p>
                </div>
              ))}
            </section>

            <CheckList receipts={check} urls={urls} />

            <section aria-labelledby="maand-titel" className={cx(card, "mb-6")}>
              <h2 id="maand-titel" className="text-lg font-semibold">
                Ontvangen per maand
              </h2>
              <p className="mb-2 text-sm text-muted">Alleen wat echt binnenkwam, in euro.</p>
              {received.rows.length === 0 ? (
                <p className="py-3 text-sm text-muted">Nog niets ontvangen in de laatste drie maanden.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-[13px] tabular-nums sm:text-sm">
                    <thead>
                      <tr className="text-muted">
                        <th scope="col" className="py-2 text-left font-medium">Van</th>
                        {months.map((m) => (
                          <th key={m} scope="col" className="px-1 py-2 text-right font-medium capitalize">
                            {monthLabel(m).slice(0, 3)}
                          </th>
                        ))}
                        <th scope="col" className="py-2 text-right font-semibold text-text">3 mnd</th>
                      </tr>
                    </thead>
                    <tbody>
                      {received.rows.map((r, i) => (
                        <tr key={`${r.label}-${i}`} className="border-t border-line">
                          <th scope="row" className={cx("py-2 text-left", r.sub ? "pl-4 font-normal text-muted" : "font-semibold")}>
                            {r.label}
                          </th>
                          {r.values.map((v, k) => (
                            <td key={months[k]} className="whitespace-nowrap px-1 py-2 text-right">{money(v)}</td>
                          ))}
                          <td className="whitespace-nowrap py-2 text-right font-semibold">{money(r.total)}</td>
                        </tr>
                      ))}
                      <tr className="border-t border-line-strong font-semibold text-ok">
                        <th scope="row" className="py-2 text-left">Totaal</th>
                        {received.totals.map((v, k) => (
                          <td key={months[k]} className="whitespace-nowrap px-1 py-2 text-right">{money(v)}</td>
                        ))}
                        <td className="whitespace-nowrap py-2 text-right">{money(received.totals.reduce((a, b) => a + b, 0))}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {owed.length ? (
              <section aria-labelledby="schuld-titel" className={cx(card, "mb-6")}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 id="schuld-titel" className="text-lg font-semibold">Schulden</h2>
                  <p className="text-lg font-semibold tabular-nums">{formatEuro(owed.reduce((s, d) => s + d.restCents, 0))}</p>
                </div>
                <p className="mb-3 text-sm text-muted">Dringendste eerst. Aanpassen doe je via Eunice.</p>
                <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {owed.map((d) => (
                    <li key={d.name} className="rounded-xl bg-raised p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="min-w-0 break-words font-medium">{d.name}</span>
                        <span className={cx("pill", URGENCY[d.label])}>{d.label}</span>
                      </div>
                      <p className="mt-1">Nog {formatEuro(d.restCents)}</p>
                      <p className="text-[13px] text-muted">
                        {d.due === null || d.days === null
                          ? "Geen deadline"
                          : d.days < 0
                            ? `Te laat: ${formatDayMonth(d.due)}`
                            : `Vóór ${formatDayMonth(d.due)}, nog ${d.days} ${d.days === 1 ? "dag" : "dagen"}`}
                      </p>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </>
        }
        side={
          <>
            <section className={card}>
              <h2 className="mb-3 text-lg font-semibold">Waar je geld naartoe gaat</h2>
              {categories.length === 0 ? (
                <p className="text-sm text-muted">Geen uitgaven {PERIOD_PHRASE[period]}.</p>
              ) : (
                <ul className="space-y-3">
                  {categories.map(([c, v]) => (
                    <li key={c}>
                      <div className="flex justify-between gap-3">
                        <span>{CATEGORY_LABEL[c]}</span>
                        <span className="font-semibold tabular-nums">{formatEuro(v)}</span>
                      </div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-raised" aria-hidden="true">
                        <div className="h-full rounded-full bg-accent" style={{ width: `${Math.round((v / top) * 100)}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {user.isAdmin && extended ? (
              <section className={card}>
                <h2 className="mb-2 text-lg font-semibold">Je banken</h2>
                <p className="text-sm text-muted">Alleen lezen: het dashboard kan niets betalen.</p>
                <p className="mt-2 text-sm">Wise: {books.data.wise === "ok" ? "gekoppeld" : "niet beschikbaar"}</p>
                {ing.state === "ok" ? (
                  <p className="text-sm">
                    ING: gekoppeld ({ing.data.accounts.join(", ")}). Opnieuw bevestigen vóór {formatDayMonth(ing.data.validUntil.slice(0, 10))}{" "}
                    {ing.data.validUntil.slice(0, 4)}.
                  </p>
                ) : (
                  <p className="text-sm">
                    ING: {ing.state === "off" ? "sleutel niet ingesteld" : ing.state === "error" ? "laden lukte niet" : ing.expired ? "toestemming verlopen" : "nog niet gekoppeld"}
                  </p>
                )}
                {ing.state !== "off" ? (
                  <form action={connectIng} className="mt-3">
                    <button type="submit" className="press h-11 w-full rounded-lg border border-line-strong text-sm font-medium hover:bg-raised">
                      {ing.state === "ok" ? "ING opnieuw bevestigen" : "Koppel ING"}
                    </button>
                  </form>
                ) : null}
              </section>
            ) : null}

            <section className={card}>
              <h2 className="mb-2 text-lg font-semibold">Kwartaalbestand</h2>
              <p className="mb-3 text-sm text-muted">Inkomsten, uitgaven, eigen geld, bitcoin, schulden en je bonnen.</p>
              <ul className="space-y-2">
                {quarters.map((q) => (
                  <li key={q} className="flex items-center justify-between gap-2">
                    <span>
                      Q{parseQuarter(q)?.q} {parseQuarter(q)?.year}
                    </span>
                    <span className="flex gap-2">
                      {(["pdf", "xlsx"] as const).map((kind) => (
                        <Link key={kind} prefetch={false} href={`/boekhouding/kwartaal?q=${q}&soort=${kind}`} className="press inline-flex h-10 items-center rounded-lg border border-line-strong px-3 text-sm hover:bg-raised">
                          {kind === "pdf" ? "Pdf" : "Excel"}
                        </Link>
                      ))}
                    </span>
                  </li>
                ))}
              </ul>
            </section>

            <section className={card}>
              <h2 className="mb-2 text-lg font-semibold">Alles ook via Eunice</h2>
              <p className="text-sm text-muted">Typ of spreek in Telegram, bijvoorbeeld:</p>
              <ul className="mt-2 space-y-1.5 text-sm">
                <li>“Belles heeft me 850 euro betaald voor de website.”</li>
                <li>“Hoeveel kwam er deze maand binnen uit trading?”</li>
                <li>“Van welke uitgaven ontbreekt de bon?”</li>
              </ul>
            </section>
          </>
        }
      />

      {crypt.items.length ? (
        <section aria-labelledby="btc-titel" className="mt-8">
          <h2 id="btc-titel" className="mb-3 text-lg font-semibold">Bitcoin in en uit</h2>
          <AutoLedger items={crypt.items.filter((a) => inRange(a.date, range))} notes={[]} />
        </section>
      ) : null}
    </>
  );
}
