import type { Meta, StoryObj } from "@storybook/react";
import CommandPalette from "../components/CommandPalette.js";
import type { User, Product } from "../domain/types.js";

const meta: Meta<typeof CommandPalette> = {
  title: "Components/CommandPalette",
  component: CommandPalette,
};

export default meta;
type Story = StoryObj<typeof CommandPalette>;

const mockUsers: User[] = [
  {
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
  },
];

const mockProducts: Product[] = [
  {
    id: "ln-002",
    name: "Prasanna Smart Home Loan",
    category: "loan",
    status: "Available",
    metrics: [{ label: "Interest Rate", value: "8.4%" }],
    details: [],
    ctaLabel: "Apply",
  },
];

export const PaletteActive: Story = {
  args: {
    isOpen: true,
    users: mockUsers,
    products: mockProducts,
    onClose: () => {},
    onSelectUser: () => {},
    onSelectProduct: () => {},
    onSelectCategory: () => {},
    onOpenTransfer: () => {},
    onOpenApplications: () => {},
    onOpenScoreSim: () => {},
    onToggleTheme: () => {},
    onSelectLanguage: () => {},
  },
};

