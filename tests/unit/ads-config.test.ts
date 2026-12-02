import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { adsenseClient, adsMode, parseSlots } = await import("@/lib/ads/config");

describe("AdSense configuration", () => {
  it("accepts only a well-formed publisher id", () => {
    expect(adsenseClient("ca-pub-1234567890123456")).toBe("ca-pub-1234567890123456");
    expect(adsenseClient(" ca-pub-1234567890123456 ")).toBe("ca-pub-1234567890123456");
    expect(adsenseClient("pub-1234567890123456")).toBeNull();
    expect(adsenseClient("ca-pub-12AB")).toBeNull();
    expect(adsenseClient("none")).toBeNull();
    // Without configuration (unset or empty variable), Tamurt Jobs' own publisher id (public, used
    // for the ownership check).
    expect(adsenseClient(undefined)).toBe("ca-pub-4180830143130482");
    expect(adsenseClient("")).toBe("ca-pub-4180830143130482");
  });

  it("keeps only known placements with numeric ad unit ids", () => {
    expect(parseSlots({ home: "1234567890", job: " 2345678901 ", candidate: "3456789012", jobs: "x<script>", companies: 12 })).toEqual({
      home: "1234567890",
      job: "2345678901",
    });
    expect(parseSlots(null)).toEqual({});
    expect(parseSlots(["1234567890"])).toEqual({});
  });

  it("serves real ads in production only; placeholders elsewhere by default", () => {
    expect(adsMode(undefined, true)).toBe("live");
    expect(adsMode(undefined, false)).toBe("placeholder");
    expect(adsMode("", false)).toBe("placeholder");
    // A "live" setting outside production falls back to Google's test ads.
    expect(adsMode("live", false)).toBe("test");
    expect(adsMode("test", true)).toBe("test");
    expect(adsMode("off", true)).toBe("off");
    expect(adsMode("placeholder", true)).toBe("placeholder");
    expect(adsMode("everything", false)).toBe("placeholder");
  });
});
