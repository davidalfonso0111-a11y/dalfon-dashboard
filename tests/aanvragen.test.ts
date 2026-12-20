import { describe, expect, it } from "vitest";
import { aanvraagSchema, looksLikeSpam, MIN_FILL_MS } from "../src/lib/aanvragen/schema";
import { groupAanvragen, landingRewrite, SERVICES, type Aanvraag } from "../src/lib/aanvragen/logic";
import { isPublicPath, routeNeed } from "../src/lib/auth-rules";

const valid = {
  name: " Jan ",
  email: "jan@voorbeeld.be",
  company: "",
  phone: "",
  kind: "website",
  budget: "lt1000",
  timing: "asap",
  description: "Ik wil een site voor mijn bakkerij met bestelformulier.",
};

describe("aanvraagSchema", () => {
  it("accepteert een geldige aanvraag en maakt lege velden null", () => {
    const r = aanvraagSchema.parse(valid);
    expect(r.name).toBe("Jan");
    expect(r.company).toBeNull();
    expect(r.phone).toBeNull();
  });
  it("weigert ongeldig e-mailadres, te korte omschrijving en onbekende soort", () => {
    expect(aanvraagSchema.safeParse({ ...valid, email: "geen" }).success).toBe(false);
    expect(aanvraagSchema.safeParse({ ...valid, description: "kort" }).success).toBe(false);
    expect(aanvraagSchema.safeParse({ ...valid, kind: "hack" }).success).toBe(false);
  });
  it("valt bij onbekend budget of timing terug op de standaard", () => {
    const r = aanvraagSchema.parse({ ...valid, budget: "x", timing: "y" });
    expect(r.budget).toBe("unknown");
    expect(r.timing).toBe("flexible");
  });
});

describe("looksLikeSpam", () => {
  const now = 1_000_000;
  it("vangt gevuld lokaasveld, ontbrekende of te snelle start", () => {
    expect(looksLikeSpam("x", now - 60_000, now)).toBe(true);
    expect(looksLikeSpam("", undefined, now)).toBe(true);
    expect(looksLikeSpam("", now - (MIN_FILL_MS - 1), now)).toBe(true);
  });
  it("laat een normaal ingevuld formulier door", () => {
    expect(looksLikeSpam("", now - 60_000, now)).toBe(false);
  });
});

describe("landingspage", () => {
  it("rewrite alleen de voorpagina van het landingsdomein", () => {
    expect(landingRewrite("dalfonwork.shop", "/")).toBe("/digital");
    expect(landingRewrite("WWW.dalfonwork.shop:443", "/")).toBe("/digital");
    expect(landingRewrite("dalfonwork.shop", "/login")).toBeNull();
    expect(landingRewrite("dashboard.vercel.app", "/")).toBeNull();
    expect(landingRewrite(null, "/")).toBeNull();
  });
  it("/digital is publiek, /aanvragen alleen voor de admin", () => {
    expect(isPublicPath("/digital")).toBe(true);
    expect(isPublicPath("/aanvragen")).toBe(false);
    expect(routeNeed("/aanvragen")).toBe("admin");
  });
  it("heeft diensten met inhoud", () => {
    expect(SERVICES.length).toBeGreaterThanOrEqual(4);
    for (const s of SERVICES) expect(s.points.length).toBeGreaterThan(0);
  });
  it("groepeert open en afgehandelde aanvragen", () => {
    const base = { id: "1", name: "a", email: "a@b.c", company: null, phone: null, kind: "app", budget: "unknown", timing: "asap", description: "x".repeat(20), note: null, created_at: "" } as const;
    const g = groupAanvragen([
      { ...base, status: "new" },
      { ...base, status: "won" },
      { ...base, status: "quoted" },
    ] as Aanvraag[]);
    expect(g.open).toHaveLength(2);
    expect(g.closed).toHaveLength(1);
  });
});
