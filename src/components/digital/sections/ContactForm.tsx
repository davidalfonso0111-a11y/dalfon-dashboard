"use client";

import { useEffect, useRef, useState } from "react";
import { BUDGETS, BUDGET_LABEL, TIMINGS, TIMING_LABEL } from "@/lib/aanvragen/logic";
import { sfx } from "@/lib/digital/audio";
import { sendLead } from "@/lib/digital/send-lead";

const KIND_OPTIONS = [
  ["website", "Website"],
  ["webshop", "Webshop"],
  ["app", "App"],
  ["chatbot", "AI-chatbot"],
  ["automation", "Automatisering"],
  ["other", "Iets anders"],
] as const;

/** Kwam de bezoeker van een dienstpagina (?dienst=app)? Dan staat die keuze al klaar. */
const KIND_BY_SERVICE: Record<string, string> = { web: "website", app: "app", chatbot: "chatbot", automation: "automation" };

type Status = { state: "idle" } | { state: "sending" } | { state: "sent"; name: string } | { state: "error"; error: string; field?: string };

const label = "mb-1.5 block font-rajdhani text-[14px] font-semibold tracking-[0.06em] text-dd-text";

/** Contactformulier in een glaspaneel. Stuurt naar /api/lead, net als de assistent. */
export function ContactForm() {
  const [status, setStatus] = useState<Status>({ state: "idle" });
  const [started] = useState(() => Date.now());
  const kind = useRef<HTMLSelectElement>(null);

  useEffect(() => {
    const wanted = KIND_BY_SERVICE[new URLSearchParams(window.location.search).get("dienst") ?? ""];
    if (wanted && kind.current && !kind.current.value) kind.current.value = wanted;
  }, []);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const body = {
      source: "form",
      name: String(fd.get("name") ?? ""),
      email: String(fd.get("email") ?? ""),
      company: String(fd.get("company") ?? ""),
      kind: String(fd.get("kind") ?? ""),
      budget: String(fd.get("budget") ?? "unknown"),
      timing: String(fd.get("timing") ?? "unknown"),
      message: String(fd.get("message") ?? ""),
      website: String(fd.get("website") ?? ""),
      started,
    };
    setStatus({ state: "sending" });
    sfx.click();
    const result = await sendLead(body);
    if (result.ok) {
      sfx.ok();
      setStatus({ state: "sent", name: body.name.trim().split(/\s+/)[0] ?? "" });
    } else {
      setStatus({ state: "error", error: result.error, field: result.field });
    }
  }

  if (status.state === "sent") {
    return (
      <div role="status" className="py-10 text-center">
        <p className="font-orbitron text-[22px] font-bold text-dd-cyan dd-glow-text">Verzonden</p>
        <p className="mt-3 text-dd-text">Bedankt, {status.name}. We nemen snel contact met je op.</p>
      </div>
    );
  }

  const bad = (f: string) => status.state === "error" && status.field === f;

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Website
          <input type="text" name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="c-name" className={label}>Naam</label>
          <input id="c-name" name="name" required maxLength={120} autoComplete="name" aria-invalid={bad("name")} className="dd-field h-11" />
        </div>
        <div>
          <label htmlFor="c-email" className={label}>E-mailadres</label>
          <input id="c-email" name="email" type="email" required maxLength={200} autoComplete="email" aria-invalid={bad("email")} className="dd-field h-11" />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="c-company" className={label}>Bedrijf (optioneel)</label>
          <input id="c-company" name="company" maxLength={120} autoComplete="organization" className="dd-field h-11" />
        </div>
        <div>
          <label htmlFor="c-kind" className={label}>Wat wil je laten maken?</label>
          <select ref={kind} id="c-kind" name="kind" required defaultValue="" aria-invalid={bad("kind")} className="dd-field h-11">
            <option value="" disabled>Kies een soort project</option>
            {KIND_OPTIONS.map(([v, l]) => (
              <option key={v} value={v}>{l}</option>
            ))}
          </select>
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="c-budget" className={label}>Budget</label>
          <select id="c-budget" name="budget" defaultValue="unknown" className="dd-field h-11">
            {BUDGETS.map((b) => (
              <option key={b} value={b}>{BUDGET_LABEL[b]}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="c-timing" className={label}>Timing</label>
          <select id="c-timing" name="timing" defaultValue="asap" className="dd-field h-11">
            {TIMINGS.filter((t) => t !== "unknown").map((t) => (
              <option key={t} value={t}>{TIMING_LABEL[t]}</option>
            ))}
          </select>
        </div>
      </div>
      <div>
        <label htmlFor="c-message" className={label}>Bericht (optioneel)</label>
        <textarea id="c-message" name="message" rows={5} maxLength={4000} placeholder="Wat moet het doen, voor wie, en heb je voorbeelden of een deadline?" className="dd-field py-3" />
      </div>
      <div aria-live="polite">
        {status.state === "error" ? (
          <p role="alert" className="rounded-lg border border-[rgb(255_181_71/0.5)] bg-[rgb(255_181_71/0.08)] px-3 py-2 text-sm text-dd-gold">
            {status.error}
          </p>
        ) : null}
      </div>
      <button type="submit" disabled={status.state === "sending"} className="dd-btn dd-btn-primary w-full disabled:opacity-60 sm:w-auto">
        {status.state === "sending" ? "Bezig met versturen…" : "Verstuur aanvraag"}
      </button>
      <p className="text-[13px] text-dd-muted">Je gegevens gebruiken we alleen om op je aanvraag te antwoorden.</p>
    </form>
  );
}
