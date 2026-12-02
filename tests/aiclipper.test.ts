import { describe, expect, it } from "vitest";
import { aiClipStats, parseClipperFeed, safeHttpsUrl, toAiClip } from "../src/lib/aiclipper/rules";

const row = {
  id: 7,
  clip_id: "clip_abc",
  title: "Beste moment",
  viral_score: 86.4,
  stage: "done",
  status: "posted",
  platform: "TikTok",
  campaign: "Whop",
  views: 12500,
  likes: 900,
  comments: "12",
  earnings: 3.5,
  clip_url: "https://rendi.dev/x.mp4",
  stored_url: "https://abc.supabase.co/storage/v1/object/public/clips/x.mp4",
  post_url: "https://www.tiktok.com/@d/video/1",
  posted_at: "2026-12-01",
  createdAt: "2026-11-30T10:00:00.000Z",
};

describe("AI Clipper koppeling", () => {
  it("zet een clipper-rij om naar een veilige clip", () => {
    expect(toAiClip(row)).toEqual({
      id: "clip_abc",
      title: "Beste moment",
      stage: "done",
      status: "posted",
      progress: 0,
      viralScore: 86,
      platform: "tiktok",
      campaign: "Whop",
      views: 12500,
      likes: 900,
      comments: 12,
      earningsUsdCents: 350,
      clipUrl: "https://abc.supabase.co/storage/v1/object/public/clips/x.mp4",
      postUrl: "https://www.tiktok.com/@d/video/1",
      sourceUrl: null,
      date: "2026-12-01",
      createdAt: "2026-11-30T10:00:00.000Z",
    });
  });

  it("weigert onveilige links", () => {
    expect(safeHttpsUrl("javascript:alert(1)")).toBeNull();
    expect(safeHttpsUrl("http://x.be")).toBeNull();
    expect(safeHttpsUrl("https://user:pw@x.be")).toBeNull();
    expect(safeHttpsUrl("https://x.be/a")).toBe("https://x.be/a");
  });

  it("lijst: zonder verwijderde of dubbele, nieuwste eerst; onbekende vorm → null", () => {
    const feed = {
      clips: [
        row,
        { ...row, clip_id: "oud", createdAt: "2026-10-01T00:00:00Z", posted_at: "" },
        { ...row, clip_id: "weg", status: "deleted" },
        { ...row },
        { title: "geen id" },
      ],
    };
    const clips = parseClipperFeed(feed);
    expect(clips?.map((c) => c.id)).toEqual(["clip_abc", "oud"]);
    expect(clips?.[1]?.date).toBe("2026-10-01");
    expect(parseClipperFeed({ nope: 1 })).toBeNull();
    expect(parseClipperFeed("")).toBeNull();
  });

  it("telt clips, gepost, bezig, views en verdiensten", () => {
    const clips = parseClipperFeed({ clips: [row, { ...row, clip_id: "b", status: "awaiting_approval", stage: "rendering", views: 0, earnings: 0 }] }) ?? [];
    expect(aiClipStats(clips)).toEqual({ clips: 2, posted: 1, inProgress: 1, views: 12500, earningsUsdCents: 350 });
  });
});
