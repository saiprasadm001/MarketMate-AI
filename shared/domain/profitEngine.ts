import type {
  CostEstimationBasis,
  CurrencyCode,
  OfferSpec,
  ProductItem,
  ProfitEvaluation,
  SaferAlternative,
  SafetyStatus,
} from '../schemas/domain.js';

const CURRENCY_LOCALES: Record<CurrencyCode, string> = {
  INR: 'en-IN',
  USD: 'en-US',
  EUR: 'en-IE',
  GBP: 'en-GB',
};

export function roundMoney(value: number): number {
  if (!Number.isFinite(value)) {
    throw new Error('Monetary value must be a finite number');
  }
  const rounded = Math.round((value + Number.EPSILON) * 100) / 100;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function formatCurrency(amount: number, currency: CurrencyCode = 'INR'): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat(CURRENCY_LOCALES[currency], {
    style: 'currency',
    currency,
    minimumFractionDigits: safe % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(safe);
}

export interface ProductMarginResult {
  unitContribution: number;
  grossMarginPct: number;
  costAtOrAbovePrice: boolean;
  safetyStatus: SafetyStatus;
}

export function evaluateProductMargin(
  sellingPrice: number,
  unitCost: number,
  marginFloorPct = 20,
): ProductMarginResult {
  if (!Number.isFinite(sellingPrice) || sellingPrice <= 0) {
    throw new Error('Selling price must be greater than zero');
  }
  if (!Number.isFinite(unitCost) || unitCost < 0) {
    throw new Error('Unit cost cannot be negative');
  }
  const unitContribution = roundMoney(sellingPrice - unitCost);
  const grossMarginPct = roundMoney((unitContribution / sellingPrice) * 100);
  const costAtOrAbovePrice = unitCost >= sellingPrice;
  const safetyStatus = classifySafety(unitContribution, grossMarginPct, marginFloorPct);

  return {
    unitContribution,
    grossMarginPct,
    costAtOrAbovePrice,
    safetyStatus,
  };
}

export function classifySafety(
  contribution: number,
  marginPct: number | null,
  marginFloorPct: number,
): SafetyStatus {
  if (contribution <= 0) {
    return 'Loss-making';
  }
  if (marginPct === null || marginPct < marginFloorPct) {
    return 'Tight margin';
  }
  return 'Healthy';
}

export interface EvaluateOfferInput {
  sellingPrice: number;
  unitCost: number;
  offer: OfferSpec;
  promoSpend?: number;
  marginFloorPct?: number;
  currency?: CurrencyCode;
  includeAlternatives?: boolean;
}

export function evaluateOffer(input: EvaluateOfferInput): ProfitEvaluation {
  const {
    sellingPrice,
    unitCost,
    offer,
    promoSpend = 0,
    marginFloorPct = 20,
    currency = 'INR',
    includeAlternatives = true,
  } = input;

  if (!Number.isFinite(sellingPrice) || sellingPrice <= 0) {
    throw new Error('Selling price must be greater than zero');
  }
  if (!Number.isFinite(unitCost) || unitCost < 0) {
    throw new Error('Unit cost cannot be negative');
  }
  if (!Number.isFinite(promoSpend) || promoSpend < 0) {
    throw new Error('Promotional spend cannot be negative');
  }
  if (!Number.isFinite(marginFloorPct) || marginFloorPct < 0 || marginFloorPct >= 100) {
    throw new Error('Margin floor percentage must be between 0 and 99.9');
  }

  const minBasketValue = roundMoney(Math.max(0, offer.minBasketValue ?? 0));
  let originalAmount = roundMoney(sellingPrice);
  let qualifyingAmount = roundMoney(sellingPrice);
  let minBasketMet = true;
  let discountAmount = 0;
  let netCollected = 0;
  let estimatedCost = roundMoney(unitCost);
  let isCostEstimate = false;
  let costAssumptionNote = 'Uses the exact product unit cost.';

  if (offer.type === 'bundle') {
    const items = offer.bundleItems ?? [];
    const hasItems = items.length > 0;
    const regularSum = hasItems
      ? roundMoney(items.reduce((sum, item) => sum + item.unitSellingPrice * item.quantity, 0))
      : roundMoney(sellingPrice);
    const itemsCostSum = hasItems
      ? roundMoney(items.reduce((sum, item) => sum + item.unitCost * item.quantity, 0))
      : roundMoney(unitCost);

    originalAmount = regularSum > 0 ? regularSum : roundMoney(sellingPrice);
    const bundlePrice = roundMoney(offer.bundlePrice ?? originalAmount);
    const requestedQualifying = roundMoney(offer.qualifyingBasketValue ?? bundlePrice);
    minBasketMet = requestedQualifying >= minBasketValue;
    qualifyingAmount = requestedQualifying;

    if (!hasItems) {
      isCostEstimate = true;
      costAssumptionNote =
        'Bundle add-on costs are not itemized; only the main product unit cost is counted. Add item costs for an exact margin check.';
      estimatedCost = roundMoney(unitCost);
    } else {
      const anyEstimated = items.some((item) => item.isCostEstimated);
      isCostEstimate = anyEstimated;
      costAssumptionNote = anyEstimated
        ? 'Includes one or more estimated bundle item costs.'
        : 'Uses itemized unit costs for all included bundle items.';
      estimatedCost = itemsCostSum;
    }

    if (qualifyingAmount > bundlePrice) {
      const ratio = originalAmount > 0 ? estimatedCost / originalAmount : unitCost / sellingPrice;
      const extraAmount = qualifyingAmount - bundlePrice;
      estimatedCost = roundMoney(estimatedCost + extraAmount * ratio);
      isCostEstimate = true;
      costAssumptionNote =
        'Order exceeds bundle price; extra basket items are estimated using the bundle cost ratio.';
    }

    if (minBasketMet) {
      discountAmount = roundMoney(Math.max(0, originalAmount - bundlePrice));
      netCollected = qualifyingAmount;
    } else {
      discountAmount = 0;
      netCollected = qualifyingAmount;
    }
  } else {
    const defaultQualifying = Math.max(sellingPrice, minBasketValue);
    qualifyingAmount = roundMoney(offer.qualifyingBasketValue ?? defaultQualifying);
    minBasketMet = qualifyingAmount >= minBasketValue;
    originalAmount = qualifyingAmount;

    if (qualifyingAmount > sellingPrice) {
      const costRatio = unitCost / sellingPrice;
      estimatedCost = roundMoney(qualifyingAmount * costRatio);
      isCostEstimate = true;
      costAssumptionNote =
        'Minimum/qualifying basket exceeds the single-item price; additional basket cost is estimated from this product’s cost ratio.';
    } else if (qualifyingAmount < sellingPrice) {
      const costRatio = unitCost / sellingPrice;
      estimatedCost = roundMoney(qualifyingAmount * costRatio);
      isCostEstimate = true;
      costAssumptionNote =
        'Qualifying amount is lower than the listed product price; cost is scaled proportionally as an estimate.';
    }

    if (minBasketMet) {
      if (offer.type === 'percentage') {
        const pct = Math.min(95, Math.max(0, offer.percentageOff ?? 0));
        const rawDiscount = qualifyingAmount * (pct / 100);
        const capped =
          offer.maxDiscountCap !== undefined ? Math.min(rawDiscount, offer.maxDiscountCap) : rawDiscount;
        discountAmount = roundMoney(Math.min(qualifyingAmount, capped));
      } else {
        const flat = Math.max(0, offer.flatAmountOff ?? 0);
        discountAmount = roundMoney(Math.min(qualifyingAmount, flat));
      }
    } else {
      discountAmount = 0;
    }

    netCollected = roundMoney(Math.max(0, qualifyingAmount - discountAmount));
  }

  const estimatedContribution = roundMoney(netCollected - estimatedCost);
  const postDiscountMarginPct =
    netCollected > 0 ? roundMoney((estimatedContribution / netCollected) * 100) : null;
  const safetyStatus = classifySafety(estimatedContribution, postDiscountMarginPct, marginFloorPct);

  let breakEvenOrders: number | null = 0;
  let breakEvenPossible = true;
  let breakEvenLabel = 'No promo spend entered';

  if (promoSpend > 0) {
    if (estimatedContribution > 0) {
      breakEvenOrders = Math.ceil(promoSpend / estimatedContribution);
      breakEvenPossible = true;
      breakEvenLabel = `${breakEvenOrders} order${breakEvenOrders === 1 ? '' : 's'} to recover ${formatCurrency(promoSpend, currency)} spend`;
    } else {
      breakEvenOrders = null;
      breakEvenPossible = false;
      breakEvenLabel = 'Not possible with this offer';
    }
  }

  const explanation = buildExplanation({
    offer,
    minBasketMet,
    minBasketValue,
    qualifyingAmount,
    originalAmount,
    discountAmount,
    netCollected,
    estimatedCost,
    estimatedContribution,
    postDiscountMarginPct,
    marginFloorPct,
    safetyStatus,
    currency,
  });

  const saferAlternatives =
    includeAlternatives && safetyStatus !== 'Healthy'
      ? buildSaferAlternatives({
          sellingPrice,
          unitCost,
          offer,
          qualifyingAmount,
          estimatedCost,
          promoSpend,
          marginFloorPct,
          currency,
        })
      : [];

  return {
    offerType: offer.type,
    originalAmount,
    qualifyingAmount,
    minBasketValue,
    minBasketMet,
    discountAmount,
    netCollected,
    estimatedCost,
    isCostEstimate,
    costAssumptionNote,
    estimatedContribution,
    postDiscountMarginPct,
    marginFloorPct,
    safetyStatus,
    promoSpend: roundMoney(promoSpend),
    breakEvenOrders,
    breakEvenPossible,
    breakEvenLabel,
    explanation,
    saferAlternatives,
  };
}

function buildExplanation(params: {
  offer: OfferSpec;
  minBasketMet: boolean;
  minBasketValue: number;
  qualifyingAmount: number;
  originalAmount: number;
  discountAmount: number;
  netCollected: number;
  estimatedCost: number;
  estimatedContribution: number;
  postDiscountMarginPct: number | null;
  marginFloorPct: number;
  safetyStatus: SafetyStatus;
  currency: CurrencyCode;
}): string {
  const {
    offer,
    minBasketMet,
    minBasketValue,
    qualifyingAmount,
    originalAmount,
    discountAmount,
    netCollected,
    estimatedCost,
    estimatedContribution,
    postDiscountMarginPct,
    marginFloorPct,
    safetyStatus,
    currency,
  } = params;

  const fmt = (v: number) => formatCurrency(v, currency);

  if (!minBasketMet) {
    return `Order amount (${fmt(qualifyingAmount)}) is below the ${fmt(minBasketValue)} minimum basket, so no discount applies. Net collected is ${fmt(netCollected)} minus ${fmt(estimatedCost)} cost = ${fmt(estimatedContribution)} kept.`;
  }

  const baseMath =
    offer.type === 'bundle'
      ? `Bundle collects ${fmt(netCollected)} (regularly ${fmt(originalAmount)}, saving shopper ${fmt(discountAmount)}) minus ${fmt(estimatedCost)} item cost = ${fmt(estimatedContribution)} kept`
      : `${fmt(qualifyingAmount)} minus ${fmt(discountAmount)} discount = ${fmt(netCollected)} collected; minus ${fmt(estimatedCost)} cost = ${fmt(estimatedContribution)} kept`;

  const marginPart =
    postDiscountMarginPct !== null ? ` (${postDiscountMarginPct}% post-offer margin)` : ' (0 collected)';

  if (safetyStatus === 'Loss-making') {
    return `${baseMath}${marginPart}. Warning: this offer loses or keeps nothing per order—reduce the discount or raise the price/minimum basket.`;
  }
  if (safetyStatus === 'Tight margin') {
    return `${baseMath}${marginPart}. Margin is positive but below your ${marginFloorPct}% safety floor, leaving little room for extras or promo spend.`;
  }
  return `${baseMath}${marginPart}. Safely above your ${marginFloorPct}% margin floor.`;
}

function buildSaferAlternatives(params: {
  sellingPrice: number;
  unitCost: number;
  offer: OfferSpec;
  qualifyingAmount: number;
  estimatedCost: number;
  promoSpend: number;
  marginFloorPct: number;
  currency: CurrencyCode;
}): SaferAlternative[] {
  const {
    sellingPrice,
    unitCost,
    offer,
    qualifyingAmount,
    estimatedCost,
    promoSpend,
    marginFloorPct,
    currency,
  } = params;

  const alternatives: SaferAlternative[] = [];
  const floorFraction = marginFloorPct / 100;
  const minSafeNet = estimatedCost > 0 ? estimatedCost / (1 - floorFraction) : 0;

  if (offer.type === 'bundle') {
    const recommendedBundlePrice = roundMoney(Math.max(minSafeNet, estimatedCost + 1));
    const safeBundle: OfferSpec = {
      ...offer,
      bundlePrice: recommendedBundlePrice,
      qualifyingBasketValue: recommendedBundlePrice,
    };
    const evalBundle = evaluateOffer({
      sellingPrice,
      unitCost,
      offer: safeBundle,
      promoSpend,
      marginFloorPct,
      currency,
      includeAlternatives: false,
    });
    if (evalBundle.estimatedContribution > 0) {
      alternatives.push({
        label: `Price bundle at ${formatCurrency(recommendedBundlePrice, currency)}`,
        reason: `Raises bundle price enough to target your ${marginFloorPct}% margin floor.`,
        offer: safeBundle,
        projectedMarginPct: evalBundle.postDiscountMarginPct,
        projectedContribution: evalBundle.estimatedContribution,
      });
    }
  } else {
    const maxSafeDiscount = qualifyingAmount - minSafeNet;
    if (maxSafeDiscount >= 1 && qualifyingAmount > 0) {
      const safePct = Math.max(1, Math.floor((maxSafeDiscount / qualifyingAmount) * 100));
      const cleanPct = safePct >= 10 ? Math.floor(safePct / 5) * 5 : safePct;
      const pctOffer: OfferSpec = {
        type: 'percentage',
        percentageOff: Math.max(1, cleanPct),
        minBasketValue: offer.minBasketValue,
        qualifyingBasketValue: qualifyingAmount,
      };
      const evalPct = evaluateOffer({
        sellingPrice,
        unitCost,
        offer: pctOffer,
        promoSpend,
        marginFloorPct,
        currency,
        includeAlternatives: false,
      });
      if (evalPct.estimatedContribution > 0) {
        alternatives.push({
          label: `Switch to ${pctOffer.percentageOff}% off`,
          reason: `Keeps net price at ${formatCurrency(evalPct.netCollected, currency)} and meets your ${marginFloorPct}% margin target.`,
          offer: pctOffer,
          projectedMarginPct: evalPct.postDiscountMarginPct,
          projectedContribution: evalPct.estimatedContribution,
        });
      }
    }

    // Check if raising minimum basket makes a flat discount safe (only mathematically possible when product base margin > floor)
    const baseCostRatio = unitCost / sellingPrice;
    const denominator = 1 - baseCostRatio - floorFraction;
    const flatValue = offer.type === 'flat' ? (offer.flatAmountOff ?? 0) : Math.round(qualifyingAmount * 0.1);
    if (flatValue > 0 && denominator > 0.02) {
      const neededBasketRaw = (flatValue * (1 - floorFraction)) / denominator;
      const neededBasket = Math.ceil(Math.max(sellingPrice * 1.25, neededBasketRaw) / 10) * 10;
      const basketOffer: OfferSpec = {
        type: 'flat',
        flatAmountOff: flatValue,
        minBasketValue: neededBasket,
        qualifyingBasketValue: neededBasket,
      };
      const evalBasket = evaluateOffer({
        sellingPrice,
        unitCost,
        offer: basketOffer,
        promoSpend,
        marginFloorPct,
        currency,
        includeAlternatives: false,
      });
      if (evalBasket.safetyStatus === 'Healthy') {
        alternatives.push({
          label: `${formatCurrency(flatValue, currency)} off on orders ≥ ${formatCurrency(neededBasket, currency)}`,
          reason: 'Protects unit margin by encouraging a larger basket before the flat discount triggers.',
          offer: basketOffer,
          projectedMarginPct: evalBasket.postDiscountMarginPct,
          projectedContribution: evalBasket.estimatedContribution,
        });
      }
    }
  }

  // Non-discount / gentle 5% fallback if base item allows it
  if (alternatives.length === 0) {
    const gentleOffer: OfferSpec = {
      type: 'flat',
      flatAmountOff: 0,
      minBasketValue: offer.minBasketValue,
      qualifyingBasketValue: sellingPrice,
    };
    const evalGentle = evaluateOffer({
      sellingPrice,
      unitCost,
      offer: gentleOffer,
      promoSpend,
      marginFloorPct,
      currency,
      includeAlternatives: false,
    });
    alternatives.push({
      label: 'Run a full-price spotlight (0 discount)',
      reason:
        'This item’s base margin is already near or below your floor—promote freshness, limited batch, or pairing instead of discounting.',
      offer: gentleOffer,
      projectedMarginPct: evalGentle.postDiscountMarginPct,
      projectedContribution: evalGentle.estimatedContribution,
    });
  }

  return alternatives;
}

export interface EvaluateRedemptionInput {
  orderAmount: number;
  offer: OfferSpec;
  product: Pick<ProductItem, 'sellingPrice' | 'unitCost'>;
}

export interface EvaluatedRedemptionMath {
  discountApplied: number;
  netCollected: number;
  estimatedProductCost: number;
  estimatedContribution: number;
  costEstimationBasis: CostEstimationBasis;
}

export function evaluateRedemption(input: EvaluateRedemptionInput): EvaluatedRedemptionMath {
  const { orderAmount, offer, product } = input;
  if (!Number.isFinite(orderAmount) || orderAmount <= 0) {
    throw new Error('Order amount must be greater than zero');
  }

  const minBasket = Math.max(0, offer.minBasketValue ?? 0);
  const qualifies = orderAmount >= minBasket;

  let discountApplied = 0;
  let estimatedProductCost = 0;
  let costEstimationBasis: CostEstimationBasis = 'target_product_cost_ratio';

  if (offer.type === 'bundle') {
    const items = offer.bundleItems ?? [];
    const regularSum =
      items.length > 0
        ? roundMoney(items.reduce((sum, item) => sum + item.unitSellingPrice * item.quantity, 0))
        : product.sellingPrice;
    const bundleCost =
      items.length > 0
        ? roundMoney(items.reduce((sum, item) => sum + item.unitCost * item.quantity, 0))
        : product.unitCost;
    const bundlePrice = offer.bundlePrice ?? regularSum;

    // For a recorded redemption at counter, orderAmount is the gross/collected order amount entered by staff.
    // If orderAmount matches regularSum, discount is regularSum - bundlePrice; if staff entered final bundlePrice, discount is 0 extra off orderAmount.
    if (qualifies && Math.abs(orderAmount - regularSum) < 0.01 && regularSum > bundlePrice) {
      discountApplied = roundMoney(regularSum - bundlePrice);
    } else {
      discountApplied = 0;
    }

    if (items.length > 0 && Math.abs(orderAmount - bundlePrice) < 0.01) {
      estimatedProductCost = bundleCost;
      costEstimationBasis = 'bundle_unit_cost';
    } else {
      const ratio = regularSum > 0 ? bundleCost / regularSum : product.unitCost / product.sellingPrice;
      estimatedProductCost = roundMoney(orderAmount * ratio);
      costEstimationBasis = items.length > 0 ? 'bundle_unit_cost' : 'target_product_cost_ratio';
    }
  } else {
    if (qualifies) {
      if (offer.type === 'percentage') {
        const pct = Math.min(95, Math.max(0, offer.percentageOff ?? 0));
        const raw = orderAmount * (pct / 100);
        const capped = offer.maxDiscountCap !== undefined ? Math.min(raw, offer.maxDiscountCap) : raw;
        discountApplied = roundMoney(Math.min(orderAmount, capped));
      } else {
        discountApplied = roundMoney(Math.min(orderAmount, Math.max(0, offer.flatAmountOff ?? 0)));
      }
    }

    if (Math.abs(orderAmount - product.sellingPrice) < 0.01) {
      estimatedProductCost = roundMoney(product.unitCost);
      costEstimationBasis = 'single_product_unit';
    } else {
      const ratio = product.unitCost / product.sellingPrice;
      estimatedProductCost = roundMoney(orderAmount * ratio);
      costEstimationBasis = 'target_product_cost_ratio';
    }
  }

  const netCollected = roundMoney(Math.max(0, orderAmount - discountApplied));
  const estimatedContribution = roundMoney(netCollected - estimatedProductCost);

  return {
    discountApplied,
    netCollected,
    estimatedProductCost,
    estimatedContribution,
    costEstimationBasis,
  };
}
