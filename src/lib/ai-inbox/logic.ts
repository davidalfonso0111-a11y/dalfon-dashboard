/** Regels voor het AI-postvak: pure functies, getest zonder netwerk of database. */

export const KINDS = ["task", "idea", "note", "email"] as const;
export type InboxKind = (typeof KINDS)[number];

export const STATUSES = ["new", "accepted", "dismissed", "sending", "sent", "failed"] as const;
export type InboxStatus = (typeof STATUSES)[number];

export const KIND_LABEL: Record<InboxKind, string> = {
  task: "Taak",
  idea: "Idee",
  note: "Notitie",
  email: "Mail",
};

export const ACCEPT_LABEL: Record<InboxKind, string> = {
  task: "Toevoegen aan taken",
  idea: "Toevoegen aan ideeën",
  note: "Gelezen",
  email: "Verzenden",
};

export const STATUS_LABEL: Record<InboxStatus, string> = {
  new: "Nieuw",
  accepted: "Verwerkt",
  dismissed: "Genegeerd",
  sending: "Bezig met verzenden",
  sent: "Verzonden",
  failed: "Mislukt",
};

export type InboxItem = {
  id: string;
  kind: InboxKind;
  title: string;
  body: string | null;
  due_date: string | null;
  to_address: string | null;
  send_error: string | null;
  sent_at: string | null;
  status: InboxStatus;
  processed_at: string | null;
  created_at: string;
};

export type InboxGroups = { fresh: InboxItem[]; handled: InboxItem[] };

/** Wacht dit op jou? Nieuw, of een mail die nog niet (goed) is verstuurd. */
export function isActionable(status: InboxStatus): boolean {
  return status === "new" || status === "failed" || status === "sending";
}

/** Een mail die langer dan dit "bezig" is, mag je opnieuw proberen (bv. de server stopte halverwege). */
export const SENDING_STALE_MINUTES = 5;

/** Te vroeg geprobeerd? Dan nog even wachten, zodat er nooit twee keer wordt verstuurd. */
export function sendingIsStale(processedAt: string | null, now: Date = new Date()): boolean {
  if (!processedAt) return true;
  return now.getTime() - new Date(processedAt).getTime() > SENDING_STALE_MINUTES * 60_000;
}

/** Eenvoudige, strenge controle van een e-mailadres: geen spaties of regeleinden, één @, een punt in het domein. */
export function isValidEmail(value: string): boolean {
  return value.length <= 254 && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value);
}

/** Geen regeleinden of andere stuurtekens (voorkomt dat iemand extra mailregels kan inspuiten). */
export function hasNoControlChars(value: string): boolean {
  return !/[\u0000-\u001f\u007f]/.test(value);
}

/** Nieuwe voorstellen (en mislukte mails): oudste eerst. Afgehandeld: laatst verwerkt eerst. */
export function groupInbox(items: InboxItem[]): InboxGroups {
  const fresh = items
    .filter((i) => isActionable(i.status))
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
  const handled = items
    .filter((i) => !isActionable(i.status))
    .sort((a, b) => (b.processed_at ?? b.created_at).localeCompare(a.processed_at ?? a.created_at));
  return { fresh, handled };
}
