"use client";

import { create } from "zustand";
import { readJSON, writeJSON } from "./storage";
import type { Tier } from "./quality";

/**
 * Gedeelde toestand van de homepage: instellingen, de intro, de 3D-scène en de assistent.
 * Instellingen worden bewaard in localStorage; de rest leeft alleen in deze sessie.
 */

export type Settings = {
  sound: boolean;
  voice: boolean;
  reduceMotion: boolean;
  highQuality: boolean;
};

export const SETTINGS_KEY = "dalfon:settings";
export const INTRO_SEEN_KEY = "dalfon:intro-seen";

export type IntroPhase = "pending" | "loading" | "playing" | "done";

export type SectionId = "hero" | "diensten" | "werkwijze" | "projecten" | "stack" | "contact";

type State = {
  settings: Settings;
  /** true zodra de instellingen uit localStorage gelezen zijn (voorkomt een flits van standaardwaarden). */
  hydrated: boolean;
  /** Heeft de bezoeker al iets aangeraakt? Pas dan mag er geluid komen (beleid van browsers). */
  interacted: boolean;
  intro: IntroPhase;
  /** Korte intro (2 s) voor wie al eens geweest is. */
  shortIntro: boolean;
  webgl: boolean | null;
  tier: Tier;
  /** Laadvoortgang van de 3D-onderdelen, 0–100. */
  loadProgress: number;
  /** De 3D-scène heeft haar eerste beelden gerenderd. */
  sceneReady: boolean;
  section: SectionId;
  assistantOpen: boolean;
  /** Met welke keuze uit het startmenu de assistent opent (index), of null voor het begin. */
  assistantEntry: number | null;
  setSetting: <K extends keyof Settings>(key: K, value: Settings[K]) => void;
  hydrate: (systemReducedMotion: boolean) => void;
  markInteracted: () => void;
  setIntro: (phase: IntroPhase) => void;
  setWebgl: (ok: boolean) => void;
  setTier: (tier: Tier) => void;
  setLoadProgress: (p: number) => void;
  setSceneReady: () => void;
  setSection: (s: SectionId) => void;
  setAssistantOpen: (open: boolean) => void;
  openAssistant: (entry?: number) => void;
};

export const DEFAULT_SETTINGS: Settings = { sound: false, voice: false, reduceMotion: false, highQuality: true };

/** Alleen geldige booleans overnemen; al de rest valt terug op de standaard. */
export function parseSettings(value: unknown, fallback: Settings): Settings {
  if (!value || typeof value !== "object") return fallback;
  const v = value as Record<string, unknown>;
  const pick = (k: keyof Settings) => (typeof v[k] === "boolean" ? (v[k] as boolean) : fallback[k]);
  return { sound: pick("sound"), voice: pick("voice"), reduceMotion: pick("reduceMotion"), highQuality: pick("highQuality") };
}

export const useDD = create<State>((set, get) => ({
  settings: DEFAULT_SETTINGS,
  hydrated: false,
  interacted: false,
  intro: "pending",
  shortIntro: false,
  webgl: null,
  tier: "medium",
  loadProgress: 0,
  sceneReady: false,
  section: "hero",
  assistantOpen: false,
  assistantEntry: null,
  setSetting: (key, value) => {
    const settings = { ...get().settings, [key]: value };
    set({ settings });
    writeJSON(SETTINGS_KEY, settings);
  },
  hydrate: (systemReducedMotion) => {
    if (get().hydrated) return;
    const base = { ...DEFAULT_SETTINGS, reduceMotion: systemReducedMotion };
    const settings = parseSettings(readJSON(SETTINGS_KEY), base);
    // Wie systeembreed "minder beweging" heeft, krijgt dat altijd, wat er ook bewaard is.
    if (systemReducedMotion) settings.reduceMotion = true;
    set({ settings, hydrated: true, shortIntro: readJSON<boolean>(INTRO_SEEN_KEY) === true });
  },
  markInteracted: () => {
    if (!get().interacted) set({ interacted: true });
  },
  setIntro: (intro) => {
    set({ intro });
    if (intro === "done") writeJSON(INTRO_SEEN_KEY, true);
  },
  setWebgl: (webgl) => set({ webgl }),
  setTier: (tier) => set({ tier }),
  setLoadProgress: (loadProgress) => set({ loadProgress: Math.max(get().loadProgress, loadProgress) }),
  setSceneReady: () => set({ sceneReady: true, loadProgress: 100 }),
  setSection: (section) => set({ section }),
  setAssistantOpen: (assistantOpen) => set({ assistantOpen }),
  openAssistant: (entry) => set({ assistantOpen: true, assistantEntry: entry ?? null }),
}));

// Testhulp buiten productie: de store bekijken vanuit de browser.
if (typeof window !== "undefined" && process.env.NODE_ENV !== "production") {
  (window as unknown as { __ddStore: typeof useDD }).__ddStore = useDD;
}
