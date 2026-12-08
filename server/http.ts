import type { IncomingMessage, ServerResponse } from 'node:http';

export interface ApiRequest {
  method?: string;
  url?: string;
  headers: Record<string, string | string[] | undefined>;
  query?: Record<string, string | string[] | undefined>;
  body?: unknown;
  socket?: { remoteAddress?: string };
}

export interface ApiResponse {
  statusCode: number;
  setHeader(name: string, value: string): void;
  status(code: number): ApiResponse;
  json(payload: unknown): void;
  end(chunk?: string): void;
}

export type ApiHandler = (req: ApiRequest, res: ApiResponse) => Promise<void> | void;

export function applySecurityHeaders(res: ApiResponse): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
  res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
  res.setHeader('Cache-Control', 'no-store');
}

export function isOriginAllowed(req: ApiRequest): boolean {
  const method = (req.method ?? 'GET').toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return true;
  }
  const originHeader = req.headers.origin;
  const origin = Array.isArray(originHeader) ? originHeader[0] : originHeader;
  if (!origin) {
    // Non-browser / server-to-server request without Origin header
    return true;
  }

  let originUrl: URL;
  try {
    originUrl = new URL(origin);
  } catch {
    return false;
  }

  const allowedRaw = process.env.ALLOWED_ORIGINS?.trim();
  if (allowedRaw) {
    const allowed = allowedRaw.split(',').map((s) => s.trim()).filter(Boolean);
    return allowed.includes(origin);
  }

  // Allow same-origin requests matching Host header in hosted deployments
  const hostHeader = req.headers.host;
  const host = Array.isArray(hostHeader) ? hostHeader[0] : hostHeader;
  if (host && originUrl.host.toLowerCase() === host.toLowerCase()) {
    return true;
  }

  // Allow localhost origins in local development
  return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin);
}

export function sendJson(res: ApiResponse, statusCode: number, payload: unknown): void {
  applySecurityHeaders(res);
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (typeof res.status === 'function' && typeof res.json === 'function') {
    res.status(statusCode).json(payload);
    return;
  }
  res.statusCode = statusCode;
  res.end(JSON.stringify(payload));
}

export function adaptNodeResponse(rawRes: ServerResponse): ApiResponse {
  const adapted: ApiResponse = {
    get statusCode() {
      return rawRes.statusCode;
    },
    set statusCode(code: number) {
      rawRes.statusCode = code;
    },
    setHeader(name: string, value: string) {
      rawRes.setHeader(name, value);
    },
    status(code: number) {
      rawRes.statusCode = code;
      return adapted;
    },
    json(payload: unknown) {
      if (!rawRes.headersSent) {
        rawRes.setHeader('Content-Type', 'application/json; charset=utf-8');
      }
      rawRes.end(JSON.stringify(payload));
    },
    end(chunk?: string) {
      rawRes.end(chunk);
    },
  };
  return adapted;
}

export async function readJsonBody(req: IncomingMessage, maxBytes = 65_536): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;

    req.on('data', (chunk: Buffer) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (chunks.length === 0) {
        resolve(undefined);
        return;
      }
      const raw = Buffer.concat(chunks).toString('utf8');
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('INVALID_JSON'));
      }
    });

    req.on('error', (err) => reject(err));
  });
}
