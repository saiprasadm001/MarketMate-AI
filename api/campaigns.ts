import { z } from 'zod';
import { CreateCampaignRequestSchema } from '../shared/schemas/api.js';
import { CampaignStatusSchema, SafeIdSchema } from '../shared/schemas/domain.js';
import { withApiAuth } from '../server/apiHelper.js';
import { sendJson } from '../server/http.js';
import { getRepository } from '../server/repository.js';

const IdQuerySchema = SafeIdSchema;
const UpdateStatusBodySchema = z.object({
  status: CampaignStatusSchema,
});

export default withApiAuth(
  {
    methods: ['POST', 'PATCH'],
    rateLimit: { scope: 'write', maxRequests: 60, windowMs: 60_000 },
  },
  async ({ req, res, caller }) => {
    const repo = getRepository(caller);
    const method = (req.method ?? 'POST').toUpperCase();

    if (method === 'POST') {
      const input = CreateCampaignRequestSchema.parse(req.body);
      const campaign = await repo.createCampaign(input);
      sendJson(res, 201, { campaign });
      return;
    }

    const rawId = Array.isArray(req.query?.id) ? req.query?.id[0] : req.query?.id;
    const campaignId = IdQuerySchema.parse(rawId);
    const { status } = UpdateStatusBodySchema.parse(req.body);
    const campaign = await repo.updateCampaignStatus(campaignId, status);
    sendJson(res, 200, { campaign });
  },
);
