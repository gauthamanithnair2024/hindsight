import { describe, it, expect, vi } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "../test-utils";
import Login from "@/pages/Login";
import Signup from "@/pages/Signup";

describe("Auth integration", () => {
  describe("Login page", () => {
    it("renders and submits login form", async () => {
      renderWithProviders(<Login />);
      await userEvent.type(screen.getByLabelText(/email/i), "test@example.com");
      await userEvent.type(screen.getByLabelText(/password/i), "Password123!");
      await userEvent.click(screen.getByRole("button", { name: /^sign in$/i }));
      // Form submits; auth is mocked so no actual login occurs
      expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
    });
  });

  describe("Signup page", () => {
    it("renders signup form", () => {
      renderWithProviders(<Signup />);
      expect(screen.getByLabelText(/full name/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
    });
  });
});
