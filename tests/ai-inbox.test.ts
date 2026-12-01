import { describe, expect, it } from "vitest";
import { groupInbox, isActionable, isValidEmail, sendingIsStale, type InboxItem } from "@/lib/ai-inbox/logic";
import { INBOX_DAILY_LIMIT, INBOX_OPEN_LIMIT, inboxLimitReached, parseInboxEntry } from "@/lib/bot/logic";

const item = (id: string, status: InboxItem["status"], created_at: string, processed_at: string | null = null): InboxItem => ({
  id, kind: "task", title: id, body: null, due_date: null, status, processed_at, created_at, to_address: null, send_error: null, sent_at: null,
});

describe("AI-postvak: indelen", () => {
  it("nieuwe voorstellen oudste eerst, verwerkte laatst verwerkt eerst", () => {
    const g = groupInbox([
      item("b", "new", "2026-10-31T10:00:00Z"),
      item("a", "new", "2026-10-30T10:00:00Z"),
      item("x", "accepted", "2026-10-01T10:00:00Z", "2026-10-31T09:00:00Z"),
      item("y", "dismissed", "2026-10-02T10:00:00Z", "2026-10-31T11:00:00Z"),
    ]);
    expect(g.fresh.map((i) => i.id)).toEqual(["a", "b"]);
    expect(g.handled.map((i) => i.id)).toEqual(["y", "x"]);
  });
});

describe("AI-postvak: wat de bot mag toevoegen", () => {
  it("accepteert een taak met deadline en neemt Nederlandse namen over", () => {
    const r = parseInboxEntry({ kind: "taak", title: "  Bel de boekhouder ", text: "  over btw ", due_date: "2026-11-05" });
    expect(r).toEqual({ ok: true, entry: { kind: "task", title: "Bel de boekhouder", body: "over btw", due_date: "2026-11-05", to_address: null } });
  });

  it("negeert een deadline bij ideeën en notities en maakt lege tekst null", () => {
    const r = parseInboxEntry({ kind: "idea", title: "Dashboard-widget", text: "  ", due_date: "2026-11-05" });
    expect(r).toEqual({ ok: true, entry: { kind: "idea", title: "Dashboard-widget", body: null, due_date: null, to_address: null } });
  });

  it("weigert ongeldige invoer", () => {
    expect(parseInboxEntry(null).ok).toBe(false);
    expect(parseInboxEntry([]).ok).toBe(false);
    expect(parseInboxEntry({ kind: "trade", title: "x" }).ok).toBe(false);
    expect(parseInboxEntry({ kind: "task", title: " " }).ok).toBe(false);
    expect(parseInboxEntry({ kind: "task", title: "x".repeat(121) }).ok).toBe(false);
    expect(parseInboxEntry({ kind: "note", title: "x", text: "y".repeat(2001) }).ok).toBe(false);
    expect(parseInboxEntry({ kind: "task", title: "x", due_date: "2026-02-31" }).ok).toBe(false);
    expect(parseInboxEntry({ kind: "task", title: "x", due_date: "morgen" }).ok).toBe(false);
  });

  it("kent geen velden waarmee je elders kunt schrijven", () => {
    const r = parseInboxEntry({ kind: "task", title: "x", user_id: "andere", status: "accepted", table: "trades" });
    expect(r.ok && Object.keys(r.entry).sort()).toEqual(["body", "due_date", "kind", "title", "to_address"]);
  });

  it("begrenst het aantal voorstellen", () => {
    const now = new Date("2026-10-31T12:00:00Z");
    const recent = (n: number, status = "accepted") =>
      Array.from({ length: n }, () => ({ status, created_at: "2026-10-31T10:00:00Z" }));
    expect(inboxLimitReached(recent(INBOX_DAILY_LIMIT - 1), now)).toBe(false);
    expect(inboxLimitReached(recent(INBOX_DAILY_LIMIT), now)).toBe(true);
    const old = Array.from({ length: INBOX_OPEN_LIMIT }, () => ({ status: "new", created_at: "2026-09-01T10:00:00Z" }));
    expect(inboxLimitReached(old, now)).toBe(true);
    expect(inboxLimitReached(old.slice(1), now)).toBe(false);
  });
});

describe("AI-postvak: mailconcepten", () => {
  it("accepteert een mailconcept met geldig adres", () => {
    const r = parseInboxEntry({ kind: "mail", title: " Offerte ", text: " Hallo ", to: " iemand@voorbeeld.be ", due_date: "2026-11-05" });
    expect(r).toEqual({
      ok: true,
      entry: { kind: "email", title: "Offerte", body: "Hallo", due_date: null, to_address: "iemand@voorbeeld.be" },
    });
  });

  it("weigert mails zonder geldig adres, tekst of met regeleinden in het onderwerp", () => {
    expect(parseInboxEntry({ kind: "email", title: "x", text: "y" }).ok).toBe(false);
    expect(parseInboxEntry({ kind: "email", title: "x", text: "y", to: "geen-adres" }).ok).toBe(false);
    expect(parseInboxEntry({ kind: "email", title: "x", text: "y", to: "a@b.be\nbcc: c@d.be" }).ok).toBe(false);
    expect(parseInboxEntry({ kind: "email", title: "x", to: "a@b.be" }).ok).toBe(false);
    expect(parseInboxEntry({ kind: "email", title: "x\nBcc: z@z.be", text: "y", to: "a@b.be" }).ok).toBe(false);
  });

  it("valideert e-mailadressen", () => {
    expect(isValidEmail("a@b.be")).toBe(true);
    expect(isValidEmail("a b@c.be")).toBe(false);
    expect(isValidEmail("a@b")).toBe(false);
  });

  it("toont mislukte en lopende verzendingen als te beoordelen", () => {
    expect(isActionable("new")).toBe(true);
    expect(isActionable("failed")).toBe(true);
    expect(isActionable("sending")).toBe(true);
    expect(isActionable("sent")).toBe(false);
  });

  it("herkent een vastgelopen verzending", () => {
    const now = new Date("2026-10-31T12:00:00Z");
    expect(sendingIsStale("2026-10-31T11:50:00Z", now)).toBe(true);
    expect(sendingIsStale("2026-10-31T11:58:00Z", now)).toBe(false);
  });
});
