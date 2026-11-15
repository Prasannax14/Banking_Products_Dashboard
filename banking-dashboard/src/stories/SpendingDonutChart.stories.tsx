import type { Meta, StoryObj } from "@storybook/react";
import SpendingDonutChart from "../components/SpendingDonutChart.js";
import type { CategorySpend } from "../domain/types.js";

const meta: Meta<typeof SpendingDonutChart> = {
  title: "Components/SpendingDonutChart",
  component: SpendingDonutChart,
};

export default meta;
type Story = StoryObj<typeof SpendingDonutChart>;

const mockCategorySpends: CategorySpend[] = [
  { category: "Food & Dining", amount: 18500, percentage: 32, color: "#00D4B2" },
  { category: "Groceries", amount: 14200, percentage: 24, color: "#00875A" },
  { category: "Transport", amount: 8400, percentage: 14, color: "#0A2540" },
  { category: "Shopping", amount: 11000, percentage: 19, color: "#6B7280" },
  { category: "Bills", amount: 6500, percentage: 11, color: "#DC2626" },
];

export const DefaultDonut: Story = {
  args: {
    categorySpends: mockCategorySpends,
    totalSpend: 58600,
  },
};
