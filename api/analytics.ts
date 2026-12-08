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
    const ws = await repo.getWorkspace();
    const analytics = computeAnalytics(ws.campaigns, ws.redemptions, { isDemo: ws.isDemo });
    sendJson(res, 200, { analytics });
  },
);
