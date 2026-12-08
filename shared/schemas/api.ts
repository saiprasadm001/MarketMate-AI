import { z } from 'zod';
import {
  BusinessProfileInputSchema,
  ChannelTypeSchema,
  OfferSpecSchema,
  ProductItemInputSchema,
  RedemptionChannelSchema,
} from './domain.js';

export const CreateProductRequestSchema = ProductItemInputSchema;

export const UpdateProductRequestSchema = z
  .object({
    name: z.string().trim().min(2).max(80).optional(),
    category: z.string().trim().min(2).max(50).optional(),
    sellingPrice: z.number().finite().positive().max(1_000_000).optional(),
    unitCost: z.number().finite().min(0).max(1_000_000).optional(),
    description: z.string().trim().max(240).optional(),
    active: z.boolean().optional(),
  })
  .refine((data) => Object.values(data).some((v) => v !== undefined), {
    message: 'At least one field must be provided to update a product',
  });

export const SaveBusinessProfileRequestSchema = BusinessProfileInputSchema;

export const EvaluateOfferRequestSchema = z.object({
  productId: z.string().trim().min(1).max(64).optional(),
  sellingPrice: z.number().finite().positive().max(1_000_000),
  unitCost: z.number().finite().min(0).max(1_000_000),
  offer: OfferSpecSchema,
  promoSpend: z.number().finite().min(0).max(1_000_000).default(0),
  marginFloorPct: z.number().finite().min(5).max(80).default(20),
});

export const GenerateSuggestionsRequestSchema = z.object({
  productId: z.string().trim().min(1).max(64),
});

export const GenerateContentRequestSchema = z.object({
  productId: z.string().trim().min(1).max(64),
  campaignName: z.string().trim().min(2).max(90),
  goal: z.string().trim().min(2).max(160),
  targetSegmentName: z.string().trim().min(2).max(80),
  channel: ChannelTypeSchema,
  couponCode: z
    .string()
    .trim()
    .min(3)
    .max(24)
    .regex(/^[A-Z0-9_-]+$/),
  offer: OfferSpecSchema,
  validityDays: z.number().int().min(1).max(365).default(14),
  refineAction: z.enum(['generate', 'shorten', 'friendly', 'premium', 'urgent']).default('generate'),
  platformOnly: z.enum(['all', 'whatsapp', 'instagram', 'storefront']).default('all'),
});

export const CreateCampaignRequestSchema = z.object({
  name: z.string().trim().min(3).max(90),
  goal: z.string().trim().min(3).max(160),
  productId: z.string().trim().min(1).max(64),
  targetSegmentName: z.string().trim().min(2).max(80),
  channel: ChannelTypeSchema,
  timingNote: z.string().trim().max(140).default('All operating hours'),
  offer: OfferSpecSchema,
  couponCode: z
    .string()
    .trim()
    .min(3)
    .max(24)
    .regex(/^[A-Z0-9_-]+$/),
  promoSpend: z.number().finite().min(0).max(1_000_000).default(0),
  validityDays: z.number().int().min(1).max(365).default(14),
  parentCampaignId: z.string().trim().max(64).optional(),
  overrideReason: z.string().trim().max(240).optional(),
  content: z.object({
    whatsapp: z.string().trim().min(5).max(900),
    instagram: z.string().trim().min(5).max(1200),
    storefront: z.string().trim().min(5).max(500),
    posterHeadline: z.string().trim().min(3).max(80),
    posterSubline: z.string().trim().min(3).max(140),
    lastDayReminder: z.string().trim().min(5).max(400),
    shortVideoIdea: z.string().trim().max(400).optional(),
  }),
});

export const RecordRedemptionRequestSchema = z.object({
  campaignId: z.string().trim().min(1).max(64),
  orderAmount: z.number().finite().positive().max(1_000_000),
  channel: RedemptionChannelSchema,
  note: z.string().trim().max(160).optional().default(''),
});

export const OptimizeCampaignRequestSchema = z.object({
  campaignId: z.string().trim().min(1).max(64),
});
