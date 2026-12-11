import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import type { IncomingMessage, ServerResponse } from 'node:http';
import healthHandler from './api/health.ts';
import productsHandler from './api/products.ts';
import sessionHandler from './api/session.ts';
import usersMeHandler from './api/users/me.ts';
import summaryHandler from './api/summary.ts';
import applicationsHandler from './api/applications.ts';
import beneficiariesHandler from './api/beneficiaries.ts';
import transfersHandler from './api/transfers.ts';
import transactionsHandler from './api/transactions.ts';
import cardSettingsHandler from './api/cards/settings.ts';
import resetHandler from './api/reset.ts';
import assistantHandler from './api/assistant.ts';
import staffOverviewHandler from './api/staff/overview.ts';

type ApiHandler = (req: IncomingMessage, res: ServerResponse) => void | Promise<void>;

const API_ROUTES: Record<string, ApiHandler> = {
  '/api/health': healthHandler,
  '/api/products': productsHandler,
  '/api/session': sessionHandler,
  '/api/users/me': usersMeHandler,
  '/api/summary': summaryHandler,
  '/api/applications': applicationsHandler,
  '/api/beneficiaries': beneficiariesHandler,
  '/api/transfers': transfersHandler,
  '/api/transactions': transactionsHandler,
  '/api/cards/settings': cardSettingsHandler,
  '/api/reset': resetHandler,
  '/api/assistant': assistantHandler,
  '/api/staff/overview': staffOverviewHandler,
};

function devApiPlugin(): Plugin {
  return {
    name: 'prasanna-dev-api',
    configureServer(server) {
      server.middlewares.use(async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
        if (!req.url || !req.url.startsWith('/api/')) {
          next();
          return;
        }
        const pathname = req.url.split('?')[0] ?? '';
        const handler = API_ROUTES[pathname];
        if (!handler) {
          res.statusCode = 404;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ error: 'API route not found' }));
          return;
        }
        try {
          await handler(req, res);
        } catch (err) {
          if (!res.writableEnded) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(JSON.stringify({ error: err instanceof Error ? err.message : 'Internal server error' }));
          }
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [
    react(),
    devApiPlugin(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Prasanna Banking Products Dashboard',
        short_name: 'Prasanna',
        description: 'Fictional demo banking products dashboard',
        theme_color: '#0A2540',
        background_color: '#F4F6F9',
        display: 'standalone',
        icons: [
          {
            src: '/favicon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
          },
        ],
      },
      workbox: {
        navigateFallbackDenylist: [/^\/api\//],
        runtimeCaching: [
          {
            urlPattern: /^\/api\//,
            handler: 'NetworkOnly',
          },
        ],
      },
    }),
  ],
});
