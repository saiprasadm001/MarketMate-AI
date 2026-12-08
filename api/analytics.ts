import { computeAnalytics } from '../shared/domain/analyticsEngine.js';
import { withApiAuth } from '../server/apiHelper.js';
import { sendJson } from '../server/http.js';
import { getRepository } from '../server/repository.js';

export default withApiAuth(
  {
    methods: ['GET'],
    rateLimit: { scope: 'read', maxRequests: 120, windowMs: 60_000 },
  },
  async ({ res, caller }) => {
    const repo = getRepository(caller);
    const [campaigns, redemptions] = await Promise.all([
      repo.getCampaigns(),
      repo.getRedemptions(),
    ]);
    const analytics = computeAnalytics(campaigns, redemptions, { isDemo: repo.isDemo });
    sendJson(res, 200, { analytics });
  },
);
