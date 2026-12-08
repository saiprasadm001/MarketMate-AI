import { SaveBusinessProfileRequestSchema } from '../shared/schemas/api.js';
import { withApiAuth } from '../server/apiHelper.js';
import { sendJson } from '../server/http.js';
import { getRepository } from '../server/repository.js';

export default withApiAuth(
  {
    methods: ['PUT'],
    rateLimit: { scope: 'write', maxRequests: 60, windowMs: 60_000 },
  },
  async ({ req, res, caller }) => {
    const input = SaveBusinessProfileRequestSchema.parse(req.body);
    const repo = getRepository(caller);
    const profile = await repo.saveProfile(input);
    sendJson(res, 200, { profile });
  },
);
