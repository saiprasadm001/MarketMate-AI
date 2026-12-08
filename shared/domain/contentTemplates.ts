import type {
  BusinessProfile,
  CampaignContent,
  CurrencyCode,
  OfferSpec,
  ProductItem,
} from '../schemas/domain.js';
import { formatCurrency } from './profitEngine.js';

export function describeOfferSummary(offer: OfferSpec, currency: CurrencyCode): string {
  if (offer.type === 'percentage') {
    const pct = offer.percentageOff ?? 0;
    return pct === 0
      ? 'Full-price spotlight'
      : `${pct}% off${offer.minBasketValue > 0 ? ` (orders ≥ ${formatCurrency(offer.minBasketValue, currency)})` : ''}`;
  }
  if (offer.type === 'flat') {
    const flat = offer.flatAmountOff ?? 0;
    return flat === 0
      ? 'Full-price spotlight'
      : `${formatCurrency(flat, currency)} off${offer.minBasketValue > 0 ? ` (orders ≥ ${formatCurrency(offer.minBasketValue, currency)})` : ''}`;
  }
  return `Combo at ${formatCurrency(offer.bundlePrice ?? 0, currency)}`;
}

/**
 * Generates a unique versioned coupon code <= 24 chars without silently truncating the V-suffix.
 */
export function buildNextVersionCouponCode(
  baseCode: string,
  nextVersion: number,
  existingActiveCodes: Iterable<string> = [],
): string {
  const cleaned = baseCode
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .replace(/_?V\d+$/, '') || 'LOCAL';
  const suffix = `V${Math.max(2, Math.floor(nextVersion))}`;
  const maxPrefixLen = Math.max(1, 24 - suffix.length);
  const candidate = `${cleaned.slice(0, maxPrefixLen)}${suffix}`;

  const taken = new Set(Array.from(existingActiveCodes, (c) => c.trim().toUpperCase()));
  if (!taken.has(candidate)) {
    return candidate;
  }

  for (let i = 2; i <= 99; i += 1) {
    const disambig = `${suffix}_${i}`;
    const altPrefixLen = Math.max(1, 24 - disambig.length);
    const alt = `${cleaned.slice(0, altPrefixLen)}${disambig}`;
    if (!taken.has(alt)) {
      return alt;
    }
  }
  return candidate;
}

export interface DeterministicContentParams {
  profile: Pick<BusinessProfile, 'name' | 'area' | 'currency'>;
  product: Pick<ProductItem, 'name' | 'sellingPrice'>;
  targetSegmentName: string;
  couponCode: string;
  offer: OfferSpec;
  validityDays: number;
  refineAction?: 'generate' | 'shorten' | 'friendly' | 'premium' | 'urgent';
}

export function buildDeterministicCampaignContent(
  params: DeterministicContentParams,
): CampaignContent {
  const { profile, product, targetSegmentName, couponCode, offer, validityDays } = params;
  const refineAction = params.refineAction ?? 'generate';
  const offerText = describeOfferSummary(offer, profile.currency);
  const priceText = formatCurrency(product.sellingPrice, profile.currency);

  if (refineAction === 'shorten') {
    return {
      whatsapp: `${profile.name} (${profile.area}): ${product.name} (${priceText}) — ${offerText}. Show code ${couponCode} at billing (valid ${validityDays} days).`,
      instagram: `${product.name} at ${profile.name}, ${profile.area}. ${offerText} with code ${couponCode}. #SupportLocal`,
      storefront: `${product.name} • ${offerText} • Code: ${couponCode}`,
      posterHeadline: `${product.name.toUpperCase()}`,
      posterSubline: `${offerText} • Code: ${couponCode}`,
      lastDayReminder: `Last day for ${couponCode} at ${profile.name}! ${offerText}.`,
      shortVideoIdea: `10-second counter clip showing ${product.name} and coupon code ${couponCode}.`,
    };
  }

  const opener =
    refineAction === 'urgent'
      ? `Limited-time local offer (${validityDays} days)!`
      : refineAction === 'premium'
        ? `Handcrafted at ${profile.name}:`
        : 'Hi neighbor!';

  return {
    whatsapp: `${opener} Visit ${profile.name} in ${profile.area} for ${product.name} (${priceText}) — ${offerText}. Mention code ${couponCode} at the counter.`,
    instagram: `Fresh at ${profile.name} (${profile.area}): ${product.name}. ${offerText} for ${targetSegmentName} when you share code ${couponCode} at billing. #LocalShop`,
    storefront: `${product.name} • ${offerText} • Valid ${validityDays} days • Ask for code ${couponCode}`,
    posterHeadline:
      offerText === 'Full-price spotlight'
        ? `TRY ${product.name.toUpperCase()}`
        : offerText.toUpperCase(),
    posterSubline: `${product.name} at ${profile.name} • Show code ${couponCode}`,
    lastDayReminder: `Final day for code ${couponCode} at ${profile.name} (${profile.area})! ${offerText} ends today.`,
    shortVideoIdea: `15-second clip: feature ${product.name} on the counter and end with coupon code ${couponCode}.`,
  };
}
