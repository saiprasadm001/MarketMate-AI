import { GenerateSuggestionsRequestSchema } from '../shared/schemas/api.js';
import { withApiAuth } from '../server/apiHelper.js';
import { generateSuggestionsWithAI } from '../server/geminiService.js';
import { sendJson } from '../server/http.js';
import { DomainError, getRepository } from '../server/repository.js';

export default withApiAuth(
  {
    methods: ['POST'],
    rateLimit: { scope: 'ai', maxRequests: 20, windowMs: 60_000 },
  },
  async ({ req, res, caller }) => {
    const input = GenerateSuggestionsRequestSchema.parse(req.body);
    const repo = getRepository(caller);
    const [profile, product, redemptions] = await Promise.all([
      repo.getProfile(),
      repo.getProduct(input.productId),
      repo.getRedemptions(),
    ]);

    if (!profile) {
      throw new DomainError(400, 'Complete your shop profile before generating suggestions');
    }
    if (!product) {
      throw new DomainError(404, 'Product not found in your shop');
    }

    const scopeId = caller.mode === 'authenticated' ? caller.uid : `demo:${caller.demoSessionId}`;
    const result = await generateSuggestionsWithAI(scopeId, profile, product, redemptions);
    await repo.saveSegments(result.segments);

    sendJson(res, 200, result);
  },
);
