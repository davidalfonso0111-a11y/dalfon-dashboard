import "server-only";
import { mailWebhookKey, mailWebhookUrl } from "@/lib/env";
import { validateCheckUrl } from "@/lib/status/check-rules";

const TIMEOUT_MS = 20_000;

export type MailJob = { to: string; subject: string; text: string };

export type MailResult =
  | { ok: true }
  | {
      ok: false;
      error: string;
      /** true = onbekend of de mail toch is verstuurd (bv. geen antwoord); eerst controleren voor je opnieuw probeert. */
      uncertain: boolean;
    };

export function mailConfigured(): boolean {
  return Boolean(mailWebhookUrl() && mailWebhookKey());
}

/**
 * De ENIGE plek die een mail laat versturen, en alleen via je EIGEN n8n:
 * - één aanroep naar het vaste adres uit MAIL_WEBHOOK_URL (https, eerst gevalideerd), met jouw geheime sleutel
 * - uitsluitend POST, redirects worden niet gevolgd
 * - wordt alleen aangeroepen nadat jij in de ingelogde app op Verzenden klikt; de bot kan dit niet
 * - de app markeert een mail pas als verzonden als n8n { "ok": true } antwoordt
 */
export async function sendMail(job: MailJob): Promise<MailResult> {
  const configured = mailWebhookUrl();
  const key = mailWebhookKey();
  if (!configured || !key) {
    return { ok: false, error: "De mailkoppeling is niet ingesteld (MAIL_WEBHOOK_URL en MAIL_WEBHOOK_KEY).", uncertain: false };
  }
  const valid = validateCheckUrl(configured);
  if (!valid.ok) {
    return { ok: false, error: "MAIL_WEBHOOK_URL is geen geldig https-adres.", uncertain: false };
  }

  try {
    const response = await fetch(valid.url, {
      method: "POST",
      redirect: "manual",
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { "content-type": "application/json", accept: "application/json", "x-mail-key": key },
      body: JSON.stringify({ to: job.to, subject: job.subject, text: job.text }),
    });

    if (!response.ok) {
      void response.body?.cancel().catch(() => undefined);
      const rejected = response.status === 401 || response.status === 403 || response.status === 404;
      return {
        ok: false,
        error: rejected
          ? `n8n weigert het verzoek (${response.status}). Controleer het webhook-adres en de sleutel.`
          : `n8n meldt een fout (${response.status}).`,
        uncertain: !rejected,
      };
    }

    const json: unknown = await response.json().catch(() => null);
    if (typeof json === "object" && json !== null && (json as { ok?: unknown }).ok === true) return { ok: true };
    return { ok: false, error: "Onverwacht antwoord van n8n; niet zeker of de mail is verstuurd.", uncertain: true };
  } catch {
    return { ok: false, error: "Geen antwoord van n8n; niet zeker of de mail is verstuurd.", uncertain: true };
  }
}
