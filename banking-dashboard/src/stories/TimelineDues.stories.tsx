import type { Meta, StoryObj } from "@storybook/react";
import MastheadAlertBell from "../components/MastheadAlertBell.js";
import type { DueItem } from "../domain/types.js";

const meta: Meta<typeof MastheadAlertBell> = {
  title: "Components/TimelineDues",
  component: MastheadAlertBell,
};

export default meta;
type Story = StoryObj<typeof MastheadAlertBell>;

const mockDues: DueItem[] = [
  {
    id: "due-01",
    productId: "ln-001",
    productName: "Personal Loan EMI",
    category: "loan",
    dueDate: "2026-11-05",
    formattedDueDate: "05 Nov 2026",
    daysUntilDue: 4,
    amount: 12000,
    severity: "urgent",
    type: "loan_emi",
  },
  {
    id: "due-02",
    productId: "cc-001",
    productName: "Platinum Rewards Card",
    category: "credit-card",
    dueDate: "2026-11-20",
    formattedDueDate: "20 Nov 2026",
    daysUntilDue: 19,
    amount: 15400,
    severity: "upcoming",
    type: "credit_card",
  },
  {
    id: "due-03",
    productId: "ln-003",
    productName: "Car Loan EMI",
    category: "loan",
    dueDate: "2026-10-28",
    formattedDueDate: "28 Oct 2026",
    daysUntilDue: -4,
    amount: 8500,
    severity: "overdue",
    type: "loan_emi",
  },
];

export const ActiveDuesWithOverdue: Story = {
  args: {
    dues: mockDues,
    currentDateStr: "2026-11-01",
    onPayNow: () => {},
  },
};

export const AllDuesCleared: Story = {
  args: {
    dues: [],
    currentDateStr: "2026-11-01",
    onPayNow: () => {},
  },
};
