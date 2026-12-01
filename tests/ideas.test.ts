import { describe, expect, it } from "vitest";
import { groupIdeas, totalIdeas, type Idea } from "../src/lib/ideas/logic";
import { createIdeaSchema, setStatusSchema, updateIdeaSchema } from "../src/lib/ideas/schema";

function idea(id: string, status: Idea["status"], created: string): Idea {
  return { id, title: id, body: null, status, image_path: null, created_at: created };
}

describe("ideeën groeperen", () => {
  it("verdeelt per status, nieuwste bovenaan", () => {
    const groups = groupIdeas([
      idea("a", "new", "2026-10-01T10:00:00Z"),
      idea("b", "new", "2026-10-03T10:00:00Z"),
      idea("c", "developed", "2026-10-02T10:00:00Z"),
      idea("d", "dropped", "2026-10-02T10:00:00Z"),
    ]);
    expect(groups.new.map((i) => i.id)).toEqual(["b", "a"]);
    expect(groups.developed.map((i) => i.id)).toEqual(["c"]);
    expect(groups.dropped.map((i) => i.id)).toEqual(["d"]);
    expect(totalIdeas(groups)).toBe(4);
  });

  it("behandelt een onbekende status als nieuw", () => {
    const odd = { ...idea("x", "new", "2026-10-01T10:00:00Z"), status: "kapot" as never };
    expect(groupIdeas([odd]).new).toHaveLength(1);
  });

  it("werkt met een lege lijst", () => {
    expect(totalIdeas(groupIdeas([]))).toBe(0);
  });
});

describe("ideeën valideren", () => {
  it("vereist een titel en kapt af op 120 tekens", () => {
    expect(createIdeaSchema.safeParse({ title: "   ", body: "" }).success).toBe(false);
    expect(createIdeaSchema.safeParse({ title: "x".repeat(121), body: "" }).success).toBe(false);
    expect(createIdeaSchema.safeParse({ title: "x".repeat(120), body: "" }).success).toBe(true);
  });

  it("maakt een lege tekst null en trimt", () => {
    const r = createIdeaSchema.parse({ title: "  Idee  ", body: "   " });
    expect(r).toEqual({ title: "Idee", body: null });
    expect(createIdeaSchema.parse({ title: "a", body: " uitleg " }).body).toBe("uitleg");
  });

  it("weigert te lange tekst", () => {
    expect(createIdeaSchema.safeParse({ title: "a", body: "x".repeat(4001) }).success).toBe(false);
  });

  it("kent alleen drie statussen en echte id's", () => {
    const id = "6f1c1f0e-3b0a-4a3c-9a52-0e4f2f1d9a11";
    expect(setStatusSchema.safeParse({ id, status: "developed" }).success).toBe(true);
    expect(setStatusSchema.safeParse({ id, status: "weg" }).success).toBe(false);
    expect(setStatusSchema.safeParse({ id: "nope", status: "new" }).success).toBe(false);
    expect(updateIdeaSchema.safeParse({ id: "nope", title: "a", body: "" }).success).toBe(false);
  });
});
