import { describe, expect, it } from "vitest";
import flowsJson from "../src/components/digital/assistant/flows.json";
import { UI } from "../src/lib/digital/i18n/ui";
import { back, choose, goTo, greeting, localizeFlows, nodeById, startChat, summaryLines, toLead, validateFlows, type Flows } from "../src/lib/digital/assistant";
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
    expect(greeting(8, UI.nl.ai.greetings)).toBe("Goedemorgen.");
    expect(greeting(14, UI.nl.ai.greetings)).toBe("Goedemiddag.");
    expect(greeting(21, UI.nl.ai.greetings)).toBe("Goedenavond.");
    expect(greeting(2, UI.nl.ai.greetings)).toBe("Goedenavond.");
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
    expect(summaryLines(c, UI.nl.ai.summary)).toContainEqual(["Huisstijl", "Deels"]);
    const lead = toLead(c, { name: "Test", email: "test@voorbeeld.be", company: "", message: "" }, "nl");
    expect(lead).toMatchObject({ source: "assistant", kind: "webshop", budget: "2500-7500", timing: "asap" });
    expect(lead.details).toEqual({ taal: "Nederlands", type: "Webshop", huisstijl: "Deels" });
    expect(leadSchema.safeParse(lead).success).toBe(true);
  });

  it("toont het gesprek in de taal van de bezoeker, maar bewaart de aanvraag in het Nederlands", () => {
    const fr = localizeFlows(FLOWS, UI.fr.ai.flow);
    const at = (node: string, i: number) => nodeById(fr, node).options[i];
    let c = choose(startChat(fr), at("start", 0));
    c = choose(c, at("website_type", 0));
    c = choose(c, at("website_huisstijl", 2));
    expect(summaryLines(c, UI.fr.ai.summary)).toEqual([
      ["Quoi", "Un site web ou une boutique en ligne"],
      ["Type de site", "Site d'entreprise"],
      ["Identité visuelle", "En partie"],
    ]);
    const lead = toLead(c, { name: "A", email: "a@b.be", company: "", message: "" }, "fr");
    expect(lead.details).toEqual({ taal: "Frans", type: "Bedrijfssite", huisstijl: "Deels" });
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
    const lead = toLead(startChat(FLOWS), { name: "A", email: "a@b.be", company: "", message: "" }, "en");
    expect(lead).toMatchObject({ kind: "other", budget: "unknown", timing: "unknown" });
  });
});
