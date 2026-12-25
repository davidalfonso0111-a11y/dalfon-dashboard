import { describe, expect, it } from "vitest";
import {
  brusselsToISO,
  dateInBrussels,
  groupByDay,
  gridRange,
  monthGrid,
  parseDay,
  parseMonth,
  shiftMonth,
  timeInBrussels,
  type CalendarEvent,
} from "@/lib/agenda/logic";
import { createEventSchema } from "@/lib/agenda/schema";

const base = {
  title: "Gesprek met klant",
  kind: "afspraak" as const,
  date: "2026-12-28",
  time: "14:30",
  endTime: "",
  allDay: false,
  notes: "",
  remind: "30",
};

function event(partial: Partial<CalendarEvent>): CalendarEvent {
  return {
    id: "00000000-0000-4000-8000-000000000001",
    title: "x",
    kind: "afspraak",
    starts_at: "2026-12-28T13:30:00.000Z",
    ends_at: null,
    all_day: false,
    notes: null,
    remind_minutes_before: null,
    source: "dashboard",
    ...partial,
  };
}

describe("Belgische tijd", () => {
  it("rekent wintertijd (UTC+1) om", () => {
    expect(brusselsToISO("2026-12-28", "14:30")).toBe("2026-12-28T13:30:00.000Z");
    expect(timeInBrussels("2026-12-28T13:30:00.000Z")).toBe("14:30");
  });

  it("rekent zomertijd (UTC+2) om", () => {
    expect(brusselsToISO("2026-07-01", "09:00")).toBe("2026-07-01T07:00:00.000Z");
    expect(timeInBrussels("2026-07-01T07:00:00.000Z")).toBe("09:00");
  });

  it("houdt de dag in Belgische tijd, ook vlak voor middernacht UTC", () => {
    expect(dateInBrussels("2026-12-28T23:30:00.000Z")).toBe("2026-12-29");
    expect(brusselsToISO("2026-12-29", "00:00")).toBe("2026-12-28T23:00:00.000Z");
  });

  it("klopt rond de overgang naar zomertijd (29 maart 2026)", () => {
    expect(brusselsToISO("2026-03-29", "01:30")).toBe("2026-03-29T00:30:00.000Z");
    expect(brusselsToISO("2026-03-29", "03:30")).toBe("2026-03-29T01:30:00.000Z");
  });
});

describe("maandraster", () => {
  it("begint op maandag en bestaat uit hele weken", () => {
    const grid = monthGrid("2026-12");
    expect(grid[0][0]).toBe("2026-11-30");
    expect(grid.every((week) => week.length === 7)).toBe(true);
    expect(grid.flat()).toContain("2026-12-31");
    expect(gridRange("2026-12")).toEqual({ from: "2026-11-30", to: "2027-01-03" });
  });

  it("schuift over de jaargrens", () => {
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
  });

  it("negeert onzin uit de adresbalk", () => {
    expect(parseMonth("2026-13", "2026-12-25")).toBe("2026-12");
    expect(parseMonth("<script>", "2026-12-25")).toBe("2026-12");
    expect(parseMonth("2027-02", "2026-12-25")).toBe("2027-02");
    expect(parseDay("2026-02-31")).toBeNull();
    expect(parseDay("2026-02-28")).toBe("2026-02-28");
  });
});

describe("indelen per dag", () => {
  it("zet deadlines eerst, dan hele dag, dan op tijd", () => {
    const map = groupByDay(
      [
        event({ id: "a", title: "Laat", starts_at: "2026-12-28T17:00:00.000Z" }),
        event({ id: "b", title: "Vroeg", starts_at: "2026-12-28T08:00:00.000Z" }),
        event({ id: "c", title: "Hele dag", all_day: true, starts_at: "2026-12-27T23:00:00.000Z" }),
      ],
      [{ id: "t", title: "Offerte", due_date: "2026-12-28", done: false }],
    );
    const names = (map.get("2026-12-28") ?? []).map((i) => (i.type === "event" ? i.event.title : i.deadline.title));
    expect(names).toEqual(["Offerte", "Hele dag", "Vroeg", "Laat"]);
  });
});

describe("invoer van een afspraak", () => {
  it("neemt een geldige afspraak aan", () => {
    const result = createEventSchema.safeParse(base);
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.remind).toBe(30);
  });

  it("vraagt om een tijd, behalve bij een hele dag", () => {
    expect(createEventSchema.safeParse({ ...base, time: "" }).success).toBe(false);
    expect(createEventSchema.safeParse({ ...base, time: "", allDay: true }).success).toBe(true);
  });

  it("vraagt altijd een tijd bij een herinnering", () => {
    expect(createEventSchema.safeParse({ ...base, kind: "herinnering", time: "", allDay: true }).success).toBe(false);
  });

  it("weigert een einde voor het begin, een onzindatum en een lege titel", () => {
    expect(createEventSchema.safeParse({ ...base, endTime: "13:00" }).success).toBe(false);
    expect(createEventSchema.safeParse({ ...base, date: "2026-02-31" }).success).toBe(false);
    expect(createEventSchema.safeParse({ ...base, title: "   " }).success).toBe(false);
  });

  it("weigert een melding buiten het bereik", () => {
    expect(createEventSchema.safeParse({ ...base, remind: "-5" }).success).toBe(false);
    expect(createEventSchema.safeParse({ ...base, remind: "99999" }).success).toBe(false);
    const none = createEventSchema.safeParse({ ...base, remind: "" });
    expect(none.success && none.data.remind).toBe(null);
  });
});
