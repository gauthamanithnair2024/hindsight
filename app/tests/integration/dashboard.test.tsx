import { describe, it, expect } from "vitest";
import { screen } from "@testing-library/react";
import { renderWithProviders } from "../test-utils";
import Dashboard from "@/pages/Dashboard";

describe("Dashboard integration", () => {
  it("renders dashboard without crashing", async () => {
    // Auth mock in setup returns null session; ProtectedRoute will redirect.
    // Render Dashboard directly to smoke-test (bypass ProtectedRoute).
    renderWithProviders(<Dashboard />, { route: "/dashboard" });
    // Dashboard may show loading or empty state; just ensure no crash.
    await Promise.resolve();
    expect(document.body).toBeInTheDocument();
  });
});
