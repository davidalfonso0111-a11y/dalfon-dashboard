"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useDD } from "@/lib/digital/store";
import { href, isService, NAV, SERVICE_IDS, type Page } from "@/lib/digital/i18n/routes";
import type { Ui } from "@/lib/digital/i18n/types";
import { useSite } from "@/lib/digital/i18n/useSite";
import { sfx } from "@/lib/digital/audio";
import { speak, stopSpeaking } from "@/lib/digital/speech";
import { readJSON, writeJSON } from "@/lib/digital/storage";
import { sendLead, type LeadError } from "@/lib/digital/send-lead";
import {
  answerFreeText,
  back,
  choose,
  goTo,
  greeting,
  localizeFlows,
  nodeById,
  startChat,
  summaryLines,
  toLead,
  type Chat,
  type Contact,
  type FlowOption,
  type Flows,
} from "@/lib/digital/assistant";
import flowsJson from "./flows.json";
import { AssistantOrb, type OrbState } from "./AssistantOrb";
import { AssistantPanel, type Message } from "./AssistantPanel";

/** Na hoeveel milliseconden op een pagina de assistent iets voorstelt, en hoe vaak per bezoek. */
const NUDGE_AFTER = 9000;
const MAX_NUDGES = 2;
const IDLE_AFTER = 8000;
const PROACTIVE_KEY = "dalfon:proactive";

type Bubble = {
  text: string;
  actions: { label: string; run: () => void }[];
};

type Nudge = { text: string; yes: string; entry?: number };

/** Wat de assistent op deze pagina voorstelt, of niets (de homepage heeft de algemene begroeting). */
function nudgeFor(page: Page | null, ui: Ui): Nudge | null {
  if (!page || page === "home" || page === "privacy") return null;
  // De eerste vier keuzes in flows.json zijn de diensten, in dezelfde volgorde.
  if (isService(page)) return { text: ui.ai.nudges[page], yes: ui.ai.buttons.tell, entry: SERVICE_IDS.indexOf(page) };
  return { text: ui.ai.nudges[page], yes: ui.ai.buttons.yes };
}

let msgId = 0;
const ai = (text: string): Message => ({ id: ++msgId, from: "ai", text });
const user = (text: string): Message => ({ id: ++msgId, from: "user", text });

/**
 * DALFON AI: de bol rechtsonder, het paneel met keuzes, en de kleine tekstballon voor tips en de
 * rondleiding. Werkt volledig zonder taalmodel (beslisboom in flows.json); vrije tekst is voorbereid.
 */
