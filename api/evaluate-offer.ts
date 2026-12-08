import { evaluateOffer } from '../shared/domain/profitEngine.js';
import { EvaluateOfferRequestSchema } from '../shared/schemas/api.js';
import { withApiAuth } from '../server/apiHelper.js';
import { sendJson } from '../server/http.js';
import { getRepository } from '../server/repository.js';

export default withApiAuth(
  {
    methods: ['POST'],
    rateLimit: { scope: 'evaluate', maxRequests: 120, windowMs: 60_000 },
  },
  async ({ req, res, caller }) => {
    const input = EvaluateOfferRequestSchema.parse(req.body);
    const repo = getRepository(caller);
    const ws = await repo.getWorkspace();

    const currency = ws.profile?.currency ?? 'INR';
    const evaluation = evaluateOffer({
      sellingPrice: input.sellingPrice,
      unitCost: input.unitCost,
      offer: input.offer,
      promoSpend: input.promoSpend,
      marginFloorPct: input.marginFloorPct,
      currency,
    });

    sendJson(res, 200, { evaluation });
  },
);
