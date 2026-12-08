import { z } from 'zod';
import { computeAnalytics } from '../shared/domain/analyticsEngine.js';
import { withApiAuth } from '../server/apiHelper.js';
import { sendJson } from '../server/http.js';
import { getRepository } from '../server/repository.js';

const ResetDemoBodySchema = z.object({
  action: z.literal('reset-demo'),
});

export default withApiAuth(
  {
    methods: ['GET', 'POST'],
    rateLimit: { scope: 'workspace', maxRequests: 90, windowMs: 60_000 },
  },
  async ({ req, res, caller }) => {
    const repo = getRepository(caller);

    if (req.method === 'POST') {
      ResetDemoBodySchema.parse(req.body);
      if (caller.mode !== 'demo' || !repo.resetDemo) {
        sendJson(res, 403, { error: 'Demo reset is only allowed in Demo Mode' });
        return;
      }
      const resetWs = await repo.resetDemo();
      const analytics = computeAnalytics(resetWs.campaigns, resetWs.redemptions, { isDemo: true });
      sendJson(res, 200, { ...resetWs, analytics });
      return;
    }

    const ws = await repo.getWorkspace();
    const analytics = computeAnalytics(ws.campaigns, ws.redemptions, { isDemo: ws.isDemo });
    sendJson(res, 200, { ...ws, analytics });
  },
);
