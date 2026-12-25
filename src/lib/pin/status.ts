import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

/** Heeft deze gebruiker een pincode ingesteld? */
export const pinEnabled = cache(async (): Promise<boolean> => {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("pin_status");
  return !error && (data === "open" || data === "dicht");
});
