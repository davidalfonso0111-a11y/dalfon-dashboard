"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useDD, type SectionId } from "@/lib/digital/store";
import { SERVICES, TOUR } from "@/lib/digital/content";
import { sfx } from "@/lib/digital/audio";
import { speak, stopSpeaking } from "@/lib/digital/speech";
import { scrollToSection } from "@/lib/digital/scroll";
import { readJSON, writeJSON } from "@/lib/digital/storage";
import { sendLead } from "@/lib/digital/send-lead";
import {
  answerFreeText,
  back,
  choose,
  goTo,
  greeting,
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

const FLOWS = flowsJson as Flows;
/** Na hoeveel seconden in een sectie de assistent iets voorstelt, en hoe vaak per sessie. */
const NUDGE_AFTER = 5000;
const MAX_NUDGES = 2;
const IDLE_AFTER = 8000;
const PROACTIVE_KEY = "dalfon:proactive";
const SERVICE_ENTRY: Record<string, number> = { web: 0, app: 1, chatbot: 2, automation: 3 };

type Bubble = {
  text: string;
  actions: { label: string; run: () => void }[];
};

const SECTION_NUDGE: Partial<Record<SectionId, { text: string; entry: number | null }>> = {
  werkwijze: { text: "Benieuwd hoe zo'n traject voor jou zou lopen? Ik zoek het samen met je uit.", entry: null },
  projecten: { text: "Wil je weten wat we voor jou kunnen bouwen? Ik stel je een paar korte vragen.", entry: null },
  stack: { text: "Twijfel je welke technologie bij je project past? Ik help je op weg.", entry: null },
  contact: { text: "Liever via mij? Ik vul je aanvraag in een paar klikken samen met je in.", entry: null },
};

/** Welke dienst staat nu het meest in beeld (de voorste kaart van de cirkel of de dichtste bij het midden)? */
function serviceInView() {
  let best: { id: string; d: number } | null = null;
  document.querySelectorAll<HTMLElement>("[data-service]").forEach((el) => {
    const r = el.getBoundingClientRect();
    if (Number(getComputedStyle(el).opacity) < 0.6) return;
    const d = Math.hypot(r.left + r.width / 2 - window.innerWidth / 2, r.top + r.height / 2 - window.innerHeight / 2);
    if (!best || d < best.d) best = { id: el.dataset.service!, d };
  });
  return SERVICES.find((s) => s.id === (best as { id: string } | null)?.id) ?? SERVICES[0];
}

let msgId = 0;
const ai = (text: string): Message => ({ id: ++msgId, from: "ai", text });
const user = (text: string): Message => ({ id: ++msgId, from: "user", text });

/**
 * DALFON AI: de bol rechtsonder, het paneel met keuzes, en de kleine tekstballon voor tips en de
 * rondleiding. Werkt volledig zonder taalmodel (beslisboom in flows.json); vrije tekst is voorbereid.
 */
export function Assistant() {
  const intro = useDD((s) => s.intro);
  const open = useDD((s) => s.assistantOpen);
  const setOpen = useDD((s) => s.setAssistantOpen);
  const openAssistant = useDD((s) => s.openAssistant);
  const section = useDD((s) => s.section);
  const reduce = useDD((s) => s.settings.reduceMotion);
  const voice = useDD((s) => s.settings.voice);

  const [chat, setChat] = useState<Chat>(() => startChat(FLOWS));
  const [messages, setMessages] = useState<Message[]>([]);
  const [thinking, setThinking] = useState(false);
  const [typing, setTyping] = useState(false);
  const [talking, setTalking] = useState(false);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [contact, setContact] = useState<Contact>({ name: "", email: "", company: "", message: "" });
  const [bubble, setBubble] = useState<Bubble | null>(null);
  const [tour, setTour] = useState<number | null>(null);
  const [started] = useState(() => Date.now());
  /** pick() is eerder gedefinieerd dan tourStep(); via deze ref kan het de rondleiding toch starten. */
  const startTour = useRef<((i: number | null) => void) | null>(null);

  const orbRef = useRef<HTMLButtonElement>(null);
  const shownSections = useRef(new Set<SectionId>());
  const nudges = useRef(0);
  const voiceRef = useRef(voice);
  const greeted = useRef(false);
  const tourTimer = useRef(0);
  useEffect(() => {
    voiceRef.current = voice;
  }, [voice]);

  /** Een bericht van de assistent: tonen (typend) en, als spraak aan staat, uitspreken. */
  const say = useCallback((text: string) => {
    setMessages((m) => [...m, ai(text)]);
    if (voiceRef.current) speak(text, () => setTalking(true), () => setTalking(false));
  }, []);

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
          say(nodeById(FLOWS, next.node).say);
        },
        reduce ? 0 : 450,
      );
    },
    [reduce, say, setOpen],
  );

  // Openen: begroeten bij de eerste keer, eventueel meteen een keuze uit het startmenu maken.
  const handleOpen = useCallback(
    (startWith: number | null) => {
      sfx.open();
      setBubble(null);
      if (!greeted.current) {
        greeted.current = true;
        say(`${greeting(new Date().getHours())} ${nodeById(FLOWS, FLOWS.start).say}`);
      }
      if (startWith !== null) {
        const option = nodeById(FLOWS, FLOWS.start).options[startWith];
        const fresh = startChat(FLOWS);
        setChat(fresh);
        setSent(false);
        if (option) pick(option, fresh);
        useDD.setState({ assistantEntry: null });
      }
    },
    [pick, say],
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
    const fresh = startChat(FLOWS);
    setChat(fresh);
    setSent(false);
    setMessages([]);
    say(`${greeting(new Date().getHours())} ${nodeById(FLOWS, FLOWS.start).say}`);
  }, [say]);

  const goBack = useCallback(() => {
    const prev = back(chat);
    if (prev === chat) return;
    sfx.click();
    setChat(prev);
    say(nodeById(FLOWS, prev.node).say);
  }, [chat, say]);

  const freeText = useCallback(
    (text: string) => {
      setMessages((m) => [...m, user(text)]);
      say(answerFreeText(text));
    },
    [say],
  );

  const submitContact = useCallback(
    (c: Contact) => {
      setContact(c);
      const next = goTo(chat, "samenvatting");
      setChat(next);
      say(nodeById(FLOWS, "samenvatting").say);
    },
    [chat, say],
  );

  const submitLead = useCallback(async () => {
    setSending(true);
    setThinking(true);
    setSendError(null);
    const res = await sendLead({ ...toLead(chat, contact), website: "", started });
    setSending(false);
    setThinking(false);
    if (res.ok) {
      setSent(true);
      sfx.ok();
      say(`Bedankt, ${contact.name.trim()}. We nemen snel contact met je op.`);
    } else {
      setSendError(res.error);
    }
  }, [chat, contact, say, started]);

  // Tips per sectie: na 5 s in een sectie, hooguit twee per sessie, niet als het paneel open is.
  useEffect(() => {
    if (intro !== "done" || open || tour !== null || section === "hero") return;
    if (shownSections.current.has(section) || nudges.current >= MAX_NUDGES) return;
    const t = window.setTimeout(() => {
      if (useDD.getState().assistantOpen) return;
      shownSections.current.add(section);
      nudges.current += 1;
      if (section === "diensten") {
        const s = serviceInView();
        setBubble({ text: s.nudge, actions: [{ label: "Ja, vertel", run: () => openAssistant(SERVICE_ENTRY[s.id]) }] });
      } else {
        const n = SECTION_NUDGE[section];
        if (n) setBubble({ text: n.text, actions: [{ label: "Ja, graag", run: () => openAssistant(n.entry ?? undefined) }] });
      }
    }, NUDGE_AFTER);
    return () => window.clearTimeout(t);
  }, [section, intro, open, tour, openAssistant]);

  // Eén keer per sessie proactief: na 8 s niets doen, of als de muis het venster bovenaan verlaat.
  useEffect(() => {
    if (intro !== "done" || readJSON<boolean>(PROACTIVE_KEY, "session") === true) return;
    let timer = 0;
    const fire = () => {
      if (useDD.getState().assistantOpen || readJSON<boolean>(PROACTIVE_KEY, "session") === true) return;
      writeJSON(PROACTIVE_KEY, true, "session");
      setBubble({
        text: `${greeting(new Date().getHours())} Heb je hulp nodig bij je project?`,
        actions: [{ label: "Ja, help me", run: () => openAssistant() }],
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
  }, [intro, openAssistant]);

  // Rondleiding: sectie per sectie, met uitleg in de ballon.
  const tourStep = useCallback(
    (i: number | null) => {
      window.clearTimeout(tourTimer.current);
      setTour(i);
      if (i === null) return;
      if (i >= TOUR.length) {
        setTour(null);
        setBubble({
          text: "Dat was de rondleiding. Zal ik je helpen een project te starten?",
          actions: [{ label: "Ja, start", run: () => openAssistant() }],
        });
        return;
      }
      const step = TOUR[i];
      scrollToSection(step.id, reduce);
      setBubble({
        text: step.say,
        actions: [
          { label: i === TOUR.length - 1 ? "Klaar" : "Volgende", run: () => startTour.current?.(i + 1) },
          { label: "Stop", run: () => startTour.current?.(null) },
        ],
      });
      if (voiceRef.current) speak(step.say, () => setTalking(true), () => setTalking(false));
      tourTimer.current = window.setTimeout(() => startTour.current?.(i + 1), 5200);
    },
    [reduce, openAssistant],
  );
  useEffect(() => {
    startTour.current = tourStep;
    return () => window.clearTimeout(tourTimer.current);
  }, [tourStep]);

  const state: OrbState = thinking ? "thinking" : typing || talking ? "speaking" : open ? "listening" : "idle";
  const node = nodeById(FLOWS, chat.node);

  return (
    <>
      {bubble && !open && (
        <div
          role="status"
          className="dd-glass dd-corners fixed bottom-24 right-5 z-[45] w-[min(330px,calc(100vw-2.5rem))] rounded-xl p-4 sm:bottom-28 sm:right-7"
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
              {tour !== null ? "Sluiten" : "Nee, bedankt"}
            </button>
          </div>
        </div>
      )}
      {open && (
        <AssistantPanel
          node={node}
          chat={chat}
          messages={messages}
          summary={summaryLines(chat)}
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
      <AssistantOrb ref={orbRef} state={state} open={open} onClick={() => (open ? close() : openAssistant())} />
    </>
  );
}
