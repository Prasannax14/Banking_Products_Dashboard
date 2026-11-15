import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import CommandPalette from "./CommandPalette.js";
import type { User, Product } from "../domain/types.js";

const mockUsers: User[] = [
  {
    id: "gowtham-raj",
    name: "Gowtham Raj",
    age: 29,
    city: "Chennai",
    employment: "Salaried",
    monthlyIncome: 85000,
    creditScore: 785,
    existingEmi: 12000,
    kyc: "Verified",
    maskedPan: "ABCDE1234F",
    customerSinceYears: 4,
  },
  {
    id: "imran-khan",
    name: "Imran Khan",
    age: 26,
    city: "Hyderabad",
    employment: "Self-employed",
    monthlyIncome: 52000,
    creditScore: 680,
    existingEmi: 0,
    kyc: "Pending",
    maskedPan: "FGHIJ5678K",
    customerSinceYears: 1,
  },
];

const mockProducts: Product[] = [
  {
    id: "ln-001",
    name: "Personal Loan",
    category: "loan",
    status: "Available",
    interestType: "fixed",
    metrics: [{ label: "Interest Rate", value: "10.5%" }],
    details: [],
    ctaLabel: "Apply Now",
  },
  {
    id: "ln-002",
    name: "Home Loan",
    category: "loan",
    status: "Available",
    interestType: "floating",
    metrics: [{ label: "Interest Rate", value: "8.4%" }],
    details: [],
    ctaLabel: "Apply Now",
  },
];

describe("CommandPalette Component", () => {
  it("renders when open with accessible combobox role and search input", () => {
    render(
      <CommandPalette
        isOpen={true}
        onClose={vi.fn()}
        users={mockUsers}
        products={mockProducts}
        onSelectUser={vi.fn()}
        onSelectProduct={vi.fn()}
        onSelectCategory={vi.fn()}
        onOpenTransfer={vi.fn()}
        onOpenApplications={vi.fn()}
        onOpenScoreSim={vi.fn()}
        onToggleTheme={vi.fn()}
        onSelectLanguage={vi.fn()}
      />
    );

    const combobox = screen.getByRole("combobox");
    expect(combobox).toBeInTheDocument();
    expect(screen.getByRole("listbox")).toBeInTheDocument();
  });

  it("does not render when isOpen is false", () => {
    const { container } = render(
      <CommandPalette
        isOpen={false}
        onClose={vi.fn()}
        users={mockUsers}
        products={mockProducts}
        onSelectUser={vi.fn()}
        onSelectProduct={vi.fn()}
        onSelectCategory={vi.fn()}
        onOpenTransfer={vi.fn()}
        onOpenApplications={vi.fn()}
        onOpenScoreSim={vi.fn()}
        onToggleTheme={vi.fn()}
        onSelectLanguage={vi.fn()}
      />
    );

    expect(container.firstChild).toBeNull();
  });

  it("filters items using fuzzy search pattern", () => {
    render(
      <CommandPalette
        isOpen={true}
        onClose={vi.fn()}
        users={mockUsers}
        products={mockProducts}
        onSelectUser={vi.fn()}
        onSelectProduct={vi.fn()}
        onSelectCategory={vi.fn()}
        onOpenTransfer={vi.fn()}
        onOpenApplications={vi.fn()}
        onOpenScoreSim={vi.fn()}
        onToggleTheme={vi.fn()}
        onSelectLanguage={vi.fn()}
      />
    );

    const input = screen.getByRole("combobox");
    // Type fuzzy search for Gowtham
    fireEvent.change(input, { target: { value: "gow" } });

    expect(screen.getByText("Gowtham Raj")).toBeInTheDocument();
    expect(screen.queryByText("Home Loan")).not.toBeInTheDocument();
  });

  it("navigates with keyboard and invokes action on Enter", () => {
    const onOpenTransfer = vi.fn();
    render(
      <CommandPalette
        isOpen={true}
        onClose={vi.fn()}
        users={mockUsers}
        products={mockProducts}
        onSelectUser={vi.fn()}
        onSelectProduct={vi.fn()}
        onSelectCategory={vi.fn()}
        onOpenTransfer={onOpenTransfer}
        onOpenApplications={vi.fn()}
        onOpenScoreSim={vi.fn()}
        onToggleTheme={vi.fn()}
        onSelectLanguage={vi.fn()}
      />
    );

    const input = screen.getByRole("combobox");
    // Filter specifically to transfer
    fireEvent.change(input, { target: { value: "transfer" } });

    // Press Enter to select the filtered first option
    fireEvent.keyDown(input, { key: "Enter", code: "Enter" });
    expect(onOpenTransfer).toHaveBeenCalledTimes(1);
  });

  it("closes when Escape key is pressed", () => {
    const onClose = vi.fn();
    render(
      <CommandPalette
        isOpen={true}
        onClose={onClose}
        users={mockUsers}
        products={mockProducts}
        onSelectUser={vi.fn()}
        onSelectProduct={vi.fn()}
        onSelectCategory={vi.fn()}
        onOpenTransfer={vi.fn()}
        onOpenApplications={vi.fn()}
        onOpenScoreSim={vi.fn()}
        onToggleTheme={vi.fn()}
        onSelectLanguage={vi.fn()}
      />
    );

    const input = screen.getByRole("combobox");
    fireEvent.keyDown(input, { key: "Escape", code: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

