import { describe, expect, it } from "vitest";
import {
  isAllowedUser,
  isPublicPath,
  safeRedirectPath,
} from "@/lib/auth-rules";

const ME = "3f2a8c1e-9b7d-4c6e-a1f0-5d4e3c2b1a09";
const OTHER = "11111111-2222-4333-8444-555555555555";

describe("isAllowedUser", () => {
  it("laat alleen de ingestelde gebruiker toe", () => {
    expect(isAllowedUser(ME, ME)).toBe(true);
    expect(isAllowedUser(ME.toUpperCase(), ME)).toBe(true);
    expect(isAllowedUser(OTHER, ME)).toBe(false);
  });

  it("faalt gesloten als de toegelaten ID ontbreekt of ongeldig is", () => {
    expect(isAllowedUser(ME, undefined)).toBe(false);
    expect(isAllowedUser(ME, "")).toBe(false);
    expect(isAllowedUser(ME, "*")).toBe(false);
    expect(isAllowedUser("", "")).toBe(false);
    expect(isAllowedUser("abc", "abc")).toBe(false);
  });

  it("weigert zonder gebruiker", () => {
    expect(isAllowedUser(null, ME)).toBe(false);
    expect(isAllowedUser(undefined, ME)).toBe(false);
  });
});

describe("isPublicPath", () => {
  it("alleen login, wachtwoord-vergeten en de e-mailcallback zijn publiek", () => {
    expect(isPublicPath("/login")).toBe(true);
    expect(isPublicPath("/wachtwoord-vergeten")).toBe(true);
    expect(isPublicPath("/auth/callback")).toBe(true);
    // De bot-adressen controleren zelf een geheime sleutel.
    expect(isPublicPath("/api/bot/taken")).toBe(true);
  });

  it("alle andere pagina's zijn beschermd", () => {
    for (const p of ["/", "/taken", "/trading", "/projecten", "/n8n", "/wachtwoord-instellen", "/loginx", "/login-admin", "/api", "/api/botx", "/api/other"]) {
      expect(isPublicPath(p)).toBe(false);
    }
  });
});

describe("safeRedirectPath", () => {
  it("laat interne paden door", () => {
    expect(safeRedirectPath("/wachtwoord-instellen")).toBe("/wachtwoord-instellen");
  });

  it("blokkeert doorverwijzingen naar andere domeinen", () => {
    expect(safeRedirectPath("https://kwaadaardig.example")).toBe("/");
    expect(safeRedirectPath("//kwaadaardig.example")).toBe("/");
    expect(safeRedirectPath("/\\kwaadaardig.example")).toBe("/");
    expect(safeRedirectPath("/ok\r\nSet-Cookie: x")).toBe("/");
    expect(safeRedirectPath(null)).toBe("/");
  });
});
