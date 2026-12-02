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
  type WiseBalanceEur,
  type WiseTotals,
} from "./rules";

const TIMEOUT_MS = 6000;
const MAX_BYTES = 500_000;
/** Saldo hooguit elke minuut opnieuw ophalen. */
const BALANCE_REVALIDATE_S = 60;
/** Profiel en koersen veranderen trager. */
const SLOW_REVALIDATE_S = 15 * 60;

export type WiseAccount = { balances: WiseBalanceEur[]; totals: WiseTotals; fetchedAt: string };
export type WiseResult = { state: "ok"; data: WiseAccount } | { state: "off" | "error"; detail: string };

type Get = { ok: true; json: unknown } | { ok: false; detail: string };

/**
 * Enige plek die met Wise praat, en alleen om te LEZEN:
 * - uitsluitend GET naar api.wise.com: je profiel, je saldi en wisselkoersen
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

/** Je Wise-saldi (rekeningen en potjes), omgerekend naar euro. */
export async function loadWiseAccount(): Promise<WiseResult> {
  // De token is van de beheerder: andere gebruikers zien nooit zijn saldo.
  const viewer = await getAuthorizedUser();
  if (!viewer?.isAdmin) return { state: "off", detail: "Alleen voor de beheerder" };

  const token = wiseToken();
  if (!token) return { state: "off", detail: "WISE_API_TOKEN ontbreekt in Vercel" };

  let profileId = wiseProfileId();
  if (!profileId) {
    const p = await wiseGet(token, "/v2/profiles", SLOW_REVALIDATE_S);
    if (!p.ok) return { state: "error", detail: p.detail };
    profileId = pickProfileId(p.json) ?? undefined;
    if (!profileId) return { state: "error", detail: "Geen Wise-profiel gevonden bij deze token" };
  }

  const b = await wiseGet(token, `/v4/profiles/${encodeURIComponent(profileId)}/balances?types=STANDARD,SAVINGS`, BALANCE_REVALIDATE_S);
  if (!b.ok) return { state: "error", detail: b.detail };
  const balances = parseBalances(b.json);
  if (!balances) return { state: "error", detail: "Antwoord van Wise niet begrepen" };

  const currencies = currenciesToConvert(balances);
  const rates = Object.fromEntries(
    await Promise.all(
      currencies.map(async (c) => {
        const r = await wiseGet(token, `/v1/rates?source=${c}&target=EUR`, SLOW_REVALIDATE_S);
        return [c, r.ok ? parseRate(r.json, c) : null] as const;
      }),
    ),
  );

  const converted = toEur(balances, rates);
  return { state: "ok", data: { balances: converted, totals: wiseTotals(converted), fetchedAt: new Date().toISOString() } };
}
