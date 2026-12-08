import { createContext, useContext } from 'react';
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
  RedemptionChannel,
} from '@shared/schemas/domain';
import type { HealthCapabilities } from '@/services/apiClient';

export type WorkspaceMode = 'unselected' | 'demo' | 'authenticated';

export interface CampaignDraftSelection {
  name: string;
  goal: string;
  productId: string;
  targetSegmentName: string;
  channel: ChannelType;
  timingNote: string;
  offer: OfferSpec;
  promoSpend: number;
  parentCampaignId?: string;
  couponCode?: string;
}

export interface WorkspaceContextValue {
  mode: WorkspaceMode;
  loading: boolean;
  error: string;
  capabilities: HealthCapabilities;
  authEmail: string | null;
  profile: BusinessProfile | null;
  products: ProductItem[];
  segments: AudienceSegment[];
  campaigns: Campaign[];
  redemptions: CouponRedemption[];
  analytics: AnalyticsSummary | null;
  campaignDraft: CampaignDraftSelection | null;
  lastSuggestions: { items: CampaignSuggestion[]; aiSource: 'live' | 'fallback' } | null;
  clearError: () => void;
  enterDemoMode: () => Promise<void>;
  resetDemo: () => Promise<void>;
  signInAndLoad: (email: string, password: string, isRegister: boolean) => Promise<void>;
  signOutOrSwitchMode: () => Promise<void>;
  reloadWorkspace: () => Promise<void>;
  saveProfile: (input: BusinessProfileInput) => Promise<BusinessProfile>;
  addProduct: (input: ProductItemInput) => Promise<ProductItem>;
  updateProduct: (id: string, input: Partial<ProductItemInput>) => Promise<ProductItem>;
  deleteProduct: (id: string) => Promise<void>;
  generateSuggestions: (productId: string) => Promise<{
    segments: AudienceSegment[];
    suggestions: CampaignSuggestion[];
    aiSource: 'live' | 'fallback';
  }>;
  generateContent: (payload: {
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
  }) => Promise<{ content: CampaignContent; aiSource: 'live' | 'fallback' }>;
  setCampaignDraft: (draft: CampaignDraftSelection | null) => void;
  createCampaign: (payload: {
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
  }) => Promise<Campaign>;
  updateCampaignStatus: (campaignId: string, status: CampaignStatus) => Promise<Campaign>;
  recordRedemption: (input: {
    campaignId: string;
    orderAmount: number;
    channel: RedemptionChannel;
    note?: string;
  }) => Promise<CouponRedemption>;
  optimizeCampaign: (campaignId: string) => Promise<CampaignOptimization>;
}

export const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error('useWorkspace must be used inside WorkspaceProvider');
  }
  return ctx;
}
