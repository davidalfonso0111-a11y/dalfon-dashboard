import { OUTCOME_LABEL, outcomeOf } from "@/lib/trading/logic";
import { z } from "zod";
import { isValidISODate } from "@/lib/dates";
import { hasNoControlChars, isValidEmail } from "@/lib/ai-inbox/logic";

/** Pure hulpfuncties voor de bot-adressen: periodes, afronden, samenvatten. */

export const BOT_TOPICS = ["taken", "ideeen", "projecten", "betalingen", "nieuws", "trading", "postvak"] as const;
export type BotTopic = (typeof BOT_TOPICS)[number];

export function isTopic(value: string): value is BotTopic {
  return (BOT_TOPICS as readonly string[]).includes(value);
}

const WEEKDAYS_NL = ["zondag", "maandag", "dinsdag", "woensdag", "donderdag", "vrijdag", "zaterdag"] as const;

/** Nederlandse naam van de weekdag, zodat het model die niet zelf hoeft uit te rekenen. */
export function weekdayNl(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return WEEKDAYS_NL[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
}

export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/** Maandag van de week waarin `iso` valt. */
export function mondayOf(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dow = (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7; // ma = 0
  return addDays(iso, -dow);
}

export const PERIODS = [
  "today",
  "yesterday",
  "this_week",
  "last_week",
  "last_7_days",
  "last_30_days",
  "this_month",
  "last_month",
] as const;
export type Period = (typeof PERIODS)[number];

export const MAX_RANGE_DAYS = 400;
const DEFAULT_PERIOD: Period = "last_7_days";

function monthRange(ym: string): { from: string; to: string } {
  const [y, m] = ym.split("-").map(Number);
  const from = `${ym}-01`;
  const to = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
  return { from, to };
}

export function periodRange(period: Period, today: string): { from: string; to: string } {
  switch (period) {
    case "today":
      return { from: today, to: today };
    case "yesterday": {
      const d = addDays(today, -1);
      return { from: d, to: d };
    }
    case "this_week": {
      const from = mondayOf(today);
      return { from, to: addDays(from, 6) };
    }
    case "last_week": {
      const from = addDays(mondayOf(today), -7);
      return { from, to: addDays(from, 6) };
    }
    case "last_7_days":
      return { from: addDays(today, -6), to: today };
    case "last_30_days":
      return { from: addDays(today, -29), to: today };
    case "this_month":
      return monthRange(today.slice(0, 7));
    case "last_month": {
      const y = Number(today.slice(0, 4));
      const m = Number(today.slice(5, 7));
      const prev = m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
      return monthRange(prev);
    }
  }
}

export type RangeResult = { ok: true; from: string; to: string } | { ok: false; error: string };

/** from/to hebben voorrang op period; zonder iets: laatste 7 dagen. */
export function parseRange(
  params: { from?: string | null; to?: string | null; period?: string | null },
  today: string,
): RangeResult {
  const from = params.from?.trim() || null;
  const to = params.to?.trim() || null;

  if (from || to) {
    const f = from ?? to!;
    const t = to ?? from!;
    if (!isValidISODate(f) || !isValidISODate(t)) return { ok: false, error: "from en to moeten YYYY-MM-DD zijn" };
    if (f > t) return { ok: false, error: "from mag niet na to liggen" };
    const span = (Date.parse(t) - Date.parse(f)) / 86_400_000;
    if (span > MAX_RANGE_DAYS) return { ok: false, error: `maximaal ${MAX_RANGE_DAYS} dagen per vraag` };
    return { ok: true, from: f, to: t };
  }

  const name = params.period?.trim() || DEFAULT_PERIOD;
  if (!(PERIODS as readonly string[]).includes(name)) {
    return { ok: false, error: `onbekende period, kies uit: ${PERIODS.join(", ")}` };
  }
  return { ok: true, ...periodRange(name as Period, today) };
}

export function eur(cents: number | null | undefined): number | null {
  return typeof cents === "number" ? Math.round(cents) / 100 : null;
}

export function trimText(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const t = value.trim();
  if (t === "") return null;
  return t.length > max ? `${t.slice(0, max)}…` : t;
}

export type TradeRow = { trade_date: string; pnl_cents: number; breakeven?: boolean | null; note: string | null };

export function summarizeTrades(rows: TradeRow[]) {
  const byDay = new Map<string, TradeRow[]>();
  for (const r of rows) {
    const list = byDay.get(r.trade_date) ?? [];
    list.push(r);
    byDay.set(r.trade_date, list);
  }
  const days = [...byDay.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, trades]) => ({
      date,
      weekday: weekdayNl(date),
      total_usd: eur(trades.reduce((n, t) => n + t.pnl_cents, 0)) ?? 0,
      trades: trades.map((t) => ({
        pnl_usd: eur(t.pnl_cents) ?? 0,
        outcome: OUTCOME_LABEL[outcomeOf(t.pnl_cents, t.breakeven === true)],
        note: trimText(t.note, 1500),
      })),
    }));

  const green = days.filter((d) => d.total_usd > 0);
  const red = days.filter((d) => d.total_usd < 0);
  const best = days.length ? days.reduce((a, b) => (b.total_usd > a.total_usd ? b : a)) : null;
  const worst = days.length ? days.reduce((a, b) => (b.total_usd < a.total_usd ? b : a)) : null;

  return {
    summary: {
      trades: rows.length,
      trading_days: days.length,
      total_usd: Math.round(days.reduce((n, d) => n + d.total_usd, 0) * 100) / 100,
      green_days: green.length,
      red_days: red.length,
      best_day: best ? { date: best.date, total_usd: best.total_usd } : null,
      worst_day: worst ? { date: worst.date, total_usd: worst.total_usd } : null,
    },
    days,
  };
}

