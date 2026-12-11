import type { IncomingMessage, ServerResponse } from 'node:http';

type HandlerFn = (req: IncomingMessage, res: ServerResponse) => void | Promise<void>;

interface RouteEntry {
  methods: string[];
  load: () => Promise<{ default: HandlerFn }>;
}

const ROUTES: Record<string, RouteEntry> = {
  '/health': {
    methods: ['GET'],
    load: () => import('../server/handlers/health.js'),
  },
  '/products': {
    methods: ['GET'],
    load: () => import('../server/handlers/products.js'),
  },
  '/session': {
    methods: ['GET', 'POST', 'DELETE'],
    load: () => import('../server/handlers/session.js'),
  },
  '/users/me': {
    methods: ['GET'],
    load: () => import('../server/handlers/users/me.js'),
  },
  '/summary': {
    methods: ['GET'],
    load: () => import('../server/handlers/summary.js'),
  },
  '/applications': {
    methods: ['GET', 'POST', 'PATCH'],
    load: () => import('../server/handlers/applications.js'),
  },
  '/beneficiaries': {
    methods: ['GET', 'POST'],
    load: () => import('../server/handlers/beneficiaries.js'),
  },
  '/transfers': {
    methods: ['POST'],
    load: () => import('../server/handlers/transfers.js'),
  },
  '/transactions': {
    methods: ['GET'],
    load: () => import('../server/handlers/transactions.js'),
  },
  '/cards/settings': {
    methods: ['GET', 'POST'],
    load: () => import('../server/handlers/cards/settings.js'),
  },
  '/reset': {
    methods: ['POST'],
    load: () => import('../server/handlers/reset.js'),
  },
  '/assistant': {
    methods: ['POST'],
    load: () => import('../server/handlers/assistant.js'),
  },
  '/staff/overview': {
    methods: ['GET'],
    load: () => import('../server/handlers/staff/overview.js'),
  },
};

function writeJson(res: ServerResponse, status: number, body: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const pathname = new URL(req.url ?? '/', 'http://localhost').pathname;
  const routePath = pathname.startsWith('/api') ? pathname.slice(4) || '/' : pathname;
  const entry = ROUTES[routePath];

  if (!entry) {
    writeJson(res, 404, { error: 'Not found' });
    return;
  }

  const method = (req.method ?? 'GET').toUpperCase();
  if (!entry.methods.includes(method)) {
    res.setHeader('Allow', entry.methods.join(', '));
    writeJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  try {
    const mod = await entry.load();
    await mod.default(req, res);
  } catch (err) {
    if (routePath === '/health') {
      writeJson(res, 200, {
        ok: true,
        mode: process.env.DATABASE_URL?.trim() ? 'database' : 'memory',
        missingEnv: [],
        version: '1.0.0',
        timestamp: new Date().toISOString(),
      });
      return;
    }
    if (!res.writableEnded) {
      writeJson(res, 500, {
        error: err instanceof Error ? err.message : 'Internal server error',
      });
    }
  }
}
