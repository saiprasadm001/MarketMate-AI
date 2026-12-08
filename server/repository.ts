import crypto from 'node:crypto';
import { createDemoWorkspaceSeed, DEMO_OWNER_UID } from '../shared/data/demoSeed.js';
import { evaluateOffer, evaluateRedemption } from '../shared/domain/profitEngine.js';
import {
  BusinessProfileSchema,
  CampaignSchema,
  CouponRedemptionSchema,
  ProductItemSchema,
  SCHEMA_VERSION,
  type AudienceSegment,
  type BusinessProfile,
  type BusinessProfileInput,
  type Campaign,
  type CampaignStatus,
  type ChannelType,
  type CouponRedemption,
  type OfferSpec,
  type ProductItem,
  type ProductItemInput,
  type RedemptionChannel,
} from '../shared/schemas/domain.js';
import { getServerFirestore, type CallerContext } from './auth.js';

export interface StoredWorkspace {
  isDemo: boolean;
  profile: BusinessProfile | null;
  products: ProductItem[];
  segments: AudienceSegment[];
  campaigns: Campaign[];
  redemptions: CouponRedemption[];
}

export interface CreateCampaignRecordInput {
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
  content: Campaign['content'];
}

export interface RecordRedemptionRecordInput {
  campaignId: string;
  orderAmount: number;
  channel: RedemptionChannel;
  note?: string;
}

export class DomainError extends Error {
  statusCode: number;
  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}

export interface WorkspaceRepository {
  readonly isDemo: boolean;
  getWorkspace(): Promise<StoredWorkspace>;
  getProfile(): Promise<BusinessProfile | null>;
  getProduct(productId: string): Promise<ProductItem | null>;
  getCampaign(campaignId: string): Promise<Campaign | null>;
  getCampaigns(): Promise<Campaign[]>;
  getRedemptions(): Promise<CouponRedemption[]>;
  getRedemptionsByCampaign(campaignId: string): Promise<CouponRedemption[]>;
  resetDemo?(): Promise<StoredWorkspace>;
  saveProfile(input: BusinessProfileInput): Promise<BusinessProfile>;
  createProduct(input: ProductItemInput): Promise<ProductItem>;
  updateProduct(productId: string, input: Partial<ProductItemInput>): Promise<ProductItem>;
  deleteProduct(productId: string): Promise<void>;
  saveSegments(segments: AudienceSegment[]): Promise<void>;
  createCampaign(input: CreateCampaignRecordInput): Promise<Campaign>;
  updateCampaignStatus(campaignId: string, status: CampaignStatus): Promise<Campaign>;
  recordRedemption(input: RecordRedemptionRecordInput): Promise<CouponRedemption>;
}

// --- Isolated Demo Session Store (separate from real user `workspaces/{uid}` docs) ---
// Uses an isolated server-only Firestore collection (`demoSessions/{sessionId}`) when Firebase Admin
// is configured so separate serverless API routes share Demo state across requests and page reloads;
// falls back to the in-memory Map in local/test or unconfigured deployments.
const demoSessions = new Map<string, StoredWorkspace>();
const MAX_DEMO_SESSIONS = 200;
const DEMO_SESSION_TTL_MS = 24 * 60 * 60 * 1000;

function buildSeededDemoWorkspace(): StoredWorkspace {
  const seed = createDemoWorkspaceSeed();
  return {
    isDemo: true,
    profile: seed.profile,
    products: [...seed.products],
    segments: [...seed.segments],
    campaigns: [...seed.campaigns],
    redemptions: [...seed.redemptions],
  };
}

function getOrSeedInMemoryDemoSession(sessionId: string): StoredWorkspace {
  const existing = demoSessions.get(sessionId);
  if (existing) return existing;

  if (demoSessions.size >= MAX_DEMO_SESSIONS) {
    const oldestKey = demoSessions.keys().next().value;
    if (oldestKey) demoSessions.delete(oldestKey);
  }

  const initial = buildSeededDemoWorkspace();
  demoSessions.set(sessionId, initial);
  return initial;
}

async function loadDemoSession(sessionId: string): Promise<StoredWorkspace> {
  const db = getServerFirestore();
  if (!db) {
    return getOrSeedInMemoryDemoSession(sessionId);
  }

  const docRef = db.collection('demoSessions').doc(sessionId);
  const snap = await docRef.get();
  const data = snap.data() as { expiresAtMs?: number; workspace?: StoredWorkspace } | undefined;
  if (snap.exists && data?.workspace && (!data.expiresAtMs || data.expiresAtMs > Date.now())) {
    return data.workspace;
  }

  const initial = buildSeededDemoWorkspace();
  await docRef.set(
    stripUndefinedDeep({
      workspace: initial,
      expiresAtMs: Date.now() + DEMO_SESSION_TTL_MS,
      updatedAt: new Date().toISOString(),
    }),
  );
  return initial;
}

