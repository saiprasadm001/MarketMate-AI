import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { computeAnalytics } from '@shared/domain/analyticsEngine';
import type {
  AnalyticsSummary,
  AudienceSegment,
  BusinessProfile,
  BusinessProfileInput,
  Campaign,
  CampaignSuggestion,
  CouponRedemption,
  ProductItem,
  ProductItemInput,
} from '@shared/schemas/domain';
import {
  createCampaignApi,
  createProductApi,
  deleteProductApi,
  fetchHealth,
  fetchWorkspace,
  generateContentApi,
  generateSuggestionsApi,
  optimizeCampaignApi,
  recordRedemptionApi,
  resetDemoWorkspace,
  saveShopProfile,
  updateCampaignStatusApi,
  updateProductApi,
  type ApiCallerMode,
  type HealthCapabilities,
} from '@/services/apiClient';
import {
  isFirebaseClientConfigured,
  mapAuthErrorMessage,
  registerAccount,
  signInAccount,
  signOutAccount,
  subscribeFirebaseAuth,
} from '@/services/firebaseClient';
import {
  WorkspaceContext,
  type CampaignDraftSelection,
  type WorkspaceContextValue,
  type WorkspaceMode,
} from './workspaceStore';

const ACTIVE_MODE_KEY = 'marketmate_active_mode';

function readStoredMode(): WorkspaceMode {
  try {
    const val = window.sessionStorage.getItem(ACTIVE_MODE_KEY);
    if (val === 'demo' || val === 'authenticated') return val;
    return 'unselected';
  } catch {
    return 'unselected';
  }
}

