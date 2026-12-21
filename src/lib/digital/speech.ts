"use client";

/** Spraak van DALFON AI via speechSynthesis (nl-BE). Standaard uit; alleen als "Spraak" aan staat. */

let voice: SpeechSynthesisVoice | null | undefined;

function pickVoice(): SpeechSynthesisVoice | null {
  if (voice !== undefined) return voice;
  const voices = window.speechSynthesis.getVoices();
  voice =
    voices.find((v) => v.lang.toLowerCase() === "nl-be") ??
    voices.find((v) => v.lang.toLowerCase().startsWith("nl")) ??
    null;
  if (voices.length === 0) voice = undefined; // stemmen nog niet geladen: later opnieuw proberen
  return voice ?? null;
}

export function speechAvailable(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

export function speak(text: string, onStart?: () => void, onEnd?: () => void) {
  if (!speechAvailable()) return;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "nl-BE";
    const v = pickVoice();
    if (v) u.voice = v;
    u.rate = 1.02;
    u.pitch = 0.95;
    if (onStart) u.onstart = onStart;
    if (onEnd) {
      u.onend = onEnd;
      u.onerror = onEnd;
    }
    window.speechSynthesis.speak(u);
  } catch {
    onEnd?.();
  }
}

export function stopSpeaking() {
  if (!speechAvailable()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // niets te stoppen
  }
}