async function saveDemoSession(sessionId: string, store: StoredWorkspace): Promise<void> {
  const db = getServerFirestore();
  if (!db) {
    return;
  }

  await db.collection('demoSessions').doc(sessionId).set(
    stripUndefinedDeep({
      workspace: store,
      expiresAtMs: Date.now() + DEMO_SESSION_TTL_MS,
      updatedAt: new Date().toISOString(),
    }),
  );
}

class DemoRepository implements WorkspaceRepository {
  readonly isDemo = true;
  private readonly sessionId: string;

  constructor(sessionId: string) {
    this.sessionId = sessionId;
  }

  async getWorkspace(): Promise<StoredWorkspace> {
    const store = await loadDemoSession(this.sessionId);
    return structuredClone(store);
  }

  async getProfile(): Promise<BusinessProfile | null> {
    const store = await loadDemoSession(this.sessionId);
    return store.profile ? structuredClone(store.profile) : null;
  }

  async getProduct(productId: string): Promise<ProductItem | null> {
    const store = await loadDemoSession(this.sessionId);
    const prod = store.products.find((p) => p.id === productId);
    return prod ? structuredClone(prod) : null;
  }

  async getCampaign(campaignId: string): Promise<Campaign | null> {
    const store = await loadDemoSession(this.sessionId);
    const camp = store.campaigns.find((c) => c.id === campaignId);
    return camp ? structuredClone(camp) : null;
  }

  async getCampaigns(): Promise<Campaign[]> {
    const store = await loadDemoSession(this.sessionId);
    return structuredClone(store.campaigns);
  }

  async getRedemptions(): Promise<CouponRedemption[]> {
    const store = await loadDemoSession(this.sessionId);
    return structuredClone(store.redemptions);
  }

  async getRedemptionsByCampaign(campaignId: string): Promise<CouponRedemption[]> {
    const store = await loadDemoSession(this.sessionId);
    return structuredClone(store.redemptions.filter((r) => r.campaignId === campaignId));
  }

  async resetDemo(): Promise<StoredWorkspace> {
    demoSessions.delete(this.sessionId);
    const initial = buildSeededDemoWorkspace();
    const db = getServerFirestore();
    if (!db) {
      demoSessions.set(this.sessionId, initial);
      return structuredClone(initial);
    }
    await saveDemoSession(this.sessionId, initial);
    return structuredClone(initial);
  }

  async saveProfile(input: BusinessProfileInput): Promise<BusinessProfile> {
    const store = await loadDemoSession(this.sessionId);
    const now = new Date().toISOString();
    const profile: BusinessProfile = {
      id: store.profile?.id ?? 'demo-shop',
      ownerUid: DEMO_OWNER_UID,
      ...input,
      schemaVersion: SCHEMA_VERSION,
      updatedAt: now,
    };
    store.profile = BusinessProfileSchema.parse(profile);
    await saveDemoSession(this.sessionId, store);
    return structuredClone(store.profile);
  }

  async createProduct(input: ProductItemInput): Promise<ProductItem> {
    const store = await loadDemoSession(this.sessionId);
    if (!store.profile) {
      throw new DomainError(400, 'Create a business profile before adding products');
    }
    const product: ProductItem = ProductItemSchema.parse({
      id: `prod-${crypto.randomUUID().slice(0, 8)}`,
      ownerUid: DEMO_OWNER_UID,
      businessId: store.profile.id,
      ...input,
      schemaVersion: SCHEMA_VERSION,
      updatedAt: new Date().toISOString(),
    });
    store.products.push(product);
    await saveDemoSession(this.sessionId, store);
    return structuredClone(product);
  }

  async updateProduct(productId: string, input: Partial<ProductItemInput>): Promise<ProductItem> {
    const store = await loadDemoSession(this.sessionId);
    const idx = store.products.findIndex((p) => p.id === productId);
    if (idx === -1) {
      throw new DomainError(404, 'Product not found');
    }
    const updated = ProductItemSchema.parse({
      ...store.products[idx],
      ...input,
      ownerUid: DEMO_OWNER_UID,
      updatedAt: new Date().toISOString(),
    });
    store.products[idx] = updated;
    await saveDemoSession(this.sessionId, store);
    return structuredClone(updated);
  }

