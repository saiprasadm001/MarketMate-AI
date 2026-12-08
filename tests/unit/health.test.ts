import { describe, expect, it } from 'vitest';
import handler from '../../api/health';
import type { ApiRequest, ApiResponse } from '../../server/http';

function createMockResponse() {
  const headers: Record<string, string> = {};
  let body: unknown;
  const res: ApiResponse = {
    statusCode: 200,
    setHeader(name: string, value: string) {
      headers[name.toLowerCase()] = value;
    },
    status(code: number) {
      res.statusCode = code;
      return res;
    },
    json(payload: unknown) {
      body = payload;
    },
    end() {},
  };
  return { res, getBody: () => body, headers };
}

describe('GET /api/health', () => {
  it('returns service capability flags without leaking secrets', () => {
    const req: ApiRequest = { method: 'GET', headers: {} };
    const { res, getBody, headers } = createMockResponse();

    handler(req, res);

    expect(res.statusCode).toBe(200);
    expect(headers['x-content-type-options']).toBe('nosniff');
    const payload = getBody() as Record<string, unknown>;
    expect(payload.ok).toBe(true);
    expect(payload.service).toBe('marketmate-ai');
    expect(payload.capabilities).toEqual({
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      firebaseConfigured: false,
      demoModeAvailable: true,
    });
  });

  it('rejects non-GET methods with 405', () => {
    const req: ApiRequest = { method: 'POST', headers: {} };
    const { res, getBody } = createMockResponse();

    handler(req, res);

    expect(res.statusCode).toBe(405);
    expect(getBody()).toEqual({ error: 'Method not allowed' });
  });
});
