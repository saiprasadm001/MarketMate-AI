import { describe, expect, it } from 'vitest';
import {
  CreateCampaignRequestSchema,
  CreateProductRequestSchema,
  EvaluateOfferRequestSchema,
  RecordRedemptionRequestSchema,
  SaveBusinessProfileRequestSchema,
  UpdateProductRequestSchema,
} from '../../shared/schemas/api';

describe('API validation schemas', () => {
  it('accepts valid business profile and product inputs', () => {
    const profile = SaveBusinessProfileRequestSchema.safeParse({
      name: 'Nila Corner Café',
      category: 'Café',
      description: 'Fresh filter coffee and homemade snacks in Malleswaram.',
      area: 'Malleswaram, Bengaluru',
      currency: 'INR',
      preferredLanguage: 'English',
      tone: 'friendly',
      marginFloorPct: 25,
    });
    expect(profile.success).toBe(true);

    const product = CreateProductRequestSchema.safeParse({
      name: 'Filter Coffee & Bun Maska',
      category: 'Combos',
      sellingPrice: 120,
      unitCost: 48,
      description: 'Evening snack combo',
      active: true,
    });
    expect(product.success).toBe(true);
  });

  it('rejects negative cost, zero price, oversized strings, and empty updates', () => {
    expect(
      CreateProductRequestSchema.safeParse({
        name: 'Bad Item',
        category: 'Test',
        sellingPrice: 0,
        unitCost: 10,
      }).success,
    ).toBe(false);

    expect(
      CreateProductRequestSchema.safeParse({
        name: 'Bad Cost',
        category: 'Test',
        sellingPrice: 100,
        unitCost: -5,
      }).success,
    ).toBe(false);

    expect(
      SaveBusinessProfileRequestSchema.safeParse({
        name: 'A'.repeat(200),
        category: 'Café',
        description: 'Valid description text.',
        area: 'Bengaluru',
      }).success,
    ).toBe(false);

    expect(UpdateProductRequestSchema.safeParse({}).success).toBe(false);
  });

  it('enforces offer-type-specific fields and valid coupon codes', () => {
    expect(
      EvaluateOfferRequestSchema.safeParse({
        sellingPrice: 200,
        unitCost: 80,
        offer: { type: 'percentage', minBasketValue: 0 },
      }).success,
    ).toBe(false);

    expect(
      CreateCampaignRequestSchema.safeParse({
        name: 'Bad Coupon Campaign',
        goal: 'Test goal',
        productId: 'p1',
        targetSegmentName: 'Walk-ins',
        channel: 'WhatsApp',
        offer: { type: 'flat', flatAmountOff: 20, minBasketValue: 100 },
        couponCode: 'bad code!',
        content: {
          whatsapp: 'Valid WhatsApp copy',
          instagram: 'Valid Instagram copy',
          storefront: 'Valid Storefront copy',
          posterHeadline: 'Valid Headline',
          posterSubline: 'Valid Subline',
          lastDayReminder: 'Valid Reminder',
        },
      }).success,
    ).toBe(false);

    expect(
      RecordRedemptionRequestSchema.safeParse({
        campaignId: 'c1',
        orderAmount: -10,
        channel: 'Walk-In',
      }).success,
    ).toBe(false);
  });
});
