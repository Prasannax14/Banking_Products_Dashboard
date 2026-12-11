import type { IncomingMessage, ServerResponse } from 'node:http';
import { requireSession, sendJson } from './_lib/http';
import { getStore } from './_lib/store';

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (req.method !== 'GET') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  const session = requireSession(req, res, 'customer');
  if (!session) return;

  const transactions = await getStore().getTransactions(session.userId);
  sendJson(res, 200, { transactions });
}
