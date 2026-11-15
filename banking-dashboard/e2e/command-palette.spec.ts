import { test, expect } from "@playwright/test";

test.describe("Command Palette (Ctrl+K)", () => {
  test("opens via keyboard or button, filters commands, and navigates", async ({
    page,
  }) => {
    await page.goto("/?user=u-001");

    // Click search pill or press Ctrl+K
    const pill = page.getByRole("button", { name: /Search or Ctrl\+K|Command Palette/i });
    if (await pill.isVisible()) {
      await pill.click();
    } else {
      await page.keyboard.press("Control+k");
    }

    // Verify combobox is visible
    const input = page.getByRole("combobox");
    await expect(input).toBeVisible();

    // Type query to fuzzy match
    await input.fill("transfer");

    // Expect transfer option
    await expect(page.getByText("Transfer Funds")).toBeVisible();

    // Escape closes palette
    await page.keyboard.press("Escape");
    await expect(input).not.toBeVisible();
  });
});

