import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CATEGORIES, URGENCIES, countByCategory, gmailHref, groupMails, replyHref, type Mail } from "@/lib/mails/logic";

const mail = (id: string, over: Partial<Mail> = {}): Mail => ({
  id, message_id: `<${id}@x.be>`, received_at: "2026-12-23T10:00:00Z", from_name: null, from_address: "a@b.be", reply_to: null,
  subject: id, body: null, category: "overig", urgency: "normaal", summary: null, action: null, sorted: true, status: "new",
  processed_at: null, ...over,
});

describe("gesorteerde mails", () => {
  const mails = [
    mail("oud", { received_at: "2026-12-22T10:00:00Z" }),
    mail("reclame", { category: "reclame", urgency: "laag" }),
    mail("demo", { category: "aanvraag", urgency: "dringend" }),
    mail("nieuw"),
    mail("klaar", { status: "done", processed_at: "2026-12-23T11:00:00Z" }),
  ];

  it("zet dringend eerst en binnen een groep de nieuwste eerst", () => {
    const g = groupMails(mails);
    expect(g.open.map((x) => [x.urgency, x.mails.map((m) => m.id)])).toEqual([
      ["dringend", ["demo"]],
      ["normaal", ["nieuw", "oud"]],
      ["laag", ["reclame"]],
    ]);
    expect(g.done.map((m) => m.id)).toEqual(["klaar"]);
  });

  it("filtert op categorie en telt alleen open mails", () => {
    expect(groupMails(mails, "aanvraag").open).toHaveLength(1);
    expect(groupMails(mails, "klant").open).toEqual([]);
    expect(countByCategory(mails)).toMatchObject({ aanvraag: 1, reclame: 1, overig: 2, klant: 0 });
  });

  it("antwoordt naar het antwoordadres en laat geen extra mailvelden inspuiten", () => {
    expect(replyHref(mail("Demo", { reply_to: "klant@zaak.be" }))).toBe("mailto:klant%40zaak.be?subject=Re%3A%20Demo");
    expect(replyHref(mail("x", { subject: "Re: x&bcc=y@z.be" }))).toBe("mailto:a%40b.be?subject=Re%3A%20x%26bcc%3Dy%40z.be");
  });

  it("zoekt de mail in Gmail op zonder haakjes", () => {
    expect(gmailHref("<abc@mail.gmail.com>")).toMatch(/#search\/rfc822msgid%3Aabc%40mail\.gmail\.com$/);
  });

  it("de database kent precies dezelfde categorieën en dringendheden, en laat je zelf niets toevoegen", () => {
    const sql = readFileSync(join(__dirname, "../supabase/migrations/20261223010000_mails.sql"), "utf8");
    const list = (v: readonly string[]) => v.map((x) => `'${x}'`).join(", ");
    expect(sql).toContain(`category in (${list(CATEGORIES)})`);
    expect(sql).toContain(`urgency in (${list(URGENCIES)})`);
    expect(sql).not.toMatch(/grant[^;]*insert[^;]*to (anon|authenticated)/);
  });
});
