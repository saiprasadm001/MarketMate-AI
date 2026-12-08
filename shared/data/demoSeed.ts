import { evaluateOffer, evaluateRedemption } from '../domain/profitEngine.js';
import type {
  AudienceSegment,
  BusinessProfile,
  Campaign,
  CouponRedemption,
  OfferSpec,
  ProductItem,
} from '../schemas/domain.js';

export const DEMO_OWNER_UID = 'demo-merchant';
export const DEMO_BUSINESS_ID = 'demo-saffron-crumb';

export interface WorkspaceSnapshot {
  isDemo: boolean;
  profile: BusinessProfile;
  products: ProductItem[];
  segments: AudienceSegment[];
  campaigns: Campaign[];
  redemptions: CouponRedemption[];
}

export function createDemoWorkspaceSeed(): WorkspaceSnapshot {
  const now = '2026-12-01T10:00:00.000Z';

  const profile: BusinessProfile = {
    id: DEMO_BUSINESS_ID,
    ownerUid: DEMO_OWNER_UID,
    name: 'Saffron Crumb Bakehouse',
    category: 'Neighborhood Café & Bakery',
    description:
      'Small-batch sourdough, cardamom pastries, and cold-brew coffee baked fresh every morning in Indiranagar.',
    area: 'Indiranagar, Bengaluru',
    currency: 'INR',
    preferredLanguage: 'English',
    tone: 'warm_local',
    slowHoursNote: 'Weekdays 3:00 PM – 5:30 PM are usually quietest.',
    marginFloorPct: 25,
    schemaVersion: 1,
    updatedAt: now,
  };

  const products: ProductItem[] = [
    {
      id: 'prod-croissant',
      ownerUid: DEMO_OWNER_UID,
      businessId: DEMO_BUSINESS_ID,
      name: 'Cardamom Pistachio Croissant',
      category: 'Pastries',
      sellingPrice: 180,
      unitCost: 72,
      description: 'Flaky butter croissant finished with roasted pistachio and green cardamom glaze.',
      active: true,
      schemaVersion: 1,
      updatedAt: now,
    },
    {
      id: 'prod-coldbrew-box',
      ownerUid: DEMO_OWNER_UID,
      businessId: DEMO_BUSINESS_ID,
      name: 'Cold Brew & Cookie Duo',
      category: 'Beverage Combo',
      sellingPrice: 320,
      unitCost: 130,
      description: 'House 18-hour cold brew paired with a warm brown-butter chocolate chip cookie.',
      active: true,
      schemaVersion: 1,
      updatedAt: now,
    },
    {
      id: 'prod-sourdough',
      ownerUid: DEMO_OWNER_UID,
      businessId: DEMO_BUSINESS_ID,
      name: 'Artisan Country Sourdough Loaf',
      category: 'Breads',
      sellingPrice: 280,
      unitCost: 112,
      description: '24-hour fermented crusty loaf sliced on request.',
      active: true,
      schemaVersion: 1,
      updatedAt: now,
    },
    {
      id: 'prod-cheesecake',
      ownerUid: DEMO_OWNER_UID,
      businessId: DEMO_BUSINESS_ID,
      name: 'Berry Mascarpone Cheesecake Slice',
      category: 'Cakes',
      sellingPrice: 220,
      unitCost: 155,
      description: 'Rich small-batch slice with higher dairy & berry ingredient cost.',
      active: true,
      schemaVersion: 1,
      updatedAt: now,
    },
  ];

  const segments: AudienceSegment[] = [
    {
      id: 'seg-office-afternoon',
      name: 'Nearby Office & WFH Regulars',
      fitReason: 'Works well for 3 PM – 5:30 PM slow hours with coffee and pastry pairings.',
      motivation: 'Quick afternoon pick-me-up without paying high delivery-app markups.',
      suggestedProductId: 'prod-coldbrew-box',
      suggestedProductName: 'Cold Brew & Cookie Duo',
      preferredChannel: 'WhatsApp',
      messageAngle: 'Fresh afternoon batch ready from 3 PM—skip delivery fees and pick up warm.',
      evidenceLabel: 'Observed pattern',
      observedRedemptionsCount: 4,
    },
    {
      id: 'seg-weekend-bread',
      name: 'Neighborhood Bread & Pastry Lovers',
      fitReason: 'Walk-in shoppers and local families looking for fresh weekend breakfast staples.',
      motivation: 'Consistent fresh-baked quality and simple multi-item savings.',
      suggestedProductId: 'prod-sourdough',
      suggestedProductName: 'Artisan Country Sourdough Loaf',
      preferredChannel: 'Instagram',
      messageAngle: 'Small-batch morning bake—reserve your loaf before noon.',
      evidenceLabel: 'Observed pattern',
      observedRedemptionsCount: 2,
    },
    {
      id: 'seg-first-timers',
      name: 'First-Time Walk-In Visitors',
      fitReason: 'Passersby in Indiranagar who notice the storefront sign but have not tried a signature pastry yet.',
      motivation: 'Low-friction reason to step inside and sample a bestseller.',
      suggestedProductId: 'prod-croissant',
      suggestedProductName: 'Cardamom Pistachio Croissant',
      preferredChannel: 'Storefront',
      messageAngle: 'Step in for today’s signature cardamom bake—simple counter code at billing.',
      evidenceLabel: 'Suggested audience',
    },
  ];

  const offer1: OfferSpec = {
    type: 'flat',
    flatAmountOff: 40,
    minBasketValue: 320,
    qualifyingBasketValue: 320,
  };
  const eval1 = evaluateOffer({
    sellingPrice: products[1].sellingPrice,
    unitCost: products[1].unitCost,
    offer: offer1,
    promoSpend: 300,
    marginFloorPct: profile.marginFloorPct,
    currency: profile.currency,
  });

  const offer2: OfferSpec = {
    type: 'percentage',
    percentageOff: 15,
    minBasketValue: 180,
    qualifyingBasketValue: 180,
  };
  const eval2 = evaluateOffer({
    sellingPrice: products[0].sellingPrice,
    unitCost: products[0].unitCost,
    offer: offer2,
    promoSpend: 150,
    marginFloorPct: profile.marginFloorPct,
    currency: profile.currency,
  });

  const campaigns: Campaign[] = [
    {
      id: 'camp-demo-1',
      ownerUid: DEMO_OWNER_UID,
      businessId: DEMO_BUSINESS_ID,
      version: 1,
      name: 'Afternoon Coffee & Cookie Lift',
      goal: 'Increase weekday 3 PM – 5:30 PM footfall without hurting margin',
      productId: products[1].id,
      productName: products[1].name,
      targetSegmentName: 'Nearby Office & WFH Regulars',
      channel: 'WhatsApp',
      timingNote: 'Weekdays 3:00 PM – 5:30 PM (slow hours)',
      offer: offer1,
      evaluation: eval1,
      couponCode: 'BREW40',
      promoSpend: 300,
      validityDays: 14,
      status: 'active',
      content: {
        whatsapp:
          'Hi neighbor! Need a 3 PM recharge? Get ₹40 off our Cold Brew & Cookie Duo (orders ₹320+) weekdays 3–5:30 PM at Saffron Crumb Bakehouse, Indiranagar. Mention code BREW40 at the counter.',
        instagram:
          'Your 3 PM work break just got better. Fresh brown-butter cookies + 18-hour cold brew waiting at Saffron Crumb Bakehouse. Show code BREW40 for ₹40 off orders ₹320+ (weekdays 3–5:30 PM). #IndiranagarEats #LocalBakery',
        storefront:
          'Afternoon Slow-Hour Treat: ₹40 OFF Cold Brew & Cookie Duo (₹320+ bill) • Ask for code BREW40 • Weekdays 3–5:30 PM',
        posterHeadline: '₹40 OFF YOUR 3 PM BREW & COOKIE',
        posterSubline: 'Valid on orders ₹320+ • Weekdays 3–5:30 PM • Code: BREW40',
        lastDayReminder:
          'Final day for BREW40! Drop by Saffron Crumb before 5:30 PM for ₹40 off orders ₹320+.',
        shortVideoIdea:
          '15-sec clip: pour cold brew over ice, break open warm cookie, hold counter chalkboard showing BREW40.',
      },
      schemaVersion: 1,
      createdAt: '2026-12-02T09:00:00.000Z',
      updatedAt: '2026-12-02T09:00:00.000Z',
    },
    {
      id: 'camp-demo-2',
      ownerUid: DEMO_OWNER_UID,
      businessId: DEMO_BUSINESS_ID,
      version: 1,
      name: 'Morning Croissant Spotlight',
      goal: 'Encourage first-time neighborhood visitors to try our signature pastry',
      productId: products[0].id,
      productName: products[0].name,
      targetSegmentName: 'Neighborhood Bread & Pastry Lovers',
      channel: 'Instagram',
      timingNote: 'Mornings 8:30 AM – 11:30 AM',
      offer: offer2,
      evaluation: eval2,
      couponCode: 'CRUMB15',
      promoSpend: 150,
      validityDays: 14,
      status: 'completed',
      content: {
        whatsapp:
          'Fresh out of the oven at Saffron Crumb Bakehouse! Enjoy 15% off our Cardamom Pistachio Croissant this week. Show code CRUMB15 at billing.',
        instagram:
          'Warm cardamom glaze, crisp butter layers. Try our Cardamom Pistachio Croissant with 15% off using code CRUMB15 at Saffron Crumb, Indiranagar. #BengaluruBakery #FreshlyBaked',
        storefront: 'Morning Signature: 15% OFF Cardamom Pistachio Croissant • Use code CRUMB15',
        posterHeadline: '15% OFF CARDAMOM CROISSANT',
        posterSubline: 'Fresh morning batch • Show code CRUMB15 at billing',
        lastDayReminder: 'Last day to try our Cardamom Pistachio Croissant at 15% off with CRUMB15!',
      },
      schemaVersion: 1,
      createdAt: '2026-11-20T08:00:00.000Z',
      updatedAt: '2026-11-30T18:00:00.000Z',
    },
  ];

  const redemptionSpecs: Array<{
    id: string;
    campaign: Campaign;
    product: ProductItem;
    orderAmount: number;
    channel: CouponRedemption['channel'];
    note: string;
    recordedAt: string;
  }> = [
    {
      id: 'red-demo-1',
      campaign: campaigns[0],
      product: products[1],
      orderAmount: 320,
      channel: 'WhatsApp',
      note: 'Afternoon walk-in from WhatsApp broadcast',
      recordedAt: '2026-12-03T10:15:00.000Z',
    },
    {
      id: 'red-demo-2',
      campaign: campaigns[0],
      product: products[1],
      orderAmount: 500,
      channel: 'WhatsApp',
      note: 'Added extra croissant to cold brew duo',
      recordedAt: '2026-12-04T10:45:00.000Z',
    },
    {
      id: 'red-demo-3',
      campaign: campaigns[0],
      product: products[1],
      orderAmount: 320,
      channel: 'Walk-In',
      note: 'Saw counter board at 4 PM',
      recordedAt: '2026-12-05T11:00:00.000Z',
    },
    {
      id: 'red-demo-4',
      campaign: campaigns[0],
      product: products[1],
      orderAmount: 360,
      channel: 'WhatsApp',
      note: 'Office pair pickup',
      recordedAt: '2026-12-06T10:20:00.000Z',
    },
    {
      id: 'red-demo-5',
      campaign: campaigns[1],
      product: products[0],
      orderAmount: 180,
      channel: 'Instagram',
      note: 'Single pastry morning visit',
      recordedAt: '2026-11-22T04:15:00.000Z',
    },
    {
      id: 'red-demo-6',
      campaign: campaigns[1],
      product: products[0],
      orderAmount: 360,
      channel: 'Instagram',
      note: 'Bought two croissants',
      recordedAt: '2026-11-25T05:00:00.000Z',
    },
  ];

  const redemptions: CouponRedemption[] = redemptionSpecs.map((spec) => {
    const math = evaluateRedemption({
      orderAmount: spec.orderAmount,
      offer: spec.campaign.offer,
      product: spec.product,
    });
    return {
      id: spec.id,
      ownerUid: DEMO_OWNER_UID,
      businessId: DEMO_BUSINESS_ID,
      campaignId: spec.campaign.id,
      couponCode: spec.campaign.couponCode,
      orderAmount: spec.orderAmount,
      discountApplied: math.discountApplied,
      netCollected: math.netCollected,
      estimatedProductCost: math.estimatedProductCost,
      estimatedContribution: math.estimatedContribution,
      costEstimationBasis: math.costEstimationBasis,
      channel: spec.channel,
      note: spec.note,
      schemaVersion: 1,
      recordedAt: spec.recordedAt,
    };
  });

  return {
    isDemo: true,
    profile,
    products,
    segments,
    campaigns,
    redemptions,
  };
}
