import { z } from 'zod';
import { REDEMPTION_CHANNELS } from '../domain/constants.js';

export const SCHEMA_VERSION = 1 as const;

export const SafeIdSchema = z
  .string()
  .trim()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z0-9_-]+$/, 'Identifier may contain only letters, numbers, - and _');

export const CurrencyCodeSchema = z.enum(['INR', 'USD', 'EUR', 'GBP']);
export type CurrencyCode = z.infer<typeof CurrencyCodeSchema>;

export const ChannelTypeSchema = z.enum([
  'WhatsApp',
  'Instagram',
  'Storefront',
  'Walk-In',
  'Other',
]);
export type ChannelType = z.infer<typeof ChannelTypeSchema>;

export const RedemptionChannelSchema = z.enum(REDEMPTION_CHANNELS);
export type RedemptionChannel = z.infer<typeof RedemptionChannelSchema>;

export const BusinessToneSchema = z.enum([
  'friendly',
  'warm_local',
  'premium',
  'playful',
  'direct',
]);
export type BusinessTone = z.infer<typeof BusinessToneSchema>;

export const BusinessProfileSchema = z.object({
  id: z.string().trim().min(1).max(64),
  ownerUid: z.string().trim().min(1).max(128),
  name: z.string().trim().min(2).max(80),
  category: z.string().trim().min(2).max(60),
  description: z.string().trim().min(5).max(400),
  area: z.string().trim().min(2).max(100),
  currency: CurrencyCodeSchema.default('INR'),
  preferredLanguage: z.string().trim().min(2).max(40).default('English'),
  tone: BusinessToneSchema.default('friendly'),
  slowHoursNote: z.string().trim().max(120).optional().default(''),
  marginFloorPct: z.number().finite().min(5).max(80).default(20),
  schemaVersion: z.literal(SCHEMA_VERSION).default(SCHEMA_VERSION),
  updatedAt: z.string().datetime(),
});
export type BusinessProfile = z.infer<typeof BusinessProfileSchema>;

export const BusinessProfileInputSchema = BusinessProfileSchema.omit({
  id: true,
  ownerUid: true,
  schemaVersion: true,
  updatedAt: true,
});
export type BusinessProfileInput = z.infer<typeof BusinessProfileInputSchema>;

export const ProductItemSchema = z.object({
  id: z.string().trim().min(1).max(64),
  ownerUid: z.string().trim().min(1).max(128),
  businessId: z.string().trim().min(1).max(64),
  name: z.string().trim().min(2).max(80),
  category: z.string().trim().min(2).max(50),
  sellingPrice: z.number().finite().positive().max(1_000_000),
  unitCost: z.number().finite().min(0).max(1_000_000),
  description: z.string().trim().max(240).optional().default(''),
  active: z.boolean().default(true),
  schemaVersion: z.literal(SCHEMA_VERSION).default(SCHEMA_VERSION),
  updatedAt: z.string().datetime(),
});
export type ProductItem = z.infer<typeof ProductItemSchema>;

export const ProductItemInputSchema = ProductItemSchema.omit({
  id: true,
  ownerUid: true,
  businessId: true,
  schemaVersion: true,
  updatedAt: true,
});
export type ProductItemInput = z.infer<typeof ProductItemInputSchema>;

export const OfferTypeSchema = z.enum(['percentage', 'flat', 'bundle']);
export type OfferType = z.infer<typeof OfferTypeSchema>;

export const BundleItemSchema = z.object({
  productId: z.string().trim().max(64).optional(),
  name: z.string().trim().min(1).max(80),
  quantity: z.number().int().min(1).max(50),
  unitSellingPrice: z.number().finite().min(0).max(1_000_000),
  unitCost: z.number().finite().min(0).max(1_000_000),
  isCostEstimated: z.boolean().default(false),
});
export type BundleItem = z.infer<typeof BundleItemSchema>;

export const OfferSpecSchema = z
  .object({
    type: OfferTypeSchema,
    percentageOff: z.number().finite().min(0).max(95).optional(),
    maxDiscountCap: z.number().finite().positive().max(1_000_000).optional(),
    flatAmountOff: z.number().finite().min(0).max(1_000_000).optional(),
    bundlePrice: z.number().finite().positive().max(1_000_000).optional(),
    bundleItems: z.array(BundleItemSchema).max(10).optional(),
    minBasketValue: z.number().finite().min(0).max(1_000_000).default(0),
    qualifyingBasketValue: z.number().finite().positive().max(1_000_000).optional(),
  })
  .superRefine((val, ctx) => {
    if (val.type === 'percentage' && val.percentageOff === undefined) {
      ctx.addIssue({
        code: 'custom',
        message: 'Percentage discount requires percentageOff',
        path: ['percentageOff'],
      });
    }
    if (val.type === 'flat' && val.flatAmountOff === undefined) {
      ctx.addIssue({
        code: 'custom',
        message: 'Flat discount requires flatAmountOff',
        path: ['flatAmountOff'],
      });
    }
    if (val.type === 'bundle' && val.bundlePrice === undefined) {
      ctx.addIssue({
        code: 'custom',
        message: 'Bundle offer requires bundlePrice',
        path: ['bundlePrice'],
      });
    }
  });
