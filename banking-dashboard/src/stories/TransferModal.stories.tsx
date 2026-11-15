import type { Meta, StoryObj } from "@storybook/react";
import TransferModal from "../components/TransferModal.js";
import type { User } from "../domain/types.js";

const meta: Meta<typeof TransferModal> = {
  title: "Components/TransferModal",
  component: TransferModal,
};

export default meta;
type Story = StoryObj<typeof TransferModal>;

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

export const OpenTransferWizard: Story = {
  args: {
    isOpen: true,
    user: mockUser,
    onClose: () => {},
    onTransferSuccess: () => {},
  },
};

