import { describe, it, expect, beforeEach } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "../test-utils";
import { feedbackInsertCalls } from "../mocks/supabase";
import Feedback from "@/pages/Feedback";

describe("Feedback integration", () => {
  beforeEach(() => {
    feedbackInsertCalls.length = 0;
  });

  it("submits feedback and calls supabase insert", async () => {
    renderWithProviders(<Feedback />);

    await userEvent.type(
      screen.getByLabelText(/email address/i),
      "feedback@example.com"
    );
    await userEvent.type(
      screen.getByLabelText(/^title$/i),
      "Test feedback title here"
    );
    await userEvent.type(
      screen.getByLabelText(/description/i),
      "This is a detailed description with enough characters to pass validation."
    );

    await userEvent.click(screen.getByRole("button", { name: /submit feedback/i }));

    expect(feedbackInsertCalls.length).toBe(1);
    expect(feedbackInsertCalls[0]).toMatchObject({
      feedback_type: "feature",
      title: "Test feedback title here",
      description: expect.stringContaining("detailed description"),
      user_email: "feedback@example.com",
    });
  });
});
