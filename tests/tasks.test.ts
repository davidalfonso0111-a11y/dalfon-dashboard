import { describe, expect, it } from "vitest";
import { dueLabel, groupTasks, openCount, type Task } from "@/lib/tasks/logic";
import { createTaskSchema, updateTaskSchema } from "@/lib/tasks/schema";
import { daysBetween, isValidISODate, todayISO } from "@/lib/dates";

const TODAY = "2026-10-12";

function task(partial: Partial<Task> & { id: string }): Task {
  return {
    title: partial.id,
    due_date: null,
    completed_at: null,
    created_at: "2026-10-01T10:00:00Z",
    ...partial,
  };
}

describe("groupTasks", () => {
  const tasks = [
    task({ id: "laat", due_date: "2026-10-09" }),
    task({ id: "heel-laat", due_date: "2026-09-30" }),
    task({ id: "vandaag", due_date: TODAY }),
    task({ id: "morgen", due_date: "2026-10-13" }),
    task({ id: "geen-datum" }),
    task({ id: "klaar", due_date: "2026-10-01", completed_at: "2026-10-11T08:00:00Z" }),
  ];
  const g = groupTasks(tasks, TODAY);

  it("deelt in volgens deadline", () => {
    expect(g.overdue.map((t) => t.id)).toEqual(["heel-laat", "laat"]);
    expect(g.today.map((t) => t.id)).toEqual(["vandaag"]);
    expect(g.upcoming.map((t) => t.id)).toEqual(["morgen"]);
    expect(g.someday.map((t) => t.id)).toEqual(["geen-datum"]);
  });

  it("een afgevinkte taak is nooit achterstallig, ook met oude deadline", () => {
    expect(g.completed.map((t) => t.id)).toEqual(["klaar"]);
    expect(g.overdue.find((t) => t.id === "klaar")).toBeUndefined();
  });

  it("telt alleen open taken", () => {
    expect(openCount(g)).toBe(5);
  });
});

describe("dueLabel", () => {
  it("geeft duidelijke labels", () => {
    expect(dueLabel("2026-10-11", TODAY)).toEqual({ text: "1 dag te laat", tone: "overdue" });
    expect(dueLabel("2026-10-09", TODAY)).toEqual({ text: "3 dagen te laat", tone: "overdue" });
    expect(dueLabel(TODAY, TODAY)).toEqual({ text: "Vandaag", tone: "today" });
    expect(dueLabel("2026-10-13", TODAY)).toEqual({ text: "Morgen", tone: "soon" });
    expect(dueLabel("2026-11-20", TODAY).tone).toBe("later");
  });
});

describe("dates", () => {
  it("bepaalt 'vandaag' in Belgische tijd, niet UTC", () => {
    // 23:30 UTC op 12 okt = 01:30 op 13 okt in Brussel (zomertijd).
    expect(todayISO(new Date("2026-10-12T23:30:00Z"))).toBe("2026-10-13");
    // 22:30 UTC in de winter = 23:30 in Brussel, nog dezelfde dag.
    expect(todayISO(new Date("2026-12-01T22:30:00Z"))).toBe("2026-12-01");
  });

  it("rekent correct over de overgang naar wintertijd", () => {
    expect(daysBetween("2026-10-24", "2026-10-26")).toBe(2);
  });

  it("weigert onbestaande datums", () => {
    expect(isValidISODate("2026-02-30")).toBe(false);
    expect(isValidISODate("2026-13-01")).toBe(false);
    expect(isValidISODate("12/10/2026")).toBe(false);
    expect(isValidISODate("2028-02-29")).toBe(true);
  });
});

describe("taakvalidatie", () => {
  it("knipt spaties weg en zet een lege datum om naar null", () => {
    const r = createTaskSchema.parse({ title: "  Facturen  ", dueDate: "" });
    expect(r).toEqual({ title: "Facturen", dueDate: null, projectId: null, priority: null, repeat: null });
  });

  it("aanvaardt een project-id of geen project, maar geen rommel", () => {
    const id = "6f1c2d3e-4b5a-4c6d-8e7f-0123456789ab";
    expect(createTaskSchema.parse({ title: "A", dueDate: "", projectId: id }).projectId).toBe(id);
    expect(createTaskSchema.parse({ title: "A", dueDate: "", projectId: "" }).projectId).toBeNull();
    expect(createTaskSchema.safeParse({ title: "A", dueDate: "", projectId: "x' or 1=1" }).success).toBe(false);
  });

  it("weigert lege titels, te lange titels en foute datums", () => {
    expect(createTaskSchema.safeParse({ title: "   ", dueDate: "" }).success).toBe(false);
    expect(createTaskSchema.safeParse({ title: "x".repeat(201), dueDate: "" }).success).toBe(false);
    expect(createTaskSchema.safeParse({ title: "ok", dueDate: "2026-02-31" }).success).toBe(false);
  });

  it("weigert een ongeldige taak-ID bij bewerken", () => {
    expect(
      updateTaskSchema.safeParse({ id: "1 OR 1=1", title: "ok", dueDate: "" }).success,
    ).toBe(false);
  });
});
