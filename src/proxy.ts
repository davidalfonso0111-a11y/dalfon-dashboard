import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isPublicPath } from "@/lib/auth-rules";
import { landingRewrite } from "@/lib/aanvragen/logic";

/**
 * Draait vóór elk verzoek:
 * 1. ververst de Supabase-sessie (cookies), en
 * 2. stuurt niet-ingelogde bezoekers snel door naar /login.
 *
 * Dit is een eerste filter, niet de echte beveiliging: elke pagina, actie en
 * datafunctie controleert de gebruiker opnieuw server-side via requireUser().
 */
export async function proxy(request: NextRequest) {
  // Op het eigen domein van Dalfon Digital (zodra gekoppeld in Vercel) toont de voorpagina de landingspage.
  const landing = landingRewrite(request.headers.get("host"), request.nextUrl.pathname);
  if (landing) return NextResponse.rewrite(new URL(landing, request.url));

  let response = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const { pathname } = request.nextUrl;

  if (!url || !key) {
    // Verkeerd ingesteld: faal gesloten.
    if (isPublicPath(pathname)) return response;
    return new NextResponse("Configuratie onvolledig.", { status: 503 });
  }

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value),
        );
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
        Object.entries(headers ?? {}).forEach(([k, v]) =>
          response.headers.set(k, v),
        );
      },
    },
  });

  // Niets tussen createServerClient en getClaims zetten (zie Supabase-docs).
  const { data } = await supabase.auth.getClaims();
  const userId = typeof data?.claims?.sub === "string" ? data.claims.sub : null;
  // Alleen "ingelogd of niet". Wie toegang heeft en waartoe, bepaalt requireUser() per verzoek.
  const signedIn = userId !== null;

  if (!signedIn && !isPublicPath(pathname)) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.search = "";
    const redirect = NextResponse.redirect(loginUrl);
    // Ververste cookies meenemen zodat de sessie niet stuk gaat.
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
    return redirect;
  }

  if (signedIn && pathname === "/login") {
    const home = request.nextUrl.clone();
    home.pathname = "/";
    home.search = "";
    return NextResponse.redirect(home);
  }

  return response;
}

export const config = {
  matcher: [
    // Alles behalve statische bestanden en afbeeldingen.
    "/((?!_next/static|_next/image|favicon.ico|icon.svg|robots.txt|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2?)$).*)",
  ],
};
