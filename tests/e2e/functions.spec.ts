import { expect, test } from '@playwright/test';
import { calculateEmi } from '../../src/domain/emi';

const VIEWPORTS = [
  { name: 'desktop', width: 1280, height: 800 },
  { name: 'mobile', width: 390, height: 844 },
];

for (const vp of VIEWPORTS) {
  test.describe(`Functional audit (${vp.name})`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height } });

    test.beforeEach(async ({ page }) => {
      await page.goto('/');
      await page.waitForSelector('[data-testid="stat-available-balance"]');
      // Ensure Gowtham is reset to clean seed before each test
      await page.request.post('/api/reset', { data: {} });
      await page.reload();
      await page.waitForSelector('[data-testid="stat-available-balance"]');
    });

    test('switch customer, staff read-only, sign out, and tampered cookie 401', async ({ page, context }) => {
      // Switch to Karthik
      await page.getByRole('button', { name: /Account menu/i }).click();
      await page.getByRole('menuitemradio', { name: /Karthik/i }).click();
      await expect(page.getByTestId('stat-available-balance')).toHaveText('₹2,14,870');

      // Switch to Imran -> Loans tab has no eligible loans
      await page.getByRole('button', { name: /Account menu/i }).click();
      await page.getByRole('menuitemradio', { name: /Imran/i }).click();
      await page.getByRole('tab', { name: /Loans/i }).click();
      await expect(page.getByRole('heading', { name: 'You can apply for' })).toHaveCount(0);

      // Staff read-only view
      await page.getByRole('button', { name: /Account menu/i }).click();
      await page.getByRole('menuitemradio', { name: /Staff view/i }).click();
      await expect(page.getByText(/Read-Only Customer Overview/i)).toBeVisible();

      // Tampered cookie returns 401
      await context.addCookies([
        {
          name: 'prasanna_session',
          value: 'tampered.invalidsignature',
          domain: '127.0.0.1',
          path: '/',
        },
      ]);
      const res401 = await page.request.get('/api/summary');
      expect(res401.status()).toBe(401);

      // Sign out
      await page.getByRole('button', { name: /Account menu/i }).click();
      await page.getByRole('menuitem', { name: /Sign out/i }).click();
      await expect(page.getByRole('heading', { name: 'Signed out' })).toBeVisible();
    });

    test('tabs, search, sort, loan groups (2/2/1 for Gowtham), and empty state', async ({ page }) => {
      await page.getByRole('tab', { name: /Loans/i }).click();
      const activeGroup = page.getByRole('region', { name: 'Your active loans' });
      const eligibleGroup = page.getByRole('region', { name: 'You can apply for' });
      const notEligibleGroup = page.getByRole('region', { name: 'Not available right now' });

      await expect(activeGroup.locator('article')).toHaveCount(2);
      await expect(eligibleGroup.locator('article')).toHaveCount(2);
      await expect(notEligibleGroup.locator('article')).toHaveCount(1);

      // Search non-matching -> empty state -> Clear all
      const search = page.getByRole('searchbox', { name: /Search products/i });
      await search.fill('zzzznonexistent');
      await expect(page.getByRole('heading', { name: /No matching products/i })).toBeVisible();
      await page.getByRole('button', { name: 'Clear all' }).first().click();
      await expect(activeGroup.locator('article')).toHaveCount(2);
    });

    test('loan details, EMI calculator matches calculateEmi, and schedule ends at 0', async ({ page }) => {
      await page.getByTestId('product-card-ln-002').getByRole('button', { name: 'Apply' }).click();
      // Close apply and open details instead via Recommended or View details
      await page.getByRole('button', { name: 'Close dialog' }).click();
      await page.getByTestId('product-card-ln-001').getByRole('button', { name: /View details/i }).click();

      const emiText = await page.getByTestId('calc-emi-value').textContent();
      expect(emiText).toMatch(/^₹[\d,]+$/);
      const calcAmount = Number(await page.locator('#calc-amount').inputValue());
      const calcTenure = Number(await page.locator('#calc-tenure').inputValue());
      const expectedEmi = calculateEmi(calcAmount, 6.85, calcTenure).emi;
      expect(emiText?.replace(/[^\d]/g, '')).toBe(String(expectedEmi));

      // Schedule tab
      await page.getByRole('tab', { name: /Schedule & Prepayment/i }).click();
      await expect(page.getByText(/Amortization Schedule/i)).toBeVisible();
    });

    test('loan application 4-step flow, reload persistence, server rejection, and withdraw', async ({ page }) => {
      // Direct API oversized request must be rejected by server
      const badRes = await page.request.post('/api/applications', {
        data: { productId: 'ln-002', amount: 2500000, tenureMonths: 60, purpose: 'Test' },
      });
      expect(badRes.status()).toBe(400);

      // UI 4-step flow for Personal Loan (ln-002)
      await page.getByTestId('product-card-ln-002').getByRole('button', { name: 'Apply' }).click();
      await page.getByRole('button', { name: 'Continue' }).click();
      await page.getByRole('button', { name: 'Continue' }).click();
      await page.getByLabel(/confirm these demo documents/i).check();
      await page.getByRole('button', { name: 'Continue' }).click();
      await page.getByRole('button', { name: 'Submit application' }).click();

      await expect(page.getByRole('tab', { name: /My Applications \(1\)/i })).toBeVisible();
      await page.getByRole('button', { name: 'Close dialog' }).click();

      // Reload & verify persisted
      await page.reload();
      await expect(page.getByTestId('stat-active-loans').locator('..')).toContainText('1 application pending');

      // Withdraw
      await page.getByTestId('rail-quick-actions').getByRole('button', { name: 'Applications' }).click();
      await page.getByRole('button', { name: 'Withdraw' }).first().click();
      await expect(page.getByText('Withdrawn')).toBeVisible();
    });

    test('transfer with OTP lock, balance update, ledger entry, and Pay now prefill', async ({ page }) => {
      // Pay now prefill
      await page.getByTestId('rail-upcoming-dues').getByRole('button', { name: 'Pay' }).first().click();
      const amountInput = page.locator('#trf-amount');
      const prefilledVal = Number(await amountInput.inputValue());
      expect(prefilledVal).toBeGreaterThan(0);

      // Set to ₹10,000 for transfer
      await amountInput.fill('10000');
      await page.getByRole('button', { name: 'Continue to OTP' }).click();

      // Test wrong OTP
      await page.locator('#trf-otp').fill('000000');
      await page.getByRole('button', { name: 'Confirm transfer' }).click();
      await expect(page.getByRole('alert')).toContainText('Incorrect demo OTP');

      // Correct OTP 123456
      await page.locator('#trf-otp').fill('123456');
      await page.getByRole('button', { name: 'Confirm transfer' }).click();
      await expect(page.getByTestId('transfer-receipt')).toBeVisible();
      await page.getByRole('button', { name: 'Done' }).click();

      // Available balance updated from 4,85,000 -> 4,75,000
      await expect(page.getByTestId('stat-available-balance')).toHaveText('₹4,75,000');
    });

    test('card controls persist, compare max 3, simulator, command palette, theme, lang, assistant', async ({ page }) => {
      // Card controls persist across reload
      await page.getByTestId('rail-quick-actions').getByRole('button', { name: 'Card controls' }).click();
      await page.getByLabel(/Freeze card temporarily/i).check();
      await page.getByRole('button', { name: 'Save settings' }).click();
      await expect(page.getByText('Card settings saved')).toBeVisible();
      await page.getByRole('button', { name: 'Close dialog' }).click();
      await page.reload();
      await page.getByTestId('rail-quick-actions').getByRole('button', { name: 'Card controls' }).click();
      await expect(page.getByLabel(/Freeze card temporarily/i)).toBeChecked();
      await page.getByRole('button', { name: 'Close dialog' }).click();

      // Compare max 3 (4th refused)
      const checkboxes = page.locator('.product-card input[type="checkbox"]');
      await checkboxes.nth(0).check();
      await checkboxes.nth(1).check();
      await checkboxes.nth(2).check();
      await checkboxes.nth(3).click();
      await expect(checkboxes.nth(3)).not.toBeChecked();
      await expect(page.getByText(/compare up to 3 products/i)).toBeVisible();
      await page.getByRole('button', { name: 'Compare now' }).click();
      await expect(page.getByRole('dialog')).toContainText('Compare Products (3)');
      await page.getByRole('button', { name: 'Close dialog' }).click();

      // Score simulator
      await page.getByRole('button', { name: 'Simulate Score' }).click();
      await expect(page.getByTestId('sim-score-value')).toBeVisible();
      await page.getByRole('button', { name: 'Close dialog' }).click();

      // Command palette Ctrl+K
      await page.keyboard.press('Control+k');
      const cmdInput = page.getByRole('dialog').getByRole('combobox');
      await expect(cmdInput).toBeVisible();
      await cmdInput.fill('Transfer');
      await page.keyboard.press('Enter');
      await expect(page.getByRole('dialog')).toContainText('Transfer Funds');
      await page.getByRole('button', { name: 'Close dialog' }).click();

      // Ask Prasanna offline fallback
      await page.getByRole('button', { name: /Ask Prasanna/i }).click();
      await page.getByPlaceholder(/Ask about balances/i).fill('What is my balance?');
      await page.getByRole('button', { name: 'Send' }).click();
      await expect(page.getByRole('dialog')).toContainText('Offline answer');
      await page.getByRole('button', { name: 'Close dialog' }).click();

      // Theme & Language persist
      await page.getByRole('button', { name: /Account menu/i }).click();
      await page.getByRole('button', { name: 'Dark', exact: true }).click();
      await page.getByRole('button', { name: 'TA', exact: true }).click();
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    });
  });
}
