"use client";

import { useEffect, useState, type ComponentType } from "react";
import { useDD } from "@/lib/digital/store";
import { hasWebGL, initialTier, readDeviceHints } from "@/lib/digital/quality";

/**
 * Laadt de 3D-scène als aparte chunk, pas na hydratatie. Houdt de laadvoortgang bij voor de
 * HUD-laadbalk. Zonder WebGL wordt er niets geladen (dan blijft de pagina gewoon HTML en CSS).
 */
export function SceneMount() {
  const hydrated = useDD((s) => s.hydrated);
  const webgl = useDD((s) => s.webgl);
  const highQuality = useDD((s) => s.settings.highQuality);
  const [Experience, setExperience] = useState<ComponentType | null>(null);

  useEffect(() => {
    if (!hydrated) return;
    const { setWebgl, setTier, setLoadProgress } = useDD.getState();
    const ok = hasWebGL();
    setWebgl(ok);
    if (!ok) return;
    setTier(initialTier(readDeviceHints(), useDD.getState().settings.highQuality));
    setLoadProgress(12);
    let alive = true;
    import("./Experience")
      .then((m) => {
        if (!alive) return;
        setLoadProgress(55);
        setExperience(() => m.default);
      })
      .catch(() => {
        // Chunk kon niet laden: pagina werkt verder zonder 3D.
        if (alive) setWebgl(false);
      });
    return () => {
      alive = false;
    };
  }, [hydrated]);

  // "3D in hoge kwaliteit" omgezet: opnieuw inschatten (alleen na de intro).
  useEffect(() => {
    if (!hydrated || !webgl || useDD.getState().intro !== "done") return;
    useDD.getState().setTier(initialTier(readDeviceHints(), highQuality));
  }, [highQuality, hydrated, webgl]);

  if (!webgl || !Experience) return null;
  return (
    <>
      <Experience />
      {/* Dekt de kern af waar tekst staat. De sterkte volgt de camerastand (coreDim, zie CameraRig). */}
      <div data-veil aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-0 z-0 h-lvh bg-dd-bg opacity-0 will-change-[opacity]" />
    </>
  );
}
