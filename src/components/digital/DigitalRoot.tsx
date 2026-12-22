"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { useSite } from "@/lib/digital/i18n/useSite";
import { useDD } from "@/lib/digital/store";
import { setSoundEnabled } from "@/lib/digital/audio";
import { stopSpeaking } from "@/lib/digital/speech";
import { Cursor } from "./ui/Cursor";

/**
 * Buitenste laag van de homepage: leest de instellingen, houdt geluid en beweging in de pas
 * met die instellingen en onthoudt of de bezoeker al iets heeft aangeraakt.
 */
export function DigitalRoot({ children }: { children: ReactNode }) {
  const hydrate = useDD((s) => s.hydrate);
  const markInteracted = useDD((s) => s.markInteracted);
  const sound = useDD((s) => s.settings.sound);
  const voice = useDD((s) => s.settings.voice);
  const reduce = useDD((s) => s.settings.reduceMotion);
  const interacted = useDD((s) => s.interacted);
  const webgl = useDD((s) => s.webgl);
  const sceneReady = useDD((s) => s.sceneReady);
  const path = usePathname();
  const [first] = useState(path);
  const [moved, setMoved] = useState(false);
  if (!moved && path !== first) setMoved(true);

  const { lang } = useSite();

  // De root-layout zet de taal bij het laden; bij wisselen in de browser doen we het hier.
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    hydrate(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    const first = () => markInteracted();
    window.addEventListener("pointerdown", first, { once: true });
    window.addEventListener("keydown", first, { once: true });
    return () => {
      window.removeEventListener("pointerdown", first);
      window.removeEventListener("keydown", first);
    };
  }, [hydrate, markInteracted]);

  // Geluid pas na de eerste interactie (en alleen als het aan staat).
  useEffect(() => setSoundEnabled(sound && interacted), [sound, interacted]);
  useEffect(() => {
    if (!voice) stopSpeaking();
  }, [voice]);

  return (
    <div className="dd" data-reduce={reduce ? "on" : "off"} data-webgl={webgl === null ? "pending" : webgl ? "on" : "off"} data-scene={sceneReady ? "ready" : "loading"} data-first={moved ? "off" : "on"}>
      <Cursor />
      <div aria-hidden="true" className="dd-scanlines" />
      {children}
    </div>
  );
}
