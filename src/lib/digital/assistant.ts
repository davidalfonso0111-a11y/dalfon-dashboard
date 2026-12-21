/**
 * Logica van DALFON AI, los van de UI: de beslisboom (flows.json), het begroeten, terug en opnieuw,
 * de samenvatting en het omzetten van de keuzes naar een lead voor /api/lead.
 */
import { BUDGETS, KINDS, TIMINGS } from "@/lib/aanvragen/logic";

export type FlowOption = {
  label: string;
  next?: string;
  set?: Record<string, string>;
  action?: "tour" | "close";
};

export type FlowNode = {
  id: string;
  say: string;
  input?: "contact" | "summary";
  options: FlowOption[];
};

export type Flows = { start: string; nodes: FlowNode[] };

/** Fouten in de boom (onbekende verwijzingen, dubbele id's, te veel opties). Leeg = in orde. */
export function validateFlows(flows: Flows): string[] {
  const errors: string[] = [];
  const ids = new Set<string>();
  for (const n of flows.nodes) {
    if (ids.has(n.id)) errors.push(`dubbele node ${n.id}`);
    ids.add(n.id);
  }
  if (!ids.has(flows.start)) errors.push(`startnode ${flows.start} bestaat niet`);
  for (const n of flows.nodes) {
    if (n.options.length > 9) errors.push(`${n.id}: meer dan 9 opties`);
    if (!n.input && n.options.length === 0) errors.push(`${n.id}: geen opties`);
    for (const o of n.options) {
      if (!o.next && !o.action) errors.push(`${n.id}: optie "${o.label}" leidt nergens heen`);
      if (o.next && !ids.has(o.next)) errors.push(`${n.id}: optie "${o.label}" wijst naar onbekende ${o.next}`);
      for (const k of Object.keys(o.set ?? {})) if (!/^[a-z][a-z0-9_]{0,31}$/.test(k)) errors.push(`${n.id}: ongeldige sleutel ${k}`);
    }
  }
  return errors;
}

export function nodeById(flows: Flows, id: string): FlowNode {
  return flows.nodes.find((n) => n.id === id) ?? flows.nodes.find((n) => n.id === flows.start)!;
}

/** Begroeting volgens het uur (lokale tijd van de bezoeker). */
export function greeting(hour: number): string {
  if (hour >= 5 && hour < 12) return "Goedemorgen.";
  if (hour >= 12 && hour < 18) return "Goedemiddag.";
  return "Goedenavond.";
}

/** Gespreksstand: huidige node, gekozen waarden met hun labels, en de weg terug. */
export type Chat = {
  node: string;
  values: Record<string, string>;
  labels: Record<string, string>;
  history: { node: string; values: Record<string, string>; labels: Record<string, string> }[];
};

export function startChat(flows: Flows, node = flows.start): Chat {
  return { node, values: {}, labels: {}, history: [] };
}

/** Een optie kiezen: waarden bewaren (met het label van de knop) en naar de volgende node. */
export function choose(chat: Chat, option: FlowOption): Chat {
  if (!option.next) return chat;
  const values = { ...chat.values, ...(option.set ?? {}) };
  const labels = { ...chat.labels };
  for (const k of Object.keys(option.set ?? {})) labels[k] = option.label;
  return { node: option.next, values, labels, history: [...chat.history, { node: chat.node, values: chat.values, labels: chat.labels }] };
}

/** Naar een node zonder keuze (bv. van de gegevens naar de samenvatting). */
export function goTo(chat: Chat, node: string): Chat {
  return { ...chat, node, history: [...chat.history, { node: chat.node, values: chat.values, labels: chat.labels }] };
}

/** Eén stap terug, met de waarden van toen. */
export function back(chat: Chat): Chat {
  const prev = chat.history[chat.history.length - 1];
  if (!prev) return chat;
  return { ...prev, history: chat.history.slice(0, -1) };
}

/** Wat we tonen in de samenvatting, in vaste volgorde. */
const SUMMARY: [string, string][] = [
  ["kind", "Wat"],
  ["type", "Soort website"],
  ["huisstijl", "Huisstijl"],
  ["platform", "Platform"],
  ["doelgroep", "Voor wie"],
  ["kanaal", "Kanaal"],
  ["taak", "Taak"],
  ["tijdrovend", "Kost nu tijd"],
  ["gesprek", "Gesprek"],
  ["budget", "Budget"],
  ["timing", "Start"],
];

export function summaryLines(chat: Chat): [string, string][] {
  return SUMMARY.filter(([k]) => chat.labels[k]).map(([k, label]) => [label, chat.labels[k]]);
}

export type Contact = { name: string; email: string; company: string; message: string };

const pick = <T extends readonly string[]>(list: T, value: string | undefined, fallback: T[number]): T[number] =>
  value && (list as readonly string[]).includes(value) ? (value as T[number]) : fallback;

/** De keuzes en gegevens als body voor /api/lead (bron "assistant"). */
export function toLead(chat: Chat, contact: Contact) {
  const details: Record<string, string> = {};
  for (const [k, v] of Object.entries(chat.labels)) {
    if (k === "kind" || k === "budget" || k === "timing") continue;
    details[k] = v.slice(0, 120);
  }
  return {
    source: "assistant" as const,
    name: contact.name,
    email: contact.email,
    company: contact.company,
    message: contact.message,
    kind: pick(KINDS, chat.values.kind, "other"),
    budget: pick(BUDGETS, chat.values.budget, "unknown"),
    timing: pick(TIMINGS, chat.values.timing, "unknown"),
    details,
  };
}

/** Antwoord op vrije tekst. Hier kan later een taalmodel komen; nu verwijzen we naar de opties. */
export function answerFreeText(text: string): string {
  void text;
  return "Kies een van de opties of laat je gegevens achter.";
}
