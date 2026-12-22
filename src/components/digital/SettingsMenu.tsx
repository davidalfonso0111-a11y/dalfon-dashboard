"use client";

import { useState } from "react";
import { useDD } from "@/lib/digital/store";
import { sfx } from "@/lib/digital/audio";
import { speechAvailable } from "@/lib/digital/speech";
import { useSite } from "@/lib/digital/i18n/useSite";
import { Toggle } from "./ui/Toggle";
import { useDismiss } from "./ui/useDismiss";

/** Tandwiel in de navbar met de instellingen: geluid, spraak, minder animaties, 3D in hoge kwaliteit. */
export function SettingsMenu() {
  const [open, setOpen] = useState(false);
  const settings = useDD((s) => s.settings);
  const setSetting = useDD((s) => s.setSetting);
  const markInteracted = useDD((s) => s.markInteracted);
  const t = useSite().ui.settings;
  const { root, button } = useDismiss(open, () => setOpen(false));
  const [canSpeak] = useState(() => typeof window !== "undefined" && speechAvailable());

  return (
    <div ref={root} className="relative">
      <button
        ref={button}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls="dd-settings"
        aria-label={t.title}
        onClick={() => {
          markInteracted();
          setOpen((o) => !o);
          (open ? sfx.close : sfx.open)();
        }}
        className="flex h-10 w-10 items-center justify-center rounded-lg border border-[rgb(0_229_255/0.25)] text-dd-text transition-colors hover:border-dd-cyan hover:text-dd-cyan"
      >
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
          <circle cx="12" cy="12" r="3.2" />
          <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1" strokeLinecap="round" />
        </svg>
      </button>
      {open ? (
        <div
          id="dd-settings"
          role="dialog"
          aria-label={t.title}
          className="fixed inset-x-3 top-[68px] z-50 max-h-[calc(100svh-84px)] space-y-2 overflow-y-auto overscroll-contain sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-[340px] rounded-2xl border border-[rgb(0_229_255/0.3)] bg-[rgb(4_9_17/0.98)] p-3 shadow-[0_20px_60px_-20px_rgb(0_229_255/0.45)]"
        >
          <p className="dd-label px-1 pb-1 pt-0.5">{t.title}</p>
          <Toggle
            label={t.sound[0]}
            description={t.sound[1]}
            checked={settings.sound}
            onChange={(v) => {
              setSetting("sound", v);
              if (v) setTimeout(() => sfx.ok(), 30);
            }}
          />
          <Toggle
            label={t.voice[0]}
            description={canSpeak ? t.voice[1] : t.noVoice}
            checked={settings.voice && canSpeak}
            disabled={!canSpeak}
            onChange={(v) => setSetting("voice", v)}
          />
          <Toggle
            label={t.motion[0]}
            description={t.motion[1]}
            checked={settings.reduceMotion}
            onChange={(v) => setSetting("reduceMotion", v)}
          />
          <Toggle
            label={t.quality[0]}
            description={t.quality[1]}
            checked={settings.highQuality}
            onChange={(v) => setSetting("highQuality", v)}
          />
        </div>
      ) : null}
    </div>
  );
}
