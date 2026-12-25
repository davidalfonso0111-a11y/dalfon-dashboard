import { getAuthorizedUser } from "@/lib/auth";
import { toICS } from "@/lib/agenda/ics";
import { brusselsToISO, type CalendarEvent } from "@/lib/agenda/logic";
import { createClient } from "@/lib/supabase/server";
import { addDays, todayISO } from "@/lib/dates";

/** Je afspraken van de laatste maand en alles wat nog komt, als .ics-bestand. */
export async function GET() {
  const user = await getAuthorizedUser();
  if (!user?.isAdmin) return new Response("Niet gevonden", { status: 404 });

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("calendar_events")
    .select("id, title, kind, starts_at, ends_at, all_day, notes")
    .eq("user_id", user.id)
    .gte("starts_at", brusselsToISO(addDays(todayISO(), -31), "00:00"))
    .order("starts_at")
    .limit(1000);
  if (error) return new Response("Exporteren mislukt. Probeer opnieuw.", { status: 500 });

  return new Response(toICS(data as unknown as CalendarEvent[], new Date().toISOString()), {
    headers: {
      "content-type": "text/calendar; charset=utf-8",
      "content-disposition": 'attachment; filename="dalfon-agenda.ics"',
      "cache-control": "no-store",
    },
  });
}
