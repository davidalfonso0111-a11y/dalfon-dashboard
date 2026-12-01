import "server-only";
import { getAuthorizedUser } from "@/lib/auth";
import { githubToken } from "@/lib/env";
import { describeGithubStatus, parseRepo, toCommitInfo, type CommitInfo } from "./rules";

const TIMEOUT_MS = 6000;

export type CommitResult =
  | { state: "ok"; commit: CommitInfo }
  | { state: "error"; detail: string };

/**
 * Enige plek die met GitHub praat, en alleen om te LEZEN:
 * - uitsluitend GET naar /repos/{eigenaar}/{naam}/commits, 1 resultaat
 * - geen body, redirects worden niet gevolgd
 * - het token komt alleen uit de server-omgeving en kan met "Contents: Read-only" niets wijzigen
 */
export async function latestCommit(repo: string): Promise<CommitResult> {
  // Het GitHub-token is van de beheerder: andere gebruikers kunnen er nooit commits mee opvragen.
  const viewer = await getAuthorizedUser();
  if (!viewer?.isAdmin) return { state: "error", detail: "Alleen voor de beheerder" };

  const parsed = parseRepo(repo);
  if (!parsed.ok || !parsed.repo) return { state: "error", detail: "Ongeldige repo" };

  const token = githubToken();
  if (!token) return { state: "error", detail: "GITHUB_TOKEN ontbreekt in Vercel" };

  const [owner, name] = parsed.repo.split("/");
  const endpoint = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/commits?per_page=1`;

  try {
    const response = await fetch(endpoint, {
      method: "GET",
      redirect: "manual",
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {
        accept: "application/vnd.github+json",
        "x-github-api-version": "2022-11-28",
        "user-agent": "PersonalOS-ReadOnly/1.0",
        authorization: `Bearer ${token}`,
      },
    });
    if (!response.ok) {
      void response.body?.cancel().catch(() => undefined);
      return { state: "error", detail: describeGithubStatus(response.status) };
    }
    const commit = toCommitInfo(await response.json());
    if (!commit) return { state: "error", detail: "Nog geen commits in deze repo" };
    return { state: "ok", commit };
  } catch {
    return { state: "error", detail: "GitHub niet bereikbaar" };
  }
}
