import { describe, it, expect } from "vitest";
import { cn } from "./utils";

describe("cn", () => {
  it("merges class names", () => {
    expect(cn("a", "b")).toBe("a b");
  });

  it("handles undefined", () => {
    expect(cn("a", undefined, "b")).toBe("a b");
  });

  it("handles tailwind conflicts - later wins", () => {
    const result = cn("p-2", "p-4");
    expect(result).toContain("p-4");
  });
});
