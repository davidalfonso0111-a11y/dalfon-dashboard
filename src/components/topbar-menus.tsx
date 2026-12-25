"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { setTheme } from "@/app/(app)/instellingen/actions";
import type { Theme } from "@/lib/appearance";
import { NAV_ITEMS } from "./nav";
import { IconBell, IconBulb, IconLedger, IconMoon, IconPlus, IconProjects, IconSearch, IconSun, IconTasks, IconUsers } from "./icons";
import { cx } from "./ui";

type Action = { label: string; hint: string; href: string; Icon: typeof IconPlus; need: string };

/** Snelle acties: ze openen de bestaande plek waar je dat al deed (geen nieuwe logica). */
export const NEW_ACTIONS: Action[] = [
  { label: "Nieuw project", hint: "Een project start altijd vanuit een idee", href: "/ideeen", Icon: IconProjects, need: "/ideeen" },
  { label: "Nieuwe klant", hint: "Klant invullen bij een project", href: "/projecten", Icon: IconUsers, need: "/projecten" },
  { label: "Nieuw idee", hint: "Meteen in Nieuw", href: "/ideeen#idea-title", Icon: IconBulb, need: "/ideeen" },
  { label: "Nieuwe taak", hint: "Voor vandaag of later", href: "/taken", Icon: IconTasks, need: "/taken" },
];

const EXTRA_ACTIONS: Action[] = [
  { label: "Nieuwe boekhoudregel", hint: "Inkomst of uitgave noteren", href: "/boekhouding", Icon: IconLedger, need: "/boekhouding" },
];

function useOutsideClose(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, close]);
  return ref;
}

const popover =
  "spring-in absolute right-0 top-[calc(100%+8px)] z-50 min-w-[280px] rounded-2xl border border-line-strong bg-shell p-1.5 shadow-[0_24px_60px_-16px_rgb(0_0_0/0.55)]";
const itemCls = "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium hover:bg-raised";

