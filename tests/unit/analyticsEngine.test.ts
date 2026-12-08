import { describe, expect, it } from 'vitest';
import {
  computeAnalytics,
  generateDeterministicOptimization,
} from '../../shared/domain/analyticsEngine';
import { createDemoWorkspaceSeed } from '../../shared/data/demoSeed';
import type { Campaign, CouponRedemption } from '../../shared/schemas/domain';

describe('analyticsEngine — aggregation and ROI guards', () => {
  it('returns empty zeroes and null ROI/AOV when no redemptions exist', () => {
    const seed = createDemoWorkspaceSeed();
    const summary = computeAnalytics([seed.campaigns[0]], [], { isDemo: false });

    expect(summary.dataMode).toBe('recorded');
    expect(summary.redemptionsCount).toBe(0);
    expect(summary.grossRevenue).toBe(0);
    expect(summary.averageOrderValue).toBeNull();
    expect(summary.roiPct).toBeNull();
    expect(summary.roiStatus).toBe('insufficient_data');
    expect(summary.estimatedContributionAfterSpend).toBe(-300);
  });

  it('reports no_spend when redemptions exist but promo spend is zero', () => {
    const seed = createDemoWorkspaceSeed();
    const zeroSpendCampaign: Campaign = { ...seed.campaigns[0], promoSpend: 0 };
    const redemptions: CouponRedemption[] = [seed.redemptions[0]];

    const summary = computeAnalytics([zeroSpendCampaign], redemptions, { isDemo: false });
    expect(summary.redemptionsCount).toBe(1);
    expect(summary.totalPromoSpend).toBe(0);
    expect(summary.roiPct).toBeNull();
    expect(summary.roiStatus).toBe('no_spend');
  });

  it('computes ROI accurately for positive and negative contribution with positive spend', () => {
    const seed = createDemoWorkspaceSeed();
    const highSpendCampaign: Campaign = { ...seed.campaigns[0], promoSpend: 5000 };
    const redemptions: CouponRedemption[] = [seed.redemptions[0]]; // contrib ~150

    const negSummary = computeAnalytics([highSpendCampaign], redemptions, { isDemo: false });
    expect(negSummary.roiStatus).toBe('computed');
    expect(negSummary.roiPct).not.toBeNull();
    expect(negSummary.roiPct!).toBeLessThan(0);

    const lowSpendCampaign: Campaign = { ...seed.campaigns[0], promoSpend: 100 };
    const posSummary = computeAnalytics([lowSpendCampaign], [seed.redemptions[0], seed.redemptions[1]], {
      isDemo: false,
    });
    expect(posSummary.roiStatus).toBe('computed');
    expect(posSummary.roiPct!).toBeGreaterThan(0);
  });

  it('aggregates channel shares summing to 100%', () => {
    const seed = createDemoWorkspaceSeed();
    const summary = computeAnalytics(seed.campaigns, seed.redemptions, { isDemo: true });

    expect(summary.dataMode).toBe('demo');
    expect(summary.redemptionsCount).toBe(seed.redemptions.length);
    const totalShare = summary.channelBreakdown.reduce((s, c) => s + c.shareOfRedemptionsPct, 0);
    expect(Math.round(totalShare)).toBe(100);
  });
});

describe('analyticsEngine — deterministic optimization', () => {
  it('gives setup advice rather than claiming failure when redemptions are 0', () => {
    const seed = createDemoWorkspaceSeed();
    const opt = generateDeterministicOptimization(
      seed.campaigns[0],
      [],
      seed.products[1],
      seed.profile.marginFloorPct,
    );

    expect(opt.basedOnRedemptions).toBe(0);
    expect(opt.confidence).toBe('none');
    expect(opt.limitationsNote.toLowerCase()).toContain('not enough data');
    expect(opt.proposedV2Evaluation.safetyStatus).toBe('Healthy');
  });

  it('labels 1-4 redemptions as early_signal and references exact redemption count', () => {
    const seed = createDemoWorkspaceSeed();
    const opt = generateDeterministicOptimization(
      seed.campaigns[0],
      seed.redemptions,
      seed.products[1],
      seed.profile.marginFloorPct,
    );

    expect(opt.basedOnRedemptions).toBe(4);
    expect(opt.confidence).toBe('early_signal');
    expect(opt.evidenceSummary).toContain('4 recorded redemptions');
    expect(opt.proposedV2Title).toContain('v2');
    expect(opt.proposedV2Evaluation.safetyStatus).toBe('Healthy');
  });

  it('proposes safer v2 offer when v1 offer is tight or loss-making', () => {
    const seed = createDemoWorkspaceSeed();
    const tightCampaign: Campaign = {
      ...seed.campaigns[0],
      productId: seed.products[3].id,
      productName: seed.products[3].name,
      offer: { type: 'percentage', percentageOff: 20, minBasketValue: 0 },
    };
    const opt = generateDeterministicOptimization(
      tightCampaign,
      seed.redemptions,
      seed.products[3],
      25,
    );

    expect(opt.whatIsWeakOrRisky.some((line) => line.toLowerCase().includes('margin'))).toBe(true);
    expect(opt.proposedV2Evaluation.estimatedContribution).toBeGreaterThan(0);
  });
});
