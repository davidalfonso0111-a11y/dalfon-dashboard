import "server-only";
import { getAuthorizedUser } from "@/lib/auth";
import { wiseProfileId, wiseToken } from "@/lib/env";
import {
  currenciesToConvert,
  describeWiseStatus,
  parseBalances,
  parseRate,
  pickProfileId,
  toEur,
  wiseTotals,
  MAX_CURRENCIES,
  WISE_HISTORY_START,
  parseActivitiesPage,
  transactionsToEur,
  type WiseBalanceEur,
  type WiseTotals,
  type WiseTransaction,
  type WiseTransactionEur,
} from "./rules";
import { todayISO } from "@/lib/dates";

const TIMEOUT_MS = 6000;
const MAX_BYTES = 500_000;
/** Saldo hooguit elke minuut opnieuw ophalen. */
const BALANCE_REVALIDATE_S = 60;
/** Profiel en koersen veranderen trager. */
const SLOW_REVALIDATE_S = 15 * 60;
/** Transacties hooguit om de 5 minuten opnieuw ophalen. */
const ACTIVITY_REVALIDATE_S = 5 * 60;
/** Hooguit zoveel pagina's van 100 transacties. */
const MAX_PAGES = 20;

/** Transacties sinds WISE_HISTORY_START; truncated = er waren er meer dan we ophaalden. */
export type WiseTransactions = { ok: true; data: WiseTransactionEur[]; truncated: boolean } | { ok: false; detail: string };

export type WiseAccount = {
  balances: WiseBalanceEur[];
  totals: WiseTotals;
  /** null als niet gevraagd. */
  transactions: WiseTransactions | null;
  fetchedAt: string;
};
export type WiseResult =
  | { state: "ok"; data: WiseAccount }
  | { state: "off"; detail: string }
  | { state: "error"; detail: string };

type Get = { ok: true; json: unknown } | { ok: false; detail: string };

/**
 * Enige plek die met Wise praat, en alleen om te LEZEN:
 * - uitsluitend GET naar api.wise.com: je profiel, je saldi, je activiteiten (transacties) en wisselkoersen
 * - geen body, redirects worden niet gevolgd, er wordt nooit geld verplaatst
 * - de token komt alleen uit de server-omgeving (WISE_API_TOKEN), nooit uit invoer, en gaat nooit naar de browser
 */
async function wiseGet(token: string, path: string, revalidate: number): Promise<Get> {
  try {
    const response = await fetch(`https://api.wise.com${path}`, {
      method: "GET",
      redirect: "manual",
      next: { revalidate },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {
        accept: "application/json",
        "user-agent": "DalfonDashboard-ReadOnly/1.0",
        authorization: `Bearer ${token}`,
      },
    });
    if (!response.ok) {
      void response.body?.cancel().catch(() => undefined);
      return { ok: false, detail: describeWiseStatus(response.status) };
    }
    const text = await response.text();
    if (text.length > MAX_BYTES) return { ok: false, detail: "Antwoord van Wise is te groot" };
    return { ok: true, json: JSON.parse(text) };
  } catch {
    return { ok: false, detail: "Wise niet bereikbaar" };
  }
}

async function loadRates(token: string, currencies: string[]): Promise<Record<string, number | null>> {
  return Object.fromEntries(
    await Promise.all(
      currencies.map(async (c) => {
        const r = await wiseGet(token, `/v1/rates?source=${c}&target=EUR`, SLOW_REVALIDATE_S);
        return [c, r.ok ? parseRate(r.json, c) : null] as const;
      }),
    ),
  );
}

/** Al je Wise-transacties sinds WISE_HISTORY_START, pagina per pagina (hooguit MAX_PAGES × 100). */
async function loadTransactions(token: string, profileId: string): Promise<WiseTransactions> {
  const since = encodeURIComponent(new Date(`${WISE_HISTORY_START}T00:00:00+02:00`).toISOString());
  const list: WiseTransaction[] = [];
  let cursor: string | null = null;
  for (let page = 0; page < MAX_PAGES; page++) {
    const next: string = cursor ? `&nextCursor=${encodeURIComponent(cursor)}` : "";
    const r = await wiseGet(token, `/v1/profiles/${encodeURIComponent(profileId)}/activities?since=${since}&size=100${next}`, ACTIVITY_REVALIDATE_S);
    if (!r.ok) return { ok: false, detail: r.detail };
    const parsed = parseActivitiesPage(r.json, (iso) => todayISO(new Date(iso)));
    if (!parsed) return { ok: false, detail: "Antwoord van Wise niet begrepen" };
    list.push(...parsed.transactions);
    cursor = parsed.cursor;
    if (!cursor) break;
  }
  const unique = [...new Map(list.map((t) => [t.id, t])).values()].filter((t) => t.date >= WISE_HISTORY_START);
  const currencies = [...new Set(unique.map((t) => t.currency).filter((c) => c !== "EUR"))].sort().slice(0, MAX_CURRENCIES);
  const rates = await loadRates(token, currencies);
  return {
    ok: true,
    data: transactionsToEur(unique, rates).sort((a, b) => b.date.localeCompare(a.date)),
    truncated: cursor !== null,
  };
}

/**
 * Je Wise-saldi (rekeningen en potjes), omgerekend naar euro.
 * Met `withTransactions` ook je inkomsten en uitgaven op Wise sinds WISE_HISTORY_START.
 */
export async function loadWiseAccount({ withTransactions = false, asOwner = false } = {}): Promise<WiseResult> {
  // De token is van de beheerder: andere gebruikers zien nooit zijn saldo.
  // asOwner: alleen voor het kwartaalbestand van Eunice, na controle van de bot-sleutel (geen login-sessie).
  const viewer = asOwner ? null : await getAuthorizedUser();
  if (!asOwner && !viewer?.isAdmin) return { state: "off", detail: "Alleen voor de beheerder" };

  const token = wiseToken();
  if (!token) return { state: "off", detail: "WISE_API_TOKEN ontbreekt in Vercel" };

  let profileId = wiseProfileId();
  if (!profileId) {
    const p = await wiseGet(token, "/v2/profiles", SLOW_REVALIDATE_S);
    if (!p.ok) return { state: "error", detail: p.detail };
    profileId = pickProfileId(p.json) ?? undefined;
    if (!profileId) return { state: "error", detail: "Geen Wise-profiel gevonden bij deze token" };
  }

  const [b, transactions] = await Promise.all([
    wiseGet(token, `/v4/profiles/${encodeURIComponent(profileId)}/balances?types=STANDARD,SAVINGS`, BALANCE_REVALIDATE_S),
    withTransactions ? loadTransactions(token, profileId) : Promise.resolve(null),
  ]);
  if (!b.ok) return { state: "error", detail: b.detail };
  const balances = parseBalances(b.json);
  if (!balances) return { state: "error", detail: "Antwoord van Wise niet begrepen" };

  const converted = toEur(balances, await loadRates(token, currenciesToConvert(balances)));
  return {
    state: "ok",
    data: { balances: converted, totals: wiseTotals(converted), transactions, fetchedAt: new Date().toISOString() },
  };
}
