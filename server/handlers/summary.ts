import type { IncomingMessage, ServerResponse } from 'node:http';
import { checkLoanEligibility } from '../../src/domain/eligibility.js';
import { getDues } from '../../src/domain/dues.js';
import { getRecommendations } from '../../src/domain/recommend.js';
import { getUserSummary } from '../../src/domain/summary.js';
import { requireSession, sendJson } from '../lib/http.js';
import { getCatalogProducts, getStore } from '../lib/store.js';

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (req.method !== 'GET') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }
  const session = requireSession(req, res, 'customer');
  if (!session) return;

  const store = getStore();
  const user = await store.getUser(session.userId);
  if (!user) {
    sendJson(res, 404, { error: 'User not found' });
    return;
  }

  const products = getCatalogProducts();
  const applications = await store.getApplications(user.id);
  const url = new URL(req.url ?? '/', 'http://localhost');
  const todayOverride = url.searchParams.get('today');

  const summary = getUserSummary(user, products, applications);
  const dues = getDues(user, products, todayOverride);
  const recommendations = getRecommendations(user, products);
  const eligibility: Record<string, ReturnType<typeof checkLoanEligibility>> = {};
  for (const p of products) {
    if (p.category === 'loans') {
      eligibility[p.id] = checkLoanEligibility(user, p);
    }
  }

  sendJson(res, 200, {
    user,
    summary,
    dues,
    recommendations,
    eligibility,
    applications,
  });
}
