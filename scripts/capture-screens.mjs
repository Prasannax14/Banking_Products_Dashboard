import { preview } from "vite";
import { chromium } from "@playwright/test";
import path from "path";
import fs from "fs";

async function run() {
  console.log("Starting preview server...");
  const server = await preview({
    root: ".",
    preview: { port: 4173, host: "127.0.0.1" },
  });

  const url = "http://127.0.0.1:4173";
  console.log(`Server listening at ${url}`);

  const outDir = path.resolve("../docs/screens/after");
  if (!fs.existsSync(outDir)) {
    fs.mkdirSync(outDir, { recursive: true });
  }

  const browser = await chromium.launch({
    executablePath: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  });

  try {
    // 1. Desktop Viewport (1440x900)
    console.log("Capturing 1440px desktop screens...");
    const desktopContext = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 2,
    });
    const page = await desktopContext.newPage();

    // a) Dashboard (1440px)
    await page.goto(url, { waitUntil: "networkidle" });
    await page.waitForSelector(".modern-product-card");
    await page.screenshot({
      path: path.join(outDir, "dashboard.png"),
      fullPage: false,
    });
    console.log("Saved dashboard.png");

    // b) Loans Tab (showing 3 groups and recommendations)
    const loansTab = page.locator('button[role="tab"]:has-text("Loans")');
    await loansTab.click();
    await page.waitForTimeout(600);
    await page.screenshot({
      path: path.join(outDir, "loans-groups.png"),
      fullPage: false,
    });
    console.log("Saved loans-groups.png");

    // c) Calculator / Product Details
    const detailsBtn = page.locator('button:has-text("View Details")').first();
    if (await detailsBtn.isVisible()) {
      await detailsBtn.click();
      await page.waitForSelector("dialog[open]");
      await page.waitForTimeout(400);

      const calcTabBtn = page.locator('button[role="tab"]:has-text("EMI Calculator")');
      if (await calcTabBtn.isVisible()) {
        await calcTabBtn.click();
        await page.waitForTimeout(500);
      }

      await page.screenshot({
        path: path.join(outDir, "calculator.png"),
        fullPage: false,
      });
      console.log("Saved calculator.png");

      // Close dialog
      const closeBtn = page.locator('button[aria-label="Close details"]');
      if (await closeBtn.isVisible()) {
        await closeBtn.click();
        await page.waitForTimeout(400);
      }
    }

    // d) Compare Modal
    const allTab = page.locator('button[role="tab"]:has-text("All")');
    await allTab.click();
    await page.waitForTimeout(400);
    const compareBoxes = page.locator('input[type="checkbox"][aria-label^="Compare"]');
    if ((await compareBoxes.count()) >= 2) {
      await compareBoxes.nth(0).check();
      await page.waitForTimeout(200);
      await compareBoxes.nth(1).check();
      await page.waitForTimeout(300);
      const compareOpenBtn = page.locator('button:has-text("Compare")').last();
      if (await compareOpenBtn.isVisible()) {
        await compareOpenBtn.click();
        await page.waitForSelector("dialog.compare-dialog[open]");
        await page.waitForTimeout(500);
        await page.screenshot({
          path: path.join(outDir, "compare.png"),
          fullPage: false,
        });
        console.log("Saved compare.png");

        const closeCompare = page.locator('button[aria-label="Close comparison"]');
        if (await closeCompare.isVisible()) {
          await closeCompare.click();
          await page.waitForTimeout(400);
        }
      }
    }

    // e) Application Flow Step 1
    await loansTab.click();
    await page.waitForTimeout(400);
    const applyBtn = page.locator('.loan-group:has-text("You can apply for") button:has-text("Apply")').first();
    if (await applyBtn.isVisible()) {
      await applyBtn.click();
      await page.waitForSelector(".modal-card.application-modal");
      await page.waitForTimeout(500);
      await page.screenshot({
        path: path.join(outDir, "application.png"),
        fullPage: false,
      });
      console.log("Saved application.png");

      const closeApp = page.locator('button[aria-label="Close application"]');
      if (await closeApp.isVisible()) {
        await closeApp.click();
        await page.waitForTimeout(400);
      }
    }

    // f) Transfer Flow Receipt
    const transferBtn = page.locator('.masthead-transfer-btn').first();
    if (await transferBtn.isVisible()) {
      await transferBtn.click();
      await page.waitForSelector(".modal-card");
      await page.waitForTimeout(500);

      const payeeItem = page.locator(".ben-card").first();
      if (await payeeItem.isVisible()) {
        await payeeItem.click();
        await page.waitForTimeout(300);

        const proceedBtn = page.locator('button:has-text("Proceed to Amount")');
        if (await proceedBtn.isVisible()) {
          await proceedBtn.click();
          await page.waitForTimeout(400);

          const amountInput = page.locator('input[type="number"]').first();
          if (await amountInput.isVisible()) {
            await amountInput.fill("5000");
            await page.waitForTimeout(200);

            const authBtn = page.locator('button:has-text("Authorize Payment")');
            if (await authBtn.isVisible()) {
              await authBtn.click();
              await page.waitForTimeout(400);

              const otpInput = page.locator('input[placeholder*="OTP"], input[maxLength="6"], input[type="text"]').last();
              if (await otpInput.isVisible()) {
                await otpInput.fill("123456");
                await page.waitForTimeout(300);

                const confirmBtn = page.locator('button:has-text("Confirm & Pay")');
                if (await confirmBtn.isVisible()) {
                  await confirmBtn.click();
                  await page.waitForSelector(".printable-receipt-wrap, .receipt-success-banner", { timeout: 5000 });
                  await page.waitForTimeout(600);

                  await page.screenshot({
                    path: path.join(outDir, "transfer.png"),
                    fullPage: false,
                  });
                  console.log("Saved transfer.png");
                }
              }
            }
          }
        }
      }
    }
    await desktopContext.close();

    // 2. Mobile Viewport (390x844 - iPhone 14/15)
    console.log("Capturing 390px mobile screens...");
    const mobileContext = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    });
    const mobilePage = await mobileContext.newPage();
    await mobilePage.goto(url, { waitUntil: "networkidle" });
    await mobilePage.waitForSelector(".modern-product-card");
    await mobilePage.waitForTimeout(500);
    await mobilePage.screenshot({
      path: path.join(outDir, "mobile.png"),
      fullPage: false,
    });
    console.log("Saved mobile.png");
    await mobileContext.close();

  } catch (err) {
    console.error("Error during screenshot capture:", err);
  } finally {
    await browser.close();
    await server.httpServer.close();
    console.log("Preview server and browser closed.");
  }
}

run();
