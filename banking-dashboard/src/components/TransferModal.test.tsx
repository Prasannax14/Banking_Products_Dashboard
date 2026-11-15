import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import TransferModal from "./TransferModal.js";
import CardControls from "./CardControls.js";
import usersJson from "../../public/api/users.json";
import type { User, CardSettings } from "../domain/types.js";

const users = usersJson as User[];

describe("Phase 15: Transfer Flow & Card Controls Components", () => {
  const gowtham = users.find((u) => u.id === "u-001")!;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("renders TransferModal Step 1 with beneficiaries list and allow choosing a payee", async () => {
    const handleClose = vi.fn();
    render(
      <TransferModal
        user={gowtham}
        isOpen={true}
        onClose={handleClose}
      />
    );

    expect(screen.getByText("Transfer Funds")).toBeInTheDocument();
    expect(screen.getByText("Choose Payee")).toBeInTheDocument();

    // Verify saved payees from seed
    await waitFor(() => {
      expect(screen.getByText("Ramesh Sharma")).toBeInTheDocument();
      expect(screen.getByText("Priya Sundaram")).toBeInTheDocument();
    });

    // Proceed to Step 2
    const nextBtn = screen.getByRole("button", { name: /proceed to amount/i });
    fireEvent.click(nextBtn);

    await waitFor(() => {
      expect(screen.getByText(/Transferring to:/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/Transfer Amount/i)).toBeInTheDocument();
    });
  });

  it("validates amount input and blocks transfer exceeding balance", async () => {
    const user = userEvent.setup();
    render(
      <TransferModal
        user={gowtham}
        isOpen={true}
        onClose={vi.fn()}
      />
    );

    // Proceed to Step 2
    const nextBtn = screen.getByRole("button", { name: /proceed to amount/i });
    await user.click(nextBtn);

    // Amount input
    const amtInput = screen.getByLabelText(/Transfer Amount/i);
    await user.clear(amtInput);
    await user.type(amtInput, "99999999"); // Exceeds balance

    const payBtn = screen.getByRole("button", { name: /authorize payment/i });
    await user.click(payBtn);

    // Error displayed
    expect(screen.getByText(/insufficient available balance/i)).toBeInTheDocument();
  });

  it("executes transfer with demo OTP 123456 and renders settlement receipt", async () => {
    // Mock successful transfer API
    globalThis.fetch = vi.fn().mockImplementation((url: string, opts?: any) => {
      if (url.includes("beneficiaries")) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: () =>
            Promise.resolve([
              {
                id: "ben-1",
                userId: "u-001",
                name: "Ramesh Sharma",
                accountNumber: "98765432101234",
                ifsc: "PRAS0001234",
                bankName: "Prasanna Bank",
              },
            ]),
        } as Response);
      }
      if (url.includes("transfers") && opts?.method === "POST") {
        return Promise.resolve({
          ok: true,
          status: 201,
          json: () =>
            Promise.resolve({
              transfer: {
                id: "trf-12345",
                idempotencyKey: "test-idem",
                userId: "u-001",
                beneficiaryName: "Ramesh Sharma",
                accountNumber: "98765432101234",
                ifsc: "PRAS0001234",
                amount: 5000,
                referenceNumber: "TRF-20261115-998877",
                createdAt: new Date().toISOString(),
              },
              updatedBalance: 480000,
            }),
        } as Response);
      }
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve([]),
      } as Response);
    });

    const user = userEvent.setup();
    const handleSuccess = vi.fn();
    render(
      <TransferModal
        user={gowtham}
        isOpen={true}
        onClose={vi.fn()}
        onTransferSuccess={handleSuccess}
      />
    );

    // Step 1 -> Step 2
    await waitFor(() => {
      expect(screen.getByText("Ramesh Sharma")).toBeInTheDocument();
    });
    await user.click(screen.getByRole("button", { name: /proceed to amount/i }));

    // Step 2 -> Step 3
    const amtInput = screen.getByLabelText(/Transfer Amount/i);
    await user.clear(amtInput);
    await user.type(amtInput, "5000");
    await user.click(screen.getByRole("button", { name: /authorize payment/i }));

    // Step 3: OTP
    expect(screen.getByText(/Demo Security Hint/i)).toBeInTheDocument();
    const otpInput = screen.getByLabelText(/Enter 6-Digit OTP/i);
    await user.type(otpInput, "123456");

    const confirmBtn = screen.getByRole("button", { name: /Confirm & Pay/i });
    await user.click(confirmBtn);

    // Step 4: Receipt
    await waitFor(() => {
      expect(screen.getByText("Transfer Settled Successfully")).toBeInTheDocument();
      expect(screen.getByText("TRF-20261115-998877")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Download \/ Print Receipt/i })).toBeInTheDocument();
    });

    expect(handleSuccess).toHaveBeenCalledWith(
      expect.objectContaining({ referenceNumber: "TRF-20261115-998877" }),
      480000
    );
  });

  it("handles CardControls freeze switch and limit adjustments", () => {
    const handleUpdate = vi.fn();
    const settings: CardSettings = {
      userId: "u-001",
      isFrozen: false,
      internationalAllowed: false,
      transactionLimit: 50000,
    };

    render(
      <CardControls
        settings={settings}
        creditLimit={830000}
        onUpdate={handleUpdate}
      />
    );

    expect(screen.getByText("Card Security & Spending Controls")).toBeInTheDocument();

    // Toggle freeze switch
    const freezeSwitch = screen.getByRole("switch", { name: /toggle card freeze status/i });
    expect(freezeSwitch).toHaveAttribute("aria-checked", "false");
    fireEvent.click(freezeSwitch);

    expect(handleUpdate).toHaveBeenCalledWith({ isFrozen: true });

    // Slider
    const slider = screen.getByRole("slider", { name: /per-transaction purchase limit/i });
    expect(slider).toBeInTheDocument();
  });
});
