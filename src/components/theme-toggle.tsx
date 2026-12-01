import { setTheme } from "@/app/(app)/instellingen/actions";
import { otherTheme, THEME_LABEL, type Theme } from "@/lib/appearance";
import { IconMoon, IconSun } from "./icons";

/** Knop om tussen donker en licht te wisselen. Werkt ook zonder JavaScript. */
export function ThemeToggle({ theme, className }: { theme: Theme; className?: string }) {
  const next = otherTheme(theme);
  return (
    <form action={setTheme} className={className}>
      <input type="hidden" name="theme" value={next} />
      <button
        type="submit"
        aria-label={`Wissel naar ${THEME_LABEL[next].toLowerCase()} thema`}
        title={`${THEME_LABEL[next]} thema`}
        className="flex h-10 w-10 items-center justify-center rounded-lg text-muted hover:bg-raised hover:text-text"
      >
        {theme === "dark" ? <IconSun /> : <IconMoon />}
      </button>
    </form>
  );
}
