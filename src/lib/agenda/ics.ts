import { addDays } from "@/lib/dates";
import { dateInBrussels, type CalendarEvent } from "./logic";

/** Tekst veilig maken voor een agendabestand (RFC 5545). */
const escape = (v: string) => v.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const stamp = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const day = (date: string) => date.replace(/-/g, "");

/** Agendabestand dat Google Agenda, Apple Agenda en Outlook kunnen inlezen. */
export function toICS(events: CalendarEvent[], now: string): string {
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//DALFON//Dashboard//NL"];
  for (const e of events) {
    lines.push("BEGIN:VEVENT", `UID:${e.id}@dalfonwork.shop`, `DTSTAMP:${stamp(now)}`, `SUMMARY:${escape(e.title)}`);
    if (e.all_day) {
      const date = dateInBrussels(e.starts_at);
      lines.push(`DTSTART;VALUE=DATE:${day(date)}`, `DTEND;VALUE=DATE:${day(addDays(date, 1))}`);
    } else {
      lines.push(`DTSTART:${stamp(e.starts_at)}`);
      if (e.ends_at) lines.push(`DTEND:${stamp(e.ends_at)}`);
    }
    if (e.notes) lines.push(`DESCRIPTION:${escape(e.notes)}`);
    lines.push("END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return `${lines.join("\r\n")}\r\n`;
}
