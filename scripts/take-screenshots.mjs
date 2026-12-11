import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { execSync, spawn } from 'node:child_process';

const phase = process.argv[2] || 'p1';
const outDir = path.join(process.cwd(), 'screenshots', phase);
fs.mkdirSync(outDir, { recursive: true });

const widths = [320, 390, 768, 1024, 1440];
const themes = ['light', 'dark'];

const server = spawn('npx.cmd vite --host 127.0.0.1 --port 4174 --strictPort', {
  stdio: ['ignore', 'pipe', 'pipe'],
  shell: true,
});
server.stdout.on('data', (d) => process.stdout.write(`[vite] ${d}`));
server.stderr.on('data', (d) => process.stderr.write(`[vite-err] ${d}`));

async function waitForServer(url, timeoutMs = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error('Timed out waiting for dev server');
}

try {
  await waitForServer('http://127.0.0.1:4174/api/health');
  const browser = await chromium.launch();

  for (const theme of themes) {
    for (const width of widths) {
      const context = await browser.newContext({
        viewport: { width, height: 900 },
        colorScheme: theme,
      });
      await context.addInitScript((t) => {
        localStorage.setItem('prasanna_theme', t);
      }, theme);
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (msg) => {
        if (msg.type() === 'error') errors.push(msg.text());
      });

      await page.goto('http://127.0.0.1:4174/', { waitUntil: 'networkidle' });
      await page.waitForTimeout(300);

      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
      const file = path.join(outDir, `${theme}-${width}.png`);
      await page.screenshot({ path: file, fullPage: true });
      console.log(`Captured ${file} | overflow=${overflow} | errors=${errors.length}`);
      if (errors.length > 0) console.error('  Errors:', errors);
      await context.close();
    }
  }

  await browser.close();
} finally {
  if (process.platform === 'win32' && server.pid) {
    try {
      execSync(`taskkill /pid ${server.pid} /T /F`, { stdio: 'ignore' });
    } catch {
      // already exited
    }
  } else {
    server.kill('SIGKILL');
  }
  process.exit(0);
}
