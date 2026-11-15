import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import AmortizationSchedule from "./AmortizationSchedule.js";
import type { Product, EligibilityResult } from "../domain/types.js";

const mockProduct: Product = {
  id: "ln-001",
  name: "Home Loan",
  category: "loan",
  status: "Available",
  interestType: "floating",
  sortRate: 8.0,
  sortLimit: 1000000,
  metrics: [],
  details: [],
  ctaLabel: "Apply",
  eligibility: {
    minAge: 21,
    maxAgeAtMaturity: 70,
    minMonthlyIncome: 40000,
    minCreditScore: 720,
    incomeMultiple: 60,
    tenureMonths: 120,
    minLoanAmount: 500000,
  },
};

const mockEligibility: EligibilityResult = {
  result: "eligible",
  maxAmount: 1000000,
  indicativeRate: 8.0,
  estimatedEmi: 12133,
  tenureMonths: 120,
  checks: [],
};

describe("AmortizationSchedule Component", () => {
  it("renders schedule headers, sliders, savings cards, and payoff SVG chart", () => {
    render(<AmortizationSchedule product={mockProduct} eligibility={mockEligibility} />);

    expect(screen.getByText(/Amortization & Prepayment Simulator/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Extra Monthly Payment/i)).toBeInTheDocument();
    expect(screen.getByText("Interest Saved")).toBeInTheDocument();
    expect(screen.getByText("Time Saved")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /Amortization comparison chart/i })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Yearly Summary/i })).toBeInTheDocument();
  });

  it("updates calculations when moving extra monthly payment slider", () => {
    render(<AmortizationSchedule product={mockProduct} eligibility={mockEligibility} />);

    const slider = screen.getByLabelText(/Extra Monthly Payment/i);
    fireEvent.change(slider, { target: { value: "5000" } });

    // With 5000 extra per month, Interest Saved should be greater than 0
    expect(screen.queryByText("₹0 (Baseline)")).not.toBeInTheDocument();
    expect(screen.getByText(/\+₹5,000\/mo/)).toBeInTheDocument();
  });

  it("allows adding and removing lump sum prepayments", () => {
    render(<AmortizationSchedule product={mockProduct} eligibility={mockEligibility} />);

    // Click "+ Add lump sum"
    const addBtn = screen.getByRole("button", { name: /\+ Add lump sum/i });
    fireEvent.click(addBtn);

    // Fill lump sum form
    const monthInput = screen.getByLabelText(/In Month/i);
    const amountInput = screen.getByLabelText(/Amount/i);
    fireEvent.change(monthInput, { target: { value: "12" } });
    fireEvent.change(amountInput, { target: { value: "100000" } });

    // Submit form
    const submitBtn = screen.getByRole("button", { name: /^Add$/i });
    fireEvent.click(submitBtn);

    // Lump sum tag appears
    expect(screen.getByText(/Month 12:/i)).toBeInTheDocument();

    // Click remove
    const removeBtn = screen.getByRole("button", { name: /Remove lump sum for month 12/i });
    fireEvent.click(removeBtn);
    expect(screen.queryByText(/Month 12:/i)).not.toBeInTheDocument();
  });

  it("toggles between yearly summary and monthly breakdown views", () => {
    render(<AmortizationSchedule product={mockProduct} eligibility={mockEligibility} />);

    expect(screen.getByRole("table", { name: /Yearly amortization schedule summary/i })).toBeInTheDocument();

    // Switch to monthly
    const monthlyTab = screen.getByRole("tab", { name: /Monthly Breakdown/i });
    fireEvent.click(monthlyTab);

    expect(screen.getByRole("table", { name: /Monthly amortization schedule table/i })).toBeInTheDocument();
    expect(screen.getByText("Month 1")).toBeInTheDocument();
  });

  it("triggers CSV download when clicking download button", () => {
    render(<AmortizationSchedule product={mockProduct} eligibility={mockEligibility} />);

    const createObjectURLMock = vi.fn().mockReturnValue("blob:mock-url");
    const revokeObjectURLMock = vi.fn();
    window.URL.createObjectURL = createObjectURLMock;
    window.URL.revokeObjectURL = revokeObjectURLMock;

    const downloadBtn = screen.getByRole("button", { name: /Download amortization schedule CSV/i });
    fireEvent.click(downloadBtn);

    expect(createObjectURLMock).toHaveBeenCalled();
  });
});