function Assistant() {
  const { lang, page, ui } = useSite();
  const t = ui.ai;
  const flows = useMemo(() => localizeFlows(flowsJson as Flows, ui.ai.flow), [ui]);
  const intro = useDD((s) => s.intro);
  const open = useDD((s) => s.assistantOpen);
  const setOpen = useDD((s) => s.setAssistantOpen);
  const openAssistant = useDD((s) => s.openAssistant);
  const router = useRouter();
  const reduce = useDD((s) => s.settings.reduceMotion);
  const voice = useDD((s) => s.settings.voice);

  const [chat, setChat] = useState<Chat>(() => startChat(flows));
  const [messages, setMessages] = useState<Message[]>([]);
  const [thinking, setThinking] = useState(false);
  const [typing, setTyping] = useState(false);
  const [talking, setTalking] = useState(false);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [sendError, setSendError] = useState<LeadError | null>(null);
  const [contact, setContact] = useState<Contact>({ name: "", email: "", company: "", message: "" });
  const [bubble, setBubble] = useState<Bubble | null>(null);
  const [tour, setTour] = useState<number | null>(null);
  const [started] = useState(() => Date.now());
  /** pick() is eerder gedefinieerd dan tourStep(); via deze ref kan het de rondleiding toch starten. */
  const startTour = useRef<((i: number | null) => void) | null>(null);

  const orbRef = useRef<HTMLButtonElement>(null);
  const shownPages = useRef(new Set<Page>());
  const nudges = useRef(0);
  const voiceRef = useRef(voice);
  const greeted = useRef(false);
  const tourTimer = useRef(0);
  const touring = useRef(false);
  useEffect(() => {
    voiceRef.current = voice;
  }, [voice]);

  // Wisselt de bezoeker van taal, dan begint de assistent opnieuw: paneel dicht en stil.
  useEffect(
    () => () => {
      stopSpeaking();
      useDD.getState().setAssistantOpen(false);
    },
    [],
  );

  const aloud = useCallback(
    (text: string) => {
      if (voiceRef.current) speak(text, ui.locale, () => setTalking(true), () => setTalking(false));
    },
    [ui],
  );

  /** Een bericht van de assistent: tonen (typend) en, als spraak aan staat, uitspreken. */
  const say = useCallback(
    (text: string) => {
      setMessages((m) => [...m, ai(text)]);
      aloud(text);
    },
    [aloud],
  );
  const welcome = useCallback(() => say(`${greeting(new Date().getHours(), t.greetings)} ${nodeById(flows, flows.start).say}`), [say, flows, t]);

  const pick = useCallback(
    (option: FlowOption, current: Chat) => {
      sfx.click();
      setMessages((m) => [...m, user(option.label)]);
      if (option.action === "close") {
        setOpen(false);
        return;
      }
      if (option.action === "tour") {
        setOpen(false);
        startTour.current?.(0);
        return;
      }
      const next = choose(current, option);
      setThinking(true);
      window.setTimeout(
        () => {
          setThinking(false);
          setChat(next);
          say(nodeById(flows, next.node).say);
        },
        reduce ? 0 : 450,
      );
    },
    [reduce, say, setOpen, flows],
  );

  // Openen: begroeten bij de eerste keer, eventueel meteen een keuze uit het startmenu maken.
  const handleOpen = useCallback(
    (startWith: number | null) => {
      sfx.open();
      setBubble(null);
      if (!greeted.current) {
        greeted.current = true;
        welcome();
      }
      if (startWith !== null) {
        const option = nodeById(flows, flows.start).options[startWith];
        const fresh = startChat(flows);
        setChat(fresh);
        setSent(false);
        if (option) pick(option, fresh);
        useDD.setState({ assistantEntry: null });
      }
    },
    [pick, welcome, flows],
  );
  useEffect(
    () =>
      useDD.subscribe((s, prev) => {
        if (s.assistantOpen && !prev.assistantOpen) handleOpen(s.assistantEntry);
      }),
    [handleOpen],
  );

  const close = useCallback(() => {
    sfx.close();
    stopSpeaking();
    setTalking(false);
    setOpen(false);
    window.setTimeout(() => orbRef.current?.focus(), 0);
  }, [setOpen]);

  const restart = useCallback(() => {
    const fresh = startChat(flows);
    setChat(fresh);
    setSent(false);
    setMessages([]);
    welcome();
  }, [welcome, flows]);

  const goBack = useCallback(() => {
    const prev = back(chat);
    if (prev === chat) return;
    sfx.click();
    setChat(prev);
    say(nodeById(flows, prev.node).say);
  }, [chat, say, flows]);

  const freeText = useCallback(
    (text: string) => {
      setMessages((m) => [...m, user(text)]);
      say(answerFreeText(text, ui));
    },
    [say, ui],
  );

  const submitContact = useCallback(
    (c: Contact) => {
      setContact(c);
      const next = goTo(chat, "samenvatting");
      setChat(next);
      say(nodeById(flows, "samenvatting").say);
    },
    [chat, say, flows],
  );

  const submitLead = useCallback(async () => {
    setSending(true);
    setThinking(true);
    setSendError(null);
    const res = await sendLead({ ...toLead(chat, contact, lang), website: "", started });
    setSending(false);
    setThinking(false);
    if (res.ok) {
      setSent(true);
      sfx.ok();
      say(ui.form.thanks(contact.name.trim()));
    } else {
      setSendError(res.error);
    }
  }, [chat, contact, say, started, lang, ui]);

  // Een tip per pagina: na een tijdje rondkijken, hooguit twee per bezoek, niet als het paneel open is.
  useEffect(() => {
    if (intro !== "done" || open || tour !== null) return;
    const nudge = nudgeFor(page, ui);
    if (!nudge || !page || shownPages.current.has(page) || nudges.current >= MAX_NUDGES) return;
    const t = window.setTimeout(() => {
      if (useDD.getState().assistantOpen) return;
      shownPages.current.add(page);
      nudges.current += 1;
      setBubble({ text: nudge.text, actions: [{ label: nudge.yes, run: () => openAssistant(nudge.entry) }] });
    }, NUDGE_AFTER);
    return () => {
      window.clearTimeout(t);
      // Een tip hoort bij de pagina waar ze verscheen.
      setBubble(null);
    };
  }, [page, ui, intro, open, tour, openAssistant]);

  // Eén keer per sessie proactief: na 8 s niets doen, of als de muis het venster bovenaan verlaat.
  useEffect(() => {
    // Niet over de privacyverklaring heen: die komt iemand lezen.
    if (intro !== "done" || page === "privacy" || readJSON<boolean>(PROACTIVE_KEY, "session") === true) return;
    let timer = 0;
    const fire = () => {
      if (touring.current || useDD.getState().assistantOpen || readJSON<boolean>(PROACTIVE_KEY, "session") === true) return;
      writeJSON(PROACTIVE_KEY, true, "session");
      setBubble({
        text: `${greeting(new Date().getHours(), t.greetings)} ${t.offer}`,
        actions: [{ label: t.buttons.help, run: () => openAssistant() }],
      });
      cleanup();
    };
    const reset = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(fire, IDLE_AFTER);
    };
    const exit = (e: MouseEvent) => {
      if (!e.relatedTarget && e.clientY <= 0 && window.matchMedia("(pointer: fine)").matches) fire();
    };
    const events = ["pointermove", "keydown", "scroll", "touchstart"] as const;
    const cleanup = () => {
      window.clearTimeout(timer);
      events.forEach((ev) => window.removeEventListener(ev, reset));
      document.removeEventListener("mouseout", exit);
    };
    events.forEach((ev) => window.addEventListener(ev, reset, { passive: true }));
    document.addEventListener("mouseout", exit);
    reset();
    return cleanup;
  }, [page, intro, openAssistant, t]);

  // Rondleiding: pagina per pagina, met uitleg in de ballon.
  const tourStep = useCallback(
    (i: number | null) => {
      window.clearTimeout(tourTimer.current);
      setTour(i);
      touring.current = i !== null && i < NAV.length;
      if (i === null) return;
      if (i >= NAV.length) {
        setTour(null);
        setBubble({
          text: t.tourEnd,
          actions: [{ label: t.buttons.start, run: () => openAssistant() }],
        });
        return;
      }
      const text = t.tour[i];
      router.push(href(lang, NAV[i]));
      setBubble({
        text,
        actions: [
          { label: i === NAV.length - 1 ? t.buttons.done : t.buttons.next, run: () => startTour.current?.(i + 1) },
          { label: t.buttons.stop, run: () => startTour.current?.(null) },
        ],
      });
      aloud(text);
      tourTimer.current = window.setTimeout(() => startTour.current?.(i + 1), 7000);
    },
    [router, openAssistant, aloud, lang, t],
  );
  useEffect(() => {
    startTour.current = tourStep;
    return () => window.clearTimeout(tourTimer.current);
  }, [tourStep]);

  const state: OrbState = thinking ? "thinking" : typing || talking ? "speaking" : open ? "listening" : "idle";
  const node = nodeById(flows, chat.node);

  return (
    <>
      {bubble && !open && (
        <div
          role="status"
          className="dd-glass dd-corners ![background:rgb(4_10_19/0.97)] fixed bottom-24 right-5 z-[45] w-[min(330px,calc(100vw-2.5rem))] rounded-xl p-4 sm:bottom-28 sm:right-7"
        >
          <p className="dd-label mb-1.5 text-dd-cyan">DALFON AI</p>
          <p className="text-[14.5px] leading-relaxed text-dd-text">{bubble.text}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {bubble.actions.map((a) => (
              <button
                key={a.label}
                type="button"
                className="dd-btn dd-btn-primary !h-9 !px-3 !text-[12.5px]"
                onClick={() => {
                  setBubble(null);
                  a.run();
                }}
              >
                {a.label}
              </button>
            ))}
            <button type="button" className="dd-btn dd-btn-ghost !h-9 !px-3 !text-[12.5px]" onClick={() => {
                setBubble(null);
                tourStep(null);
              }}>
              {tour !== null ? t.buttons.closeBubble : t.buttons.no}
            </button>
          </div>
        </div>
      )}
      {open && (
        <AssistantPanel
          ui={ui}
          node={node}
          chat={chat}
          messages={messages}
          summary={summaryLines(chat, t.summary)}
          contact={contact}
          busy={thinking || sending}
          sent={sent}
          error={sendError}
          reduce={reduce}
          onPick={(o) => pick(o, chat)}
          onBack={goBack}
          onRestart={restart}
          onClose={close}
          onFreeText={freeText}
          onContact={submitContact}
          onSend={submitLead}
          onTyping={setTyping}
        />
      )}
      <AssistantOrb ref={orbRef} t={t} state={state} open={open} onClick={() => (open ? close() : openAssistant())} />
    </>
  );
}

/** De assistent in de taal van de pagina. Bij een andere taal begint hij met een nieuw gesprek. */
export function LocalAssistant() {
  return <Assistant key={useSite().lang} />;
}
