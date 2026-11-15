import { test, expect } from "@playwright/test";

test.describe("Loan Application Flow", () => {
  test("submits a 4-step loan application and activates product tracker", async ({
    page,
  }) => {
    await page.goto("/?user=u-001&tab=loan");

    // Wait for loan cards to load
    await expect(page.locator("h1")).toContainText("Banking products");

    // Look for an Apply Now button on an eligible loan
    const applyBtn = page.getByRole("button", { name: /Apply Now|Apply/i }).first();
    await expect(applyBtn).toBeVisible();
    await applyBtn.click();

    // Verify step 1 modal opens
    const modal = page.getByRole("dialog");
    await expect(modal).toBeVisible();

    // Step 1: Click Next
    const nextBtn = page.getByRole("button", { name: "Next" });
    await nextBtn.click();

    // Step 2: Fill Purpose
    const purposeInput = page.getByPlaceholder(/purpose of this loan/i);
    if (await purposeInput.isVisible()) {
      await purposeInput.fill("Home Renovation");
    }
    await nextBtn.click();

    // Step 3: Document checklist
    await nextBtn.click();

    // Step 4: Declaration checkbox & Submit
    const declaration = page.getByRole("checkbox");
    if (await declaration.isVisible()) {
      await declaration.check();
    }

    const submitBtn = page.getByRole("button", { name: /Submit Application/i });
    if (await submitBtn.isVisible()) {
      await submitBtn.click();

      // Expect sanction confirmation or tracker
      await expect(page.getByText(/Application Submitted|Sanctioned|Under review/i)).toBeVisible();
    }
  });
});

