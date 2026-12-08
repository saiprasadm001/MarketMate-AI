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
    const ws = await repo.getWorkspace();

    if (!ws.profile) {
      throw new DomainError(400, 'Complete your shop profile before generating content');
    }
    const product = ws.products.find((p) => p.id === input.productId);
    if (!product) {
      throw new DomainError(404, 'Product not found in your shop');
    }

    const scopeId = caller.mode === 'authenticated' ? caller.uid : `demo:${caller.demoSessionId}`;
    const result = await generateContentWithAI(scopeId, ws.profile, product, input);

    sendJson(res, 200, result);
  },
);
