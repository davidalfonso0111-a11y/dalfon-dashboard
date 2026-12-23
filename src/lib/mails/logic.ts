/** Regels voor de gesorteerde mails in het AI-postvak: pure functies, zonder netwerk of database. */

export const MAILBOX = "dalfondigital@gmail.com";

export const CATEGORIES = ["aanvraag", "klant", "factuur", "account", "reclame", "overig"] as const;
export type MailCategory = (typeof CATEGORIES)[number];

export const CATEGORY_LABEL: Record<MailCategory, string> = {
  aanvraag: "Aanvragen",
  klant: "Klanten",
  factuur: "Facturen en betalingen",
  account: "Accounts en beveiliging",
  reclame: "Reclame en nieuws",
  overig: "Overig",
};

export const URGENCIES = ["dringend", "normaal", "laag"] as const;
export type MailUrgency = (typeof URGENCIES)[number];

export const URGENCY_LABEL: Record<MailUrgency, string> = {
  dringend: "Dringend",
  normaal: "Normaal",
  laag: "Kan wachten",
};

export type Mail = {
  id: string;
  message_id: string;
  received_at: string;
  from_name: string | null;
  from_address: string;
  reply_to: string | null;
  subject: string;
  body: string | null;
  category: MailCategory;
  urgency: MailUrgency;
  summary: string | null;
  action: string | null;
  sorted: boolean;
  status: "new" | "done";
  processed_at: string | null;
};

export type MailGroups = { open: { urgency: MailUrgency; mails: Mail[] }[]; done: Mail[] };

/** Open mails per dringendheid (dringend eerst), binnen elke groep de nieuwste eerst. Afgehandeld: laatst afgehandeld eerst. */
export function groupMails(mails: Mail[], category: MailCategory | null = null): MailGroups {
  const shown = category ? mails.filter((m) => m.category === category) : mails;
  const open = shown.filter((m) => m.status === "new").sort((a, b) => b.received_at.localeCompare(a.received_at));
  return {
    open: URGENCIES.map((urgency) => ({ urgency, mails: open.filter((m) => m.urgency === urgency) })).filter(
      (g) => g.mails.length > 0,
    ),
    done: shown
      .filter((m) => m.status === "done")
      .sort((a, b) => (b.processed_at ?? b.received_at).localeCompare(a.processed_at ?? a.received_at)),
  };
}

/** Aantal open mails per categorie, voor de filterknoppen. */
export function countByCategory(mails: Mail[]): Record<MailCategory, number> {
  const counts = Object.fromEntries(CATEGORIES.map((c) => [c, 0])) as Record<MailCategory, number>;
  for (const m of mails) if (m.status === "new") counts[m.category] += 1;
  return counts;
}

/** Antwoorden gaat naar het antwoordadres als dat er is (bij een demo-aanvraag is dat de klant zelf). */
export function replyHref(mail: Pick<Mail, "reply_to" | "from_address" | "subject">): string {
  const subject = /^re:/i.test(mail.subject) ? mail.subject : `Re: ${mail.subject}`;
  return `mailto:${encodeURIComponent(mail.reply_to ?? mail.from_address)}?subject=${encodeURIComponent(subject)}`;
}

/** Opent precies deze mail in Gmail, in het juiste account. */
export function gmailHref(messageId: string): string {
  const id = messageId.replace(/^<|>$/g, "");
  return `https://mail.google.com/mail/?authuser=${encodeURIComponent(MAILBOX)}#search/${encodeURIComponent(`rfc822msgid:${id}`)}`;
}
