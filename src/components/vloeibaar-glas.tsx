"use client";

import { useEffect } from "react";
import { Beweging } from "./beweging";

/**
 * Vloeibaar glas voor het hele dashboard. Eén keer geplaatst in het raamwerk.
 *  - het licht op elk glazen vlak volgt je muis of vinger, en de kleur verschuift met de plek op het glas
 *  - getallen die live veranderen rollen naar hun nieuwe waarde in plaats van te verspringen
 * De vormgeving zelf staat in globals.css onder "Vloeibaar glas".
 */
const VLAK = ".card, .press, .nav-link, .glas-vlak, .shell-side, main a[class*='rounded'], main button[class*='rounded']";

// "€ 1.234,56", "+$ 763", "43%", "12 trades": precies één getal, met tekst eromheen
const GETAL = /^([^\d]*)(\d{1,3}(?:\.\d{3})*|\d+)(,\d+)?([^\d]*)$/;

export function leesGetal(s: string): { voor: string; waarde: number; decimalen: number; na: string } | null {
  const m = GETAL.exec(s);
  if (!m) return null;
  return { voor: m[1], waarde: Number(m[2].replaceAll(".", "") + (m[3] ? "." + m[3].slice(1) : "")), decimalen: m[3] ? m[3].length - 1 : 0, na: m[4] };
}

function schrijfGetal(v: number, decimalen: number, punten: boolean): string {
  const [heel, rest] = v.toFixed(decimalen).split(".");
  return (punten ? heel.replace(/\B(?=(\d{3})+(?!\d))/g, ".") : heel) + (rest ? "," + rest : "");
}

export function VloeibaarGlas() {
  useEffect(() => {
    let raf = 0, x = 0, y = 0;
    let doel: Element | null = null;
    let vorige: HTMLElement[] = [];
    const teken = () => {
      raf = 0;
      const nu: HTMLElement[] = [];
      for (let el = doel?.closest<HTMLElement>(VLAK) ?? null; el; el = el.parentElement?.closest<HTMLElement>(VLAK) ?? null) {
        const r = el.getBoundingClientRect();
        el.style.setProperty("--lx", `${x - r.left}px`);
        el.style.setProperty("--ly", `${y - r.top}px`);
        el.style.setProperty("--tint", String(Math.round(185 + ((x - r.left) / Math.max(1, r.width)) * 75)));
        el.dataset.licht = "";
        nu.push(el);
      }
      for (const e of vorige) if (!nu.includes(e)) delete e.dataset.licht;
      vorige = nu;
    };
    const plan = () => { if (!raf) raf = requestAnimationFrame(teken); };
    const beweeg = (e: PointerEvent) => { x = e.clientX; y = e.clientY; doel = e.target as Element; plan(); };
    const weg = () => { doel = null; plan(); };
    const op = (e: PointerEvent) => { if (e.pointerType !== "mouse") weg(); };
    window.addEventListener("pointermove", beweeg, { passive: true });
    window.addEventListener("pointerdown", beweeg, { passive: true });
    window.addEventListener("pointerup", op);
    window.addEventListener("pointercancel", op);
    document.documentElement.addEventListener("pointerleave", weg);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", beweeg);
      window.removeEventListener("pointerdown", beweeg);
      window.removeEventListener("pointerup", op);
      window.removeEventListener("pointercancel", op);
      document.documentElement.removeEventListener("pointerleave", weg);
    };
  }, []);

  useEffect(() => {
    const main = document.querySelector("main");
    if (!main || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let bezig: { t: Text; raf: number; eind: string }[] = [];
    const kijk = new MutationObserver((lijst) => {
      for (const m of lijst) {
        const t = m.target as Text;
        const nieuw = t.data, oud = m.oldValue ?? "";
        const loopt = bezig.find((b) => b.t === t);
        if (loopt?.eind === nieuw || nieuw === oud) continue;
        const a = leesGetal(oud), b = leesGetal(nieuw);
        // alleen hetzelfde soort getal laten rollen: een andere munt of tekst wisselt gewoon
        if (!a || !b || a.na !== b.na || a.voor.replace(/[+\-−\s]/g, "") !== b.voor.replace(/[+\-−\s]/g, "")) continue;
        if (t.parentElement?.closest("time, input, textarea, [data-geen-rol], svg")) continue;
        const min = (v: string) => (/[-−]/.test(v) ? -1 : 1);
        const van = a.waarde * min(a.voor), naar = b.waarde * min(b.voor);
        if (van === naar) continue;
        if (loopt) { cancelAnimationFrame(loopt.raf); bezig = bezig.filter((b) => b !== loopt); }
        const start = performance.now(), punten = /\d\.\d{3}/.test(nieuw) || /\d\.\d{3}/.test(oud);
        const staat = { t, raf: 0, eind: nieuw };
        bezig.push(staat);
        const schrijf = (s: string) => { t.data = s; kijk.takeRecords(); };
        const stap = (nu: number) => {
          const p = Math.min(1, (nu - start) / 900), v = van + (naar - van) * (1 - (1 - p) ** 4);
          if (p >= 1 || !t.isConnected) { schrijf(nieuw); bezig = bezig.filter((b) => b !== staat); return; }
          schrijf((Math.sign(v) === Math.sign(naar) ? b.voor : a.voor) + schrijfGetal(Math.abs(v), b.decimalen, punten) + b.na);
          staat.raf = requestAnimationFrame(stap);
        };
        stap(start);
        const el = t.parentElement;
        el?.animate([{ textShadow: `0 0 20px ${naar > van ? "rgb(52 209 124 / 0.9)" : "rgb(248 113 113 / 0.9)"}` }, { textShadow: "0 0 0 transparent" }], { duration: 1100, easing: "ease-out" });
      }
    });
    kijk.observe(main, { subtree: true, characterData: true, characterDataOldValue: true });
    return () => { kijk.disconnect(); for (const s of bezig) { cancelAnimationFrame(s.raf); s.t.data = s.eind; } };
  }, []);

  return (
    <div className="gletsjer" aria-hidden="true">
      <i /><i /><i />
      <Beweging />
    </div>
  );
}
