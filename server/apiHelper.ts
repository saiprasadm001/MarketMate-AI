import { ZodError } from 'zod';
import { resolveCallerContext, type CallerContext } from './auth.js';
import { isOriginAllowed, sendJson, type ApiRequest, type ApiResponse } from './http.js';
import { DomainError } from './repository.js';
import { enforceRateLimit, getClientIp } from './rateLimit.js';

export interface ApiContext {
  req: ApiRequest;
  res: ApiResponse;
  caller: Extract<CallerContext, { ok: true }>;
}

export interface WithApiOptions {
  methods: string[];
  rateLimit?: {
    scope: string;
    maxRequests: number;
    windowMs: number;
  };
}

export function withApiAuth(
  options: WithApiOptions,
  fn: (ctx: ApiContext) => Promise<void> | void,
) {
  return async (req: ApiRequest, res: ApiResponse): Promise<void> => {
    const method = (req.method ?? 'GET').toUpperCase();
    if (!options.methods.includes(method)) {
      sendJson(res, 405, { error: 'Method not allowed' });
      return;
    }

    if (!isOriginAllowed(req)) {
      sendJson(res, 403, { error: 'Origin not allowed' });
      return;
    }

    if (req.body !== undefined) {
      try {
        const serializedBytes = Buffer.byteLength(JSON.stringify(req.body), 'utf8');
        if (serializedBytes > 65_536) {
          sendJson(res, 413, { error: 'Request payload exceeds 64KB limit' });
          return;
        }
      } catch {
        sendJson(res, 400, { error: 'Invalid request body' });
        return;
      }
    }

    const caller = await resolveCallerContext(req);
    if (!caller.ok) {
      sendJson(res, caller.status, { error: caller.error });
      return;
    }

    if (options.rateLimit) {
      // Enforce tenant-scoped limit for signed-in merchants, and BOTH trusted IP + session
      // limits in Demo Mode so rotating X-Demo-Session-Id cannot bypass quotas.
      const actorKeys =
        caller.mode === 'authenticated'
          ? [`auth:${caller.uid}`]
          : [`ip:${getClientIp(req)}`, `demo:${caller.demoSessionId}`];
      const allowed = enforceRateLimit(
        req,
        res,
        options.rateLimit.scope,
        options.rateLimit.maxRequests,
        options.rateLimit.windowMs,
        actorKeys,
      );
      if (!allowed) return;
    }

    try {
      await fn({ req, res, caller });
    } catch (err) {
      if (err instanceof DomainError) {
        sendJson(res, err.statusCode, { error: err.message });
        return;
      }
      if (err instanceof ZodError) {
        const firstIssue = err.issues[0];
        sendJson(res, 400, {
          error: firstIssue
            ? `Invalid input (${firstIssue.path.join('.') || 'body'}): ${firstIssue.message}`
            : 'Invalid request payload',
        });
        return;
      }
      // Safe generic error without stack trace or secret leakage
      sendJson(res, 500, { error: 'Something went wrong processing your request.' });
    }
  };
}
