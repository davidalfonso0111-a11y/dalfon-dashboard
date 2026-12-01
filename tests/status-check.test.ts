import { describe, expect, it } from "vitest";
import {
  checkTarget,
  classifyHttpStatus,
  describeNetworkError,
  validateCheckUrl,
} from "@/lib/status/check-rules";

describe("validateCheckUrl", () => {
  it("accepteert gewone https-adressen en normaliseert ze", () => {
    expect(validateCheckUrl("https://oronerotemse.be")).toEqual({
      ok: true,
      url: "https://oronerotemse.be/",
    });
    expect(validateCheckUrl("  https://admin.oronerotemse.be/admin/login  ")).toEqual({
      ok: true,
      url: "https://admin.oronerotemse.be/admin/login",
    });
    expect(validateCheckUrl("https://courierapi-production-7e7d.up.railway.app/").ok).toBe(true);
    expect(validateCheckUrl("https://EXAMPLE.com:443/x").ok).toBe(true);
  });

  it("weigert alles behalve https", () => {
    for (const bad of [
      "http://oronerotemse.be",
      "ftp://oronerotemse.be",
      "javascript:alert(1)",
      "file:///etc/passwd",
      "oronerotemse.be",
      "",
      "   ",
      "niet een url",
    ]) {
      expect(validateCheckUrl(bad).ok, bad).toBe(false);
    }
  });

  it("weigert IP-adressen, ook in verkapte vorm (geen interne netwerken aftasten)", () => {
    for (const bad of [
      "https://127.0.0.1/",
      "https://10.0.0.5/",
      "https://192.168.1.1/admin",
      "https://169.254.169.254/latest/meta-data",
      "https://2130706433/", // decimale vorm van 127.0.0.1
      "https://0x7f000001/", // hexadecimale vorm
      "https://[::1]/",
      "https://[fd00::1]/",
    ]) {
      expect(validateCheckUrl(bad).ok, bad).toBe(false);
    }
  });

  it("weigert interne namen, andere poorten en logins in de URL", () => {
    for (const bad of [
      "https://localhost/",
      "https://intern/",
      "https://printer.local/",
      "https://nas.lan/",
      "https://service.internal/",
      "https://oronerotemse.be:8443/",
      "https://gebruiker:wachtwoord@oronerotemse.be/",
    ]) {
      expect(validateCheckUrl(bad).ok, bad).toBe(false);
    }
  });

  it("weigert te lange adressen", () => {
    expect(validateCheckUrl(`https://example.com/${"a".repeat(500)}`).ok).toBe(false);
  });
});

describe("checkTarget", () => {
  it("n8n wordt gecontroleerd op /healthz van hetzelfde domein", () => {
    expect(checkTarget("n8n", "https://n8n.abtest.website/signin")).toBe(
      "https://n8n.abtest.website/healthz",
    );
  });

  it("andere types worden gecontroleerd op precies het opgegeven adres", () => {
    expect(checkTarget("website", "https://tekerv2.vercel.app/")).toBe(
      "https://tekerv2.vercel.app/",
    );
    expect(checkTarget("admin", "https://admin.oronerotemse.be/admin/login")).toBe(
      "https://admin.oronerotemse.be/admin/login",
    );
  });
});

describe("classifyHttpStatus", () => {
  it("antwoord van de server betekent online", () => {
    for (const code of [200, 204, 301, 302, 307, 401, 403, 405, 429]) {
      expect(classifyHttpStatus(code), String(code)).toBe("ok");
    }
  });

  it("fouten en verdwenen pagina's tellen als niet online", () => {
    for (const code of [400, 404, 410, 500, 502, 503, 504, 521]) {
      expect(classifyHttpStatus(code), String(code)).toBe("down");
    }
  });
});

describe("describeNetworkError", () => {
  it("geeft duidelijke uitleg per fout", () => {
    expect(describeNetworkError(undefined, "TimeoutError")).toBe("Geen antwoord (time-out)");
    expect(describeNetworkError("ENOTFOUND")).toBe("Domein niet gevonden");
    expect(describeNetworkError("ECONNREFUSED")).toBe("Verbinding geweigerd");
    expect(describeNetworkError("CERT_HAS_EXPIRED")).toBe("Certificaat verlopen");
    expect(describeNetworkError("IETS_ANDERS")).toBe("Geen verbinding");
    expect(describeNetworkError(undefined)).toBe("Geen verbinding");
  });
});
