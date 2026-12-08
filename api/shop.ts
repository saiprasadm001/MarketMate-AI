import { SaveBusinessProfileRequestSchema } from '../shared/schemas/api';
import { withApiAuth } from '../server/apiHelper';
import { sendJson } from '../server/http';
import { getRepository } from '../server/repository';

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
