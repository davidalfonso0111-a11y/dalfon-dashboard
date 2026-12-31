"use client";

import { useEffect, useRef, useState } from "react";
import { BUDGETS, TIMINGS } from "@/lib/aanvragen/logic";
import { LANG_NL } from "@/lib/digital/assistant";
import { sfx } from "@/lib/digital/audio";
import { useSite } from "@/lib/digital/i18n/useSite";
import { PrivacyLink } from "../ui/PrivacyLink";
import { sendLead, type LeadError } from "@/lib/digital/send-lead";

const KINDS = ["website", "webshop", "app", "chatbot", "automation", "other"] as const;

/** Kwam de bezoeker van een dienstpagina (?service=app)? Dan staat die keuze al klaar. */
const KIND_BY_SERVICE: Record<string, string> = { web: "website", app: "app", chatbot: "chatbot", automation: "automation" };

type Status = { state: "idle" } | { state: "sending" } | { state: "sent"; name: string } | { state: "error"; error: LeadError };

const label = "mb-1.5 block font-rajdhani text-[14px] font-semibold tracking-[0.06em] text-dd-text";

/** Contactformulier in een glaspaneel. Stuurt naar /api/lead, net als de assistent. */
export function ContactForm() {
  const { lang, ui } = useSite();
  const t = ui.form;
  const [status, setStatus] = useState<Status>({ state: "idle" });
  const [started] = useState(() => Date.now());
  const kind = useRef<HTMLSelectElement>(null);

  useEffect(() => {
    const wanted = KIND_BY_SERVICE[new URLSearchParams(window.location.search).get("service") ?? ""];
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
      details: { taal: LANG_NL[lang] },
    };
    setStatus({ state: "sending" });
    sfx.click();
    const result = await sendLead(body);
    if (result.ok) {
      sfx.ok();
      setStatus({ state: "sent", name: body.name.trim().split(/\s+/)[0] ?? "" });
    } else {
      setStatus({ state: "error", error: result.error });
    }
  }

  if (status.state === "sent") {
    return (
      <div role="status" className="py-10 text-center">
        <p className="font-orbitron text-[22px] font-bold text-dd-cyan dd-glow-text">{t.sent}</p>
        <p className="mt-3 text-dd-text">{t.thanks(status.name)}</p>
      </div>
    );
  }

  const bad = (f: string) => status.state === "error" && status.error === f;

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
          <label htmlFor="c-name" className={label}>{t.name}</label>
          <input id="c-name" name="name" required maxLength={120} autoComplete="name" aria-invalid={bad("name")} className="dd-field h-11" />
        </div>
        <div>
          <label htmlFor="c-email" className={label}>{t.email}</label>
          <input id="c-email" name="email" type="email" required maxLength={200} autoComplete="email" aria-invalid={bad("email")} className="dd-field h-11" />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="c-company" className={label}>{t.company}</label>
          <input id="c-company" name="company" maxLength={120} autoComplete="organization" className="dd-field h-11" />
        </div>
        <div>
          <label htmlFor="c-kind" className={label}>{t.kind}</label>
          <select ref={kind} id="c-kind" name="kind" required defaultValue="" aria-invalid={bad("kind")} className="dd-field h-11">
            <option value="" disabled>{t.kindPick}</option>
            {KINDS.map((k) => (
              <option key={k} value={k}>{t.kinds[k]}</option>
            ))}
          </select>
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="c-budget" className={label}>{t.budget}</label>
          <select id="c-budget" name="budget" defaultValue="unknown" className="dd-field h-11">
            {BUDGETS.map((b) => (
              <option key={b} value={b}>{t.budgets[b]}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="c-timing" className={label}>{t.timing}</label>
          <select id="c-timing" name="timing" defaultValue="asap" className="dd-field h-11">
            {TIMINGS.filter((x) => x !== "unknown").map((x) => (
              <option key={x} value={x}>{t.timings[x]}</option>
            ))}
          </select>
        </div>
      </div>
      <div>
        <label htmlFor="c-message" className={label}>{t.message}</label>
        <textarea id="c-message" name="message" rows={5} maxLength={4000} placeholder={t.placeholder} className="dd-field py-3" />
      </div>
      <div aria-live="polite">
        {status.state === "error" ? (
          <p role="alert" className="rounded-lg border border-[rgb(255_181_71/0.5)] bg-[rgb(255_181_71/0.08)] px-3 py-2 text-sm text-dd-gold">
            {t.errors[status.error]}
          </p>
        ) : null}
      </div>
      <button type="submit" disabled={status.state === "sending"} className="dd-btn dd-btn-primary w-full disabled:opacity-60 sm:w-auto">
        {status.state === "sending" ? t.sending : t.send}
      </button>
      <p className="text-[13px] text-dd-muted">{t.privacy} <PrivacyLink /></p>
    </form>
  );
}