/** Knop "+ Nieuw" met een keuzemenu. */
export function NewMenu({ visible }: { visible: string[] }) {
  const [open, setOpen] = useState(false);
  const ref = useOutsideClose(open, () => setOpen(false));
  const actions = NEW_ACTIONS.filter((a) => visible.includes(a.need));
  if (actions.length === 0) return null;
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Nieuw"
        className="press inline-flex h-11 w-11 items-center justify-center gap-2 rounded-lg bg-accent text-sm font-semibold text-accent-ink shadow-[0_8px_20px_-10px_var(--color-accent)] hover:bg-accent-hover sm:w-auto sm:px-4 md:h-10"
      >
        <IconPlus width={18} height={18} />
        <span className="hidden sm:inline">Nieuw</span>
      </button>
      {open ? (
        <div role="menu" className={popover}>
          {actions.map(({ label, hint, href, Icon }) => (
            <Link key={label} role="menuitem" href={href} onClick={() => setOpen(false)} className={itemCls}>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent/14 text-accent-soft">
                <Icon width={16} height={16} />
              </span>
              <span>
                {label}
                <span className="block text-xs font-normal text-muted">{hint}</span>
              </span>
            </Link>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/** Meldingen: wat in het menu al als badge stond (nieuwe voorstellen, verlopende tokens). */
export function NotificationsMenu({ badges }: { badges: Record<string, number> }) {
  const [open, setOpen] = useState(false);
  const ref = useOutsideClose(open, () => setOpen(false));
  const items = Object.entries(badges)
    .filter(([, n]) => n > 0)
    .map(([href, n]) => ({ href, n, label: NAV_ITEMS.find((i) => i.href === href)?.label ?? href }));
  const total = items.reduce((t, i) => t + i.n, 0);
  const TEXT: Record<string, (n: number) => string> = {
    "/postvak": (n) => `${n} ${n === 1 ? "mail" : "mails"} in je AI-postvak`,
    "/voorstellen": (n) => `${n} ${n === 1 ? "voorstel" : "voorstellen"} van je assistent`,
    "/aanvragen": (n) => `${n} nieuwe ${n === 1 ? "aanvraag" : "aanvragen"} via je homepage`,
    "/tokens": (n) => `${n} ${n === 1 ? "token verloopt" : "tokens verlopen"} binnenkort`,
  };
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={total ? `Meldingen, ${total} nieuw` : "Meldingen"}
        className="press relative flex h-10 w-10 items-center justify-center rounded-lg text-muted hover:bg-raised hover:text-text"
      >
        <IconBell width={19} height={19} />
        {total ? (
          <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full border-2 border-ink bg-bad px-1 text-[10px] font-bold leading-none text-white">
            {total > 9 ? "9+" : total}
          </span>
        ) : null}
      </button>
      {open ? (
        <div role="menu" className={cx(popover, "w-[320px] max-w-[calc(100vw-32px)]")}>
          <p className="eyebrow px-3 pb-1 pt-2">Meldingen</p>
          {items.length === 0 ? (
            <p className="px-3 py-4 text-sm text-muted">Alles is bijgewerkt.</p>
          ) : (
            items.map((i) => (
              <Link key={i.href} role="menuitem" href={i.href} onClick={() => setOpen(false)} className={itemCls}>
                <span className={cx("h-2 w-2 rounded-full", i.href === "/tokens" ? "bg-warn" : "bg-accent")} />
                <span>
                  {TEXT[i.href]?.(i.n) ?? `${i.n} nieuw`}
                  <span className="block text-xs font-normal text-muted">{i.label}</span>
                </span>
              </Link>
            ))
          )}
        </div>
      ) : null}
    </div>
  );
}

type Entry = { group: string; label: string; href?: string; run?: () => void; Icon: typeof IconPlus };

/** Command palette (⌘K / Ctrl K): spring naar een pagina of start een snelle actie, volledig met het toetsenbord. */
export function CommandPalette({ visible, theme }: { visible: string[]; theme: Theme }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const router = useRouter();
  const [, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);

  const entries = useMemo<Entry[]>(() => {
    const pages: Entry[] = NAV_ITEMS.filter((i) => visible.includes(i.href)).map((i) => ({
      group: "Pagina’s",
      label: i.label,
      href: i.href,
      Icon: i.Icon,
    }));
    const actions: Entry[] = [...NEW_ACTIONS, ...EXTRA_ACTIONS]
      .filter((a) => visible.includes(a.need))
      .map((a) => ({ group: "Acties", label: a.label, href: a.href, Icon: a.Icon }));
    const next = theme === "dark" ? "light" : "dark";
    actions.push({
      group: "Acties",
      label: "Thema wisselen",
      Icon: theme === "dark" ? IconSun : IconMoon,
      run: () => {
        const fd = new FormData();
        fd.set("theme", next);
        start(() => setTheme(fd));
      },
    });
    return [...pages, ...actions];
  }, [visible, theme]);

  const term = q.trim();
  const list: Entry[] = entries.filter((e) => e.label.toLowerCase().includes(term.toLowerCase()));
  if (term.length >= 2) {
    list.unshift({ group: "Zoeken", label: `Zoek “${term}” in alles`, href: `/zoeken?q=${encodeURIComponent(term)}`, Icon: IconSearch });
  }
  const current = Math.min(sel, Math.max(0, list.length - 1));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
        setQ("");
        setSel(0);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (open) input.current?.focus();
  }, [open]);

  function go(e: Entry | undefined) {
    if (!e) return;
    setOpen(false);
    if (e.run) e.run();
    else if (e.href) router.push(e.href);
  }

  let lastGroup = "";
  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          setQ("");
          setSel(0);
        }}
        aria-label="Zoeken of commando (Ctrl K)"
        className="press flex h-10 w-10 items-center justify-center gap-2.5 rounded-lg text-faint hover:text-text sm:w-full sm:max-w-[520px] sm:justify-start sm:border sm:border-line-strong sm:bg-shell sm:px-3 sm:hover:border-accent"
      >
        <IconSearch width={18} height={18} />
        <span className="hidden flex-1 text-left text-sm sm:inline">Zoek of spring naar…</span>
        <kbd className="hidden rounded-md border border-line-strong bg-raised px-1.5 py-0.5 font-mono text-[11px] text-muted sm:inline">⌘K</kbd>
      </button>
      {open ? (
        <div className="fixed inset-0 z-[60]" role="presentation">
          <div className="scrim absolute inset-0" onClick={() => setOpen(false)} />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Command palette"
            className="glass spring-in absolute left-1/2 top-[14vh] w-[min(620px,calc(100vw-32px))] -translate-x-1/2 overflow-hidden rounded-2xl border border-line-strong shadow-[0_30px_80px_-20px_rgb(0_0_0/0.6)]"
          >
            <div className="flex items-center gap-3 border-b border-line px-5">
              <IconSearch width={18} height={18} className="text-faint" />
              <input
                ref={input}
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setSel(0);
                }}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown") {
                    e.preventDefault();
                    setSel(Math.min(list.length - 1, current + 1));
                  } else if (e.key === "ArrowUp") {
                    e.preventDefault();
                    setSel(Math.max(0, current - 1));
                  } else if (e.key === "Enter") {
                    e.preventDefault();
                    go(list[current]);
                  } else if (e.key === "Escape") {
                    setOpen(false);
                  }
                }}
                placeholder="Zoek in alles, of spring naar een pagina…"
                aria-label="Zoeken"
                aria-activedescendant={list[current] ? `cmd-${current}` : undefined}
                className="h-14 flex-1 !border-0 bg-transparent text-base !shadow-none outline-none"
              />
              <kbd className="rounded-md border border-line-strong px-1.5 py-0.5 font-mono text-[11px] text-muted">esc</kbd>
            </div>
            <ul role="listbox" className="max-h-[52vh] overflow-y-auto p-2">
              {list.length === 0 ? <li className="px-3 py-6 text-center text-sm text-muted">Niets gevonden.</li> : null}
              {list.map((e, i) => {
                const head = e.group !== lastGroup ? (lastGroup = e.group) : null;
                return (
                  <li key={`${e.group}-${e.label}`}>
                    {head ? <p className="eyebrow px-3 pb-1 pt-3 !text-[11px]">{head}</p> : null}
                    <button
                      id={`cmd-${i}`}
                      type="button"
                      role="option"
                      aria-selected={i === current}
                      onMouseEnter={() => setSel(i)}
                      onClick={() => go(e)}
                      className={cx(
                        "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium",
                        i === current ? "bg-accent/14 text-text" : "text-muted",
                      )}
                    >
                      <e.Icon width={18} height={18} />
                      <span className="flex-1">{e.label}</span>
                      {i === current ? <kbd className="font-mono text-[11px] text-faint">↵</kbd> : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      ) : null}
    </>
  );
}
