/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "../../../tests/test-utils";
import LoginForm from "./LoginForm";

describe("LoginForm", () => {
  it("renders email and password inputs and submit button", () => {
    const onLogin = vi.fn();
    renderWithProviders(<LoginForm onLogin={onLogin} />);
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/password/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^sign in$/i })).toBeInTheDocument();
  });

  it("calls onLogin with email and password on submit", async () => {
    const onLogin = vi.fn();
    renderWithProviders(<LoginForm onLogin={onLogin} />);
    await userEvent.type(screen.getByLabelText(/email/i), "test@example.com");
    await userEvent.type(screen.getByLabelText(/password/i), "Password123!");
    await userEvent.click(screen.getByRole("button", { name: /^sign in$/i }));
    expect(onLogin).toHaveBeenCalledWith("test@example.com", "Password123!");
  });
});
