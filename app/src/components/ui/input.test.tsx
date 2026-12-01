/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Input } from "./input";

describe("Input", () => {
  it("renders with placeholder", () => {
    render(<Input placeholder="Enter text" />);
    expect(screen.getByPlaceholderText("Enter text")).toBeInTheDocument();
  });

  it("supports controlled value and onChange", async () => {
    const onChange = vi.fn();
    render(<Input value="initial" onChange={onChange} aria-label="test-input" />);
    const input = screen.getByLabelText("test-input");
    expect(input).toHaveValue("initial");
    await userEvent.type(input, "x");
    expect(onChange).toHaveBeenCalled();
  });
});
