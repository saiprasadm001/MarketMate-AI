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
    const [profile, campaign] = await Promise.all([
      repo.getProfile(),
      repo.getCampaign(input.campaignId),
    ]);

    if (!profile) {
      throw new DomainError(400, 'Business profile not found');
    }
    if (!campaign) {
      throw new DomainError(404, 'Campaign not found');
    }
    const [product, campaignRedemptions] = await Promise.all([
      repo.getProduct(campaign.productId),
      repo.getRedemptionsByCampaign(campaign.id),
    ]);
    if (!product) {
      throw new DomainError(404, 'Product linked to campaign was not found');
    }

    const scopeId = caller.mode === 'authenticated' ? caller.uid : `demo:${caller.demoSessionId}`;
    const optimization = await generateOptimizationWithAI(
      scopeId,
      profile,
      campaign,
      campaignRedemptions,
      product,
    );

    sendJson(res, 200, { optimization });
  },
);
