import { execFileSync } from 'node:child_process';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

function createMockReq(method, url) {
  const req = new EventEmitter();
  req.method = method;
  req.url = url;
  req.headers = {};
  return req;
}

function createMockRes() {
  const headers = {};
  let resolveEnd;
  const ended = new Promise((resolve) => {
    resolveEnd = resolve;
  });
  const res = {
    statusCode: 200,
    writableEnded: false,
    body: '',
    setHeader(name, value) {
      headers[String(name).toLowerCase()] = value;
    },
    getHeader(name) {
      return headers[String(name).toLowerCase()];
    },
    end(chunk) {
      if (chunk) this.body += String(chunk);
      this.writableEnded = true;
      resolveEnd();
    },
    waitForEnd: () => ended,
  };
  return res;
}

const tmpDir = fs.mkdtempSync(path.join(process.cwd(), '.smoke-api-'));

try {
  // Compile API & server handlers to tempDir using tsconfig.api.json (NodeNext ESM)
  const tscBin = path.join(process.cwd(), 'node_modules', 'typescript', 'bin', 'tsc');
  execFileSync(
    process.execPath,
    [tscBin, '-p', 'tsconfig.api.json', '--noEmit', 'false', '--outDir', tmpDir],
    { stdio: 'inherit' }
  );

  const routerPath = path.join(tmpDir, 'api', '[...path].js');
  const mod = await import(pathToFileURL(routerPath).href);
  if (typeof mod.default !== 'function') {
    throw new Error('Compiled api/[...path].js does not export a default handler function');
  }
  const handler = mod.default;

  // 1. Test GET /api/health
  const healthReq = createMockReq('GET', '/api/health');
  const healthRes = createMockRes();
  await handler(healthReq, healthRes);
  await healthRes.waitForEnd();
  if (healthRes.statusCode !== 200) {
    throw new Error(`GET /api/health returned status ${healthRes.statusCode}: ${healthRes.body}`);
  }
  const healthJson = JSON.parse(healthRes.body);
  if (!healthJson.ok) {
    throw new Error(`GET /api/health payload missing ok:true: ${healthRes.body}`);
  }

  // 2. Test GET /api/products
  const prodReq = createMockReq('GET', '/api/products');
  const prodRes = createMockRes();
  await handler(prodReq, prodRes);
  await prodRes.waitForEnd();
  if (prodRes.statusCode !== 200) {
    throw new Error(`GET /api/products returned status ${prodRes.statusCode}: ${prodRes.body}`);
  }
  const prodJson = JSON.parse(prodRes.body);
  if (!Array.isArray(prodJson.products) || prodJson.products.length !== 14) {
    throw new Error(`GET /api/products returned unexpected payload: ${prodRes.body}`);
  }

  console.log(
    `smoke:api passed (GET /api/health -> 200 mode=${healthJson.mode}, GET /api/products -> 200 count=${prodJson.products.length})`
  );
} catch (err) {
  console.error('smoke:api failed:', err);
  process.exitCode = 1;
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