export type OfferSpec = z.infer<typeof OfferSpecSchema>;

export const SafetyStatusSchema = z.enum(['Healthy', 'Tight margin', 'Loss-making']);
export type SafetyStatus = z.infer<typeof SafetyStatusSchema>;

export const SaferAlternativeSchema = z.object({
  label: z.string(),
  reason: z.string(),
  offer: OfferSpecSchema,
  projectedMarginPct: z.number().nullable(),
  projectedContribution: z.number(),
});
export type SaferAlternative = z.infer<typeof SaferAlternativeSchema>;

export const ProfitEvaluationSchema = z.object({
  offerType: OfferTypeSchema,
  originalAmount: z.number(),
  qualifyingAmount: z.number(),
  minBasketValue: z.number(),
  minBasketMet: z.boolean(),
  discountAmount: z.number(),
  netCollected: z.number(),
  estimatedCost: z.number(),
  isCostEstimate: z.boolean(),
  costAssumptionNote: z.string(),
  estimatedContribution: z.number(),
  postDiscountMarginPct: z.number().nullable(),
  marginFloorPct: z.number(),
  safetyStatus: SafetyStatusSchema,
  promoSpend: z.number(),
  breakEvenOrders: z.number().int().nullable(),
  breakEvenPossible: z.boolean(),
  breakEvenLabel: z.string(),
  explanation: z.string(),
  saferAlternatives: z.array(SaferAlternativeSchema),
});
export type ProfitEvaluation = z.infer<typeof ProfitEvaluationSchema>;

export const EvidenceLabelSchema = z.enum(['Suggested audience', 'Observed pattern']);
export type EvidenceLabel = z.infer<typeof EvidenceLabelSchema>;

export const AudienceSegmentSchema = z.object({
  id: z.string().trim().min(1).max(64),
  name: z.string().trim().min(2).max(80),
  fitReason: z.string().trim().min(5).max(240),
  motivation: z.string().trim().min(5).max(200),
  suggestedProductId: z.string().trim().min(1).max(64),
  suggestedProductName: z.string().trim().min(1).max(80),
  preferredChannel: ChannelTypeSchema,
  messageAngle: z.string().trim().min(5).max(220),
  evidenceLabel: EvidenceLabelSchema,
  observedRedemptionsCount: z.number().int().min(0).optional(),
});
export type AudienceSegment = z.infer<typeof AudienceSegmentSchema>;

export const CampaignSuggestionSchema = z.object({
  id: z.string().trim().min(1).max(64),
  title: z.string().trim().min(3).max(90),
  objective: z.string().trim().min(3).max(160),
  productId: z.string().trim().min(1).max(64),
  productName: z.string().trim().min(1).max(80),
  targetSegmentName: z.string().trim().min(2).max(80),
  whySegmentCares: z.string().trim().min(5).max(220),
  channel: ChannelTypeSchema,
  timingNote: z.string().trim().min(3).max(140),
  timingBasis: z.enum(['shop_hours', 'general_advice']),
  recommendedOffer: OfferSpecSchema,
  offerSummary: z.string().trim().min(3).max(140),
  isNonDiscount: z.boolean(),
  callToAction: z.string().trim().min(3).max(120),
  whyThisIdea: z.string().trim().min(5).max(240),
  evaluation: ProfitEvaluationSchema,
});
export type CampaignSuggestion = z.infer<typeof CampaignSuggestionSchema>;

export const CampaignContentSchema = z.object({
  whatsapp: z.string().trim().min(5).max(900),
  instagram: z.string().trim().min(5).max(1200),
  storefront: z.string().trim().min(5).max(500),
  posterHeadline: z.string().trim().min(3).max(80),
  posterSubline: z.string().trim().min(3).max(140),
  lastDayReminder: z.string().trim().min(5).max(400),
  shortVideoIdea: z.string().trim().max(400).optional(),
});
export type CampaignContent = z.infer<typeof CampaignContentSchema>;

export const CampaignStatusSchema = z.enum(['draft', 'active', 'completed']);
export type CampaignStatus = z.infer<typeof CampaignStatusSchema>;

