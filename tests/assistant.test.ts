import { describe, expect, it } from "vitest";
import flowsJson from "../src/components/digital/assistant/flows.json";
import { back, choose, goTo, greeting, nodeById, startChat, summaryLines, toLead, validateFlows, type Flows } from "../src/lib/digital/assistant";
import { leadSchema } from "../src/lib/aanvragen/schema";

const FLOWS = flowsJson as Flows;
const opt = (node: string, label: string) => nodeById(FLOWS, node).options.find((o) => o.label === label)!;

describe("DALFON AI", () => {
  it("de beslisboom is in orde", () => {
    expect(validateFlows(FLOWS)).toEqual([]);
  });

  it("vindt fouten in een kapotte boom", () => {
    const broken: Flows = { start: "a", nodes: [{ id: "a", say: "x", options: [{ label: "y", next: "nergens", set: { "Fout!": "1" } }] }] };
    expect(validateFlows(broken)).toHaveLength(2);
  });

  it("begroet volgens het uur", () => {
    expect(greeting(8)).toBe("Goedemorgen.");
    expect(greeting(14)).toBe("Goedemiddag.");
    expect(greeting(21)).toBe("Goedenavond.");
    expect(greeting(2)).toBe("Goedenavond.");
  });

  it("webshop-traject tot een geldige lead", () => {
    let c = startChat(FLOWS);
    c = choose(c, opt("start", "Een website of webshop"));
    c = choose(c, opt("website_type", "Webshop"));
    c = choose(c, opt("website_huisstijl", "Deels"));
    c = choose(c, opt("budget", "€ 2.500 – 7.500"));
    c = choose(c, opt("timing", "Zo snel mogelijk"));
    expect(c.node).toBe("gegevens");
    c = goTo(c, "samenvatting");
    expect(summaryLines(c)).toContainEqual(["Huisstijl", "Deels"]);
    const lead = toLead(c, { name: "Test", email: "test@voorbeeld.be", company: "", message: "" });
    expect(lead).toMatchObject({ source: "assistant", kind: "webshop", budget: "2500-7500", timing: "asap" });
    expect(lead.details).toEqual({ type: "Webshop", huisstijl: "Deels" });
    expect(leadSchema.safeParse(lead).success).toBe(true);
  });

  it("terug zet de vorige keuze terug", () => {
    let c = startChat(FLOWS);
    c = choose(c, opt("start", "Een app"));
    c = choose(c, opt("app_platform", "Android"));
    expect(c.values.platform).toBe("Android");
    c = back(c);
    expect(c.node).toBe("app_platform");
    expect(c.values.platform).toBeUndefined();
    c = back(back(c));
    expect(c.node).toBe("start");
  });

  it("zonder keuzes wordt het 'other' met onbekend budget", () => {
    const lead = toLead(startChat(FLOWS), { name: "A", email: "a@b.be", company: "", message: "" });
    expect(lead).toMatchObject({ kind: "other", budget: "unknown", timing: "unknown" });
  });
});
