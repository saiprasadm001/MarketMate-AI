import { isFirebaseAdminConfigured } from '../server/auth.js';
import { sendJson, type ApiRequest, type ApiResponse } from '../server/http.js';

export interface HealthStatus {
  ok: boolean;
  service: 'marketmate-ai';
  timestamp: string;
  capabilities: {
    geminiConfigured: boolean;
    firebaseConfigured: boolean;
    demoModeAvailable: boolean;
  };
}

export function getHealthStatus(): HealthStatus {
  return {
    ok: true,
    service: 'marketmate-ai',
    timestamp: new Date().toISOString(),
    capabilities: {
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      firebaseConfigured: isFirebaseAdminConfigured(),
      demoModeAvailable: true,
    },
  };
}

export default function handler(req: ApiRequest, res: ApiResponse): void {
  if (req.method !== 'GET') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  sendJson(res, 200, getHealthStatus());
}
