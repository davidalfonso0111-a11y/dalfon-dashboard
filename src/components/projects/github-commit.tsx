import { latestCommit } from "@/lib/github/client";
import { formatDateTime } from "@/lib/dates";
import { IconExternal } from "@/components/icons";

/** Laatste commit van de gekoppelde repo. Alleen lezen. */
export async function GithubCommit({ repo }: { repo: string }) {
  const result = await latestCommit(repo);

  return (
    <div className="border-t border-line py-3">
      <p className="text-xs font-medium uppercase tracking-wide text-faint">
        Laatste commit · {repo}
      </p>
      {result.state === "ok" ? (
        <>
          <p className="mt-1 text-[15px] leading-snug">{result.commit.message}</p>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[13px] text-muted">
            <span>{result.commit.author}</span>
            {result.commit.date ? <span>· {formatDateTime(result.commit.date)}</span> : null}
            {result.commit.url ? (
              <a
                href={result.commit.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-mono text-xs hover:text-text"
              >
                {result.commit.shortSha}
                <IconExternal width={12} height={12} />
                <span className="sr-only">(opent in een nieuw tabblad)</span>
              </a>
            ) : (
              <span className="font-mono text-xs">{result.commit.shortSha}</span>
            )}
          </p>
        </>
      ) : (
        <p className="mt-1 text-[14px] text-muted">{result.detail}</p>
      )}
    </div>
  );
}

export function GithubCommitPending({ repo }: { repo: string }) {
  return (
    <div className="border-t border-line py-3">
      <p className="text-xs font-medium uppercase tracking-wide text-faint">
        Laatste commit · {repo}
      </p>
      <p className="mt-1 animate-pulse text-[14px] text-muted">Ophalen…</p>
    </div>
  );
}
