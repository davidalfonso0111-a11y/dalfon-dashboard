"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import type { Chat, Contact, FlowNode, FlowOption } from "@/lib/digital/assistant";
import { sfx } from "@/lib/digital/audio";

export type Message = { id: number; from: "ai" | "user"; text: string };

/** Tekst die letter per letter verschijnt (of meteen, bij minder beweging). */
function Typed({ text, instant, onTyping }: { text: string; instant: boolean; onTyping: (on: boolean) => void }) {
  const [n, setN] = useState(instant ? text.length : 0);
  useEffect(() => {
    if (instant) return;
    onTyping(true);
    let i = 0;
    const id = window.setInterval(() => {
      i += 2;
      setN(Math.min(i, text.length));
      if (i >= text.length) {
        window.clearInterval(id);
        onTyping(false);
      }
    }, 22);
    return () => {
      window.clearInterval(id);
      onTyping(false);
    };
  }, [text, instant, onTyping]);
  return (
    <>
      {instant ? text : text.slice(0, n)}
      {!instant && n < text.length && <span className="dd-intro-cursor !h-[0.9em] !w-[0.45em]" aria-hidden="true" />}
    </>
  );
}

type Props = {
  node: FlowNode;
  chat: Chat;
  messages: Message[];
  summary: [string, string][];
  contact: Contact;
  busy: boolean;
  sent: boolean;
  error: string | null;
  reduce: boolean;
  onPick: (o: FlowOption) => void;
  onBack: () => void;
  onRestart: () => void;
  onClose: () => void;
  onFreeText: (text: string) => void;
  onContact: (c: Contact) => void;
  onSend: () => void;
  onTyping: (on: boolean) => void;
};

/**
 * Glazen HUD-paneel van DALFON AI: het gesprek, grote keuzeknoppen (toetsen 1–9), een veld voor
 * vrije tekst, en de stappen "gegevens" en "samenvatting". Escape sluit, "← Terug" en
 * "Opnieuw beginnen" staan er altijd.
 */
