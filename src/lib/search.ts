import "server-only";
import { requireUser } from "@/lib/auth";
import { canUse } from "@/lib/auth-rules";
import { createClient } from "@/lib/supabase/server";

export type Hit = { id: string; title: string; sub: string; href: string };
export type Group = { label: string; hits: Hit[] };

/** Zoektekst veilig maken voor een ilike-filter: jokers en scheidingstekens eruit. */
export function cleanQuery(input: string): string {
  return input.replace(/[%_,()*\\"]/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);
}

/** Zoekt in alles wat deze gebruiker mag zien. */
export async function searchAll(q: string): Promise<{ groups: Group[]; failed: boolean }> {
  const user = await requireUser();
  const supabase = await createClient();
  const like = `%${q}%`;
  const any = (...cols: string[]) => cols.map((c) => `${c}.ilike."${like}"`).join(",");

  const sources = [
    { allowed: canUse(user, "tasks"), label: "Taken", table: "tasks", cols: ["title"], href: "/taken", title: "title", sub: "due_date" },
    { allowed: user.isAdmin, label: "Agenda", table: "calendar_events", cols: ["title", "notes"], href: "/agenda", title: "title", sub: "starts_at" },
    { allowed: canUse(user, "ideas"), label: "Ideeën", table: "ideas", cols: ["title", "body"], href: "/ideeen", title: "title", sub: "body" },
    { allowed: canUse(user, "projects"), label: "Projecten", table: "projects", cols: ["name", "description", "client"], href: "/projecten", title: "name", sub: "description" },
    { allowed: user.isAdmin, label: "Mails", table: "mails", cols: ["subject", "from_name", "from_address", "summary"], href: "/postvak", title: "subject", sub: "from_name" },
    { allowed: canUse(user, "payments"), label: "Betalingen", table: "payments", cols: ["name"], href: "/betalingen", title: "name", sub: "due_date" },
    { allowed: canUse(user, "accounting"), label: "Boekhouding", table: "ledger_entries", cols: ["description"], href: "/boekhouding", title: "description", sub: "entry_date" },
  ].filter((s) => s.allowed);

  let failed = false;
  const groups = await Promise.all(
    sources.map(async (s) => {
      const { data, error } = await supabase
        .from(s.table)
        .select(`id, ${s.title}, ${s.sub}`)
        .eq("user_id", user.id)
        .or(any(...s.cols))
        .limit(10);
      if (error) {
        failed = true;
        return { label: s.label, hits: [] };
      }
      const hits = ((data ?? []) as unknown as Record<string, string | null>[]).map((r) => ({
        id: String(r.id),
        title: r[s.title] ?? "(zonder titel)",
        sub: (r[s.sub] ?? "").slice(0, 100),
        href: s.href,
      }));
      return { label: s.label, hits };
    }),
  );
  return { groups: groups.filter((g) => g.hits.length > 0), failed };
}
