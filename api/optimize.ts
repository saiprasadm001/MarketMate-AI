import { OptimizeCampaignRequestSchema } from '../shared/schemas/api.js';
import { withApiAuth } from '../server/apiHelper.js';
import { generateOptimizationWithAI } from '../server/geminiService.js';
import { sendJson } from '../server/http.js';
import { DomainError, getRepository } from '../server/repository.js';

export default withApiAuth(
  {
    methods: ['POST'],
    rateLimit: { scope: 'ai', maxRequests: 20, windowMs: 60_000 },
  },
  async ({ req, res, caller }) => {
    const input = OptimizeCampaignRequestSchema.parse(req.body);
    const repo = getRepository(caller);
    const ws = await repo.getWorkspace();

    if (!ws.profile) {
      throw new DomainError(400, 'Business profile not found');
    }
    const campaign = ws.campaigns.find((c) => c.id === input.campaignId);
    if (!campaign) {
      throw new DomainError(404, 'Campaign not found');
    }
    const product = ws.products.find((p) => p.id === campaign.productId);
    if (!product) {
      throw new DomainError(404, 'Product linked to campaign was not found');
    }

    const scopeId = caller.mode === 'authenticated' ? caller.uid : `demo:${caller.demoSessionId}`;
    const optimization = await generateOptimizationWithAI(
      scopeId,
      ws.profile,
      campaign,
      ws.redemptions,
      product,
    );

    sendJson(res, 200, { optimization });
  },
);
