import { requireFeature } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { todayISO } from "@/lib/dates";
import { loadBooks } from "@/lib/boekhouding/data";
import { quarterFile } from "@/lib/boekhouding/quarter-file";
import { quarterOf } from "@/lib/boekhouding/report";
import { loadCryptoChanges } from "@/lib/finance/crypto-data";

/** Download van het kwartaalbestand: /boekhouding/kwartaal?q=2026-Q4&soort=pdf|xlsx */
export async function GET(request: Request) {
  await requireFeature("accounting");
  const params = new URL(request.url).searchParams;
  const [books, changes, supabase] = await Promise.all([loadBooks(), loadCryptoChanges(), createClient()]);
  if (!books.ok) return new Response("Boekhouding laden mislukt", { status: 502 });
  const file = await quarterFile(
    params.get("q") ?? quarterOf(todayISO()),
    params.get("soort") === "xlsx" ? "xlsx" : "pdf",
    { ...books.data, changes: changes.ok ? changes.data : [] },
    async (path) => {
      const { data } = await supabase.storage.from("receipts").download(path);
      return data ? new Uint8Array(await data.arrayBuffer()) : null;
    },
  );
  return file ?? new Response("Onbekend kwartaal", { status: 400 });
}
