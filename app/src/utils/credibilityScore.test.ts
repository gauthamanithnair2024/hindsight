import { describe, it, expect } from "vitest";
import { computeCredibilityScore } from "./credibilityScore";
import type { AccountData } from "@/types/accountTypes";

describe("computeCredibilityScore", () => {
  it("returns overall and categories for minimal account data", () => {
    const account: AccountData = {
      id: "1",
      username: "test",
      platform: "instagram",
      instagramData: {
        followers_count: 10000,
        engagement_rate: 2,
      },
    };
    const result = computeCredibilityScore(account);
    expect(result).toHaveProperty("overall");
    expect(result).toHaveProperty("categories");
    expect(Array.isArray(result.categories)).toBe(true);
    expect(result.overall).toBeGreaterThanOrEqual(0);
    expect(result.overall).toBeLessThanOrEqual(100);
  });

  it("returns empty result when no platform data", () => {
    const account: AccountData = {
      id: "1",
      username: "test",
      platform: "instagram",
    };
    const result = computeCredibilityScore(account);
    expect(result.overall).toBe(0);
    expect(result.categories).toEqual([]);
  });

  it("handles missing fields without throwing", () => {
    const account = {
      id: "1",
      username: "test",
      platform: "instagram",
      instagramData: {},
    } as AccountData;
    const result = computeCredibilityScore(account);
    expect(result.overall).toBeGreaterThanOrEqual(0);
    expect(result.categories.length).toBeGreaterThan(0);
  });
});