  async deleteProduct(productId: string): Promise<void> {
    const store = await loadDemoSession(this.sessionId);
    const exists = store.products.some((p) => p.id === productId);
    if (!exists) {
      throw new DomainError(404, 'Product not found');
    }
    if (store.campaigns.some((c) => c.productId === productId)) {
      throw new DomainError(
        409,
        'Cannot delete a product linked to existing campaigns or sales history. Archive it instead.',
      );
    }
    store.products = store.products.filter((p) => p.id !== productId);
    await saveDemoSession(this.sessionId, store);
  }

  async saveSegments(segments: AudienceSegment[]): Promise<void> {
    const store = await loadDemoSession(this.sessionId);
    store.segments = structuredClone(segments);
    await saveDemoSession(this.sessionId, store);
  }

  async createCampaign(input: CreateCampaignRecordInput): Promise<Campaign> {
    const store = await loadDemoSession(this.sessionId);
    if (!store.profile) {
      throw new DomainError(400, 'Create a business profile before creating a campaign');
    }
    const product = store.products.find((p) => p.id === input.productId);
    if (!product) {
      throw new DomainError(404, 'Selected product not found in your shop');
    }

    const campaign = buildValidatedCampaign(DEMO_OWNER_UID, store.profile, product, store.campaigns, input);
    store.campaigns.unshift(campaign);
    await saveDemoSession(this.sessionId, store);
    return structuredClone(campaign);
  }

  async updateCampaignStatus(campaignId: string, status: CampaignStatus): Promise<Campaign> {
    const store = await loadDemoSession(this.sessionId);
    const idx = store.campaigns.findIndex((c) => c.id === campaignId);
    if (idx === -1) {
      throw new DomainError(404, 'Campaign not found');
    }
    store.campaigns[idx] = {
      ...store.campaigns[idx],
      status,
      updatedAt: new Date().toISOString(),
    };
    await saveDemoSession(this.sessionId, store);
    return structuredClone(store.campaigns[idx]);
  }

  async recordRedemption(input: RecordRedemptionRecordInput): Promise<CouponRedemption> {
    const store = await loadDemoSession(this.sessionId);
    if (!store.profile) {
      throw new DomainError(400, 'Business profile not found');
    }
    const campaign = store.campaigns.find((c) => c.id === input.campaignId);
    if (!campaign) {
      throw new DomainError(404, 'Campaign not found');
    }
    const product = store.products.find((p) => p.id === campaign.productId);
    if (!product) {
      throw new DomainError(404, 'Product linked to this campaign was not found');
    }

    const redemption = buildValidatedRedemption(DEMO_OWNER_UID, store.profile.id, campaign, product, input);
    store.redemptions.unshift(redemption);
    await saveDemoSession(this.sessionId, store);
    return structuredClone(redemption);
  }
}

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as T;
  }
  if (value !== null && typeof value === 'object') {
    const cleaned: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (entry !== undefined) {
        cleaned[key] = stripUndefinedDeep(entry);
      }
    }
    return cleaned as T;
  }
  return value;
}

// --- Firestore Repository (strict ownerUid isolation for authenticated users) ---
class FirestoreRepository implements WorkspaceRepository {
  readonly isDemo = false;
  private readonly uid: string;

  constructor(uid: string) {
    this.uid = uid;
  }

  private get db() {
    const db = getServerFirestore();
    if (!db) {
      throw new DomainError(503, 'Cloud persistence is not configured on this server');
    }
    return db;
  }

  private workspaceRef() {
    return this.db.collection('workspaces').doc(this.uid);
  }

  async getProfile(): Promise<BusinessProfile | null> {
    const wsSnap = await this.workspaceRef().get();
    const wsData = wsSnap.data();
    if (!wsData?.profile) return null;
    const parsed = BusinessProfileSchema.safeParse(wsData.profile);
    return parsed.success && parsed.data.ownerUid === this.uid ? parsed.data : null;
  }

  async getProduct(productId: string): Promise<ProductItem | null> {
    const snap = await this.workspaceRef().collection('products').doc(productId).get();
    if (!snap.exists) return null;
    const parsed = ProductItemSchema.safeParse(snap.data());
    return parsed.success && parsed.data.ownerUid === this.uid ? parsed.data : null;
  }

