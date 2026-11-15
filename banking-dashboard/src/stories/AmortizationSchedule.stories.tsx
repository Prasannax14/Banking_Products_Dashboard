import type { Meta, StoryObj } from "@storybook/react";
import AmortizationSchedule from "../components/AmortizationSchedule.js";
import type { Product, EligibilityResult } from "../domain/types.js";

const meta: Meta<typeof AmortizationSchedule> = {
  title: "Components/AmortizationSchedule",
  component: AmortizationSchedule,
};

export default meta;
type Story = StoryObj<typeof AmortizationSchedule>;

const mockProduct: Product = {
  id: "ln-002",
  name: "Prasanna Smart Home Loan",
  category: "loan",
  status: "Available",
  interestType: "floating",
  sortLimit: 5000000,
  sortRate: 8.4,
  metrics: [],
  details: [],
  ctaLabel: "Apply",
};

const mockEligibility: EligibilityResult = {
  result: "eligible",
  maxAmount: 2500000,
  indicativeRate: 8.5,
  tenureMonths: 180,
  checks: [],
};

export const StandardSchedule: Story = {
  args: {
    product: mockProduct,
    eligibility: mockEligibility,
  },
};
