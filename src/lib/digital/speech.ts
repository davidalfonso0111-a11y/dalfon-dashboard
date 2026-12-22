"use client";

/** Spraak van DALFON AI via speechSynthesis, in de taal van de pagina. Standaard uit; alleen als "Spraak" aan staat. */

/** Eerst een stem uit dezelfde streek (nl-BE), anders een andere stem in dezelfde taal. */
function pickVoice(locale: string): SpeechSynthesisVoice | undefined {
  const wanted = locale.toLowerCase();
  const voices = window.speechSynthesis.getVoices().map((v) => ({ v, lang: v.lang.toLowerCase().replace("_", "-") }));
  return (voices.find((x) => x.lang === wanted) ?? voices.find((x) => x.lang.startsWith(wanted.slice(0, 2))))?.v;
}

export function speechAvailable(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

export function speak(text: string, locale: string, onStart?: () => void, onEnd?: () => void) {
  if (!speechAvailable()) return;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = locale;
    const v = pickVoice(locale);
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
