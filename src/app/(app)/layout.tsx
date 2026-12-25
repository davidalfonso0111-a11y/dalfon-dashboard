import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { SideNav } from "@/components/nav";
import { MobileMenu } from "@/components/mobile-menu";
import { BottomBar } from "@/components/bottom-bar";
import { loadInboxCount } from "@/lib/ai-inbox/data";
import { loadMailCount } from "@/lib/mails/data";
import { loadAanvragenCount } from "@/lib/aanvragen/data";
import { loadExpiringCount } from "@/lib/credentials/data";
import { MENU_PATHS, canOpen } from "@/lib/auth-rules";
import { IconLogout } from "@/components/icons";
import { Brand, Logo } from "@/components/logo";
import { ShellFrame } from "@/components/shell-frame";
import { CommandPalette, NewMenu, NotificationsMenu } from "@/components/topbar-menus";
import { TIME_ZONE, formatLongDate, todayISO } from "@/lib/dates";
import { greeting } from "@/lib/overview/logic";
import { ThemeToggle } from "@/components/theme-toggle";
import { readAppearance } from "@/lib/appearance-server";
import { LiveRefresh } from "@/components/live-refresh";
import { PageTransition } from "@/components/page-transition";
import { SectionTabs } from "@/components/section-tabs";
import { PinLock } from "@/components/pin-lock";
import { pinEnabled } from "@/lib/pin/status";
import { signOut } from "./actions";

/** Maakt van het dashboard een app op het beginscherm; op iPhone is dat nodig voor meldingen. */
export const metadata: Metadata = {
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "DALFON", statusBarStyle: "default" },
};

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireUser();
  const { theme } = await readAppearance();
  const visible = MENU_PATHS.filter((href) => canOpen(user, href));
  const [inboxCount, mailCount, expiringCount, aanvragenCount] = user.isAdmin
    ? await Promise.all([loadInboxCount(), loadMailCount(), loadExpiringCount(), loadAanvragenCount()])
    : [0, 0, 0, 0];
  const badges = { "/postvak": mailCount, "/voorstellen": inboxCount, "/tokens": expiringCount, "/aanvragen": aanvragenCount };

  const pinOn = await pinEnabled();
  const today = todayISO();
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: TIME_ZONE }).format(new Date()),
  );
  const date = formatLongDate(today);
  const initials = (user.email ?? "DA").slice(0, 2).toUpperCase();
  const name = user.isAdmin ? "David" : (user.email?.split("@")[0] ?? "Gebruiker");

  return (
    <ShellFrame
      sidebar={
        <>
          <Link href="/" className="mb-7 block px-1.5" aria-label="DALFON, naar Overzicht">
            <Brand />
          </Link>
          <div className="shell-nav min-h-0 flex-1">
            <SideNav badges={badges} visible={visible} />
          </div>
          <div className="mt-3 border-t border-line pt-3">
            <div className="side-hide mb-2 px-1.5">
              <LiveRefresh />
            </div>
            <div className="side-stack flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#1e3a8a] to-accent font-display text-xs font-bold text-white"
              >
                {user.isAdmin ? "DA" : initials}
              </span>
              <span className="side-hide min-w-0 flex-1 leading-tight">
                <b className="block truncate text-[13.5px] font-semibold">{user.isAdmin ? "David Alfonso" : name}</b>
                <span className="block truncate text-xs text-muted" title={user.email ?? undefined}>
                  {user.isAdmin ? "Zaakvoerder" : "Gebruiker"}
                </span>
              </span>
              <ThemeToggle theme={theme} />
              <form action={signOut} className="side-hide">
                <button
                  type="submit"
                  aria-label="Uitloggen"
                  title="Uitloggen"
                  className="press flex h-10 w-10 items-center justify-center rounded-lg text-muted hover:bg-raised hover:text-text"
                >
                  <IconLogout width={18} height={18} />
                </button>
              </form>
            </div>
          </div>
        </>
      }
    >
      {pinOn ? <PinLock /> : null}
      {/* Topbalk: begroeting en datum, command palette, meldingen en + Nieuw. */}
      <header className="sticky top-0 z-30 border-b border-line bg-ink/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center gap-3 px-4 sm:gap-4 md:h-[72px] md:px-8">
          <Link href="/" className="md:hidden" aria-label="DALFON, naar Overzicht">
            <Logo size={34} gradientId="dalfon-mark-top" />
          </Link>
          <div className="min-w-0 leading-tight">
            <p className="truncate font-display text-[15px] font-bold tracking-[-0.01em] md:text-base">
              {greeting(hour)}, {name}
            </p>
            <p className="hidden truncate text-[12.5px] text-muted first-letter:uppercase sm:block">{date}</p>
          </div>
          <div className="ml-auto flex min-w-0 flex-1 items-center justify-end gap-1.5 sm:gap-3">
            <CommandPalette visible={visible} theme={theme} />
            <NotificationsMenu badges={badges} />
            <NewMenu visible={visible} />
            <div className="flex items-center md:hidden">
              <MobileMenu
                badges={badges}
                visible={visible}
                footer={
                  <div className="space-y-3">
                    {user.email ? (
                      <p className="truncate text-xs text-faint" title={user.email}>
                        {user.email}
                      </p>
                    ) : null}
                    <div className="flex items-center justify-between">
                      <form action={signOut}>
                        <button
                          type="submit"
                          className="flex h-11 items-center gap-2 rounded-lg px-2 text-sm text-muted hover:bg-raised hover:text-text"
                        >
                          <IconLogout width={18} height={18} />
                          Uitloggen
                        </button>
                      </form>
                      <div className="flex items-center gap-1">
                        <LiveRefresh compact />
                        <ThemeToggle theme={theme} />
                      </div>
                    </div>
                  </div>
                }
              />
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1440px] px-4 pb-32 pt-6 sm:px-6 md:px-8 md:pb-16 md:pt-8">
        <SectionTabs visible={visible} />
        <PageTransition>{children}</PageTransition>
      </main>
      <BottomBar visible={visible} />
    </ShellFrame>
  );
}
