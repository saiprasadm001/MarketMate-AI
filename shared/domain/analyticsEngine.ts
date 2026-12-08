import {
  RedemptionChannelSchema,
  type AnalyticsSummary,
  type Campaign,
  type CampaignBreakdown,
  type CampaignOptimization,
  type ChannelBreakdown,
  type CouponRedemption,
  type OfferSpec,
  type ProductItem,
  type RedemptionChannel,
} from '../schemas/domain.js';
import { evaluateOffer, roundMoney } from './profitEngine.js';

export function computeAnalytics(
  campaigns: Campaign[],
  redemptions: CouponRedemption[],
  options: { isDemo: boolean },
): AnalyticsSummary {
  const campaignsCounts = {
    total: campaigns.length,
    active: campaigns.filter((c) => c.status === 'active').length,
    completed: campaigns.filter((c) => c.status === 'completed').length,
    draft: campaigns.filter((c) => c.status === 'draft').length,
  };

  let grossRevenue = 0;
  let totalDiscounts = 0;
  let netRevenueAfterDiscounts = 0;
  let estimatedProductCost = 0;
  let estimatedContributionBeforeSpend = 0;

  for (const r of redemptions) {
    grossRevenue += r.orderAmount;
    totalDiscounts += r.discountApplied;
    netRevenueAfterDiscounts += r.netCollected;
    estimatedProductCost += r.estimatedProductCost;
    estimatedContributionBeforeSpend += r.estimatedContribution;
  }

  const totalPromoSpend = roundMoney(campaigns.reduce((sum, c) => sum + c.promoSpend, 0));
  grossRevenue = roundMoney(grossRevenue);
  totalDiscounts = roundMoney(totalDiscounts);
  netRevenueAfterDiscounts = roundMoney(netRevenueAfterDiscounts);
  estimatedProductCost = roundMoney(estimatedProductCost);
  estimatedContributionBeforeSpend = roundMoney(estimatedContributionBeforeSpend);
  const estimatedContributionAfterSpend = roundMoney(
    estimatedContributionBeforeSpend - totalPromoSpend,
  );

  const redemptionsCount = redemptions.length;
  const averageOrderValue =
    redemptionsCount > 0 ? roundMoney(grossRevenue / redemptionsCount) : null;

  let roiPct: number | null = null;
  let roiStatus: 'computed' | 'no_spend' | 'insufficient_data' = 'insufficient_data';

  if (redemptionsCount === 0) {
    roiStatus = totalPromoSpend > 0 ? 'insufficient_data' : 'no_spend';
  } else if (totalPromoSpend <= 0) {
    roiStatus = 'no_spend';
  } else {
    roiStatus = 'computed';
    roiPct = roundMoney((estimatedContributionAfterSpend / totalPromoSpend) * 100);
  }

  const campaignBreakdown: CampaignBreakdown[] = campaigns.map((campaign) => {
    const campRedemptions = redemptions.filter((r) => r.campaignId === campaign.id);
    const cCount = campRedemptions.length;
    const cGross = roundMoney(campRedemptions.reduce((s, r) => s + r.orderAmount, 0));
    const cDisc = roundMoney(campRedemptions.reduce((s, r) => s + r.discountApplied, 0));
    const cNet = roundMoney(campRedemptions.reduce((s, r) => s + r.netCollected, 0));
    const cCost = roundMoney(campRedemptions.reduce((s, r) => s + r.estimatedProductCost, 0));
    const cContribBefore = roundMoney(
      campRedemptions.reduce((s, r) => s + r.estimatedContribution, 0),
    );
    const cContribAfter = roundMoney(cContribBefore - campaign.promoSpend);
    const cAov = cCount > 0 ? roundMoney(cGross / cCount) : null;

    let cRoiPct: number | null = null;
    let cRoiStatus: 'computed' | 'no_spend' | 'insufficient_data' = 'insufficient_data';
    if (cCount === 0) {
      cRoiStatus = campaign.promoSpend > 0 ? 'insufficient_data' : 'no_spend';
    } else if (campaign.promoSpend <= 0) {
      cRoiStatus = 'no_spend';
    } else {
      cRoiStatus = 'computed';
      cRoiPct = roundMoney((cContribAfter / campaign.promoSpend) * 100);
    }

    return {
      campaignId: campaign.id,
      campaignName: campaign.name,
      couponCode: campaign.couponCode,
      version: campaign.version,
      status: campaign.status,
      redemptionsCount: cCount,
      grossRevenue: cGross,
      totalDiscounts: cDisc,
      netRevenueAfterDiscounts: cNet,
      estimatedProductCost: cCost,
      estimatedContributionBeforeSpend: cContribBefore,
      promoSpend: roundMoney(campaign.promoSpend),
      estimatedContributionAfterSpend: cContribAfter,
      averageOrderValue: cAov,
      roiPct: cRoiPct,
      roiStatus: cRoiStatus,
    };
  });

  const channelList = RedemptionChannelSchema.options;
  const channelBreakdown: ChannelBreakdown[] = channelList.map((channel: RedemptionChannel) => {
    const chRedemptions = redemptions.filter((r) => r.channel === channel);
    const chCount = chRedemptions.length;
    const chGross = roundMoney(chRedemptions.reduce((s, r) => s + r.orderAmount, 0));
    const chContrib = roundMoney(chRedemptions.reduce((s, r) => s + r.estimatedContribution, 0));
    const share = redemptionsCount > 0 ? roundMoney((chCount / redemptionsCount) * 100) : 0;

    return {
      channel,
      redemptionsCount: chCount,
      grossRevenue: chGross,
      estimatedContributionBeforeSpend: chContrib,
      shareOfRedemptionsPct: share,
    };
  });

  return {
    dataMode: options.isDemo ? 'demo' : 'recorded',
    campaignsCounts,
    redemptionsCount,
    grossRevenue,
    totalDiscounts,
    netRevenueAfterDiscounts,
    estimatedProductCost,
    estimatedContributionBeforeSpend,
    totalPromoSpend,
    estimatedContributionAfterSpend,
    averageOrderValue,
    roiPct,
    roiStatus,
    roiFormulaNote:
      'ROI = (Estimated contribution after promo spend / Promo spend) × 100, shown only when promo spend > 0 and at least 1 redemption is recorded.',
    provenanceNotes: {
      recordedMetrics: options.isDemo
        ? 'Demo sample redemptions, order amounts, discounts, and promo spend (not real business performance).'
        : 'Values entered directly into MarketMate AI by your shop team.',
      estimatedMetrics:
        'Product costs on multi-item orders and contribution/ROI figures use product cost-ratio estimates, not verified accounting profit.',
    },
    campaignBreakdown,
    channelBreakdown,
  };
}

