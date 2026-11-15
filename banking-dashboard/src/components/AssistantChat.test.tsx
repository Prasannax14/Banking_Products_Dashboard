import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import AssistantChat from "./AssistantChat.js";
import type { User } from "../domain/types.js";

const mockUser: User = {
  id: "u-001",
  name: "Gowtham Raj",
  age: 32,
  city: "Chennai",
  employment: "Salaried",
  monthlyIncome: 150000,
  creditScore: 790,
  existingEmi: 70000,
  kyc: "Verified",
  maskedPan: "XXXXX1234X",
  customerSinceYears: 6,
  accounts: {
    availableBalance: 485000,
  },
};

describe("AssistantChat Component", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("renders floating launcher button and opens chat drawer on click", () => {
    render(<AssistantChat user={mockUser} />);

    const launcher = screen.getByRole("button", {
      name: /Open Ask Prasanna AI Financial Assistant/i,
    });
    expect(launcher).toBeInTheDocument();
    expect(launcher).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(launcher);

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText("Ask Prasanna AI")).toBeInTheDocument();
    expect(screen.getByText(/Hello Gowtham Raj!/)).toBeInTheDocument();
  });

  it("renders suggested quick question chips", () => {
    render(<AssistantChat user={mockUser} />);

    fireEvent.click(
      screen.getByRole("button", {
        name: /Open Ask Prasanna AI Financial Assistant/i,
      })
    );

    expect(
      screen.getByRole("button", { name: "What are my dues this month?" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Am I eligible for a home loan?" })
    ).toBeInTheDocument();
  });

  it("submits message and renders assistant reply with demo mode banner", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: () =>
        Promise.resolve({
          reply: "Your available balance is ₹4,85,000.",
          isFallback: true,
          remainingQueries: 9,
        }),
    } as Response);

    render(<AssistantChat user={mockUser} />);

    // Open chat
    fireEvent.click(
      screen.getByRole("button", {
        name: /Open Ask Prasanna AI Financial Assistant/i,
      })
    );

    // Click suggested chip
    const duesChip = screen.getByRole("button", {
      name: "What are my dues this month?",
    });
    fireEvent.click(duesChip);

    // Verify user message appears in thread
    expect(
      screen.getAllByText("What are my dues this month?").length
    ).toBeGreaterThanOrEqual(2);

    // Verify assistant reply appears
    await waitFor(
      () => {
        expect(
          screen.getByText("Your available balance is ₹4,85,000.")
        ).toBeInTheDocument();
      },
      { timeout: 2000 }
    );

    // Check fallback mode banner
    expect(
      screen.getByText(/Demo mode: AI key not configured/)
    ).toBeInTheDocument();
  });

  it("closes drawer when Escape key is pressed", () => {
    render(<AssistantChat user={mockUser} />);

    // Open chat
    const launcher = screen.getByRole("button", {
      name: /Open Ask Prasanna AI Financial Assistant/i,
    });
    fireEvent.click(launcher);

    expect(screen.getByRole("dialog")).toBeInTheDocument();

    // Press Escape
    fireEvent.keyDown(window, { key: "Escape", code: "Escape" });

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
