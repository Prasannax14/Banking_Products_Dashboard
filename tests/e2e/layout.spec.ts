import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const WIDTHS = [320, 390, 768, 1024, 1440];
const THEMES = ['light', 'dark'] as const;

for (const theme of THEMES) {
  for (const width of WIDTHS) {
    test(`Layout & a11y invariants at ${width}px (${theme})`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.addInitScript((t) => {
        localStorage.setItem('prasanna_theme', t);
      }, theme);
      await page.goto('/');
      await page.waitForSelector('[data-testid="stat-available-balance"]');

      // 1. No horizontal page scroll
      const hasHScroll = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth
      );
      expect(hasHScroll).toBe(false);

      // 2. Left edges of logo, hero, toolbar, first card within 1px
      const lefts = await page.evaluate(() => {
        const logo = document.querySelector('.brand-link')?.getBoundingClientRect().left ?? 0;
        const hero = document.querySelector('.hero-card')?.getBoundingClientRect().left ?? 0;
        const toolbar = document.querySelector('.toolbar')?.getBoundingClientRect().left ?? 0;
        const card = document.querySelector('.product-card')?.getBoundingClientRect().left ?? 0;
        return { logo, hero, toolbar, card };
      });
      expect(Math.abs(lefts.logo - lefts.hero)).toBeLessThanOrEqual(1);
      expect(Math.abs(lefts.hero - lefts.toolbar)).toBeLessThanOrEqual(1);
      expect(Math.abs(lefts.toolbar - lefts.card)).toBeLessThanOrEqual(1);

      // 3. Right edges of account button, hero, and rail panels within 1px (from 1100px)
      if (width >= 1100) {
        const rights = await page.evaluate(() => {
          const acct = document.querySelector('.account-trigger')?.getBoundingClientRect().right ?? 0;
          const hero = document.querySelector('.hero-card')?.getBoundingClientRect().right ?? 0;
          const rail = document.querySelector('.rail-panel')?.getBoundingClientRect().right ?? 0;
          return { acct, hero, rail };
        });
        expect(Math.abs(rights.acct - rights.hero)).toBeLessThanOrEqual(1);
        expect(Math.abs(rights.hero - rights.rail)).toBeLessThanOrEqual(1);
      }

      // 4. Stat tiles >= 160px wide at 1024 and 1440
      if (width >= 1024) {
        const minTileWidth = await page.evaluate(() => {
          const tiles = Array.from(document.querySelectorAll('.stat-tile'));
          return Math.min(...tiles.map((el) => el.getBoundingClientRect().width));
        });
        expect(minTileWidth).toBeGreaterThanOrEqual(160);
      }

      // 5. Net Worth card below Hero card
      const nwBelowHero = await page.evaluate(() => {
        const hero = document.querySelector('.hero-card')?.getBoundingClientRect();
        const nw = document.querySelector('.networth-card')?.getBoundingClientRect();
        return hero && nw ? nw.top >= hero.bottom : false;
      });
      expect(nwBelowHero).toBe(true);

      // 6. Badges, pills, tabs, buttons are single-line (height <= 46px)
      const tallPills = await page.evaluate(() => {
        const els = Array.from(
          document.querySelectorAll('.status-pill, .tab-btn, .due-pay-btn, .filter-chip, .btn')
        );
        return els
          .map((el) => ({ text: el.textContent?.trim(), h: el.getBoundingClientRect().height }))
          .filter((x) => x.h > 46);
      });
      expect(tallPills).toEqual([]);

      // 7. Text elements inside cards have transparent background
      const nonTransparentCardText = await page.evaluate(() => {
        const els = Array.from(
          document.querySelectorAll('.product-card .card-name, .product-card .card-metric-value, .product-card .card-secondary')
        );
        return els
          .map((el) => getComputedStyle(el).backgroundColor)
          .filter((bg) => bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent');
      });
      expect(nonTransparentCardText).toEqual([]);

      // 8. Cards in the same row have equal height and aligned key metrics
      if (width >= 768) {
        const rowCheck = await page.evaluate(() => {
          const cards = Array.from(document.querySelectorAll('.product-card'));
          const byTop = new Map<number, Element[]>();
          for (const c of cards) {
            const top = Math.round(c.getBoundingClientRect().top);
            const arr = byTop.get(top) ?? [];
            arr.push(c);
            byTop.set(top, arr);
          }
          for (const row of byTop.values()) {
            if (row.length < 2) continue;
            const heights = row.map((c) => c.getBoundingClientRect().height);
            const maxH = Math.max(...heights);
            const minH = Math.min(...heights);
            if (maxH - minH > 2) return `Height mismatch: ${minH} vs ${maxH}`;
            const metricTops = row.map(
              (c) => c.querySelector('.card-metric-value')?.getBoundingClientRect().top ?? 0
            );
            if (Math.max(...metricTops) - Math.min(...metricTops) > 2) {
              return `Metric top mismatch: ${metricTops.join(',')}`;
            }
          }
          return 'ok';
        });
        expect(rowCheck).toBe('ok');
      }

      // 9. Dues amount right edges and Pay buttons aligned within 1px
      const duesAligned = await page.evaluate(() => {
        const amounts = Array.from(document.querySelectorAll('.due-amount')).map((e) =>
          e.getBoundingClientRect().right
        );
        const pays = Array.from(document.querySelectorAll('.due-pay-btn')).map((e) =>
          e.getBoundingClientRect().right
        );
        const amtOk = amounts.length < 2 || Math.max(...amounts) - Math.min(...amounts) <= 1;
        const payOk = pays.length < 2 || Math.max(...pays) - Math.min(...pays) <= 1;
        return amtOk && payOk;
      });
      expect(duesAligned).toBe(true);

      // 10. Axe color-contrast zero violations on dashboard
      const axe = await new AxeBuilder({ page }).withRules(['color-contrast']).analyze();
      expect(axe.violations).toEqual([]);
    });
  }
}

test('Compare tray never overlaps last card, dialogs have opaque background, keyboard Esc returns focus', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  await page.waitForSelector('[data-testid="stat-available-balance"]');

  // Select 2 items for compare tray and scroll to bottom
  const checkboxes = page.locator('.product-card input[type="checkbox"]');
  await checkboxes.nth(0).check();
  await checkboxes.nth(1).check();
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(150);

  const trayOverlap = await page.evaluate(() => {
    const tray = document.querySelector('.compare-tray')?.getBoundingClientRect();
    const cards = Array.from(document.querySelectorAll('.product-card'));
    const lastCard = cards[cards.length - 1]?.getBoundingClientRect();
    if (!tray || !lastCard) return false;
    return lastCard.bottom > tray.top;
  });
  expect(trayOverlap).toBe(false);

  // Open Score Simulator dialog, check opaque background (alpha = 1), Esc closes & returns focus
  const simBtn = page.getByRole('button', { name: 'Simulate Score' });
  await simBtn.focus();
  await simBtn.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();

  const bgOpaque = await page.evaluate(() => {
    const panel = document.querySelector('.dialog-panel');
    if (!panel) return false;
    const bg = getComputedStyle(panel).backgroundColor;
    return bg.startsWith('rgb(') || bg.endsWith(', 1)');
  });
  expect(bgOpaque).toBe(true);

  const axeDialog = await new AxeBuilder({ page }).include('.dialog-panel').withRules(['color-contrast']).analyze();
  expect(axeDialog.violations).toEqual([]);

  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(simBtn).toBeFocused();
});