/* ---------- AI-postvak: wat de bot mag toevoegen ---------- */

export const INBOX_DAILY_LIMIT = 30;
/** Maximaal zoveel mails per 24 uur echt versturen (door jouw klik). */
export const MAIL_DAILY_LIMIT = 10;
export const INBOX_OPEN_LIMIT = 100;

const KIND_ALIASES: Record<string, "task" | "idea" | "note" | "email"> = {
  task: "task",
  taak: "task",
  idea: "idea",
  idee: "idea",
  note: "note",
  notitie: "note",
  email: "email",
  mail: "email",
};

export type InboxEntry = {
  kind: "task" | "idea" | "note" | "email";
  title: string;
  body: string | null;
  due_date: string | null;
  to_address: string | null;
};

const entrySchema = z.object({
  kind: z.preprocess(
    (v) => (typeof v === "string" ? KIND_ALIASES[v.trim().toLowerCase()] : v),
    z.enum(["task", "idea", "note", "email"], { message: "kind moet task, idea, note of email zijn" }),
  ),
  title: z.string({ message: "title ontbreekt" }).trim().min(1, "title ontbreekt").max(120, "title is maximaal 120 tekens"),
  text: z.string().max(2000, "text is maximaal 2000 tekens").nullish(),
  due_date: z.string().nullish(),
  to: z.string().nullish(),
});

export function parseInboxEntry(json: unknown): { ok: true; entry: InboxEntry } | { ok: false; error: string } {
  if (typeof json !== "object" || json === null || Array.isArray(json)) return { ok: false, error: "verwacht een JSON-object" };
  const parsed = entrySchema.safeParse(json);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "ongeldige invoer" };

  const dueRaw = parsed.data.due_date?.trim() || null;
  if (dueRaw && (!isValidISODate(dueRaw) || dueRaw < "2000-01-01" || dueRaw > "2100-12-31")) {
    return { ok: false, error: "due_date moet YYYY-MM-DD zijn" };
  }
  const text = parsed.data.text?.trim() || null;
  const kind = parsed.data.kind;

  let to: string | null = null;
  if (kind === "email") {
    to = parsed.data.to?.trim() || null;
    if (!to || !isValidEmail(to) || !hasNoControlChars(to)) return { ok: false, error: "to moet een geldig e-mailadres zijn" };
    if (!hasNoControlChars(parsed.data.title)) return { ok: false, error: "title (het onderwerp) mag geen regeleinden bevatten" };
    if (!text) return { ok: false, error: "text (de mailtekst) ontbreekt" };
  }

  return {
    ok: true,
    entry: {
      kind,
      title: parsed.data.title,
      body: text,
      // Een deadline heeft alleen bij een taak betekenis.
      due_date: kind === "task" ? dueRaw : null,
      to_address: to,
    },
  };
}

/** Te veel voorstellen? Maximaal 30 per 24 uur en 100 onbeoordeelde tegelijk. */
export function inboxLimitReached(rows: { status: string; created_at: string }[], now: Date): boolean {
  const dayAgo = now.getTime() - 24 * 3600 * 1000;
  const last24h = rows.filter((r) => new Date(r.created_at).getTime() > dayAgo).length;
  const open = rows.filter((r) => r.status === "new").length;
  return last24h >= INBOX_DAILY_LIMIT || open >= INBOX_OPEN_LIMIT;
}
