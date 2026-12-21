/**
 * localStorage (of sessionStorage) zonder risico: privémodus of geblokkeerde opslag geeft gewoon
 * "niets", nooit een fout.
 */

type Where = "local" | "session";

const store = (where: Where) => (where === "session" ? window.sessionStorage : window.localStorage);

export function readJSON<T>(key: string, where: Where = "local"): T | null {
  try {
    const raw = store(where).getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function writeJSON(key: string, value: unknown, where: Where = "local"): void {
  try {
    store(where).setItem(key, JSON.stringify(value));
  } catch {
    // opslag niet beschikbaar: dan onthouden we het gewoon niet
  }
}
