import type {
  AnalyticsSummary,
  AudienceSegment,
  BusinessProfile,
  BusinessProfileInput,
  Campaign,
  CampaignContent,
  CampaignOptimization,
  CampaignStatus,
  CampaignSuggestion,
  ChannelType,
  CouponRedemption,
  OfferSpec,
  ProductItem,
  ProductItemInput,
  ProfitEvaluation,
  RedemptionChannel,
} from '@shared/schemas/domain';
import { getCurrentIdToken } from './firebaseClient';

export type ApiCallerMode = 'demo' | 'authenticated';

export interface HealthCapabilities {
  geminiConfigured: boolean;
  firebaseConfigured: boolean;
  demoModeAvailable: boolean;
}

export interface WorkspaceResponse {
  isDemo: boolean;
  profile: BusinessProfile | null;
  products: ProductItem[];
  segments: AudienceSegment[];
  campaigns: Campaign[];
  redemptions: CouponRedemption[];
  analytics: AnalyticsSummary;
}

const DEMO_SESSION_KEY = 'marketmate_demo_session_id';

export function getOrCreateDemoSessionId(): string {
  try {
    const existing = window.sessionStorage.getItem(DEMO_SESSION_KEY);
    if (existing && /^[a-zA-Z0-9_-]{6,48}$/.test(existing)) {
      return existing;
    }
    const generated = `demo_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
    window.sessionStorage.setItem(DEMO_SESSION_KEY, generated);
    return generated;
  } catch {
    return 'demo_browser';
  }
}

async function requestJson<T>(
  path: string,
  mode: ApiCallerMode,
  init: RequestInit = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body !== undefined) {
    headers.set('Content-Type', 'application/json');
  }

  if (mode === 'demo') {
    headers.set('X-MarketMate-Mode', 'demo');
    headers.set('X-Demo-Session-Id', getOrCreateDemoSessionId());
  } else {
    const token = await getCurrentIdToken();
    if (!token) {
      throw new Error('Please sign in to access your shop.');
    }
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(path, {
    ...init,
    headers,
  });

  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export async function fetchHealth(): Promise<HealthCapabilities> {
  const res = await fetch('/api/health');
  if (!res.ok) {
    return {
      geminiConfigured: false,
      firebaseConfigured: false,
      demoModeAvailable: true,
    };
  }
  const data = (await res.json()) as { capabilities?: HealthCapabilities };
  return (
    data.capabilities ?? {
      geminiConfigured: false,
      firebaseConfigured: false,
      demoModeAvailable: true,
    }
  );
}

export function fetchWorkspace(mode: ApiCallerMode): Promise<WorkspaceResponse> {
  return requestJson<WorkspaceResponse>('/api/workspace', mode, { method: 'GET' });
}

export function resetDemoWorkspace(): Promise<WorkspaceResponse> {
  return requestJson<WorkspaceResponse>('/api/workspace', 'demo', {
    method: 'POST',
    body: JSON.stringify({ action: 'reset-demo' }),
  });
}

export function saveShopProfile(
  mode: ApiCallerMode,
  input: BusinessProfileInput,
): Promise<{ profile: BusinessProfile }> {
  return requestJson<{ profile: BusinessProfile }>('/api/shop', mode, {
    method: 'PUT',
    body: JSON.stringify(input),
  });
}

export function createProductApi(
  mode: ApiCallerMode,
  input: ProductItemInput,
): Promise<{ product: ProductItem }> {
  return requestJson<{ product: ProductItem }>('/api/products', mode, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function updateProductApi(
  mode: ApiCallerMode,
  productId: string,
  input: Partial<ProductItemInput>,
): Promise<{ product: ProductItem }> {
  return requestJson<{ product: ProductItem }>(
    `/api/products?id=${encodeURIComponent(productId)}`,
    mode,
    {
      method: 'PATCH',
      body: JSON.stringify(input),
    },
  );
}

export function deleteProductApi(
  mode: ApiCallerMode,
  productId: string,
): Promise<{ deleted: boolean; id: string }> {
  return requestJson<{ deleted: boolean; id: string }>(
    `/api/products?id=${encodeURIComponent(productId)}`,
    mode,
    { method: 'DELETE' },
  );
}

export function evaluateOfferApi(
  mode: ApiCallerMode,
  payload: {
    productId?: string;
    sellingPrice: number;
    unitCost: number;
    offer: OfferSpec;
    promoSpend: number;
    marginFloorPct: number;
  },
): Promise<{ evaluation: ProfitEvaluation }> {
  return requestJson<{ evaluation: ProfitEvaluation }>('/api/evaluate-offer', mode, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function generateSuggestionsApi(
  mode: ApiCallerMode,
  productId: string,
): Promise<{
  segments: AudienceSegment[];
  suggestions: CampaignSuggestion[];
  aiSource: 'live' | 'fallback';
}> {
  return requestJson('/api/suggestions', mode, {
    method: 'POST',
    body: JSON.stringify({ productId }),
  });
}

export function generateContentApi(
  mode: ApiCallerMode,
  payload: {
    productId: string;
    campaignName: string;
    goal: string;
    targetSegmentName: string;
    channel: ChannelType;
    couponCode: string;
    offer: OfferSpec;
    validityDays: number;
    refineAction: 'generate' | 'shorten' | 'friendly' | 'premium' | 'urgent';
    platformOnly: 'all' | 'whatsapp' | 'instagram' | 'storefront';
  },
): Promise<{ content: CampaignContent; aiSource: 'live' | 'fallback' }> {
  return requestJson('/api/content', mode, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function createCampaignApi(
  mode: ApiCallerMode,
  payload: {
    name: string;
    goal: string;
    productId: string;
    targetSegmentName: string;
    channel: ChannelType;
    timingNote: string;
    offer: OfferSpec;
    couponCode: string;
    promoSpend: number;
    validityDays: number;
    parentCampaignId?: string;
    overrideReason?: string;
    content: CampaignContent;
  },
): Promise<{ campaign: Campaign }> {
  return requestJson('/api/campaigns', mode, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateCampaignStatusApi(
  mode: ApiCallerMode,
  campaignId: string,
  status: CampaignStatus,
): Promise<{ campaign: Campaign }> {
  return requestJson(`/api/campaigns?id=${encodeURIComponent(campaignId)}`, mode, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export function recordRedemptionApi(
  mode: ApiCallerMode,
  payload: {
    campaignId: string;
    orderAmount: number;
    channel: RedemptionChannel;
    note?: string;
  },
): Promise<{ redemption: CouponRedemption; analytics: AnalyticsSummary }> {
  return requestJson('/api/redemptions', mode, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function optimizeCampaignApi(
  mode: ApiCallerMode,
  campaignId: string,
): Promise<{ optimization: CampaignOptimization }> {
  return requestJson('/api/optimize', mode, {
    method: 'POST',
    body: JSON.stringify({ campaignId }),
  });
}
