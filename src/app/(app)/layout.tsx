import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { SideNav } from "@/components/nav";
import { MobileMenu } from "@/components/mobile-menu";
import { BottomBar } from "@/components/bottom-bar";
import { loadInboxCount } from "@/lib/ai-inbox/data";
import { loadExpiringCount } from "@/lib/credentials/data";
import { MENU_PATHS, canOpen } from "@/lib/auth-rules";
import { IconLogout } from "@/components/icons";
import { Brand } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { readAppearance } from "@/lib/appearance-server";
import { LiveRefresh } from "@/components/live-refresh";
import { PageTransition } from "@/components/page-transition";
import { signOut } from "./actions";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireUser();
  const { theme } = await readAppearance();
  const visible = MENU_PATHS.filter((href) => canOpen(user, href));
  const [inboxCount, expiringCount] = user.isAdmin
    ? await Promise.all([loadInboxCount(), loadExpiringCount()])
    : [0, 0];
  const badges = { "/postvak": inboxCount, "/tokens": expiringCount };

  return (
    <div className="min-h-dvh md:grid md:grid-cols-[248px_1fr]">
      <aside className="sticky top-0 hidden h-dvh flex-col overflow-y-auto border-r border-line bg-panel/80 px-3 py-5 backdrop-blur md:flex">
        <Link
          href="/"
          className="mb-8 block px-3"
        >
          <Brand />
        </Link>
        <SideNav badges={badges} visible={visible} />
        <div className="mt-auto border-t border-line px-3 pt-4">
          <div className="mb-2">
            <LiveRefresh />
          </div>
          {user.email ? (
            <p className="mb-2 truncate text-xs text-faint" title={user.email}>
              {user.email}
            </p>
          ) : null}
          <div className="flex items-center justify-between">
            <form action={signOut}>
              <button
                type="submit"
                className="-mx-1 flex items-center gap-2 rounded-md px-1 py-1 text-sm text-muted hover:text-text"
              >
                <IconLogout width={18} height={18} />
                Uitloggen
              </button>
            </form>
            <div className="flex items-center">
              <ThemeToggle theme={theme} />
            </div>
          </div>
          <p className="mt-4 font-display text-[9px] font-semibold uppercase tracking-[0.24em] text-faint">
            Dalfon Digital Technologies
          </p>
        </div>
      </aside>

      <div className="min-w-0">
        {/* Bovenbalk op gsm: logo en hamburgerknop */}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between bg-ink/90 px-4 shadow-[inset_0_-2px_0_var(--color-accent)] backdrop-blur md:hidden">
          <Link href="/">
            <Brand />
          </Link>
          <div className="flex items-center gap-1">
          <LiveRefresh compact />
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
                      className="flex h-10 items-center gap-2 rounded-lg px-2 text-sm text-muted hover:bg-raised hover:text-text"
                    >
                      <IconLogout width={18} height={18} />
                      Uitloggen
                    </button>
                  </form>
                  <div className="flex items-center">
                    <ThemeToggle theme={theme} />
                  </div>
                </div>
              </div>
            }
          />
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl px-4 pb-28 pt-6 md:px-10 md:pb-16 md:pt-10">
          <PageTransition>{children}</PageTransition>
        </main>
        <BottomBar visible={visible} />
      </div>

    </div>
  );
}
