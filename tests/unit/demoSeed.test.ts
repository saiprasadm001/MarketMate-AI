import { describe, expect, it } from 'vitest';
import { createDemoWorkspaceSeed } from '../../shared/data/demoSeed';
import { computeAnalytics } from '../../shared/domain/analyticsEngine';
import {
  AudienceSegmentSchema,
  BusinessProfileSchema,
  CampaignSchema,
  CouponRedemptionSchema,
  ProductItemSchema,
} from '../../shared/schemas/domain';

describe('demoSeed — consistency and schema integrity', () => {
  it('validates every seeded entity against strict Zod schemas', () => {
    const seed = createDemoWorkspaceSeed();
    expect(seed.isDemo).toBe(true);
    expect(() => BusinessProfileSchema.parse(seed.profile)).not.toThrow();

    for (const product of seed.products) {
      expect(() => ProductItemSchema.parse(product)).not.toThrow();
    }
    for (const seg of seed.segments) {
      expect(() => AudienceSegmentSchema.parse(seg)).not.toThrow();
    }
    for (const camp of seed.campaigns) {
      expect(() => CampaignSchema.parse(camp)).not.toThrow();
    }
    for (const red of seed.redemptions) {
      expect(() => CouponRedemptionSchema.parse(red)).not.toThrow();
    }
  });

  it('distinguishes observed patterns from suggested audiences', () => {
    const seed = createDemoWorkspaceSeed();
    const labels = new Set(seed.segments.map((s) => s.evidenceLabel));
    expect(labels.has('Observed pattern')).toBe(true);
    expect(labels.has('Suggested audience')).toBe(true);
  });

  it('produces internally consistent analytics from seeded campaigns and redemptions', () => {
    const seed = createDemoWorkspaceSeed();
    const analytics = computeAnalytics(seed.campaigns, seed.redemptions, { isDemo: true });

    expect(analytics.dataMode).toBe('demo');
    expect(analytics.campaignsCounts.total).toBe(2);
    expect(analytics.redemptionsCount).toBe(6);
    expect(analytics.grossRevenue).toBeGreaterThan(0);
    expect(analytics.estimatedContributionBeforeSpend).toBeGreaterThan(0);
    expect(analytics.totalPromoSpend).toBe(450);
    expect(analytics.roiStatus).toBe('computed');
    expect(analytics.roiPct).not.toBeNull();
  });
});
