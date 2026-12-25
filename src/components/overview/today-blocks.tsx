import Link from "next/link";
import { loadAgenda } from "@/lib/agenda/data";
import { loadMails } from "@/lib/mails/data";
import { dateInBrussels, timeInBrussels } from "@/lib/agenda/logic";
import { LoadError } from "@/components/load-error";

const moreCls = "text-sm text-muted underline decoration-line underline-offset-4 hover:text-text";
const emptyCls = "rounded-xl border border-dashed border-line px-4 py-5 text-center text-muted";

function Head({ id, title, href, link }: { id: string; title: string; href: string; link: string }) {
  return (
    <div className="mb-3 flex items-baseline justify-between gap-4">
      <h2 id={id} className="text-lg font-semibold">
        {title}
      </h2>
      <Link href={href} className={moreCls}>
        {link}
      </Link>
    </div>
  );
}

/** De afspraken van vandaag. Taakdeadlines staan al in het blok Taken. */
export async function TodayAgenda({ today }: { today: string }) {
  const result = await loadAgenda(today.slice(0, 7));
  const events = result.ok ? result.data.events.filter((e) => dateInBrussels(e.starts_at) === today) : [];
  return (
    <section aria-labelledby="agenda-vandaag">
      <Head id="agenda-vandaag" title="Vandaag in je agenda" href="/agenda" link="Agenda" />
      {!result.ok ? (
        <LoadError what="Je agenda" />
      ) : events.length === 0 ? (
        <p className={emptyCls}>Geen afspraken vandaag.</p>
      ) : (
        <ul className="space-y-2">
          {events.map((e) => (
            <li key={e.id} className="card flex items-baseline gap-4 rounded-xl border border-line bg-panel px-4 py-3">
              <span className="w-20 shrink-0 text-sm tabular-nums text-muted">
                {e.all_day ? "Hele dag" : timeInBrussels(e.starts_at)}
              </span>
              <span className="min-w-0 break-words text-[15px]">{e.title}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Open mails die AI als dringend markeerde. */
export async function UrgentMails() {
  const result = await loadMails();
  const urgent = result.ok ? result.data.filter((m) => m.status === "new" && m.urgency === "dringend") : [];
  return (
    <section aria-labelledby="mails-dringend">
      <Head id="mails-dringend" title="Dringende mails" href="/postvak" link="AI-postvak" />
      {!result.ok ? (
        <LoadError what="Je mails" />
      ) : urgent.length === 0 ? (
        <p className={emptyCls}>Geen dringende mails.</p>
      ) : (
        <ul className="space-y-2">
          {urgent.slice(0, 5).map((m) => (
            <li key={m.id}>
              <Link href="/postvak" className="card block rounded-xl border border-line bg-panel px-4 py-3 hover:border-line-strong">
                <p className="truncate text-[15px] font-medium">{m.subject}</p>
                <p className="mt-0.5 truncate text-sm text-muted">
                  {m.from_name ?? m.from_address}
                  {m.summary ? ` · ${m.summary}` : ""}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