  async getCampaign(campaignId: string): Promise<Campaign | null> {
    const snap = await this.workspaceRef().collection('campaigns').doc(campaignId).get();
    if (!snap.exists) return null;
    const parsed = CampaignSchema.safeParse(snap.data());
    return parsed.success && parsed.data.ownerUid === this.uid ? parsed.data : null;
  }

  async getCampaigns(): Promise<Campaign[]> {
    const campSnap = await this.workspaceRef()
      .collection('campaigns')
      .where('ownerUid', '==', this.uid)
      .get();
    return campSnap.docs
      .map((d) => CampaignSchema.safeParse(d.data()))
      .filter((r) => r.success && r.data.ownerUid === this.uid)
      .map((r) => (r as { success: true; data: Campaign }).data)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async getRedemptions(): Promise<CouponRedemption[]> {
    const redSnap = await this.workspaceRef()
      .collection('redemptions')
      .where('ownerUid', '==', this.uid)
      .get();
    return redSnap.docs
      .map((d) => CouponRedemptionSchema.safeParse(d.data()))
      .filter((r) => r.success && r.data.ownerUid === this.uid)
      .map((r) => (r as { success: true; data: CouponRedemption }).data)
      .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));
  }

  async getRedemptionsByCampaign(campaignId: string): Promise<CouponRedemption[]> {
    const redSnap = await this.workspaceRef()
      .collection('redemptions')
      .where('campaignId', '==', campaignId)
      .get();
    return redSnap.docs
      .map((d) => CouponRedemptionSchema.safeParse(d.data()))
      .filter((r) => r.success && r.data.ownerUid === this.uid)
      .map((r) => (r as { success: true; data: CouponRedemption }).data)
      .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));
  }

  async getWorkspace(): Promise<StoredWorkspace> {
    const wsRef = this.workspaceRef();
    const wsSnap = await wsRef.get();
    const wsData = wsSnap.data();

    let profile: BusinessProfile | null = null;
    if (wsData?.profile) {
      const parsed = BusinessProfileSchema.safeParse(wsData.profile);
      if (parsed.success && parsed.data.ownerUid === this.uid) {
        profile = parsed.data;
      }
    }

    const segments: AudienceSegment[] = Array.isArray(wsData?.segments) ? wsData.segments : [];

    const [prodSnap, campSnap, redSnap] = await Promise.all([
      wsRef.collection('products').where('ownerUid', '==', this.uid).get(),
      wsRef.collection('campaigns').where('ownerUid', '==', this.uid).get(),
      wsRef.collection('redemptions').where('ownerUid', '==', this.uid).get(),
    ]);

    const products = prodSnap.docs
      .map((d) => ProductItemSchema.safeParse(d.data()))
      .filter((r) => r.success && r.data.ownerUid === this.uid)
      .map((r) => (r as { success: true; data: ProductItem }).data);

    const campaigns = campSnap.docs
      .map((d) => CampaignSchema.safeParse(d.data()))
      .filter((r) => r.success && r.data.ownerUid === this.uid)
      .map((r) => (r as { success: true; data: Campaign }).data)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const redemptions = redSnap.docs
      .map((d) => CouponRedemptionSchema.safeParse(d.data()))
      .filter((r) => r.success && r.data.ownerUid === this.uid)
      .map((r) => (r as { success: true; data: CouponRedemption }).data)
      .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));

    return {
      isDemo: false,
      profile,
      products,
      segments,
      campaigns,
      redemptions,
    };
  }

  async saveProfile(input: BusinessProfileInput): Promise<BusinessProfile> {
    const wsRef = this.workspaceRef();
    const snap = await wsRef.get();
    const existingId =
      snap.exists && typeof snap.data()?.profile?.id === 'string'
        ? snap.data()?.profile?.id
        : `shop-${this.uid.slice(0, 12)}`;

    const profile = BusinessProfileSchema.parse({
      id: existingId,
      ownerUid: this.uid,
      ...input,
      schemaVersion: SCHEMA_VERSION,
      updatedAt: new Date().toISOString(),
    });

    await wsRef.set(
      stripUndefinedDeep({
        ownerUid: this.uid,
        profile,
        schemaVersion: SCHEMA_VERSION,
      }),
      { merge: true },
    );
    return profile;
  }

  async createProduct(input: ProductItemInput): Promise<ProductItem> {
    const profile = await this.getProfile();
    if (!profile) {
      throw new DomainError(400, 'Create your business profile before adding products');
    }
    const id = `prod-${crypto.randomUUID().slice(0, 8)}`;
    const product = ProductItemSchema.parse({
      id,
      ownerUid: this.uid,
      businessId: profile.id,
      ...input,
      schemaVersion: SCHEMA_VERSION,
      updatedAt: new Date().toISOString(),
    });

    await this.workspaceRef().collection('products').doc(id).set(stripUndefinedDeep(product));
    return product;
  }

  async updateProduct(productId: string, input: Partial<ProductItemInput>): Promise<ProductItem> {
    const docRef = this.workspaceRef().collection('products').doc(productId);
    const snap = await docRef.get();
    if (!snap.exists) {
      throw new DomainError(404, 'Product not found');
    }
    const existing = ProductItemSchema.parse(snap.data());
    if (existing.ownerUid !== this.uid) {
      throw new DomainError(403, 'Access denied');
    }

    const updated = ProductItemSchema.parse({
      ...existing,
      ...input,
      ownerUid: this.uid,
      updatedAt: new Date().toISOString(),
    });
    await docRef.set(stripUndefinedDeep(updated));
    return updated;
  }

  async deleteProduct(productId: string): Promise<void> {
    const docRef = this.workspaceRef().collection('products').doc(productId);
    const snap = await docRef.get();
    if (!snap.exists) {
      throw new DomainError(404, 'Product not found');
    }
    const existing = ProductItemSchema.parse(snap.data());
    if (existing.ownerUid !== this.uid) {
      throw new DomainError(403, 'Access denied');
    }
    const linkedCampaigns = await this.workspaceRef()
      .collection('campaigns')
      .where('productId', '==', productId)
      .get();
    const hasLinked = linkedCampaigns.docs.some((d) => d.data()?.ownerUid === this.uid);
    if (hasLinked) {
      throw new DomainError(
        409,
        'Cannot delete a product linked to existing campaigns or sales history. Archive it instead.',
      );
    }
    await docRef.delete();
  }

  async saveSegments(segments: AudienceSegment[]): Promise<void> {
    await this.workspaceRef().set(
      stripUndefinedDeep({
        ownerUid: this.uid,
        segments,
        schemaVersion: SCHEMA_VERSION,
      }),
      { merge: true },
    );
  }

  async createCampaign(input: CreateCampaignRecordInput): Promise<Campaign> {
    const normalizedCode = input.couponCode.trim().toUpperCase();
    const [profile, product, matchedCodeSnap, parentCampaign] = await Promise.all([
      this.getProfile(),
      this.getProduct(input.productId),
      this.workspaceRef().collection('campaigns').where('couponCode', '==', normalizedCode).get(),
      input.parentCampaignId ? this.getCampaign(input.parentCampaignId) : Promise.resolve(null),
    ]);

    if (!profile) {
      throw new DomainError(400, 'Create your business profile before creating a campaign');
    }
    if (!product || product.ownerUid !== this.uid) {
      throw new DomainError(404, 'Selected product not found in your shop');
    }

    const existingForValidation: Campaign[] = matchedCodeSnap.docs
      .map((d) => CampaignSchema.safeParse(d.data()))
      .filter((r) => r.success && r.data.ownerUid === this.uid)
      .map((r) => (r as { success: true; data: Campaign }).data);
    if (parentCampaign && !existingForValidation.some((c) => c.id === parentCampaign.id)) {
      existingForValidation.push(parentCampaign);
    }

    const campaign = buildValidatedCampaign(
      this.uid,
      profile,
      product,
      existingForValidation,
      input,
    );
    await this.workspaceRef().collection('campaigns').doc(campaign.id).set(stripUndefinedDeep(campaign));
    return campaign;
  }

  async updateCampaignStatus(campaignId: string, status: CampaignStatus): Promise<Campaign> {
    const docRef = this.workspaceRef().collection('campaigns').doc(campaignId);
    const snap = await docRef.get();
    if (!snap.exists) {
      throw new DomainError(404, 'Campaign not found');
    }
    const existing = CampaignSchema.parse(snap.data());
    if (existing.ownerUid !== this.uid) {
      throw new DomainError(403, 'Access denied');
    }
    const updated: Campaign = {
      ...existing,
      status,
      updatedAt: new Date().toISOString(),
    };
    await docRef.set(stripUndefinedDeep(updated));
    return updated;
  }

  async recordRedemption(input: RecordRedemptionRecordInput): Promise<CouponRedemption> {
    const [profile, campaign] = await Promise.all([
      this.getProfile(),
      this.getCampaign(input.campaignId),
    ]);
    if (!profile) {
      throw new DomainError(400, 'Business profile not found');
    }
    if (!campaign || campaign.ownerUid !== this.uid) {
      throw new DomainError(404, 'Campaign not found');
    }
    const product = await this.getProduct(campaign.productId);
    if (!product || product.ownerUid !== this.uid) {
      throw new DomainError(404, 'Product linked to this campaign was not found');
    }

    const redemption = buildValidatedRedemption(this.uid, profile.id, campaign, product, input);
    await this.workspaceRef().collection('redemptions').doc(redemption.id).set(stripUndefinedDeep(redemption));
    return redemption;
  }
}

