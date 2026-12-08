import { evaluateOffer } from '../shared/domain/profitEngine';
import { EvaluateOfferRequestSchema } from '../shared/schemas/api';
import { withApiAuth } from '../server/apiHelper';
import { sendJson } from '../server/http';
import { getRepository } from '../server/repository';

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