export const CampaignSchema = z.object({
  id: z.string().trim().min(1).max(64),
  ownerUid: z.string().trim().min(1).max(128),
  businessId: z.string().trim().min(1).max(64),
  version: z.number().int().min(1).max(100),
  parentCampaignId: z.string().trim().max(64).optional(),
  name: z.string().trim().min(3).max(90),
  goal: z.string().trim().min(3).max(160),
  productId: z.string().trim().min(1).max(64),
  productName: z.string().trim().min(1).max(80),
  targetSegmentName: z.string().trim().min(2).max(80),
  channel: ChannelTypeSchema,
  timingNote: z.string().trim().max(140).default('All operating hours'),
  offer: OfferSpecSchema,
  evaluation: ProfitEvaluationSchema,
  couponCode: z
    .string()
    .trim()
    .min(3)
    .max(24)
    .regex(/^[A-Z0-9_-]+$/, 'Coupon code must contain uppercase letters, numbers, - or _'),
  promoSpend: z.number().finite().min(0).max(1_000_000).default(0),
  validityDays: z.number().int().min(1).max(365).default(14),
  status: CampaignStatusSchema.default('active'),
  content: CampaignContentSchema,
  overrideReason: z.string().trim().max(240).optional(),
  schemaVersion: z.literal(SCHEMA_VERSION).default(SCHEMA_VERSION),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type Campaign = z.infer<typeof CampaignSchema>;

export const CostEstimationBasisSchema = z.enum([
  'single_product_unit',
  'target_product_cost_ratio',
  'bundle_unit_cost',
]);
export type CostEstimationBasis = z.infer<typeof CostEstimationBasisSchema>;

export const CouponRedemptionSchema = z.object({
  id: z.string().trim().min(1).max(64),
  ownerUid: z.string().trim().min(1).max(128),
  businessId: z.string().trim().min(1).max(64),
  campaignId: z.string().trim().min(1).max(64),
  couponCode: z.string().trim().min(3).max(24),
  orderAmount: z.number().finite().positive().max(1_000_000),
  discountApplied: z.number().finite().min(0).max(1_000_000),
  netCollected: z.number().finite().min(0).max(1_000_000),
  estimatedProductCost: z.number().finite().min(0).max(1_000_000),
  estimatedContribution: z.number().finite(),
  costEstimationBasis: CostEstimationBasisSchema,
  channel: RedemptionChannelSchema,
  note: z.string().trim().max(160).optional().default(''),
  schemaVersion: z.literal(SCHEMA_VERSION).default(SCHEMA_VERSION),
  recordedAt: z.string().datetime(),
});
export type CouponRedemption = z.infer<typeof CouponRedemptionSchema>;

export const CampaignBreakdownSchema = z.object({
  campaignId: z.string(),
  campaignName: z.string(),
  couponCode: z.string(),
  version: z.number().int(),
  status: CampaignStatusSchema,
  redemptionsCount: z.number().int().min(0),
  grossRevenue: z.number(),
  totalDiscounts: z.number(),
  netRevenueAfterDiscounts: z.number(),
  estimatedProductCost: z.number(),
  estimatedContributionBeforeSpend: z.number(),
  promoSpend: z.number(),
  estimatedContributionAfterSpend: z.number(),
  averageOrderValue: z.number().nullable(),
  roiPct: z.number().nullable(),
  roiStatus: z.enum(['computed', 'no_spend', 'insufficient_data']),
});
export type CampaignBreakdown = z.infer<typeof CampaignBreakdownSchema>;

export const ChannelBreakdownSchema = z.object({
  channel: RedemptionChannelSchema,
  redemptionsCount: z.number().int().min(0),
  grossRevenue: z.number(),
  estimatedContributionBeforeSpend: z.number(),
  shareOfRedemptionsPct: z.number(),
});
export type ChannelBreakdown = z.infer<typeof ChannelBreakdownSchema>;

export const AnalyticsSummarySchema = z.object({
  dataMode: z.enum(['demo', 'recorded']),
  campaignsCounts: z.object({
    total: z.number().int(),
    active: z.number().int(),
    completed: z.number().int(),
    draft: z.number().int(),
  }),
  redemptionsCount: z.number().int(),
  grossRevenue: z.number(),
  totalDiscounts: z.number(),
  netRevenueAfterDiscounts: z.number(),
  estimatedProductCost: z.number(),
  estimatedContributionBeforeSpend: z.number(),
  totalPromoSpend: z.number(),
  estimatedContributionAfterSpend: z.number(),
  averageOrderValue: z.number().nullable(),
  roiPct: z.number().nullable(),
  roiStatus: z.enum(['computed', 'no_spend', 'insufficient_data']),
  roiFormulaNote: z.string(),
  provenanceNotes: z.object({
    recordedMetrics: z.string(),
    estimatedMetrics: z.string(),
  }),
  campaignBreakdown: z.array(CampaignBreakdownSchema),
  channelBreakdown: z.array(ChannelBreakdownSchema),
});
export type AnalyticsSummary = z.infer<typeof AnalyticsSummarySchema>;

export const OptimizationConfidenceSchema = z.enum(['none', 'early_signal', 'directional']);
export type OptimizationConfidence = z.infer<typeof OptimizationConfidenceSchema>;

export const CampaignOptimizationSchema = z.object({
  campaignId: z.string(),
  basedOnRedemptions: z.number().int().min(0),
  confidence: OptimizationConfidenceSchema,
  evidenceSummary: z.string(),
  limitationsNote: z.string(),
  whatWorked: z.array(z.string()).min(1).max(4),
  whatIsWeakOrRisky: z.array(z.string()).min(1).max(4),
  recommendedChanges: z.array(z.string()).min(1).max(3),
  proposedV2Title: z.string().trim().min(3).max(90),
  proposedV2Channel: ChannelTypeSchema,
  proposedV2Offer: OfferSpecSchema,
  proposedV2Evaluation: ProfitEvaluationSchema,
  aiSource: z.enum(['live', 'fallback']),
});
export type CampaignOptimization = z.infer<typeof CampaignOptimizationSchema>;
