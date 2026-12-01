import { describe, expect, it } from "vitest";
import { describeGithubStatus, parseRepo, toCommitInfo } from "../src/lib/github/rules";

describe("parseRepo", () => {
  it("leeg betekent geen koppeling", () => {
    expect(parseRepo("")).toEqual({ ok: true, repo: null });
    expect(parseRepo("   ")).toEqual({ ok: true, repo: null });
  });

  it("accepteert eigenaar/naam en GitHub-adressen", () => {
    expect(parseRepo("ab-nqq/tekerv2")).toEqual({ ok: true, repo: "ab-nqq/tekerv2" });
    expect(parseRepo("https://github.com/ab-nqq/LaneChaser.git")).toEqual({
      ok: true,
      repo: "ab-nqq/LaneChaser",
    });
    expect(parseRepo("https://github.com/ab-nqq/courier-platform/")).toEqual({
      ok: true,
      repo: "ab-nqq/courier-platform",
    });
  });

  it("weigert alles wat geen gewone repo-naam is", () => {
    for (const bad of [
      "tekerv2",
      "a/b/c",
      "../etc/passwd",
      "a/..",
      "http://github.com/a/b",
      "https://evil.com/a/b",
      "a/b?x=1",
      "a b/c",
      "a/b;rm",
    ]) {
      expect(parseRepo(bad).ok, bad).toBe(false);
    }
  });
});

describe("toCommitInfo", () => {
  const sample = [
    {
      sha: "ef82de4b1c2d3e4f5a6b7c8d9e0f1a2b3c4d5e6f",
      html_url: "https://github.com/ab-nqq/personal-os/commit/ef82de4",
      commit: {
        message: "Fase 3a: projecten\n\nLangere uitleg",
        author: { name: "AB", date: "2026-10-12T18:03:45Z" },
      },
      author: { login: "ab-nqq" },
    },
  ];

  it("toont enkel de eerste regel van het bericht", () => {
    const info = toCommitInfo(sample);
    expect(info?.message).toBe("Fase 3a: projecten");
    expect(info?.shortSha).toBe("ef82de4");
    expect(info?.author).toBe("AB");
    expect(info?.url).toContain("github.com");
  });

  it("kort lange berichten in", () => {
    const long = [{ ...sample[0], commit: { ...sample[0].commit, message: "x".repeat(300) } }];
    expect(toCommitInfo(long)?.message.length).toBeLessThanOrEqual(140);
  });

  it("geeft null bij een onverwachte vorm of lege repo", () => {
    expect(toCommitInfo([])).toBeNull();
    expect(toCommitInfo({})).toBeNull();
    expect(toCommitInfo([{ sha: "geen-sha" }])).toBeNull();
  });

  it("neemt geen link over die niet naar GitHub wijst", () => {
    const evil = [{ ...sample[0], html_url: "https://evil.com/x" }];
    expect(toCommitInfo(evil)?.url).toBeNull();
  });
});

describe("describeGithubStatus", () => {
  it("geeft begrijpelijke meldingen", () => {
    expect(describeGithubStatus(401)).toMatch(/token/i);
    expect(describeGithubStatus(404)).toMatch(/niet gevonden/i);
    expect(describeGithubStatus(409)).toMatch(/geen commits/i);
  });
});
