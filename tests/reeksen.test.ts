import { describe, expect, it } from "vitest";
import { repeatDates, type CalendarEvent } from "@/lib/agenda/logic";
import { toICS } from "@/lib/agenda/ics";
import { groupTasks, type Task } from "@/lib/tasks/logic";

const task = (id: string, extra: Partial<Task> = {}): Task => ({
  id, title: id, due_date: null, completed_at: null, created_at: `2026-12-01T00:00:0${id.length}Z`, ...extra,
});

describe("afsprakenreeksen", () => {
  it("houdt de 31e vast en valt in een kortere maand op de laatste dag", () => {
    expect(repeatDates("2027-01-31", "monthly").slice(0, 3)).toEqual(["2027-01-31", "2027-02-28", "2027-03-31"]);
    expect(repeatDates("2028-02-29", "yearly")[1]).toBe("2029-02-28");
    expect(repeatDates("2026-12-30", "weekly")[1]).toBe("2027-01-06");
    expect(repeatDates("2026-12-30", null)).toEqual(["2026-12-30"]);
  });
});

describe("subtaken en prioriteit", () => {
  it("zet subtaken onder de hoofdtaak en telt ze niet apart", () => {
    const g = groupTasks([task("a"), task("sub", { parent_id: "a" }), task("klaar", { parent_id: "a", completed_at: "2026-12-02T00:00:00Z" })], "2026-12-25");
    expect(g.someday).toHaveLength(1);
    expect(g.someday[0].subtasks).toHaveLength(2);
    expect(g.completed).toHaveLength(0);
  });
  it("toont een open subtaak zonder open hoofdtaak gewoon", () => {
    expect(groupTasks([task("sub", { parent_id: "weg" })], "2026-12-25").someday).toHaveLength(1);
  });
  it("zet hoge prioriteit eerst", () => {
    const g = groupTasks([task("a", { priority: "laag" }), task("bb"), task("ccc", { priority: "hoog" })], "2026-12-25");
    expect(g.someday.map((t) => t.id)).toEqual(["ccc", "bb", "a"]);
  });
});

describe("agendabestand", () => {
  it("ontsnapt tekst en schrijft een hele dag als datum", () => {
    const base = { id: "1", kind: "afspraak", ends_at: null, remind_minutes_before: null, source: "dashboard" } as const;
    const events: CalendarEvent[] = [{ ...base, title: "A, B; C\nBEGIN:VEVENT", all_day: true, starts_at: "2026-12-30T23:00:00Z", notes: null }];
    const ics = toICS(events, "2026-12-25T00:00:00Z");
    expect(ics).toContain("SUMMARY:A\\, B\\; C\\nBEGIN:VEVENT\r\n");
    expect(ics).toContain("DTSTART;VALUE=DATE:20261231");
    expect(ics).toContain("DTEND;VALUE=DATE:20270101");
  });
});
