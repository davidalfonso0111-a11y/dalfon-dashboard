import { describe, expect, it } from "vitest";
import { leadSchema, looksLikeSpam, MIN_FILL_MS } from "../src/lib/aanvragen/schema";
import { detailLines, groupLeads, appLoginRedirect, landingRewrite, type Lead } from "../src/lib/aanvragen/logic";
import { isPublicPath, routeNeed } from "../src/lib/auth-rules";

const valid = {
  source: "assistant",
  name: " Jan ",
  email: "jan@voorbeeld.be",
  kind: "webshop",
  budget: "2500-7500",
  timing: "asap",
  details: { type: "Webshop", brand: "Deels" },
};

describe("leadSchema", () => {
  it("accepteert een lead uit de assistent en maakt lege velden null", () => {
    const r = leadSchema.parse(valid);
    expect(r.name).toBe("Jan");
    expect(r.company).toBeNull();
    expect(r.message).toBeNull();
    expect(r.details).toEqual({ type: "Webshop", brand: "Deels" });
  });
  it("weigert ongeldig e-mailadres, onbekende soort en rare detailsleutels", () => {
    expect(leadSchema.safeParse({ ...valid, email: "geen" }).success).toBe(false);
    expect(leadSchema.safeParse({ ...valid, kind: "hack" }).success).toBe(false);
    expect(leadSchema.safeParse({ ...valid, details: { "Bad Key": "x" } }).success).toBe(false);
    const many = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`k${i}`, "x"]));
    expect(leadSchema.safeParse({ ...valid, details: many }).success).toBe(false);
  });
  it("valt bij onbekende bron, budget of timing terug op de standaard", () => {
    const r = leadSchema.parse({ ...valid, source: "x", budget: "x", timing: "y" });
    expect(r.source).toBe("form");
    expect(r.budget).toBe("unknown");
    expect(r.timing).toBe("unknown");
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

describe("homepage en leads", () => {
  it("rewrite alleen de voorpagina van het landingsdomein", () => {
    expect(landingRewrite("dalfonwork.shop", "/")).toBe("/digital");
    expect(landingRewrite("WWW.dalfonwork.shop:443", "/")).toBe("/digital");
    expect(landingRewrite("dalfonwork.shop", "/login")).toBeNull();
    expect(landingRewrite("dashboard.vercel.app", "/")).toBeNull();
    expect(landingRewrite(null, "/")).toBeNull();
  });
  it("/digital en /api/lead zijn publiek, /aanvragen alleen voor de admin", () => {
    expect(isPublicPath("/digital")).toBe(true);
    expect(isPublicPath("/api/lead")).toBe(true);
    expect(isPublicPath("/api/leads-export")).toBe(false);
    expect(isPublicPath("/aanvragen")).toBe(false);
    expect(routeNeed("/aanvragen")).toBe("admin");
  });
  it("groepeert open en afgehandelde leads", () => {
    const base = { id: "1", source: "form", name: "a", email: "a@b.c", company: null, phone: null, kind: "app", budget: "unknown", timing: "asap", message: null, details: {}, note: null, created_at: "" } as const;
    const g = groupLeads([
      { ...base, status: "new" },
      { ...base, status: "won" },
      { ...base, status: "quoted" },
    ] as Lead[]);
    expect(g.open).toHaveLength(2);
    expect(g.closed).toHaveLength(1);
  });
  it("toont alleen tekstdetails", () => {
    expect(detailLines({ a: "Webshop", b: "", c: 3 })).toEqual([{ key: "a", value: "Webshop" }]);
    expect(detailLines(null)).toEqual([]);
  });
});

describe("inloggen op het landingsdomein", () => {
  it("gaat naar het dashboarddomein, de rest blijft", () => {
    expect(appLoginRedirect("dalfonwork.shop", "/login")).toBe("https://app.dalfonwork.shop/login");
    expect(appLoginRedirect("WWW.dalfonwork.shop:443", "/wachtwoord-vergeten")).toBe("https://app.dalfonwork.shop/wachtwoord-vergeten");
    expect(appLoginRedirect("app.dalfonwork.shop", "/login")).toBeNull();
    expect(appLoginRedirect("dalfonwork.shop", "/digital")).toBeNull();
  });
});
