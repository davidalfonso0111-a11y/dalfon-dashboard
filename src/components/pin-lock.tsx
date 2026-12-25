"use client";

import { useEffect, useState } from "react";
import { lockApp } from "@/lib/pin/actions";

export const PIN_FLAG = "dalfon-open";
/** Zo lang mag de app op de achtergrond staan zonder opnieuw de code te vragen. */
const AWAY_MS = 60_000;

function flag(value?: string): string | null {
  try {
    if (value !== undefined) sessionStorage.setItem(PIN_FLAG, value);
    return sessionStorage.getItem(PIN_FLAG);
  } catch {
    return null;
  }
}

/** Vergrendelt bij het opnieuw openen van de app en na even weg zijn. Dekt de inhoud af tot dat is nagekeken. */
export function PinLock() {
  const [covered, setCovered] = useState(true);

  useEffect(() => {
    let hiddenAt = 0;
    const lock = async () => {
      setCovered(true);
      await lockApp();
      window.location.replace("/pincode");
    };
    const check = () => {
      if (flag() === "1") setCovered(false);
      else void lock();
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") hiddenAt = Date.now();
      else if (hiddenAt && Date.now() - hiddenAt > AWAY_MS) void lock();
    };
    const timer = window.setTimeout(check, 0);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return covered ? <div className="fixed inset-0 z-[100] bg-ink" aria-hidden="true" /> : null;
}
