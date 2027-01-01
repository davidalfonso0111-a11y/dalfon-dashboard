import "server-only";
import { headers } from "next/headers";
import { getAuthorizedUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { enableBankingKeys, siteUrl } from "@/lib/env";
import { WISE_HISTORY_START } from "@/lib/wise/rules";
import type { BankTx } from "@/lib/boekhouding/logic";
import { makeJwt, normalizePem, parseSession, parseTransactions, pickIng, type IngAccountRef } from "./rules";

/**
 * Enige plek die met Enable Banking praat, en alleen om je ING-rekening te LEZEN:
 * - POST /auth en POST /sessions om je toestemming te regelen (jij bevestigt zelf in ING)
 * - verder alleen GET (banken en transacties). Er bestaat hier geen betaalfunctie.
 * - de sleutel komt alleen uit de server-omgeving en gaat nooit naar de browser
 */
const BASE = "https://api.enablebanking.com";
const TIMEOUT_MS = 10_000;
const MAX_PAGES = 20;

type Res = { ok: true; json: unknown } | { ok: false; status: number };

async function call(path: string, body?: object, extra: Record<string, string> = {}): Promise<Res> {
  const keys = enableBankingKeys();
  if (!keys) return { ok: false, status: 0 };
  try {
    const jwt = makeJwt(keys.appId, normalizePem(keys.privateKey), Math.floor(Date.now() / 1000));
    const response = await fetch(`${BASE}${path}`, {
      method: body ? "POST" : "GET",
      body: body ? JSON.stringify(body) : undefined,
      redirect: "manual",
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { accept: "application/json", "content-type": "application/json", authorization: `Bearer ${jwt}`, ...extra },
    });
    if (!response.ok) {
      console.error("Enable Banking weigerde", { status: response.status, path: path.split("?")[0].split("/")[1] });
      void response.body?.cancel().catch(() => undefined);
      return { ok: false, status: response.status };
    }
    return { ok: true, json: await response.json() };
  } catch (error) {
    console.error("Enable Banking niet bereikbaar", { name: (error as Error).name });
    return { ok: false, status: 0 };
  }
}

const describe = (status: number) =>
  status === 0 ? "niet bereikbaar of sleutel ongeldig" : status === 401 ? "sleutel geweigerd" : status === 429 ? "te vaak opgevraagd, probeer later" : `fout ${status}`;

export const ingRedirectUrl = () => `${siteUrl()}/boekhouding/ing`;

/** Start de toestemming: geeft het adres van ING/Enable Banking waar je naartoe moet. */
export async function startIng(state: string): Promise<{ ok: true; url: string } | { ok: false; detail: string }> {
  const banks = await call("/aspsps?country=BE&psu_type=personal");
  if (!banks.ok) return { ok: false, detail: describe(banks.status) };
  const ing = pickIng(banks.json);
  if (!ing) return { ok: false, detail: "ING staat niet in de lijst" };
  const res = await call("/auth", {
    access: { valid_until: new Date(Date.now() + (ing.consentSeconds - 60) * 1000).toISOString() },
    aspsp: { name: ing.name, country: "BE" },
    state,
    redirect_url: ingRedirectUrl(),
    psu_type: "personal",
  });
  if (!res.ok) return { ok: false, detail: describe(res.status) };
  const url = (res.json as { url?: unknown }).url;
  if (typeof url !== "string" || !url.startsWith("https://")) return { ok: false, detail: "Onverwacht antwoord" };
  return { ok: true, url };
}

export async function createIngSession(code: string) {
  const res = await call("/sessions", { code });
  return res.ok ? parseSession(res.json) : null;
}

export type IngResult =
  /** Sleutel niet ingesteld (of niet de beheerder). */
  | { state: "off" }
  /** Sleutel klaar, maar je hebt nog niet (of niet meer) bevestigd. */
  | { state: "unlinked"; expired: boolean }
  | { state: "ok"; data: { txs: BankTx[]; validUntil: string; accounts: string[]; notes: string[] } }
  | { state: "error"; detail: string };

export async function loadIngAccount(): Promise<IngResult> {
  const viewer = await getAuthorizedUser();
  if (!viewer?.isAdmin || !enableBankingKeys()) return { state: "off" };
  const supabase = await createClient();
  const link = await supabase.from("bank_links").select("accounts, valid_until").eq("user_id", viewer.id).eq("provider", "ing").maybeSingle();
  if (link.error) return { state: "off" };
  if (!link.data) return { state: "unlinked", expired: false };
  return loadIngTransactions(link.data as IngLink);
}

export type IngLink = { accounts: unknown; valid_until: string };

/** De transacties bij een bewaarde toestemming. Ook gebruikt door het kwartaalbestand van Eunice (na de bot-sleutel). */
export async function loadIngTransactions(link: IngLink): Promise<IngResult> {
  if (!enableBankingKeys()) return { state: "off" };
  if (Date.parse(link.valid_until) <= Date.now()) return { state: "unlinked", expired: true };

  // Jij kijkt zelf: met deze twee headers telt het niet als achtergrondopvraging (die is beperkt tot 4 per dag).
  const h = await headers();
  const psu = {
    "Psu-Ip-Address": (h.get("x-forwarded-for") ?? "").split(",")[0].trim(),
    "Psu-User-Agent": (h.get("user-agent") ?? "").slice(0, 300),
  };
  const extra: Record<string, string> = psu["Psu-Ip-Address"] && psu["Psu-User-Agent"] ? psu : {};

  const accounts = (link.accounts ?? []) as IngAccountRef[];
  const txs: BankTx[] = [];
  const notes: string[] = [];
  for (const account of accounts) {
    let next: string | null = null;
    for (let page = 0; page < MAX_PAGES; page++) {
      const cont: string = next ? `&continuation_key=${encodeURIComponent(next)}` : "";
      const res = await call(`/accounts/${encodeURIComponent(account.uid)}/transactions?date_from=${WISE_HISTORY_START}${cont}`, undefined, extra);
      // ING geeft soms alleen de laatste 90 dagen: dan opnieuw met een kortere periode.
      if (!res.ok && page === 0 && (res.status === 400 || res.status === 422)) {
        const from = new Date(Date.now() - 89 * 86_400_000).toISOString().slice(0, 10);
        const retry = await call(`/accounts/${encodeURIComponent(account.uid)}/transactions?date_from=${from}`, undefined, extra);
        if (!retry.ok) return { state: "error", detail: describe(retry.status) };
        const parsed = parseTransactions(retry.json, account.uid);
        if (parsed) txs.push(...parsed.txs);
        notes.push("ING geeft alleen de laatste 90 dagen.");
        break;
      }
      if (!res.ok) return { state: "error", detail: describe(res.status) };
      const parsed = parseTransactions(res.json, account.uid);
      if (!parsed) return { state: "error", detail: "Antwoord niet begrepen" };
      txs.push(...parsed.txs);
      next = parsed.next;
      if (!next) break;
    }
  }
  return {
    state: "ok",
    data: { txs: [...new Map(txs.map((t) => [t.ref, t])).values()], validUntil: link.valid_until, accounts: accounts.map((a) => a.label), notes },
  };
}
