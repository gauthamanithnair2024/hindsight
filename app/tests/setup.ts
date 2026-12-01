import "@testing-library/jest-dom";
import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";
import { feedbackInsertCalls } from "./mocks/supabase";

afterEach(() => {
  cleanup();
  feedbackInsertCalls.length = 0;
});

vi.mock("@/hooks/useWhitelabel", () => ({
  useWhitelabel: () => ({
    appName: "Test App",
    logoUrl: null,
    features: { disableLandingPage: false },
    allowedRoutes: ["/dashboard", "/api-docs", "/profile", "/subscription"],
    isLoading: false,
  }),
}));

vi.mock("@/integrations/supabase/client", async (importOriginal) => {
  const mod = await import("./mocks/supabase.js");
  return { supabase: mod.supabase };
});

// jsdom has no matchMedia; components that read the colour scheme or breakpoints need it.
if (!window.matchMedia) {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }),
  });
}