export function AssistantPanel(p: Props) {
  const { node, messages, busy, sent } = p;
  const log = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [free, setFree] = useState("");
  const [form, setForm] = useState<Contact>(p.contact);
  const [formError, setFormError] = useState<string | null>(null);
  const lastAi = [...messages].reverse().find((m) => m.from === "ai");
  const options = useMemo(() => (sent || busy || node.input ? [] : node.options), [sent, busy, node]);

  useEffect(() => heading.current?.focus(), []);
  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight, behavior: p.reduce ? "auto" : "smooth" });
  }, [messages.length, node.id, p.reduce]);

  // Toetsen 1–9 kiezen een optie, Escape sluit. Niet terwijl je in een tekstveld typt.
  const { onPick, onClose } = p;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      const n = Number(e.key);
      if (Number.isInteger(n) && n >= 1 && n <= options.length && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        onPick(options[n - 1]);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [options, onPick, onClose]);

  const sendFree = (e: FormEvent) => {
    e.preventDefault();
    const t = free.trim();
    if (!t) return;
    setFree("");
    p.onFreeText(t);
  };

  const sendContact = (e: FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return setFormError("Vul je naam in.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) return setFormError("Vul een geldig e-mailadres in.");
    setFormError(null);
    sfx.click();
    p.onContact({ ...form, name: form.name.trim(), email: form.email.trim() });
  };

  return (
    <section
      id="dd-assistant-panel"
      aria-label="DALFON AI"
      className="dd-glass dd-corners fixed bottom-24 right-3 z-[46] flex max-h-[min(640px,calc(100svh-8rem))] w-[min(410px,calc(100vw-1.5rem))] flex-col rounded-2xl sm:bottom-28 sm:right-7"
    >
      <header className="flex items-center justify-between gap-3 border-b border-[rgb(0_229_255/0.18)] px-4 py-3">
        <div>
          <h2 ref={heading} tabIndex={-1} className="font-orbitron text-[15px] font-bold tracking-[0.12em] text-dd-text outline-none">
            DALFON AI
          </h2>
          <p className="dd-readout">{busy ? "VERWERKEN…" : sent ? "VERZONDEN" : "ONLINE · KIES MET 1–9"}</p>
        </div>
        <button type="button" onClick={p.onClose} className="dd-btn dd-btn-ghost !h-9 !w-9 !p-0" aria-label="Sluit DALFON AI">
          <svg viewBox="0 0 16 16" className="h-4 w-4" aria-hidden="true">
            <path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
        </button>
      </header>

      <div ref={log} className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4">
        {messages.map((m) =>
          m.from === "ai" ? (
            <p key={m.id} className="max-w-[92%] text-[15px] leading-relaxed text-dd-text">
              <span aria-hidden="true" className="mr-2 font-mono text-[12px] text-dd-cyan">
                {">"}
              </span>
              <Typed text={m.text} instant={p.reduce || m.id !== lastAi?.id} onTyping={p.onTyping} />
            </p>
          ) : (
            <p key={m.id} className="ml-auto w-fit max-w-[85%] rounded-lg border border-[rgb(255_181_71/0.4)] bg-[rgb(255_181_71/0.08)] px-3 py-1.5 text-[14px] text-dd-text">
              {m.text}
            </p>
          ),
        )}

        {node.input === "contact" && !sent && (
          <form onSubmit={sendContact} className="space-y-2.5 pt-1" noValidate>
            {(
              [
                ["name", "Naam", "text", "name"],
                ["email", "E-mailadres", "email", "email"],
                ["company", "Bedrijf (optioneel)", "text", "organization"],
              ] as const
            ).map(([k, label, type, auto]) => (
              <label key={k} className="block">
                <span className="dd-label">{label}</span>
                <input
                  className="dd-field mt-1"
                  type={type}
                  autoComplete={auto}
                  value={form[k]}
                  onChange={(e) => setForm((f) => ({ ...f, [k]: e.target.value }))}
                  required={k !== "company"}
                />
              </label>
            ))}
            <label className="block">
              <span className="dd-label">Bericht (optioneel)</span>
              <textarea className="dd-field mt-1 min-h-[72px]" value={form.message} onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))} />
            </label>
            {formError && (
              <p role="alert" className="text-[13.5px] text-dd-gold">
                {formError}
              </p>
            )}
            <button type="submit" className="dd-btn dd-btn-primary w-full">
              Verder naar de samenvatting
            </button>
          </form>
        )}

        {node.input === "summary" && !sent && (
          <div className="space-y-3 pt-1">
            <dl className="divide-y divide-[rgb(0_229_255/0.12)] rounded-lg border border-[rgb(0_229_255/0.2)] text-[14px]">
              {[...p.summary, ["Naam", p.contact.name], ["E-mail", p.contact.email], ...(p.contact.company ? [["Bedrijf", p.contact.company]] : [])].map(
                ([k, v]) => (
                  <div key={k} className="flex justify-between gap-3 px-3 py-2">
                    <dt className="text-dd-muted">{k}</dt>
                    <dd className="text-right text-dd-text">{v}</dd>
                  </div>
                ),
              )}
            </dl>
            <button type="button" onClick={p.onSend} disabled={busy} className="dd-btn dd-btn-primary w-full disabled:opacity-60">
              {busy ? "Versturen…" : "Verstuur"}
            </button>
            {p.error && (
              <p role="alert" className="text-[13.5px] leading-relaxed text-dd-gold">
                {p.error}
              </p>
            )}
          </div>
        )}

        {options.length > 0 && (
          <ul className="space-y-2 pt-1">
            {options.map((o, i) => (
              <li key={o.label}>
                <button type="button" className="dd-option" onClick={() => p.onPick(o)} onMouseEnter={() => sfx.hover()}>
                  <kbd aria-hidden="true">{i + 1}</kbd>
                  {o.label}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Voor schermlezers: alleen het laatste bericht, in één keer. */}
      <p aria-live="polite" className="sr-only">
        {lastAi?.text}
      </p>

      <footer className="space-y-2 border-t border-[rgb(0_229_255/0.18)] px-4 py-3">
        <form onSubmit={sendFree} className="flex gap-2">
          <label className="sr-only" htmlFor="dd-free">
            Stel een vraag
          </label>
          <input id="dd-free" className="dd-field !h-10 flex-1" placeholder="Of typ je vraag…" value={free} onChange={(e) => setFree(e.target.value)} />
          <button type="submit" className="dd-btn dd-btn-ghost !h-10 !px-3 !text-[12.5px]">
            Stuur
          </button>
        </form>
        <div className="flex justify-between">
          <button type="button" onClick={p.onBack} disabled={p.chat.history.length === 0 || sent} className="text-[13px] text-dd-muted hover:text-dd-cyan disabled:opacity-40">
            ← Terug
          </button>
          <button type="button" onClick={p.onRestart} className="text-[13px] text-dd-muted hover:text-dd-cyan">
            Opnieuw beginnen
          </button>
        </div>
      </footer>
    </section>
  );
}
