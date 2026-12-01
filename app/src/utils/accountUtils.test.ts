import { describe, it, expect } from "vitest";
import {
  formatNumber,
  calculateEngagementRate,
  getMetricLabel,
  getMetricColor,
} from "./accountUtils";

describe("formatNumber", () => {
  it("returns 0 for null", () => {
    expect(formatNumber(null)).toBe("0");
  });

  it("formats numbers under 1K", () => {
    expect(formatNumber(500)).toBe("500");
  });

  it("formats 1K", () => {
    expect(formatNumber(1000)).toBe("1.0K");
  });

  it("formats 1.5K", () => {
    expect(formatNumber(1500)).toBe("1.5K");
  });

  it("formats 1M", () => {
    expect(formatNumber(1000000)).toBe("1.0M");
  });

  it("formats 1.5M", () => {
    expect(formatNumber(1500000)).toBe("1.5M");
  });

  it("formats 1B", () => {
    expect(formatNumber(1000000000)).toBe("1.0B");
  });
});

describe("calculateEngagementRate", () => {
  it("returns 0.00 for zero followers", () => {
    expect(calculateEngagementRate(10, 5, 0)).toBe("0.00");
  });

  it("calculates correct percentage", () => {
    expect(calculateEngagementRate(100, 50, 1000)).toBe("15.00");
  });
});

describe("getMetricLabel", () => {
  it("returns Subscribers for youtube followers", () => {
    expect(getMetricLabel("followers", "youtube")).toBe("Subscribers");
  });

  it("returns Followers for instagram followers", () => {
    expect(getMetricLabel("followers", "instagram")).toBe("Followers");
  });

  it("returns Total Views for views", () => {
    expect(getMetricLabel("views", "youtube")).toBe("Total Views");
  });

  it("returns Total Videos for youtube posts", () => {
    expect(getMetricLabel("posts", "youtube")).toBe("Total Videos");
  });
});

describe("getMetricColor", () => {
  it("returns hex for followers", () => {
    expect(getMetricColor("followers")).toMatch(/^#[0-9A-Fa-f]{6}$/);
  });

  it("returns hex for each metric", () => {
    expect(getMetricColor("views")).toMatch(/^#[0-9A-Fa-f]{6}$/);
    expect(getMetricColor("posts")).toMatch(/^#[0-9A-Fa-f]{6}$/);
    expect(getMetricColor("comments")).toMatch(/^#[0-9A-Fa-f]{6}$/);
    expect(getMetricColor("engagement")).toMatch(/^#[0-9A-Fa-f]{6}$/);
  });
});
