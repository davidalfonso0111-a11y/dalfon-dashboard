/**
 * Pure regels voor de GitHub-koppeling (alleen lezen), los van netwerk en framework.
 */

const REPO_RE = /^[A-Za-z0-9_.-]{1,100}\/[A-Za-z0-9_.-]{1,100}$/;

export type RepoParse = { ok: true; repo: string | null } | { ok: false; reason: string };

/**
 * Accepteert "owner/naam" of een GitHub-adres (met of zonder .git).
 * Leeg = geen koppeling (null). Alles anders wordt streng gecontroleerd.
 */
export function parseRepo(input: string): RepoParse {
  let value = input.trim();
  if (value === "") return { ok: true, repo: null };

  const fromUrl = value.match(/^https:\/\/github\.com\/([^/\s]+)\/([^/\s?#]+?)(?:\.git)?\/?$/i);
  if (fromUrl) value = `${fromUrl[1]}/${fromUrl[2]}`;
  else value = value.replace(/\.git$/i, "");

  if (!REPO_RE.test(value) || value.includes("..")) {
    return {
      ok: false,
      reason: "Gebruik de vorm eigenaar/naam, bv. davidalfonso0111-a11y/dalfon-dashboard, of plak het GitHub-adres.",
    };
  }
  return { ok: true, repo: value };
}

export type CommitInfo = {
  sha: string;
  shortSha: string;
  message: string; // eerste regel, ingekort
  author: string;
  date: string | null;
  url: string | null;
};

function firstLine(message: string, max = 140): string {
  const line = message.split(/\r?\n/)[0]?.trim() ?? "";
  return line.length > max ? `${line.slice(0, max - 1)}…` : line;
}

/** Zet het GitHub-antwoord (lijst met commits) om naar wat we tonen. Onverwachte vorm → null. */
export function toCommitInfo(json: unknown): CommitInfo | null {
  if (!Array.isArray(json) || json.length === 0) return null;
  const c = json[0] as {
    sha?: unknown;
    html_url?: unknown;
    commit?: { message?: unknown; author?: { name?: unknown; date?: unknown } };
    author?: { login?: unknown } | null;
  };
  if (typeof c?.sha !== "string" || !/^[0-9a-f]{7,64}$/i.test(c.sha)) return null;
  const message = typeof c.commit?.message === "string" ? c.commit.message : "";
  const author =
    typeof c.commit?.author?.name === "string"
      ? c.commit.author.name
      : typeof c.author?.login === "string"
        ? c.author.login
        : "onbekend";
  const date = typeof c.commit?.author?.date === "string" ? c.commit.author.date : null;
  const url =
    typeof c.html_url === "string" && c.html_url.startsWith("https://github.com/")
      ? c.html_url
      : null;
  return {
    sha: c.sha,
    shortSha: c.sha.slice(0, 7),
    message: firstLine(message) || "(geen bericht)",
    author: author.slice(0, 80),
    date,
    url,
  };
}

/** Begrijpelijke melding bij een mislukte GitHub-aanvraag. */
export function describeGithubStatus(status: number): string {
  if (status === 401) return "Token ongeldig of verlopen";
  if (status === 403 || status === 429) return "Geen toegang of limiet bereikt";
  if (status === 404) return "Repo niet gevonden, of het token heeft er geen toegang toe";
  if (status === 409) return "Nog geen commits in deze repo";
  return `GitHub antwoordt met ${status}`;
}
