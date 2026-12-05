import "server-only";
import { n8nInstanceFilter, n8nStatusUrls } from "@/lib/env";
import { validateCheckUrl } from "@/lib/status/check-rules";
import { describeHttpError, mergeN8nStatus, parseN8nStatus, type N8nInstance, type N8nStatus } from "./rules";

const TIMEOUT_MS = 12_000;

export type N8nResult =
  | { state: "ok"; status: N8nStatus }
  | { state: "not-configured" }
  | { state: "error"; detail: string };

/**
 * Leest de status van je n8n-workflows bij je EIGEN dashboard-server(s)
 * (de adressen uit N8N_STATUS_URL). Het dashboard praat dus nooit rechtstreeks met n8n
 * en kent dus geen enkel n8n-geheim:
 * - uitsluitend GET, zonder body en zonder inloggegevens
 * - redirects worden niet gevolgd
 * - elk adres moet eerst door validateCheckUrl()
 * Faalt één adres, dan zie je de andere gewoon en krijgt die n8n een foutmelding.
 */
export async function loadN8nStatus(): Promise<N8nResult> {
  const configured = n8nStatusUrls();
  if (configured.length === 0) return { state: "not-configured" };

  const filter = n8nInstanceFilter();
  const results = await Promise.all(configured.map((url) => readOne(url, filter)));

  const good = results.flatMap((r) => (r.state === "ok" ? [r.status] : []));
  const failed = results.flatMap((r) => (r.state === "error" ? [r] : []));

  if (good.length === 0) {
    return { state: "error", detail: failed[0]?.detail ?? "Onverwacht antwoord van je dashboard" };
  }

  const merged = mergeN8nStatus(good);
  for (const f of failed) {
    const broken: N8nInstance = {
      key: f.host,
      label: f.host,
      baseUrl: null,
      configured: true,
      error: f.detail,
      total: 0,
      active: 0,
    };
    merged.instances.push(broken);
  }
  return { state: "ok", status: merged };
}

type One =
  | { state: "ok"; status: N8nStatus }
  | { state: "error"; detail: string; host: string };

async function readOne(configured: string, filter: string[] | undefined): Promise<One> {
  const valid = validateCheckUrl(configured);
  if (!valid.ok) {
    return { state: "error", detail: "N8N_STATUS_URL bevat een adres dat geen geldig https-adres is", host: "n8n" };
  }
  const host = new URL(valid.url).hostname;

  try {
    const response = await fetch(valid.url, {
      method: "GET",
      redirect: "manual",
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { accept: "application/json", "user-agent": "PersonalOS-ReadOnly/1.0" },
    });
    if (!response.ok) {
      void response.body?.cancel().catch(() => undefined);
      return { state: "error", detail: describeHttpError(response.status, host), host };
    }
    const status = parseN8nStatus(await response.json(), filter);
    if (!status) return { state: "error", detail: "Onverwacht antwoord van je dashboard", host };
    return { state: "ok", status };
  } catch {
    return { state: "error", detail: "Je dashboard antwoordt niet (VPS of dashboard staat uit?)", host };
  }
}
