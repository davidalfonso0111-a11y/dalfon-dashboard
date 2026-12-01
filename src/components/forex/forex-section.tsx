import { formatTime, todayISO } from "@/lib/dates";
import { loadForexEvents } from "@/lib/forex/client";
import { todaysEvents, type FfEvent, type FfImpact } from "@/lib/forex/rules";
import { cx } from "@/components/ui";

/** Huidig tijdstip (buiten de component gehouden zodat het renderen zuiver blijft). */
function currentTime(): number {
  return Date.now();
}

const LABEL: Record<FfImpact, string> = {
  high: "Hoog (rood)",
  medium: "Midden (oranje)",
  low: "Laag (geel)",
  holiday: "Bank holiday",
};

const DOT: Record<FfImpact, string> = {
  high: "bg-bad",
  medium: "bg-orange",
  low: "bg-warn",
  holiday: "bg-accent",
};

function EventRow({ event, now }: { event: FfEvent; now: number }) {
  const holiday = event.impact === "holiday";
  const past = !holiday && new Date(event.at).getTime() < now;
  return (
    <li className={cx("flex items-start gap-3 px-2 py-2.5", past && "opacity-50")}>
      <span
        aria-hidden="true"
        className={cx("mt-[7px] h-2.5 w-2.5 shrink-0 rounded-full", DOT[event.impact])}
      />
      <span className="w-12 shrink-0 text-[15px] tabular-nums text-muted">
        {holiday ? "—" : formatTime(event.at)}
      </span>
      <span className="min-w-0 flex-1 break-words text-[15px]">{event.title}</span>
      <span className="shrink-0 text-xs text-muted">{LABEL[event.impact]}</span>
    </li>
  );
}

/** Economisch nieuws van vandaag voor USD (rood, geel, bank holiday), in Belgische tijd. */
export async function ForexSection({ impacts }: { impacts: readonly FfImpact[] }) {
  const today = todayISO();
  const result = await loadForexEvents(today);
  const events = result.ok ? todaysEvents(result.data, today, impacts) : null;
  const now = currentTime();

  return (
    <section aria-labelledby="nieuws-titel">
      <div className="mb-3 flex items-baseline justify-between gap-4">
        <h2 id="nieuws-titel" className="text-lg font-semibold">
          Nieuws vandaag (USD)
          {events && events.length > 0 ? (
            <span className="ml-2 text-base font-normal text-faint">{events.length}</span>
          ) : null}
        </h2>
      </div>
      {events === null ? (
        <p
          role="alert"
          className="rounded-xl border border-bad/40 bg-bad/10 px-4 py-4 text-[15px] text-muted"
        >
          De economische kalender kon niet geladen worden. Probeer het later opnieuw.
        </p>
      ) : events.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line px-4 py-5 text-center text-muted">
          Geen USD-nieuws vandaag.
        </p>
      ) : (
        <ul>
          {events.map((e, i) => (
            <EventRow key={`${e.at}-${e.title}-${i}`} event={e} now={now} />
          ))}
        </ul>
      )}
      <p className="mt-2 px-2 text-xs text-faint">
        Rood = hoge impact, oranje = midden, geel = laag. Tijden in Belgische tijd. Bron: ForexFactory-weekkalender. Folders kiezen kan bij Instellingen.
      </p>
    </section>
  );
}

export function ForexSkeleton() {
  return (
    <div aria-hidden="true">
      <div className="mb-3 h-6 w-48 animate-pulse rounded bg-raised" />
      <div className="h-24 animate-pulse rounded-xl bg-panel" />
    </div>
  );
}