function writeStoredMode(mode: WorkspaceMode): void {
  try {
    if (mode === 'unselected') {
      window.sessionStorage.removeItem(ACTIVE_MODE_KEY);
    } else {
      window.sessionStorage.setItem(ACTIVE_MODE_KEY, mode);
    }
  } catch {
    // ignore storage errors
  }
}

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<WorkspaceMode>(() => readStoredMode());
  const [loading, setLoading] = useState<boolean>(() => readStoredMode() !== 'unselected');
  const [error, setError] = useState<string>('');
  const [capabilities, setCapabilities] = useState<HealthCapabilities>({
    geminiConfigured: false,
    firebaseConfigured: false,
    demoModeAvailable: true,
  });
  const [authEmail, setAuthEmail] = useState<string | null>(null);
  const [profile, setProfile] = useState<BusinessProfile | null>(null);
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [segments, setSegments] = useState<AudienceSegment[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [redemptions, setRedemptions] = useState<CouponRedemption[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [campaignDraft, setCampaignDraft] = useState<CampaignDraftSelection | null>(null);
  const [lastSuggestions, setLastSuggestions] = useState<{
    items: CampaignSuggestion[];
    aiSource: 'live' | 'fallback';
  } | null>(null);

  const applyWorkspace = useCallback(
    (
      nextMode: ApiCallerMode,
      ws: {
        isDemo: boolean;
        profile: BusinessProfile | null;
        products: ProductItem[];
        segments: AudienceSegment[];
        campaigns: Campaign[];
        redemptions: CouponRedemption[];
        analytics: AnalyticsSummary;
      },
    ) => {
      setMode(nextMode);
      writeStoredMode(nextMode);
      setProfile(ws.profile);
      setProducts(ws.products);
      setSegments(ws.segments);
      setCampaigns(ws.campaigns);
      setRedemptions(ws.redemptions);
      setAnalytics(ws.analytics);
    },
    [],
  );

  const loadForMode = useCallback(
    async (callerMode: ApiCallerMode) => {
      setLoading(true);
      setError('');
      try {
        const ws = await fetchWorkspace(callerMode);
        applyWorkspace(callerMode, ws);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to load workspace.');
      } finally {
        setLoading(false);
      }
    },
    [applyWorkspace],
  );

  useEffect(() => {
    void fetchHealth().then(setCapabilities).catch(() => {});
  }, []);

  // Restore session on reload
  useEffect(() => {
    const initial = readStoredMode();
    if (initial === 'demo') {
      void loadForMode('demo');
    }

    if (isFirebaseClientConfigured()) {
      return subscribeFirebaseAuth((user) => {
        setAuthEmail(user?.email ?? null);
        if (user && readStoredMode() !== 'demo') {
          void loadForMode('authenticated');
        } else if (!user && readStoredMode() === 'authenticated') {
          setMode('unselected');
          writeStoredMode('unselected');
          setLoading(false);
        }
      });
    }
    if (initial === 'authenticated') {
      setMode('unselected');
      writeStoredMode('unselected');
      setLoading(false);
    }
    return undefined;
  }, [loadForMode]);

  const requireApiMode = (): ApiCallerMode => {
    if (mode === 'authenticated') return 'authenticated';
    if (mode === 'demo') return 'demo';
    throw new Error('Select Demo Shop or sign in first.');
  };

  const enterDemoMode = async () => {
    setCampaignDraft(null);
    setLastSuggestions(null);
    await loadForMode('demo');
  };

  const resetDemo = async () => {
    setLoading(true);
    setError('');
    try {
      const ws = await resetDemoWorkspace();
      setCampaignDraft(null);
      setLastSuggestions(null);
      applyWorkspace('demo', ws);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reset demo data.');
    } finally {
      setLoading(false);
    }
  };

  const signInAndLoad = async (email: string, password: string, isRegister: boolean) => {
    setLoading(true);
    setError('');
    try {
      const user = isRegister
        ? await registerAccount(email, password)
        : await signInAccount(email, password);
      setAuthEmail(user.email ?? null);
      setCampaignDraft(null);
      setLastSuggestions(null);
      await loadForMode('authenticated');
    } catch (err) {
      setError(
        err instanceof Error && !err.message.includes('auth/')
          ? err.message
          : mapAuthErrorMessage(err),
      );
      setLoading(false);
    }
  };

  const signOutOrSwitchMode = async () => {
    setError('');
    if (mode === 'authenticated') {
      await signOutAccount();
    }
    setAuthEmail(null);
    setMode('unselected');
    writeStoredMode('unselected');
    setProfile(null);
    setProducts([]);
    setSegments([]);
    setCampaigns([]);
    setRedemptions([]);
    setAnalytics(null);
    setCampaignDraft(null);
    setLastSuggestions(null);
  };

  const reloadWorkspace = async () => {
    if (mode === 'unselected') return;
    await loadForMode(mode);
  };

  const saveProfile = async (input: BusinessProfileInput): Promise<BusinessProfile> => {
    const apiMode = requireApiMode();
    const res = await saveShopProfile(apiMode, input);
    setProfile(res.profile);
    return res.profile;
  };

  const addProduct = async (input: ProductItemInput): Promise<ProductItem> => {
    const apiMode = requireApiMode();
    const res = await createProductApi(apiMode, input);
    setProducts((prev) => [...prev, res.product]);
    return res.product;
  };

  const updateProduct = async (
    id: string,
    input: Partial<ProductItemInput>,
  ): Promise<ProductItem> => {
    const apiMode = requireApiMode();
    const res = await updateProductApi(apiMode, id, input);
    setProducts((prev) => prev.map((p) => (p.id === id ? res.product : p)));
    return res.product;
  };

  const deleteProduct = async (id: string): Promise<void> => {
    const apiMode = requireApiMode();
    await deleteProductApi(apiMode, id);
    setProducts((prev) => prev.filter((p) => p.id !== id));
  };

  const generateSuggestions: WorkspaceContextValue['generateSuggestions'] = async (productId) => {
    const apiMode = requireApiMode();
    const res = await generateSuggestionsApi(apiMode, productId);
    setSegments(res.segments);
    setLastSuggestions({ items: res.suggestions, aiSource: res.aiSource });
    return res;
  };

  const generateContent: WorkspaceContextValue['generateContent'] = async (payload) => {
    const apiMode = requireApiMode();
    return generateContentApi(apiMode, payload);
  };

  const createCampaign: WorkspaceContextValue['createCampaign'] = async (payload) => {
    const apiMode = requireApiMode();
    const res = await createCampaignApi(apiMode, payload);
    setCampaigns((prev) => {
      const next = [res.campaign, ...prev];
      setAnalytics(computeAnalytics(next, redemptions, { isDemo: apiMode === 'demo' }));
      return next;
    });
    return res.campaign;
  };

  const updateCampaignStatus: WorkspaceContextValue['updateCampaignStatus'] = async (
    campaignId,
    status,
  ) => {
    const apiMode = requireApiMode();
    const res = await updateCampaignStatusApi(apiMode, campaignId, status);
    setCampaigns((prev) => {
      const next = prev.map((c) => (c.id === campaignId ? res.campaign : c));
      setAnalytics(computeAnalytics(next, redemptions, { isDemo: apiMode === 'demo' }));
      return next;
    });
    return res.campaign;
  };

  const recordRedemption: WorkspaceContextValue['recordRedemption'] = async (input) => {
    const apiMode = requireApiMode();
    const res = await recordRedemptionApi(apiMode, input);
    setRedemptions((prev) => [res.redemption, ...prev]);
    setAnalytics(res.analytics);
    return res.redemption;
  };

  const optimizeCampaign: WorkspaceContextValue['optimizeCampaign'] = async (campaignId) => {
    const apiMode = requireApiMode();
    const res = await optimizeCampaignApi(apiMode, campaignId);
    return res.optimization;
  };

  const value: WorkspaceContextValue = {
    mode,
    loading,
    error,
    capabilities,
    authEmail,
    profile,
    products,
    segments,
    campaigns,
    redemptions,
    analytics,
    campaignDraft,
    lastSuggestions,
    clearError: () => setError(''),
    enterDemoMode,
    resetDemo,
    signInAndLoad,
    signOutOrSwitchMode,
    reloadWorkspace,
    saveProfile,
    addProduct,
    updateProduct,
    deleteProduct,
    generateSuggestions,
    generateContent,
    setCampaignDraft,
    createCampaign,
    updateCampaignStatus,
    recordRedemption,
    optimizeCampaign,
  };

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}
