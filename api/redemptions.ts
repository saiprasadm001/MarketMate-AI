import { computeAnalytics } from '../shared/domain/analyticsEngine';
import { RecordRedemptionRequestSchema } from '../shared/schemas/api';
import { withApiAuth } from '../server/apiHelper';
import { sendJson } from '../server/http';
import { getRepository } from '../server/repository';

export default withApiAuth(
  {
    methods: ['POST'],
    rateLimit: { scope: 'write', maxRequests: 100, windowMs: 60_000 },
  },
  async ({ req, res, caller }) => {
    const input = RecordRedemptionRequestSchema.parse(req.body);
    const repo = getRepository(caller);
    const redemption = await repo.recordRedemption(input);
    const ws = await repo.getWorkspace();
    const analytics = computeAnalytics(ws.campaigns, ws.redemptions, { isDemo: ws.isDemo });

    sendJson(res, 201, { redemption, analytics });
  },
);
