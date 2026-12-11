import { chromium } from '@playwright/test';
import { execSync, spawn } from 'node:child_process';

const server = spawn('npx.cmd vite preview --host 127.0.0.1 --port 4175 --strictPort', {
  stdio: 'ignore',
  shell: true,
});

async function waitForServer(url, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await fetch(url);
      if (r.status < 500) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error('Preview server timed out');
}

try {
  await waitForServer('http://127.0.0.1:4175/');
  const chromePath = chromium.executablePath();

  for (const preset of ['mobile', 'desktop']) {
    const out = execSync(
      `npx.cmd lighthouse http://127.0.0.1:4175/ --output=json --quiet --chrome-flags="--headless --no-sandbox" ${
        preset === 'desktop' ? '--preset=desktop' : ''
      }`,
      {
        env: { ...process.env, CHROME_PATH: chromePath },
        maxBuffer: 20 * 1024 * 1024,
      }
    ).toString();
    const report = JSON.parse(out);
    const cats = report.categories;
    console.log(
      `${preset}: perf=${Math.round(cats.performance.score * 100)} a11y=${Math.round(
        cats.accessibility.score * 100
      )} bp=${Math.round(cats['best-practices'].score * 100)} seo=${Math.round(cats.seo.score * 100)}`
    );
  }
} finally {
  if (process.platform === 'win32' && server.pid) {
    try {
      execSync(`taskkill /pid ${server.pid} /T /F`, { stdio: 'ignore' });
    } catch {
      // ignore
    }
  } else {
    server.kill('SIGKILL');
  }
  process.exit(0);
}
