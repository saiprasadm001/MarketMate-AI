import { computeAnalytics } from '../shared/domain/analyticsEngine.js';
import { RecordRedemptionRequestSchema } from '../shared/schemas/api.js';
import { withApiAuth } from '../server/apiHelper.js';
import { sendJson } from '../server/http.js';
import { getRepository } from '../server/repository.js';

export default withApiAuth(
  {
    methods: ['POST'],
    rateLimit: { scope: 'write', maxRequests: 100, windowMs: 60_000 },
  },
  async ({ req, res, caller }) => {
    const input = RecordRedemptionRequestSchema.parse(req.body);
    const repo = getRepository(caller);
    const redemption = await repo.recordRedemption(input);
    const [campaigns, redemptions] = await Promise.all([
      repo.getCampaigns(),
      repo.getRedemptions(),
    ]);
    const analytics = computeAnalytics(campaigns, redemptions, { isDemo: repo.isDemo });

    sendJson(res, 201, { redemption, analytics });
  },
);
