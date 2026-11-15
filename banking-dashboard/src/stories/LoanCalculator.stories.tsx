import type { Meta, StoryObj } from "@storybook/react";
import LoanCalculator from "../components/LoanCalculator.js";
import type { Product, EligibilityResult } from "../domain/types.js";

const meta: Meta<typeof LoanCalculator> = {
  title: "Components/LoanCalculator",
  component: LoanCalculator,
};

export default meta;
type Story = StoryObj<typeof LoanCalculator>;

const mockProduct: Product = {
  id: "ln-002",
  name: "Home Loan",
  category: "loan",
  status: "Available",
  interestType: "floating",
  metrics: [{ label: "Interest Rate", value: "8.4%" }],
  details: [],
  ctaLabel: "Apply Now",
  eligibility: {
    minAge: 23,
    maxAgeAtMaturity: 65,
    minMonthlyIncome: 50000,
    minCreditScore: 750,
    incomeMultiple: 60,
    tenureMonths: 240,
    minLoanAmount: 1000000,
  },
};

const mockEligibility: EligibilityResult = {
  result: "eligible",
  maxAmount: 5000000,
  indicativeRate: 8.4,
  estimatedEmi: 43075,
  tenureMonths: 240,
  checks: [],
};

export const EligibleFloatingLoan: Story = {
  args: {
    product: mockProduct,
    eligibility: mockEligibility,
  },
};

export const IneligibleFixedLoan: Story = {
  args: {
    product: {
      ...mockProduct,
      id: "ln-001",
      name: "Personal Loan",
      interestType: "fixed",
    },
    eligibility: {
      result: "not_eligible",
      indicativeRate: 10.5,
      checks: [{ label: "Income Check", pass: false, detail: "Income below 50,000" }],
    },
  },
};

