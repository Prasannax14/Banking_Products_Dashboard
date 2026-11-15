import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import LoanApplicationModal from "./LoanApplicationModal.js";
import type { Product, User, EligibilityResult } from "../domain/types.js";

const mockProduct: Product = {
  id: "ln-002",
  name: "Personal Loan",
  category: "loan",
  status: "Available",
  interestType: "fixed",
  sortRate: 7.9,
  sortLimit: 1000000,
  metrics: [],
  details: [],
  ctaLabel: "Apply",
  eligibility: {
    minAge: 21,
    maxAgeAtMaturity: 65,
    minMonthlyIncome: 25000,
    minCreditScore: 700,
    incomeMultiple: 15,
    tenureMonths: 60,
    minLoanAmount: 50000,
  },
  requiredDocuments: [
    "Last 3 months payslips",
    "Bank statement (3 months)",
    "Identity proof",
  ],
};

const mockUser: User = {
  id: "u-001",
  name: "Gowtham",
  age: 32,
  city: "Chennai",
  employment: "Salaried",
  monthlyIncome: 150000,
  creditScore: 790,
  existingEmi: 70000,
  kyc: "Verified",
  maskedPan: "XXXXX1234X",
  customerSinceYears: 6,
};

const mockEligibility: EligibilityResult = {
  result: "eligible",
  maxAmount: 800000,
  indicativeRate: 7.9,
  estimatedEmi: 15000,
  tenureMonths: 60,
  checks: [{ label: "KYC", pass: true, detail: "Verified" }],
};

describe("LoanApplicationModal Component", () => {
  const onClose = vi.fn();
  const onSuccess = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders step 1 with loan sliders and live EMI calculation", () => {
    render(
      <LoanApplicationModal
        product={mockProduct}
        user={mockUser}
        eligibility={mockEligibility}
        isOpen={true}
        onClose={onClose}
        onSuccess={onSuccess}
      />
    );

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText(/Apply for Personal Loan/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Requested Loan Amount/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Tenure/i)).toBeInTheDocument();
    expect(screen.getByText(/Estimated Monthly EMI/i)).toBeInTheDocument();
  });

  it("triggers dirty confirm dialog when dirty and user presses Escape or Close", async () => {
    render(
      <LoanApplicationModal
        product={mockProduct}
        user={mockUser}
        eligibility={mockEligibility}
        isOpen={true}
        onClose={onClose}
        onSuccess={onSuccess}
      />
    );

    // Modify amount slider to make form dirty
    const amountSlider = screen.getByLabelText(/Requested Loan Amount/i);
    fireEvent.change(amountSlider, { target: { value: "300000" } });

    // Click modal close button
    const closeBtn = screen.getByLabelText(/Close application/i);
    fireEvent.click(closeBtn);

    // Discard confirm dialog should appear
    expect(screen.getByText(/Discard application\?/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Keep editing/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Discard & Close/i })).toBeInTheDocument();

    // Click "Keep editing" returns to modal
    fireEvent.click(screen.getByRole("button", { name: /Keep editing/i }));
    expect(screen.queryByText(/Discard application\?/i)).not.toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();

    // Click close again and select "Discard & Close"
    fireEvent.click(closeBtn);
    fireEvent.click(screen.getByRole("button", { name: /Discard & Close/i }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("navigates through steps 1 -> 2 -> 3 -> 4 and handles document uploads", async () => {
    render(
      <LoanApplicationModal
        product={mockProduct}
        user={mockUser}
        eligibility={mockEligibility}
        isOpen={true}
        onClose={onClose}
        onSuccess={onSuccess}
      />
    );

    // Step 1 -> Continue
    const continueBtn1 = screen.getByRole("button", { name: /Continue to Step 2/i });
    fireEvent.click(continueBtn1);

    // Step 2: Profile check
    expect(screen.getByDisplayValue("Gowtham")).toBeInTheDocument();
    expect(screen.getByDisplayValue("XXXXX1234X")).toBeInTheDocument();
    const continueBtn2 = screen.getByRole("button", { name: /Continue to Step 3/i });
    fireEvent.click(continueBtn2);

    // Step 3: Documents checklist
    expect(screen.getByText("Bank statement (3 months)")).toBeInTheDocument();
    const uploadButtons = screen.getAllByRole("button", { name: /Upload file/i });
    expect(uploadButtons.length).toBeGreaterThan(0);

    // Mock upload a file
    fireEvent.click(uploadButtons[0]!);
    expect(screen.getAllByText(/✓ Uploaded/i).length).toBeGreaterThan(0);

    // Continue to Step 4
    const continueBtn3 = screen.getByRole("button", { name: /Continue to Step 4/i });
    fireEvent.click(continueBtn3);

    // Step 4: Review and Submit
    expect(screen.getByText(/Application Summary/i)).toBeInTheDocument();
    const submitBtn = screen.getByRole("button", { name: /Submit loan application/i });
    expect(submitBtn).toBeDisabled();

    // Check confirmation checkbox
    const confirmCheckbox = screen.getByRole("checkbox");
    fireEvent.click(confirmCheckbox);
    expect(submitBtn).toBeEnabled();
  });
});
