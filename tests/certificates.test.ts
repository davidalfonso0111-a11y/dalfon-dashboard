import { describe, expect, it } from "vitest";
import { formatCertDate, sortCertificates, type Certificate } from "@/lib/certificates/logic";
import { createCertSchema } from "@/lib/certificates/schema";

const c = (id: string, cert_date: string, created_at: string): Certificate => ({
  id, title: id, body: null, cert_date, image_path: null, created_at,
});

describe("certificaten", () => {
  it("sorteert op datum, nieuwste eerst, met created_at als tie-break", () => {
    const out = sortCertificates([
      c("oud", "2025-01-10", "2026-10-27T10:00:00Z"),
      c("nieuw", "2026-09-01", "2026-01-01T10:00:00Z"),
      c("zelfde-later", "2025-01-10", "2026-10-27T11:00:00Z"),
    ]).map((x) => x.id);
    expect(out).toEqual(["nieuw", "zelfde-later", "oud"]);
  });
  it("formatteert de datum in het Nederlands", () => {
    expect(formatCertDate("2026-10-27")).toContain("2026");
  });
  it("valideert invoer", () => {
    expect(createCertSchema.safeParse({ title: " ", date: "2026-10-27", body: "" }).success).toBe(false);
    expect(createCertSchema.safeParse({ title: "A", date: "2026-02-31", body: "" }).success).toBe(false);
    const ok = createCertSchema.safeParse({ title: " A ", date: "2026-10-27", body: "  " });
    expect(ok.success && ok.data.body === null && ok.data.title === "A").toBe(true);
  });
});
