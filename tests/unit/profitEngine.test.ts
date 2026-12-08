import { describe, expect, it } from 'vitest';
import {
  evaluateOffer,
  evaluateProductMargin,
  evaluateRedemption,
  formatCurrency,
  roundMoney,
} from '../../shared/domain/profitEngine';

describe('profitEngine — rounding and formatting', () => {
  it('rounds floating-point edge cases cleanly and avoids -0', () => {
    expect(roundMoney(0.1 + 0.2)).toBe(0.3);
    expect(roundMoney(19.995)).toBe(20);
    expect(Object.is(roundMoney(-0.0001), 0)).toBe(true);
  });

  it('formats INR and USD currency cleanly', () => {
    expect(formatCurrency(1250, 'INR')).toContain('1,250');
    expect(formatCurrency(49.5, 'USD')).toBe('$49.50');
  });
});

describe('profitEngine — product margin', () => {
  it('computes unit contribution and gross margin for healthy item', () => {
    const res = evaluateProductMargin(180, 72, 25);
    expect(res.unitContribution).toBe(108);
    expect(res.grossMarginPct).toBe(60);
    expect(res.costAtOrAbovePrice).toBe(false);
    expect(res.safetyStatus).toBe('Healthy');
  });

  it('flags cost >= sellingPrice accurately', () => {
    const equal = evaluateProductMargin(100, 100, 20);
    expect(equal.costAtOrAbovePrice).toBe(true);
    expect(equal.safetyStatus).toBe('Loss-making');

    const higher = evaluateProductMargin(100, 120, 20);
    expect(higher.unitContribution).toBe(-20);
    expect(higher.costAtOrAbovePrice).toBe(true);
    expect(higher.safetyStatus).toBe('Loss-making');
  });

  it('rejects invalid selling price or negative cost', () => {
    expect(() => evaluateProductMargin(0, 10)).toThrow();
    expect(() => evaluateProductMargin(100, -1)).toThrow();
  });
});

