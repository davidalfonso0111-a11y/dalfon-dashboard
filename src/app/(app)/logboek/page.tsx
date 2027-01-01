import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/dates";
import { PageHeader } from "@/components/ui";
import { LoadError } from "@/components/load-error";
import { UndoButton } from "./undo-button";

export const metadata: Metadata = { title: "Wat deed Eunice" };

const ACTION: Record<string, string> = { toevoegen: "Toegevoegd", wijzigen: "Gewijzigd", verwijderen: "Verwijderd", betaald: "Als betaald gemarkeerd" };
const PART: Record<string, string> = {
  tasks: "taak", ideas: "idee", payments: "betaling", calendar_events: "agenda", ledger_entries: "boekhouding", projects: "project",
  project_links: "projectlink", trades: "trade", leads: "aanvraag", clips: "clip", clip_campaigns: "campagne",
  certificates: "certificaat", holdings: "vermogen", credentials: "token", mails: "mail", debts: "schuld", savings_goals: "spaardoel", budgets: "budget",
};

type Row = { id: number; at: string; actie: string; tabel: string; voor: Record<string, unknown> | null; row_id: string; hersteld_at: string | null };

/** Een herkenbare naam: eerst wat er vóór de wijziging stond. */
const nameOf = (r: Row) => String(r.voor?.title ?? r.voor?.name ?? r.voor?.description ?? r.voor?.subject ?? "");

export default async function LogPage() {
  const user = await requireAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("bot_log")
    .select("id, at, actie, tabel, row_id, voor, hersteld_at")
    .eq("user_id", user.id)
    .order("id", { ascending: false })
    .limit(100);
  const rows = (data ?? []) as Row[];

  return (
    <>
      <PageHeader eyebrow="Inbox" title="Wat deed Eunice">
        De laatste 100 wijzigingen die Eunice voor je deed. Elke wijziging kun je terugdraaien.
      </PageHeader>
      {error ? <LoadError what="Het logboek" /> : null}
      {!error && rows.length === 0 ? <p className="text-muted">Eunice heeft nog niets aangepast.</p> : null}
      <ul className="space-y-2">
        {rows.map((r) => (
          <li key={r.id} className="flex items-center gap-3 rounded-xl border border-line bg-panel px-4 py-3">
            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-medium">
                {ACTION[r.actie] ?? r.actie}: {PART[r.tabel] ?? r.tabel}
              </p>
              <p className="truncate text-sm text-muted">
                {formatDateTime(r.at)}
                {nameOf(r) ? ` · ${nameOf(r)}` : ""}
              </p>
            </div>
            {r.hersteld_at ? <span className="shrink-0 text-sm text-muted">Teruggedraaid</span> : <UndoButton id={r.id} />}
          </li>
        ))}
      </ul>
    </>
  );
}
