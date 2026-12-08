import { GenerateContentRequestSchema } from '../shared/schemas/api.js';
import { withApiAuth } from '../server/apiHelper.js';
import { generateContentWithAI } from '../server/geminiService.js';
import { sendJson } from '../server/http.js';
import { DomainError, getRepository } from '../server/repository.js';

export default withApiAuth(
  {
    methods: ['POST'],
    rateLimit: { scope: 'ai', maxRequests: 25, windowMs: 60_000 },
  },
  async ({ req, res, caller }) => {
    const input = GenerateContentRequestSchema.parse(req.body);
    const repo = getRepository(caller);
    const [profile, product] = await Promise.all([
      repo.getProfile(),
      repo.getProduct(input.productId),
    ]);

    if (!profile) {
      throw new DomainError(400, 'Complete your shop profile before generating content');
    }
    if (!product) {
      throw new DomainError(404, 'Product not found in your shop');
    }

    const scopeId = caller.mode === 'authenticated' ? caller.uid : `demo:${caller.demoSessionId}`;
    const result = await generateContentWithAI(scopeId, profile, product, input);

    sendJson(res, 200, result);
  },
);
