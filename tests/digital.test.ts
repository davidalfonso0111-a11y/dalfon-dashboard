import { describe, expect, it } from "vitest";
import { initialTier, PROFILES, RELIEF, relieve } from "../src/lib/digital/quality";
import { DEFAULT_SETTINGS, parseSettings } from "../src/lib/digital/store";

describe("kwaliteit van de 3D-scène", () => {
  const desktop = { coarsePointer: false, cores: 8, memoryGb: 8, shortSide: 900 };
  const phone = { coarsePointer: true, cores: 8, memoryGb: 4, shortSide: 390 };
  it("start hoog op een sterke computer, laag op een gsm", () => {
    expect(initialTier(desktop, true)).toBe("high");
    expect(initialTier(phone, true)).toBe("low");
    expect(initialTier({ ...desktop, cores: 4 }, true)).toBe("medium");
  });
  it("gaat nooit boven medium als hoge kwaliteit uit staat", () => {
    expect(initialTier(desktop, false)).toBe("medium");
  });
  it("wordt stap voor stap lichter bij trage beelden en nooit weer zwaarder", () => {
    expect(relieve(0, 16)).toBe(0);
    expect(relieve(0, 40)).toBe(1);
    expect(relieve(2, 10)).toBe(2);
    expect(relieve(RELIEF.length - 1, 90)).toBe(RELIEF.length - 1);
  });
  it("heeft ongeveer 40.000 deeltjes op desktop en 12.000 op mobiel", () => {
    expect(PROFILES.high.particles).toBe(40_000);
    expect(PROFILES.low.particles).toBe(12_000);
  });
});

describe("instellingen", () => {
  it("neemt alleen geldige waarden over", () => {
    expect(parseSettings({ sound: true, voice: "ja" }, DEFAULT_SETTINGS)).toEqual({ ...DEFAULT_SETTINGS, sound: true });
    expect(parseSettings(null, DEFAULT_SETTINGS)).toEqual(DEFAULT_SETTINGS);
  });
});

import { INK_SHIFT_EM, MARK_INK_EM, introLogoPx, introMarkFontPx, pxPerUnit } from "@/lib/digital/introLayout";
import { INTRO_BOOT_SCRIPT, INTRO_HIDE_CSS, isIntroPath } from "@/lib/digital/introBoot";

describe("intro-layout", () => {
  it("laat naast het logo plaats voor de HUD-panelen op brede schermen", () => {
    expect(introLogoPx(1440, 900)).toBe(760);
    expect(introLogoPx(390, 844)).toBeCloseTo(327.6, 1);
  });
  it("rekent de lettergrootte uit de logobreedte", () => {
    expect(introMarkFontPx(1440, 900) * MARK_INK_EM).toBeCloseTo(760, 5);
    expect(INK_SHIFT_EM).toBeGreaterThan(0.07);
    expect(INK_SHIFT_EM).toBeLessThan(0.09);
  });
  it("pixels per wereldeenheid op afstand 6", () => {
    expect(pxPerUnit(900)).toBeCloseTo(900 / (12 * Math.tan(Math.PI / 8)), 5);
  });
  it("inline script respecteert minder beweging en ?intro=uit", () => {
    expect(INTRO_BOOT_SCRIPT).toContain("prefers-reduced-motion");
    expect(INTRO_BOOT_SCRIPT).toContain("'uit'");
    expect(INTRO_BOOT_SCRIPT).toContain("9000");
    expect(INTRO_HIDE_CSS).toContain("[data-hero-title]");
  });
});

describe("intro alleen op de homepage", () => {
  it("herkent de homepage, ook op het eigen domein", () => {
    expect(["/", "/digital", "/digital/"].every(isIntroPath)).toBe(true);
    expect(["/digital/contact", "/digital/diensten/apps", "/trading"].some(isIntroPath)).toBe(false);
  });
});

import { poses, sample, spring, type Pose, type Station } from "@/lib/digital/director";

describe("cameraregie", () => {
  const P = poses(1440, 900);
  const stations: Station[] = [
    { at: 0, pose: P.hero },
    { at: 700, pose: P.kaarten },
    { at: 1500, pose: P.start },
  ];
  it("loopt vloeiend over: geen sprong tussen twee scrollstappen", () => {
    let prev: Pose | null = null;
    for (let y = -50; y <= 1700; y += 10) {
      const now = { ...sample(stations, y, { ...P.hero }) };
      if (prev) expect(Math.hypot(now.camX - prev.camX, now.camY - prev.camY, now.camZ - prev.camZ)).toBeLessThan(0.2);
      prev = now;
    }
    expect(prev).toEqual(P.start);
  });
  it("begint precies op de stand van de eerste sectie", () => {
    expect(sample(stations, 0, { ...P.hero })).toEqual(P.hero);
  });
  it("veert naar het doel zonder door te schieten", () => {
    let v = 0;
    let x = 0;
    for (let i = 0; i < 300; i++) {
      [x, v] = spring(x, 1, v, 0.55, 1 / 60);
      expect(x).toBeLessThanOrEqual(1.0001);
    }
    expect(x).toBeCloseTo(1, 3);
  });
  it("heeft geldige standen op gsm en laptop", () => {
    for (const [w, h] of [[390, 844], [820, 1180], [1440, 900]]) for (const p of Object.values(poses(w, h))) for (const n of Object.values(p)) expect(Number.isFinite(n)).toBe(true);
  });
});

import { COMPANY, SERVICES, TOUR, whatsappLink } from "@/lib/digital/content";
import { SERVICE_DETAILS, detailBySlug } from "@/lib/digital/services";

describe("pagina's en contact", () => {
  it("heeft voor elke dienst een uitgebreide pagina", () => {
    expect(SERVICE_DETAILS.map((d) => d.id).sort()).toEqual(SERVICES.map((s) => s.id).sort());
    for (const d of SERVICE_DETAILS) {
      expect(detailBySlug(d.slug)).toBe(d);
      expect(d.gets).toHaveLength(6);
      expect(d.metaDescription.length).toBeLessThan(165);
    }
  });
  it("gebruikt overal hetzelfde nummer", () => {
    const digits = COMPANY.phone.replace(/\D/g, "");
    expect(digits).toBe("32456893959");
    expect(COMPANY.phoneHref).toBe(`tel:+${digits}`);
    expect(whatsappLink("Hallo & dag")).toBe(`https://wa.me/${digits}?text=Hallo%20%26%20dag`);
  });
  it("leidt rond langs bestaande pagina's", () => {
    expect(TOUR.map((t) => t.href)).toEqual(["/digital", "/digital/diensten", "/digital/over-ons", "/digital/contact"]);
  });
});
