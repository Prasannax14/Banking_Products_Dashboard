import type { IncomingMessage, ServerResponse } from 'node:http';
import { getUserSummary } from '../../../src/domain/summary.js';
import { requireSession, sendJson } from '../../lib/http.js';
import { getCatalogProducts, getStore } from '../../lib/store.js';

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (req.method !== 'GET') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }
  const session = requireSession(req, res, 'staff');
  if (!session) return;

  const store = getStore();
  const users = await store.listUsers();
  const products = getCatalogProducts();

  const customers = users.map((u) => ({
    id: u.id,
    name: u.name,
    city: u.city,
    employment: u.employment,
    kyc: u.kyc,
    creditScore: u.creditScore,
    summary: getUserSummary(u, products),
  }));

  sendJson(res, 200, { customers, readOnly: true });
}
