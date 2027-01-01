/** Enable Banking (ING, alleen lezen): pure bouw- en leesfuncties. */
import { hash as digest, sign as signData } from "node:crypto";
import { z } from "zod";
import type { BankTx } from "@/lib/boekhouding/logic";

const b64 = (v: object) => Buffer.from(JSON.stringify(v)).toString("base64url");

/** JWT zoals Enable Banking hem vraagt (RS256, kid = Application ID, 1 uur geldig). */
export function makeJwt(appId: string, privateKey: string, nowSeconds: number): string {
  const body = `${b64({ typ: "JWT", alg: "RS256", kid: appId })}.${b64({
    iss: "enablebanking.com",
    aud: "api.enablebanking.com",
    iat: nowSeconds,
    exp: nowSeconds + 3600,
  })}`;
  return `${body}.${signData("RSA-SHA256", Buffer.from(body), privateKey).toString("base64url")}`;
}

/** Vercel bewaart een geplakte sleutel soms met letterlijke "\n" of zonder regeleinden. */
export function normalizePem(raw: string): string {
  const text = raw.replace(/\\n/g, "\n").trim();
  const m = /-----BEGIN ([A-Z ]+)-----([\s\S]*?)-----END \1-----/.exec(text);
  if (!m) return text;
  const body = m[2].replace(/\s/g, "").match(/.{1,64}/g)?.join("\n") ?? "";
  return `-----BEGIN ${m[1]}-----\n${body}\n-----END ${m[1]}-----\n`;
}

const DEFAULT_CONSENT_S = 90 * 86_400;

/** De ING-bank in de lijst van België, met de langste toestemming die ze toelaat (hooguit 180 dagen). */
export function pickIng(json: unknown): { name: string; consentSeconds: number } | null {
  const parsed = z
    .object({ aspsps: z.array(z.object({ name: z.string(), maximum_consent_validity: z.number().optional().nullable() })) })
    .safeParse(json);
  if (!parsed.success) return null;
  const list = parsed.data.aspsps;
  const hit = list.find((a) => a.name === "ING") ?? list.find((a) => /^ING\b/i.test(a.name));
  if (!hit) return null;
  return { name: hit.name, consentSeconds: Math.min(hit.maximum_consent_validity || DEFAULT_CONSENT_S, 180 * 86_400) };
}

export type IngAccountRef = { uid: string; label: string };

const sessionSchema = z.object({
  session_id: z.string().min(1),
  accounts: z.array(
    z.object({
      uid: z.string().min(1),
      name: z.string().nullish(),
      account_id: z.object({ iban: z.string().nullish() }).nullish(),
    }),
  ),
  access: z.object({ valid_until: z.string() }).nullish(),
});

/** Antwoord van POST /sessions. Van het IBAN bewaren we alleen de laatste 4 tekens. */
export function parseSession(json: unknown): { sessionId: string; accounts: IngAccountRef[]; validUntil: string | null } | null {
  const p = sessionSchema.safeParse(json);
  if (!p.success) return null;
  return {
    sessionId: p.data.session_id,
    accounts: p.data.accounts.map((a) => ({
      uid: a.uid,
      label: [a.name, a.account_id?.iban ? `…${a.account_id.iban.slice(-4)}` : null].filter(Boolean).join(" ") || "Rekening",
    })),
    validUntil: p.data.access?.valid_until ?? null,
  };
}

const party = z.object({ name: z.string().nullish() }).nullish();
const txSchema = z.object({
  entry_reference: z.string().nullish(),
  transaction_id: z.string().nullish(),
  transaction_amount: z.object({ currency: z.string(), amount: z.string() }),
  credit_debit_indicator: z.enum(["CRDT", "DBIT"]),
  status: z.string().nullish(),
  booking_date: z.string().nullish(),
  value_date: z.string().nullish(),
  transaction_date: z.string().nullish(),
  creditor: party,
  debtor: party,
  remittance_information: z.array(z.string()).nullish(),
});

/** Eén pagina transacties → geboekte euroregels. Onleesbare of niet-geboekte regels vallen weg. */
export function parseTransactions(json: unknown, account: string): { txs: BankTx[]; next: string | null } | null {
  const page = z.object({ transactions: z.array(z.unknown()), continuation_key: z.string().nullish() }).safeParse(json);
  if (!page.success) return null;
  const txs: BankTx[] = [];
  const seen = new Map<string, number>();
  for (const raw of page.data.transactions) {
    const p = txSchema.safeParse(raw);
    if (!p.success) continue;
    const t = p.data;
    const date = (t.booking_date ?? t.transaction_date ?? t.value_date ?? "").slice(0, 10);
    const cents = Math.round(Number(t.transaction_amount.amount) * 100);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || t.transaction_amount.currency !== "EUR" || !Number.isFinite(cents)) continue;
    if (t.status && t.status !== "BOOK") continue;
    const sign = t.credit_debit_indicator === "CRDT" ? 1 : -1;
    const other = sign > 0 ? t.debtor?.name : t.creditor?.name;
    const title = (other || t.remittance_information?.join(" ") || "ING").replace(/\s+/g, " ").trim().slice(0, 120);
    // Geen referentie van de bank: een vaste vingerafdruk van de inhoud, met volgnummer voor gelijke betalingen.
    let id = t.entry_reference || t.transaction_id;
    if (!id) {
      const hash = digest("sha256", `${account}|${date}|${sign * Math.abs(cents)}|${title}|${t.remittance_information?.join("|")}`, "hex").slice(0, 24);
      const n = (seen.get(hash) ?? 0) + 1;
      seen.set(hash, n);
      id = `${hash}-${n}`;
    }
    txs.push({ ref: `ing:${id}`.slice(0, 200), bank: "ing", date, title, cents: sign * Math.abs(cents) });
  }
  return { txs, next: page.data.continuation_key ?? null };
}
