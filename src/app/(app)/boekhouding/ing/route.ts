import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { requireAdmin, requireFeature } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createIngSession } from "@/lib/enablebanking/client";

/** Terugkeeradres na je bevestiging bij ING. Controleert de "state" en bewaart alleen de sessie. */
export async function GET(request: Request) {
  await requireFeature("accounting");
  const user = await requireAdmin();
  const params = new URL(request.url).searchParams;
  const jar = await cookies();
  const state = jar.get("ing_state")?.value;
  jar.set("ing_state", "", { maxAge: 0, path: "/boekhouding" });
  const code = params.get("code");
  if (!code || !state || params.get("state") !== state) redirect("/boekhouding?ing=mislukt");

  const session = await createIngSession(code);
  if (!session || session.accounts.length === 0) redirect("/boekhouding?ing=mislukt");
  const supabase = await createClient();
  const { error } = await supabase.from("bank_links").upsert({
    user_id: user.id,
    provider: "ing",
    session_id: session.sessionId,
    accounts: session.accounts,
    valid_until: session.validUntil ?? new Date(Date.now() + 90 * 86_400_000).toISOString(),
  });
  redirect(`/boekhouding?ing=${error ? "mislukt" : "gekoppeld"}`);
}
