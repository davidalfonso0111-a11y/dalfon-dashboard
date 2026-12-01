import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { supabaseConfig } from "@/lib/env";

/**
 * Supabase-client voor Server Components, Server Actions en Route Handlers.
 * Werkt met de sessie van de ingelogde gebruiker, dus Row Level Security geldt altijd.
 * De service-role-sleutel wordt bewust nergens in deze app gebruikt.
 */
export async function createClient() {
  const cookieStore = await cookies();
  const { url, publishableKey } = supabaseConfig();

  return createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          );
        } catch {
          // Aangeroepen vanuit een Server Component: cookies kunnen daar niet
          // gezet worden. De proxy ververst de sessie al bij elk verzoek.
        }
      },
    },
  });
}