function buildValidatedCampaign(
  ownerUid: string,
  profile: BusinessProfile,
  product: ProductItem,
  existingCampaigns: Campaign[],
  input: CreateCampaignRecordInput,
): Campaign {
  // Always recompute offer profitability server-side; never trust client calculations.
  const evaluation = evaluateOffer({
    sellingPrice: product.sellingPrice,
    unitCost: product.unitCost,
    offer: input.offer,
    promoSpend: input.promoSpend,
    marginFloorPct: profile.marginFloorPct,
    currency: profile.currency,
  });

  if (evaluation.safetyStatus === 'Loss-making' && (!input.overrideReason || input.overrideReason.trim().length < 5)) {
    throw new DomainError(
      400,
      'Loss-making offers require an explicit override reason (at least 5 characters) or a safer offer.',
    );
  }

  const normalizedCode = input.couponCode.trim().toUpperCase();
  const duplicateActive = existingCampaigns.some(
    (c) =>
      c.ownerUid === ownerUid &&
      c.status === 'active' &&
      c.couponCode.trim().toUpperCase() === normalizedCode,
  );
  if (duplicateActive) {
    throw new DomainError(
      409,
      `Coupon code "${normalizedCode}" is already active in your shop. Pause or complete that campaign, or use a unique code.`,
    );
  }

  let version = 1;
  if (input.parentCampaignId) {
    const parent = existingCampaigns.find((c) => c.id === input.parentCampaignId);
    if (!parent || parent.ownerUid !== ownerUid) {
      throw new DomainError(404, 'Parent campaign not found');
    }
    version = parent.version + 1;
  }

  const now = new Date().toISOString();
  return CampaignSchema.parse({
    id: `camp-${crypto.randomUUID().slice(0, 8)}`,
    ownerUid,
    businessId: profile.id,
    version,
    parentCampaignId: input.parentCampaignId,
    name: input.name,
    goal: input.goal,
    productId: product.id,
    productName: product.name,
    targetSegmentName: input.targetSegmentName,
    channel: input.channel,
    timingNote: input.timingNote,
    offer: input.offer,
    evaluation,
    couponCode: input.couponCode,
    promoSpend: input.promoSpend,
    validityDays: input.validityDays,
    status: 'active',
    content: input.content,
    overrideReason: evaluation.safetyStatus === 'Loss-making' ? input.overrideReason?.trim() : undefined,
    schemaVersion: SCHEMA_VERSION,
    createdAt: now,
    updatedAt: now,
  });
}

