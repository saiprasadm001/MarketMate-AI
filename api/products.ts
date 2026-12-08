import { SafeIdSchema } from '../shared/schemas/domain.js';
import { CreateProductRequestSchema, UpdateProductRequestSchema } from '../shared/schemas/api.js';
import { withApiAuth } from '../server/apiHelper.js';
import { sendJson } from '../server/http.js';
import { getRepository } from '../server/repository.js';

const IdQuerySchema = SafeIdSchema;

export default withApiAuth(
  {
    methods: ['POST', 'PATCH', 'DELETE'],
    rateLimit: { scope: 'write', maxRequests: 60, windowMs: 60_000 },
  },
  async ({ req, res, caller }) => {
    const repo = getRepository(caller);
    const method = (req.method ?? 'POST').toUpperCase();

    if (method === 'POST') {
      const input = CreateProductRequestSchema.parse(req.body);
      const product = await repo.createProduct(input);
      sendJson(res, 201, { product });
      return;
    }

    const rawId = Array.isArray(req.query?.id) ? req.query?.id[0] : req.query?.id;
    const productId = IdQuerySchema.parse(rawId);

    if (method === 'PATCH') {
      const input = UpdateProductRequestSchema.parse(req.body);
      const product = await repo.updateProduct(productId, input);
      sendJson(res, 200, { product });
      return;
    }

    await repo.deleteProduct(productId);
    sendJson(res, 200, { deleted: true, id: productId });
  },
);
