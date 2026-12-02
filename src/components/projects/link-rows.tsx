import type { ReactNode } from "react";
import { cx } from "@/components/ui";
import { IconExternal } from "@/components/icons";
import { displayUrl } from "@/lib/projects/logic";
import { KIND_LABELS, type LinkKind } from "@/lib/status/check-rules";

export type RowState = "ok" | "down" | "unknown" | "pending";

const dotClass: Record<RowState, string> = {
  ok: "bg-ok shadow-[0_0_0_3px] shadow-ok/15",
  down: "bg-bad shadow-[0_0_0_3px] shadow-bad/15",
  unknown: "border-2 border-dashed border-unknown",
  pending: "border-2 border-dashed border-faint animate-pulse",
};

/** Eén regel: stipje, naam + adres links, status rechts. */
export function LinkRowShell({
  state,
  label,
  kind,
  url,
  children,
}: {
  state: RowState;
  label: string;
  kind: LinkKind;
  url: string;
  children: ReactNode;
}) {
  return (
    <li className="flex items-start gap-3 py-3">
      <span
        aria-hidden="true"
        className={cx("mt-[7px] h-2.5 w-2.5 shrink-0 rounded-full", dotClass[state])}
      />
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-baseline gap-x-2 text-[15px] font-medium leading-snug">
          {label}
          {kind !== "website" && label.trim().toLowerCase() !== KIND_LABELS[kind].toLowerCase() ? (
            <span className="text-xs font-normal text-faint">{KIND_LABELS[kind]}</span>
          ) : null}
        </p>
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-0.5 inline-flex max-w-full items-center gap-1 text-[13px] text-accent-soft hover:underline"
        >
          <span className="truncate">{displayUrl(url)}</span>
          <IconExternal width={12} height={12} className="shrink-0" />
          <span className="sr-only">(opent in een nieuw tabblad)</span>
        </a>
      </div>
      <div className="shrink-0 text-right text-[13px] leading-snug">{children}</div>
    </li>
  );
}

/** Getoond terwijl de check nog loopt (streaming). */
export function LinkRowPending({
  label,
  kind,
  url,
}: {
  label: string;
  kind: LinkKind;
  url: string;
}) {
  return (
    <LinkRowShell state="pending" label={label} kind={kind} url={url}>
      <span className="text-muted">Controleren…</span>
    </LinkRowShell>
  );
}