function buildValidatedRedemption(
  ownerUid: string,
  businessId: string,
  campaign: Campaign,
  product: ProductItem,
  input: RecordRedemptionRecordInput,
): CouponRedemption {
  const math = evaluateRedemption({
    orderAmount: input.orderAmount,
    offer: campaign.offer,
    product,
  });

  return CouponRedemptionSchema.parse({
    id: `red-${crypto.randomUUID().slice(0, 8)}`,
    ownerUid,
    businessId,
    campaignId: campaign.id,
    couponCode: campaign.couponCode,
    orderAmount: input.orderAmount,
    discountApplied: math.discountApplied,
    netCollected: math.netCollected,
    estimatedProductCost: math.estimatedProductCost,
    estimatedContribution: math.estimatedContribution,
    costEstimationBasis: math.costEstimationBasis,
    channel: input.channel,
    note: input.note?.trim() ?? '',
    schemaVersion: SCHEMA_VERSION,
    recordedAt: new Date().toISOString(),
  });
}

export function getRepository(ctx: Extract<CallerContext, { ok: true }>): WorkspaceRepository {
  if (ctx.mode === 'demo') {
    return new DemoRepository(ctx.demoSessionId);
  }
  return new FirestoreRepository(ctx.uid);
}

export function resetDemoSessionsForTest(): void {
  demoSessions.clear();
}