describe('profitEngine — percentage, flat, and bundle offers', () => {
  it('evaluates a healthy percentage offer with exact single-product cost', () => {
    const res = evaluateOffer({
      sellingPrice: 180,
      unitCost: 72,
      offer: { type: 'percentage', percentageOff: 15, minBasketValue: 0 },
      promoSpend: 300,
      marginFloorPct: 25,
      currency: 'INR',
    });

    expect(res.discountAmount).toBe(27);
    expect(res.netCollected).toBe(153);
    expect(res.estimatedCost).toBe(72);
    expect(res.isCostEstimate).toBe(false);
    expect(res.estimatedContribution).toBe(81);
    expect(res.postDiscountMarginPct).toBe(52.94);
    expect(res.safetyStatus).toBe('Healthy');
    expect(res.breakEvenPossible).toBe(true);
    expect(res.breakEvenOrders).toBe(4); // ceil(300 / 81)
    expect(res.saferAlternatives).toHaveLength(0);
  });

  it('respects maxDiscountCap on percentage offers', () => {
    const res = evaluateOffer({
      sellingPrice: 500,
      unitCost: 200,
      offer: { type: 'percentage', percentageOff: 30, maxDiscountCap: 100, minBasketValue: 0 },
      marginFloorPct: 25,
    });
    expect(res.discountAmount).toBe(100);
    expect(res.netCollected).toBe(400);
    expect(res.estimatedContribution).toBe(200);
  });

  it('flags tight-margin offer below floor and provides safer alternatives', () => {
    // Price 220, Cost 155 -> 20% off => net 176, contrib 21, margin 11.93% (< 25% floor)
    const res = evaluateOffer({
      sellingPrice: 220,
      unitCost: 155,
      offer: { type: 'percentage', percentageOff: 20, minBasketValue: 0 },
      promoSpend: 200,
      marginFloorPct: 25,
      currency: 'INR',
    });

    expect(res.netCollected).toBe(176);
    expect(res.estimatedContribution).toBe(21);
    expect(res.postDiscountMarginPct).toBe(11.93);
    expect(res.safetyStatus).toBe('Tight margin');
    expect(res.breakEvenOrders).toBe(10); // ceil(200 / 21)
    expect(res.saferAlternatives.length).toBeGreaterThan(0);
    expect(res.saferAlternatives[0].projectedContribution).toBeGreaterThan(res.estimatedContribution);
  });

  it('flags loss-making offer and marks break-even as impossible', () => {
    const res = evaluateOffer({
      sellingPrice: 220,
      unitCost: 155,
      offer: { type: 'flat', flatAmountOff: 75, minBasketValue: 0 },
      promoSpend: 400,
      marginFloorPct: 25,
      currency: 'INR',
    });

    expect(res.netCollected).toBe(145);
    expect(res.estimatedContribution).toBe(-10);
    expect(res.safetyStatus).toBe('Loss-making');
    expect(res.breakEvenPossible).toBe(false);
    expect(res.breakEvenOrders).toBeNull();
    expect(res.breakEvenLabel).toBe('Not possible with this offer');
    expect(res.saferAlternatives.length).toBeGreaterThan(0);
  });

  it('handles minimum basket threshold and discloses cost-ratio estimate when basket exceeds item price', () => {
    const unmet = evaluateOffer({
      sellingPrice: 180,
      unitCost: 72,
      offer: {
        type: 'flat',
        flatAmountOff: 50,
        minBasketValue: 350,
        qualifyingBasketValue: 180,
      },
      marginFloorPct: 25,
    });
    expect(unmet.minBasketMet).toBe(false);
    expect(unmet.discountAmount).toBe(0);
    expect(unmet.netCollected).toBe(180);

    const met = evaluateOffer({
      sellingPrice: 180,
      unitCost: 72,
      offer: {
        type: 'flat',
        flatAmountOff: 50,
        minBasketValue: 350,
      },
      marginFloorPct: 25,
    });
    expect(met.minBasketMet).toBe(true);
    expect(met.qualifyingAmount).toBe(350);
    expect(met.discountAmount).toBe(50);
    expect(met.netCollected).toBe(300);
    expect(met.estimatedCost).toBe(140); // 350 * (72/180 = 0.4)
    expect(met.isCostEstimate).toBe(true);
    expect(met.costAssumptionNote.toLowerCase()).toContain('cost ratio');
    expect(met.estimatedContribution).toBe(160);
    expect(met.safetyStatus).toBe('Healthy');
  });

  it('models itemized bundles accurately and flags un-itemized bundles as estimates', () => {
    const itemized = evaluateOffer({
      sellingPrice: 180,
      unitCost: 72,
      offer: {
        type: 'bundle',
        bundlePrice: 270,
        minBasketValue: 0,
        bundleItems: [
          {
            name: 'Cardamom Croissant',
            quantity: 1,
            unitSellingPrice: 180,
            unitCost: 72,
            isCostEstimated: false,
          },
          {
            name: 'Iced Americano',
            quantity: 1,
            unitSellingPrice: 140,
            unitCost: 38,
            isCostEstimated: false,
          },
        ],
      },
      marginFloorPct: 25,
    });

    expect(itemized.originalAmount).toBe(320);
    expect(itemized.discountAmount).toBe(50);
    expect(itemized.netCollected).toBe(270);
    expect(itemized.estimatedCost).toBe(110);
    expect(itemized.isCostEstimate).toBe(false);
    expect(itemized.estimatedContribution).toBe(160);
    expect(itemized.safetyStatus).toBe('Healthy');

    const unitemized = evaluateOffer({
      sellingPrice: 180,
      unitCost: 72,
      offer: {
        type: 'bundle',
        bundlePrice: 250,
        minBasketValue: 0,
      },
      marginFloorPct: 25,
    });
    expect(unitemized.isCostEstimate).toBe(true);
    expect(unitemized.costAssumptionNote.toLowerCase()).toContain('not itemized');
  });

  it('handles 100% discount capped or zero net collected without dividing by zero', () => {
    const res = evaluateOffer({
      sellingPrice: 100,
      unitCost: 40,
      offer: { type: 'flat', flatAmountOff: 150, minBasketValue: 0 },
      promoSpend: 100,
      marginFloorPct: 20,
    });
    expect(res.discountAmount).toBe(100);
    expect(res.netCollected).toBe(0);
    expect(res.postDiscountMarginPct).toBeNull();
    expect(res.estimatedContribution).toBe(-40);
    expect(res.safetyStatus).toBe('Loss-making');
    expect(res.breakEvenPossible).toBe(false);
  });
});

describe('profitEngine — redemption calculation', () => {
  it('uses single-product cost when order matches single item price and cost ratio for larger baskets', () => {
    const product = { sellingPrice: 180, unitCost: 72 };
    const offer = { type: 'percentage' as const, percentageOff: 15, minBasketValue: 180 };

    const single = evaluateRedemption({ orderAmount: 180, offer, product });
    expect(single.discountApplied).toBe(27);
    expect(single.netCollected).toBe(153);
    expect(single.estimatedProductCost).toBe(72);
    expect(single.costEstimationBasis).toBe('single_product_unit');

    const larger = evaluateRedemption({ orderAmount: 360, offer, product });
    expect(larger.discountApplied).toBe(54);
    expect(larger.netCollected).toBe(306);
    expect(larger.estimatedProductCost).toBe(144);
    expect(larger.costEstimationBasis).toBe('target_product_cost_ratio');
  });
});
