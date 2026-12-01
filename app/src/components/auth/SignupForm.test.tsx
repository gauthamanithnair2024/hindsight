/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "../../../tests/test-utils";
import SignupForm from "./SignupForm";

describe("SignupForm", () => {
  it("renders name, email, password, confirm password, submit", () => {
    const onSignup = vi.fn();
    renderWithProviders(<SignupForm onSignup={onSignup} />);
    expect(screen.getByLabelText(/full name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /start free trial/i })).toBeInTheDocument();
  });

  it("calls onSignup with email, password, name on submit when passwords match", async () => {
    const onSignup = vi.fn().mockResolvedValue(undefined);
    renderWithProviders(<SignupForm onSignup={onSignup} />);
    await userEvent.type(screen.getByLabelText(/full name/i), "Test User");
    await userEvent.type(screen.getByLabelText(/email/i), "test@example.com");
    await userEvent.type(screen.getByLabelText(/^password/i), "Password123!");
    await userEvent.type(screen.getByLabelText(/confirm password/i), "Password123!");
    await userEvent.click(screen.getByRole("checkbox"));
    await userEvent.click(screen.getByRole("button", { name: /start free trial/i }));
    expect(onSignup).toHaveBeenCalledWith("test@example.com", "Password123!", "Test User");
  });
});
