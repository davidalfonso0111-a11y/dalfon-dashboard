import "server-only";
import {
  checkTarget,
  classifyHttpStatus,
  describeNetworkError,
  validateCheckUrl,
  type CheckResult,
  type LinkKind,
} from "./check-rules";

const TIMEOUT_MS = 6000;

/**
 * Enige plek in de app die naar buiten belt, en alleen voor de online-check:
 * - uitsluitend GET, geen body, geen inloggegevens
 * - redirects worden NIET gevolgd (een 3xx betekent: de server antwoordt)
 * - de URL moet eerst door validateCheckUrl()
 * - het antwoord wordt niet gelezen, alleen de statuscode
 */
export async function checkLink(kind: LinkKind, url: string): Promise<CheckResult> {
  const checkedAt = new Date().toISOString();

  const valid = validateCheckUrl(url);
  if (!valid.ok) {
    return { state: "unknown", statusCode: null, ms: null, detail: "Ongeldig adres", checkedAt };
  }

  const target = checkTarget(kind, valid.url);
  const started = Date.now();

  try {
    const response = await fetch(target, {
      method: "GET",
      redirect: "manual",
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { "user-agent": "PersonalOS-StatusCheck/1.0", accept: "*/*" },
    });
    // Het antwoord is niet nodig; sluit de verbinding meteen.
    void response.body?.cancel().catch(() => undefined);

    const ms = Date.now() - started;
    const state = classifyHttpStatus(response.status);
    return {
      state,
      statusCode: response.status,
      ms,
      detail: state === "ok" ? "Online" : `Antwoordt met ${response.status}`,
      checkedAt,
    };
  } catch (error) {
    const err = error as { name?: string; cause?: { code?: string }; code?: string };
    const code = err.cause?.code ?? err.code;
    return {
      state: "down",
      statusCode: null,
      ms: null,
      detail: describeNetworkError(code, err.name),
      checkedAt,
    };
  }
}