export function generateDeterministicOptimization(
  campaign: Campaign,
  allRedemptions: CouponRedemption[],
  product: ProductItem,
  marginFloorPct: number,
): CampaignOptimization {
  const redemptions = allRedemptions.filter((r) => r.campaignId === campaign.id);
  const count = redemptions.length;

  if (count === 0) {
    const tighterOffer = buildConservativeOffer(campaign.offer, product, marginFloorPct);
    const evalV2 = evaluateOffer({
      sellingPrice: product.sellingPrice,
      unitCost: product.unitCost,
      offer: tighterOffer,
      promoSpend: campaign.promoSpend,
      marginFloorPct,
    });

    return {
      campaignId: campaign.id,
      basedOnRedemptions: 0,
      confidence: 'none',
      evidenceSummary:
        'No coupon redemptions have been recorded for this campaign yet, so performance cannot be judged from sales.',
      limitationsNote:
        'Not enough data yet: 0 recorded redemptions. Do not assume the offer failed before sharing the coupon and logging counter sales.',
      whatWorked: [
        `Campaign "${campaign.name}" is configured with coupon code ${campaign.couponCode} and ready to share.`,
      ],
      whatIsWeakOrRisky: [
        'No recorded redemptions yet—either the code has not been shared broadly or counter staff have not logged sales.',
      ],
      recommendedChanges: [
        `Share the WhatsApp/Storefront copy with a clear call to mention ${campaign.couponCode} at checkout.`,
        'Log the first 3–5 coupon redemptions in Counter Mode before changing the discount.',
      ],
      proposedV2Title: `${campaign.name} v2`,
      proposedV2Channel: campaign.channel,
      proposedV2Offer: tighterOffer,
      proposedV2Evaluation: evalV2,
      aiSource: 'fallback',
    };
  }

  const confidence = count < 5 ? 'early_signal' : 'directional';
  const gross = roundMoney(redemptions.reduce((s, r) => s + r.orderAmount, 0));
  const avgOrder = roundMoney(gross / count);
  const contribBefore = roundMoney(redemptions.reduce((s, r) => s + r.estimatedContribution, 0));
  const contribAfter = roundMoney(contribBefore - campaign.promoSpend);

  const channelCounts = new Map<RedemptionChannel, number>();
  for (const r of redemptions) {
    channelCounts.set(r.channel, (channelCounts.get(r.channel) ?? 0) + 1);
  }
  const sortedChannels = [...channelCounts.entries()].sort((a, b) => b[1] - a[1]);
  const topChannel = sortedChannels[0]?.[0] ?? 'Walk-In';
  const topChannelCount = sortedChannels[0]?.[1] ?? count;

  const whatWorked: string[] = [];
  const whatIsWeakOrRisky: string[] = [];
  const recommendedChanges: string[] = [];

  if (contribAfter > 0) {
    whatWorked.push(
      `Early signal from ${count} recorded redemption${count === 1 ? '' : 's'} shows positive estimated contribution (${contribAfter} after promo spend).`,
    );
  } else {
    whatIsWeakOrRisky.push(
      `Based on ${count} recorded redemption${count === 1 ? '' : 's'}, estimated contribution after promo spend is ${contribAfter} (not yet recovering promo spend/costs).`,
    );
  }

  whatWorked.push(
    `${topChannel} accounted for ${topChannelCount} of ${count} recorded redemptions.`,
  );

  const currentOfferEval = evaluateOffer({
    sellingPrice: product.sellingPrice,
    unitCost: product.unitCost,
    offer: campaign.offer,
    promoSpend: campaign.promoSpend,
    marginFloorPct,
  });

  if (currentOfferEval.safetyStatus !== 'Healthy') {
    whatIsWeakOrRisky.push(
      `Current offer carries a "${currentOfferEval.safetyStatus}" margin rating (${currentOfferEval.postDiscountMarginPct ?? 0}% vs ${marginFloorPct}% floor).`,
    );
    recommendedChanges.push(
      'Tighten the discount or raise the minimum basket threshold so every redemption clears your margin floor.',
    );
  } else if (avgOrder > product.sellingPrice * 1.15) {
    whatWorked.push(`Average order value (${avgOrder}) is higher than the single product price (${product.sellingPrice}).`);
    recommendedChanges.push(
      `Test a slightly higher minimum basket near ${Math.round(avgOrder / 10) * 10} to lock in multi-item orders.`,
    );
  } else {
    whatIsWeakOrRisky.push(
      `Average order value (${avgOrder}) stays close to a single item (${product.sellingPrice}); basket lift is still modest.`,
    );
    recommendedChanges.push(
      'Pair the featured item into a bundle or add a modest minimum basket to lift average order value.',
    );
  }

  if (whatIsWeakOrRisky.length === 0) {
    whatIsWeakOrRisky.push(
      count < 5
        ? `Small sample size (${count} redemptions): treat channel and order averages as directional only.`
        : 'Only one channel is driving most tracked redemptions; secondary channels remain under-tested.',
    );
  }

  if (recommendedChanges.length < 2) {
    recommendedChanges.push(`Double down on ${topChannel} with an updated v2 coupon code while keeping v1 history intact.`);
  }

  const proposedV2Offer = buildImprovedV2Offer(campaign.offer, product, avgOrder, marginFloorPct);
  const proposedV2Evaluation = evaluateOffer({
    sellingPrice: product.sellingPrice,
    unitCost: product.unitCost,
    offer: proposedV2Offer,
    promoSpend: campaign.promoSpend,
    marginFloorPct,
  });

  const mappedChannel = topChannel === 'Walk-In' ? 'Storefront' : topChannel;

  return {
    campaignId: campaign.id,
    basedOnRedemptions: count,
    confidence,
    evidenceSummary:
      confidence === 'early_signal'
        ? `Early signal based on ${count} recorded redemption${count === 1 ? '' : 's'} (avg order ${avgOrder}, estimated contribution after spend ${contribAfter}).`
        : `Based on ${count} recorded redemptions (avg order ${avgOrder}, estimated contribution after spend ${contribAfter}).`,
    limitationsNote:
      confidence === 'early_signal'
        ? `Low sample size (${count} < 5 redemptions) and cost-ratio estimation on multi-item baskets mean this cannot prove causation yet.`
        : 'Redemption analytics reflect recorded coupon sales and estimated cost ratios; unlogged walk-ins and external impressions are not tracked.',
    whatWorked: whatWorked.slice(0, 4),
    whatIsWeakOrRisky: whatIsWeakOrRisky.slice(0, 4),
    recommendedChanges: recommendedChanges.slice(0, 3),
    proposedV2Title: `${campaign.name} v${campaign.version + 1}`,
    proposedV2Channel: mappedChannel,
    proposedV2Offer,
    proposedV2Evaluation,
    aiSource: 'fallback',
  };
}

