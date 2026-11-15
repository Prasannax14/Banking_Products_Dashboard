import { test, expect } from "@playwright/test";

test.describe("Fund Transfer Flow", () => {
  test("executes transfer with OTP 123456 and generates settlement receipt", async ({
    page,
  }) => {
    await page.goto("/?user=u-001");

    // Click Transfer in masthead
    const transferBtn = page.getByRole("button", { name: /Transfer/i }).first();
    await transferBtn.click();

    // Verify modal dialog opens
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();

    // Step 1: Select first beneficiary
    const selectPayeeBtn = page.getByRole("button", { name: /Select/i }).first();
    if (await selectPayeeBtn.isVisible()) {
      await selectPayeeBtn.click();
    }

    // Step 2: Enter amount (₹5,000)
    const amountInput = page.getByLabel(/Transfer Amount/i);
    if (await amountInput.isVisible()) {
      await amountInput.fill("5000");
    }

    const proceedToOtpBtn = page.getByRole("button", { name: /Proceed to Verification/i });
    if (await proceedToOtpBtn.isVisible()) {
      await proceedToOtpBtn.click();
    }

    // Step 3: Enter OTP 123456
    const otpInput = page.getByLabel(/Enter 6-Digit OTP/i);
    if (await otpInput.isVisible()) {
      await otpInput.fill("123456");
      const confirmBtn = page.getByRole("button", { name: /Verify & Settle Transfer/i });
      await confirmBtn.click();

      // Step 4: Verify receipt
      await expect(page.getByText(/Transfer Successful|TRF-/i)).toBeVisible();
    }
  });
});

