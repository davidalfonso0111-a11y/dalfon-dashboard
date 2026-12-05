"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { cx } from "./ui";

/**
 * Houdt elke pagina vanzelf up-to-date, zonder de pagina te herladen.
 * router.refresh() haalt alleen nieuwe gegevens op en past de pagina ter plekke aan:
 * scrollpositie, open menu's en wat je aan het typen bent blijven staan.
 *
 * - snel ververst waar dingen bewegen (AI Clipper, Vandaag, postvak, taken)
 * - trager op pagina's die externe diensten bevragen (tokens, projecten, n8n)
 * - pauzeert als het tabblad niet zichtbaar is of als je in een veld typt
 * - ververst meteen als je terugkomt naar het tabblad of weer online bent
 */
export function refreshIntervalFor(pathname: string): number {
  if (pathname.startsWith("/clipping")) return 10_000;
  if (pathname.startsWith("/tokens") || pathname.startsWith("/projecten") || pathname.startsWith("/n8n")) return 60_000;
  if (pathname.startsWith("/gebruikers") || pathname.startsWith("/instellingen") || pathname.startsWith("/wachtwoord")) return 0;
  return 20_000;
}

function isBusy(): boolean {
  const el = document.activeElement as HTMLElement | null;
  if (el) {
    const tag = el.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable) return true;
  }
  return !!document.querySelector("dialog[open], [aria-busy='true']");
}

export function LiveRefresh({ compact = false }: { compact?: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const [last, setLast] = useState<number | null>(null);
  const [online, setOnline] = useState(true);
  const lastRef = useRef(0);
  const interval = refreshIntervalFor(pathname);

  const refresh = useCallback(
    (force = false) => {
      if (document.hidden || !navigator.onLine) return;
      if (!force && isBusy()) return;
      if (Date.now() - lastRef.current < 4_000) return;
      lastRef.current = Date.now();
      startTransition(() => router.refresh());
      setLast(Date.now());
    },
    [router],
  );

  // Een nieuwe pagina is net vers geladen: tel vanaf nu.
  useEffect(() => {
    lastRef.current = Date.now();
    const t = setTimeout(() => setLast(Date.now()), 0);
    return () => clearTimeout(t);
  }, [pathname]);

  useEffect(() => {
    if (!interval) return;
    const id = setInterval(() => refresh(), interval);
    return () => clearInterval(id);
  }, [interval, refresh]);

  useEffect(() => {
    const onVisible = () => {
      if (!document.hidden && Date.now() - lastRef.current > 8_000) refresh();
    };
    const onOnline = () => {
      setOnline(true);
      refresh(true);
    };
    const onOffline = () => setOnline(false);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, [refresh]);

  const time = last ? new Date(last).toLocaleTimeString("nl-BE", { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : "";
  const label = !online ? "Offline" : pending ? "Bijwerken…" : interval ? "Live" : "Bijgewerkt";

  return (
    <button
      type="button"
      onClick={() => refresh(true)}
      title={time ? `Laatst bijgewerkt om ${time}. Klik om nu te verversen.` : "Klik om nu te verversen."}
      aria-label={`${label}${time ? `, laatst bijgewerkt om ${time}` : ""}. Nu verversen.`}
      className={cx(
        "inline-flex items-center gap-2 rounded-full text-xs text-muted transition-colors hover:text-text",
        compact ? "h-9 px-2" : "-mx-1 px-1 py-1",
      )}
    >
      <span
        aria-hidden="true"
        className={cx(
          "live-dot inline-block h-2 w-2 rounded-full",
          !online ? "bg-bad" : pending ? "bg-warn" : interval ? "bg-ok" : "bg-faint",
          online && interval > 0 && !pending && "live-dot-pulse",
        )}
      />
      {compact ? null : (
        <span className="tabular-nums">
          {label}
          {time && online ? <span className="text-faint"> · {time}</span> : null}
        </span>
      )}
    </button>
  );
}
