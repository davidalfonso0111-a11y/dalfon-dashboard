import "server-only";
import { daysBetween, todayISO } from "@/lib/dates";
import { loadForexEvents } from "@/lib/forex/client";
import { todaysEvents } from "@/lib/forex/rules";
import { groupPayments, type Payment } from "@/lib/payments/logic";
import { groupTasks, type Task } from "@/lib/tasks/logic";
import { botAddInbox, botSelect } from "./db";
import { eur, INBOX_DAILY_LIMIT, parseInboxEntry, parseRange, summarizeTrades, trimText, weekdayNl, type BotTopic, type TradeRow } from "./logic";

/**
 * Antwoorden voor de bot, alleen-lezen. Elk antwoord bevat `today` (Belgische datum), zodat
 * het model weet wat "vandaag", "gisteren" of "vorige week" betekent.
 */

export type BotAnswer = { status: 200 | 400 | 429 | 502; body: Record<string, unknown> };

const fail = (): BotAnswer => ({ status: 502, body: { error: "Gegevens ophalen mislukt" } });
const ok = (today: string, body: Record<string, unknown>): BotAnswer => ({ status: 200, body: { today, today_weekday: weekdayNl(today), ...body } });

export async function answer(topic: BotTopic, params: URLSearchParams): Promise<BotAnswer> {
  const today = todayISO();

  switch (topic) {
    case "taken": {
      const r = await botSelect("tasks", "id, title, due_date, completed_at, created_at", {
        limit: 1000,
        order: ["created_at", false],
      });
      if (!r.ok) return fail();
      const g = groupTasks(r.rows as unknown as Task[], today);
      const pick = (t: Task) => ({ title: t.title, due_date: t.due_date });
      return ok(today, {
        overdue: g.overdue.map(pick),
        due_today: g.today.map(pick),
        upcoming: g.upcoming.slice(0, 50).map(pick),
        no_date: g.someday.slice(0, 50).map(pick),
        recently_completed: g.completed.slice(0, 15).map((t) => ({ title: t.title, completed_at: t.completed_at })),
      });
    }

    case "ideeen": {
      const r = await botSelect("ideas", "title, body, status, created_at", { limit: 300, order: ["created_at", false] });
      if (!r.ok) return fail();
      return ok(today, {
        ideas: r.rows.map((i) => ({
          title: i.title,
          text: trimText(i.body, 1500),
          status: i.status, // new | developed | dropped
          created_at: i.created_at,
        })),
      });
    }

    case "projecten": {
      const [projects, links] = await Promise.all([
        botSelect("projects", "id, name, github_repo, sort_order", { limit: 200, order: ["sort_order", true] }),
        botSelect("project_links", "project_id, label, url, kind, last_state, last_checked_at", {
          limit: 1000,
          order: ["sort_order", true],
        }),
      ]);
      if (!projects.ok || !links.ok) return fail();
      return ok(today, {
        projects: projects.rows.map((p) => ({
          name: p.name,
          github_repo: p.github_repo ?? null,
          parts: links.rows
            .filter((l) => l.project_id === p.id)
            .map((l) => ({
              label: l.label,
              kind: l.kind,
              url: l.url,
              online: l.last_state === "ok" ? true : l.last_state === "down" ? false : null,
              last_checked_at: l.last_checked_at ?? null,
            })),
        })),
      });
    }

    case "betalingen": {
      const r = await botSelect("payments", "id, name, amount_cents, due_date, repeat, anchor_day, paid_at, created_at", {
        limit: 1000,
        order: ["due_date", true],
      });
      if (!r.ok) return fail();
      const g = groupPayments(r.rows as unknown as Payment[], today);
      const pick = (p: Payment) => ({
        name: p.name,
        amount_eur: eur(p.amount_cents),
        due_date: p.due_date,
        days_until: daysBetween(today, p.due_date), // negatief = te laat
        repeat: p.repeat, // none | monthly | yearly
      });
      return ok(today, {
        overdue: g.overdue.map(pick),
        next_7_days: g.soon.map(pick),
        later: g.later.slice(0, 60).map(pick),
        recently_paid: g.paid.slice(0, 15).map((p) => ({ name: p.name, amount_eur: eur(p.amount_cents), paid_at: p.paid_at })),
      });
    }

    case "nieuws": {
      const date = params.get("date")?.trim() || today;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { status: 400, body: { error: "date moet YYYY-MM-DD zijn" } };
      const feed = await loadForexEvents(today);
      if (!feed.ok) return fail();
      const events = todaysEvents(feed.data, date);
      return ok(today, {
        date,
        note: "USD-events in Belgische tijd. De kalender dekt alleen de lopende week. impact: high = rood, medium = oranje, low = geel.",
        weekday: weekdayNl(date),
        events: events.map((e) => ({
          title: e.title,
          impact: e.impact,
          time_brussels:
            e.impact === "holiday"
              ? null
              : new Intl.DateTimeFormat("nl-BE", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Brussels" }).format(new Date(e.at)),
        })),
      });
    }

    case "postvak": {
      const r = await botSelect("ai_inbox", "kind, title, body, due_date, to_address, status, created_at", {
        limit: 200,
        order: ["created_at", false],
      });
      if (!r.ok) return fail();
      return ok(today, {
        note: "Dit is het AI-postvak: voorstellen die jij hebt klaargezet. Axel keurt ze zelf goed of negeert ze. status: new = wacht op beoordeling, sent = mail verstuurd, failed = versturen mislukt. Bij kind=email is title het onderwerp en to de ontvanger.",
        items: r.rows.map((i) => ({
          kind: i.kind,
          title: i.title,
          text: trimText(i.body, 1500),
          due_date: i.due_date ?? null,
          to: i.to_address ?? null,
          status: i.status,
          created_at: i.created_at,
        })),
      });
    }

    case "trading": {
      const range = parseRange(
        { from: params.get("from"), to: params.get("to"), period: params.get("period") },
        today,
      );
      if (!range.ok) return { status: 400, body: { error: range.error } };
      const r = await botSelect("trades", "trade_date, pnl_cents, breakeven, note", {
        limit: 2000,
        gte: ["trade_date", range.from],
        lte: ["trade_date", range.to],
        order: ["trade_date", true],
      });
      if (!r.ok) return fail();
      return ok(today, { range: { from: range.from, to: range.to }, currency: "USD", ...summarizeTrades(r.rows as unknown as TradeRow[]) });
    }
  }
}

/** Het enige schrijfpad van de bot: één voorstel in het AI-postvak. */
export async function addToInbox(json: unknown): Promise<BotAnswer> {
  const parsed = parseInboxEntry(json);
  if (!parsed.ok) return { status: 400, body: { error: parsed.error } };

  const result = await botAddInbox(parsed.entry);
  if (result.ok) {
    return {
      status: 200,
      body: { ok: true, message: parsed.entry.kind === "email"
        ? "Mailconcept staat in het AI-postvak. Het is NOG NIET verstuurd: Axel moet zelf op Verzenden klikken."
        : "Toegevoegd aan het AI-postvak. Axel moet het nog goedkeuren; het staat nog niet bij zijn taken of ideeën." },
    };
  }
  if (result.reason === "limit") {
    return { status: 429, body: { error: `Te veel voorstellen (maximaal ${INBOX_DAILY_LIMIT} per dag). Vraag Axel eerst zijn postvak te beoordelen.` } };
  }
  return fail();
}
