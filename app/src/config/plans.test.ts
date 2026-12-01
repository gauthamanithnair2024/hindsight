import { describe, it, expect } from "vitest";
import { PLANS, getPlanById } from "./plans";

describe("PLANS", () => {
  it("has starter, pro, agency plans", () => {
    expect(PLANS.starter).toBeDefined();
    expect(PLANS.pro).toBeDefined();
    expect(PLANS.agency).toBeDefined();
  });

  it("each plan has id, name, maxInfluencers, features", () => {
    for (const plan of Object.values(PLANS)) {
      expect(plan).toHaveProperty("id");
      expect(plan).toHaveProperty("name");
      expect(plan).toHaveProperty("maxInfluencers");
      expect(plan).toHaveProperty("features");
      expect(Array.isArray(plan.features)).toBe(true);
    }
  });

  it("starter has maxInfluencers 5", () => {
    expect(PLANS.starter.maxInfluencers).toBe(5);
  });

  it("pro has maxInfluencers 25", () => {
    expect(PLANS.pro.maxInfluencers).toBe(25);
  });

  it("agency has maxInfluencers 100", () => {
    expect(PLANS.agency.maxInfluencers).toBe(100);
  });
});

describe("getPlanById", () => {
  it("returns plan by id", () => {
    expect(getPlanById("starter")).toEqual(PLANS.starter);
    expect(getPlanById("pro")).toEqual(PLANS.pro);
  });

  it("returns undefined for unknown id", () => {
    expect(getPlanById("unknown")).toBeUndefined();
  });
});
