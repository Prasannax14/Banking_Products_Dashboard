import type { IncomingMessage, ServerResponse } from 'node:http';
import { enforceWriteRateLimit, readJsonBody, requireSession, sendJson } from '../lib/http.js';
import { DomainError, getStore } from '../lib/store.js';

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const session = requireSession(req, res, 'customer');
  if (!session) return;

  const store = getStore();

  try {
    if (req.method === 'GET') {
      const beneficiaries = await store.getBeneficiaries(session.userId);
      sendJson(res, 200, { beneficiaries });
      return;
    }

    if (req.method === 'POST') {
      if (!enforceWriteRateLimit(res, session.userId)) return;
      const body = await readJsonBody<{
        name?: string;
        accountNumber?: string;
        ifsc?: string;
        bankName?: string;
      }>(req);

      const beneficiary = await store.createBeneficiary(session.userId, {
        name: body.name ?? '',
        accountNumber: body.accountNumber ?? '',
        ifsc: body.ifsc ?? '',
        bankName: body.bankName ?? 'External Bank',
      });
      sendJson(res, 201, { beneficiary });
      return;
    }

    sendJson(res, 405, { error: 'Method not allowed' });
  } catch (err) {
    if (err instanceof DomainError) {
      sendJson(res, err.status, { error: err.message });
      return;
    }
    sendJson(res, 400, { error: err instanceof Error ? err.message : 'Bad request' });
  }
}
