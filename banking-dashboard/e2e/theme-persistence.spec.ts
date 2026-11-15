import { test, expect } from "@playwright/test";

test.describe("Theme Persistence", () => {
  test("toggles dark mode, saves to localStorage, and persists across reloads", async ({
    page,
  }) => {
    await page.goto("/?user=u-001");

    // Look for theme toggle button
    const toggleBtn = page.getByRole("button", { name: /Switch to dark mode|Toggle theme|Light Mode|Dark Mode/i });
    await expect(toggleBtn).toBeVisible();

    // Toggle theme
    await toggleBtn.click();

    // Verify root html has data-theme="dark" or class "dark"
    const html = page.locator("html");
    await expect(html).toHaveAttribute("data-theme", "dark");

    // Reload page
    await page.reload();

    // Should retain dark theme without flash
    await expect(html).toHaveAttribute("data-theme", "dark");
  });
});

