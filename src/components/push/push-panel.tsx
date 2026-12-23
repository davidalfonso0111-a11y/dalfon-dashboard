"use client";

import { useEffect, useState, useTransition } from "react";
import { removePushDevice, savePushDevice, sendTestPush } from "@/app/(app)/instellingen/push-actions";
import type { ActionResult } from "@/lib/result";

type State = "laden" | "kan-niet" | "beginscherm" | "geblokkeerd" | "uit" | "aan";

function toBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const raw = atob(base64url.replaceAll("-", "+").replaceAll("_", "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

function save(sub: PushSubscription): Promise<ActionResult> {
  const { keys } = sub.toJSON();
  return savePushDevice({ endpoint: sub.endpoint, p256dh: keys?.p256dh ?? "", auth: keys?.auth ?? "" });
}

async function currentState(): Promise<State> {
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
    // Op iPhone en iPad bestaat push alleen in de app op het beginscherm.
    return /iPhone|iPad/.test(navigator.userAgent) ? "beginscherm" : "kan-niet";
  }
  if (Notification.permission === "denied") return "geblokkeerd";
  const registration = await navigator.serviceWorker.getRegistration("/");
  const sub = await registration?.pushManager.getSubscription();
  if (!sub) return "uit";
  // Opnieuw bewaren, zodat het toestel ook bekend blijft als de server het had opgeruimd.
  return (await save(sub)).ok ? "aan" : "uit";
}

const EXPLAIN: Partial<Record<State, string>> = {
  "kan-niet": "Deze browser kan geen meldingen ontvangen.",
  beginscherm:
    "Op iPhone werkt dit alleen in de app op je beginscherm. Open dalfon in Safari, tik op Deel en dan op Zet op beginscherm. Open daarna de app en kom hier terug.",
  geblokkeerd:
    "Meldingen zijn geblokkeerd. Zet ze aan bij de instellingen van je iPhone, onder Meldingen, DALFON. Open daarna de app opnieuw.",
};

const button = "h-10 rounded-lg px-4 text-sm disabled:opacity-50";

export function PushPanel({ publicKey }: { publicKey: string }) {
  const [state, setState] = useState<State>("laden");
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    let active = true;
    currentState()
      .catch((): State => "uit")
      .then((s) => {
        if (active) setState(s);
      });
    return () => {
      active = false;
    };
  }, []);

  const run = (work: () => Promise<string | null>) =>
    startTransition(async () => {
      setMessage(null);
      try {
        setMessage(await work());
      } catch {
        setMessage("Dat is niet gelukt. Probeer het opnieuw.");
      }
    });

  const turnOn = () =>
    run(async () => {
      // Eerst de toestemming: iPhone toont de vraag alleen als direct gevolg van een tik.
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState(permission === "denied" ? "geblokkeerd" : "uit");
        return null;
      }
      await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
      const registration = await navigator.serviceWorker.ready;
      const sub = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: toBytes(publicKey),
      });
      const saved = await save(sub);
      if (!saved.ok) return saved.error;
      setState("aan");
      return "Meldingen staan aan op dit toestel.";
    });

  const turnOff = () =>
    run(async () => {
      const registration = await navigator.serviceWorker.getRegistration("/");
      const sub = await registration?.pushManager.getSubscription();
      if (sub) {
        const removed = await removePushDevice(sub.endpoint);
        if (!removed.ok) return removed.error;
        await sub.unsubscribe();
      }
      setState("uit");
      return "Meldingen staan uit op dit toestel.";
    });

  const test = () =>
    run(async () => {
      const result = await sendTestPush();
      return result.ok ? "Verstuurd. De melding komt binnen enkele seconden." : result.error;
    });

  return (
    <div>
      {EXPLAIN[state] ? <p className="text-sm text-muted">{EXPLAIN[state]}</p> : null}
      {state === "uit" ? (
        <button type="button" onClick={turnOn} disabled={pending} className={`${button} bg-accent font-semibold text-accent-ink`}>
          Meldingen aanzetten
        </button>
      ) : null}
      {state === "aan" ? (
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={test} disabled={pending} className={`${button} bg-raised hover:bg-line`}>
            Stuur een testmelding
          </button>
          <button
            type="button"
            onClick={turnOff}
            disabled={pending}
            className={`${button} border border-line text-muted hover:border-line-strong hover:text-text`}
          >
            Meldingen uitzetten
          </button>
        </div>
      ) : null}
      <p role="status" className="mt-2 min-h-5 text-sm text-muted">
        {message}
      </p>
    </div>
  );
}