function buildConservativeOffer(
  offer: OfferSpec,
  product: ProductItem,
  marginFloorPct: number,
): OfferSpec {
  const evalCurrent = evaluateOffer({
    sellingPrice: product.sellingPrice,
    unitCost: product.unitCost,
    offer,
    marginFloorPct,
  });
  if (evalCurrent.safetyStatus === 'Healthy') {
    return offer;
  }
  return evalCurrent.saferAlternatives[0]?.offer ?? {
    type: 'percentage',
    percentageOff: 10,
    minBasketValue: Math.ceil((product.sellingPrice * 1.2) / 10) * 10,
  };
}

function buildImprovedV2Offer(
  currentOffer: OfferSpec,
  product: ProductItem,
  avgOrder: number,
  marginFloorPct: number,
): OfferSpec {
  const evalCurrent = evaluateOffer({
    sellingPrice: product.sellingPrice,
    unitCost: product.unitCost,
    offer: currentOffer,
    marginFloorPct,
  });

  if (evalCurrent.safetyStatus !== 'Healthy' && evalCurrent.saferAlternatives[0]) {
    return evalCurrent.saferAlternatives[0].offer;
  }

  if (currentOffer.type === 'percentage') {
    const nextPct = Math.max(5, Math.min(20, (currentOffer.percentageOff ?? 10) - 2));
    const nextMinBasket = Math.max(
      currentOffer.minBasketValue,
      Math.ceil((Math.max(product.sellingPrice, avgOrder) * 1.05) / 10) * 10,
    );
    const candidate: OfferSpec = {
      type: 'percentage',
      percentageOff: nextPct,
      minBasketValue: nextMinBasket,
      qualifyingBasketValue: nextMinBasket,
    };
    const check = evaluateOffer({
      sellingPrice: product.sellingPrice,
      unitCost: product.unitCost,
      offer: candidate,
      marginFloorPct,
    });
    return check.safetyStatus === 'Healthy' ? candidate : currentOffer;
  }

  if (currentOffer.type === 'flat') {
    const nextMinBasket = Math.max(
      currentOffer.minBasketValue,
      Math.ceil((Math.max(product.sellingPrice, avgOrder) * 1.1) / 10) * 10,
    );
    const candidate: OfferSpec = {
      ...currentOffer,
      minBasketValue: nextMinBasket,
      qualifyingBasketValue: nextMinBasket,
    };
    const check = evaluateOffer({
      sellingPrice: product.sellingPrice,
      unitCost: product.unitCost,
      offer: candidate,
      marginFloorPct,
    });
    return check.safetyStatus === 'Healthy' ? candidate : currentOffer;
  }

  return currentOffer;
}
