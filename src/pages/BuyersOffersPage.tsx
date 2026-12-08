import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Sparkles, Users } from 'lucide-react';
import { evaluateOffer, formatCurrency } from '@shared/domain/profitEngine';
import type { CampaignSuggestion, OfferSpec } from '@shared/schemas/domain';
import { useWorkspace } from '@/context/workspaceStore';
import { evaluateOfferApi } from '@/services/apiClient';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Field } from '@/components/ui/Field';
import { INPUT_CLASSES } from '@/components/ui/inputStyles';
import { ProfitCheckPanel } from '@/components/workflow/ProfitCheckPanel';

export function BuyersOffersPage() {
  const {
    mode,
    profile,
    products,
    segments,
    lastSuggestions,
    generateSuggestions,
    setCampaignDraft,
  } = useWorkspace();
  const navigate = useNavigate();
  const [selectedProductId, setSelectedProductId] = useState<string>(products[0]?.id ?? '');
  const [generating, setGenerating] = useState(false);
  const [sugError, setSugError] = useState('');

  const activeProduct = products.find((p) => p.id === selectedProductId) ?? products[0];

  const defaultSuggestions: CampaignSuggestion[] = useMemo(() => {
    if (!profile || !activeProduct) return [];
    const offers: OfferSpec[] = [
      { type: 'percentage', percentageOff: 10, minBasketValue: activeProduct.sellingPrice },
      {
        type: 'flat',
        flatAmountOff: Math.max(20, Math.round(activeProduct.sellingPrice * 0.12)),
        minBasketValue: Math.ceil((activeProduct.sellingPrice * 1.5) / 10) * 10,
      },
      {
        type: 'flat',
        flatAmountOff: 0,
        minBasketValue: 0,
        qualifyingBasketValue: activeProduct.sellingPrice,
      },
    ];
    return [
      {
        id: 'sug-1',
        title: `Slow-Hour Feature: ${activeProduct.name}`,
        objective: 'Bring weekday off-peak visits while keeping unit margin safe',
        productId: activeProduct.id,
        productName: activeProduct.name,
        targetSegmentName: segments[0]?.name ?? 'Nearby Regulars',
        whySegmentCares: 'Gives nearby regulars an easy reason to stop by during quieter hours.',
        channel: 'WhatsApp',
        timingNote: profile.slowHoursNote || 'General advice: Weekdays 3:00 PM – 5:30 PM',
        timingBasis: profile.slowHoursNote ? 'shop_hours' : 'general_advice',
        recommendedOffer: offers[0],
        offerSummary: `10% off (orders ≥ ${formatCurrency(activeProduct.sellingPrice, profile.currency)})`,
        isNonDiscount: false,
        callToAction: 'Show coupon code at billing',
        whyThisIdea: 'Light incentive verified against unit cost.',
        evaluation: evaluateOffer({
          sellingPrice: activeProduct.sellingPrice,
          unitCost: activeProduct.unitCost,
          offer: offers[0],
          marginFloorPct: profile.marginFloorPct,
          currency: profile.currency,
        }),
      },
      {
        id: 'sug-2',
        title: `Higher-Basket Offer: ${activeProduct.name}`,
        objective: 'Lift average order value before a flat discount triggers',
        productId: activeProduct.id,
        productName: activeProduct.name,
        targetSegmentName: segments[1]?.name ?? 'Value-Conscious Shoppers',
        whySegmentCares: 'Clear rupee saving when adding a companion item.',
        channel: 'Storefront',
        timingNote: 'General advice: Friday evening through Sunday',
        timingBasis: 'general_advice',
        recommendedOffer: offers[1],
        offerSummary: `${formatCurrency(offers[1].flatAmountOff ?? 20, profile.currency)} off orders ≥ ${formatCurrency(offers[1].minBasketValue, profile.currency)}`,
        isNonDiscount: false,
        callToAction: 'Add a second item to reach minimum bill',
        whyThisIdea: 'Minimum basket protects profit margin per order.',
        evaluation: evaluateOffer({
          sellingPrice: activeProduct.sellingPrice,
          unitCost: activeProduct.unitCost,
          offer: offers[1],
          marginFloorPct: profile.marginFloorPct,
          currency: profile.currency,
        }),
      },
      {
        id: 'sug-3',
        title: `Zero-Discount Spotlight: ${activeProduct.name}`,
        objective: 'Build awareness without cutting price',
        productId: activeProduct.id,
        productName: activeProduct.name,
        targetSegmentName: segments[2]?.name ?? 'First-Time Visitors',
        whySegmentCares: 'Spotlights freshness and quality rather than competing on discounts.',
        channel: 'Instagram',
        timingNote: 'General advice: Morning peak hours',
        timingBasis: 'general_advice',
        recommendedOffer: offers[2],
        offerSummary: 'Full-price spotlight',
        isNonDiscount: true,
        callToAction: 'Mention the spotlight code at billing',
        whyThisIdea: 'Protects 100% of unit margin on tighter-margin items.',
        evaluation: evaluateOffer({
          sellingPrice: activeProduct.sellingPrice,
          unitCost: activeProduct.unitCost,
          offer: offers[2],
          marginFloorPct: profile.marginFloorPct,
          currency: profile.currency,
        }),
      },
    ];
  }, [profile, activeProduct, segments]);

  if (!profile) {
    return (
      <Card>
        <p className="text-[16px] sm:text-[17px] leading-[1.5] text-[#5C5763]">
          Complete your shop profile in{' '}
          <Link to="/shop" className="underline font-bold text-[#020202]">
            Your Shop
          </Link>{' '}
          first.
        </p>
      </Card>
    );
  }

  const displayedSuggestions =
    lastSuggestions && lastSuggestions.items[0]?.productId === activeProduct?.id
      ? lastSuggestions.items
      : defaultSuggestions;

  const handleGenerate = async () => {
    if (!activeProduct || generating) return;
    setSugError('');
    setGenerating(true);
    try {
      await generateSuggestions(activeProduct.id);
    } catch (err) {
      setSugError(err instanceof Error ? err.message : 'Unable to generate suggestions.');
    } finally {
      setGenerating(false);
    }
  };

  const chooseCampaignSuggestion = (sug: CampaignSuggestion) => {
    setCampaignDraft({
      name: sug.title,
      goal: sug.objective,
      productId: sug.productId,
      targetSegmentName: sug.targetSegmentName,
      channel: sug.channel,
      timingNote: sug.timingNote,
      offer: sug.recommendedOffer,
      promoSpend: 0,
    });
    navigate('/campaigns');
  };

  const handleApplyFromProfitCheck = async (payload: {
    productId: string;
    offer: OfferSpec;
    promoSpend: number;
  }) => {
    const prod = products.find((p) => p.id === payload.productId);
    if (prod && (mode === 'demo' || mode === 'authenticated')) {
      try {
        await evaluateOfferApi(mode, {
          productId: prod.id,
          sellingPrice: prod.sellingPrice,
          unitCost: prod.unitCost,
          offer: payload.offer,
          promoSpend: payload.promoSpend,
          marginFloorPct: profile.marginFloorPct,
        });
      } catch {
        // Proceed with draft; createCampaign validates server-side as well
      }
    }
    setCampaignDraft({
      name: prod ? `${prod.name} Promotion` : 'New Shop Promotion',
      goal: 'Drive profitable orders with a tracked coupon code',
      productId: payload.productId,
      targetSegmentName: segments[0]?.name ?? 'Nearby Regulars',
      channel: 'WhatsApp',
      timingNote: profile.slowHoursNote || 'All operating hours',
      offer: payload.offer,
      promoSpend: payload.promoSpend,
    });
    navigate('/campaigns');
  };

  return (
    <div className="space-y-7">
      <Card ariaLabel="Potential customer groups">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E9E5ED] pb-4">
          <div className="space-y-1 max-w-2xl">
            <div className="flex items-center gap-2">
              <Users className="h-5 w-5 text-[#020202]" aria-hidden="true" />
              <h2 className="text-[22px] sm:text-[24px] font-bold leading-snug text-[#020202]">
                Potential Customer Groups
              </h2>
            </div>
            <p className="text-[16px] sm:text-[17px] leading-[1.5] text-[#5C5763]">
              Explainable buyer segments based on your shop profile and recorded coupon redemptions.
              No personal demographic guesses.
            </p>
          </div>
          {lastSuggestions && (
            <Badge tone={lastSuggestions.aiSource === 'live' ? 'green' : 'neutral'}>
              {lastSuggestions.aiSource === 'live'
                ? 'AI: Live Gemini'
                : 'AI: Built-in Fallback'}
            </Badge>
          )}
        </div>

        <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
          {segments.map((seg) => (
            <article
              key={seg.id}
              className="rounded-2xl border border-[#E9E5ED] bg-[#F7F5F9] p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge tone={seg.evidenceLabel === 'Observed pattern' ? 'green' : 'purple'}>
                    {seg.evidenceLabel}
                  </Badge>
                  <Badge tone="neutral">{seg.preferredChannel}</Badge>
                </div>
                <h3 className="text-[19px] sm:text-[20px] font-bold leading-snug text-[#020202]">
                  {seg.name}
                </h3>
                <p className="text-[16px] leading-[1.5] text-[#5C5763]">{seg.fitReason}</p>
                <p className="text-[16px] leading-[1.5] text-[#020202]">
                  <strong>Motivation:</strong> {seg.motivation}
                </p>
                <p className="text-[16px] leading-[1.5] text-[#5C5763]">
                  <strong>Message angle:</strong> {seg.messageAngle}
                </p>
              </div>
              <p className="text-[14px] font-bold uppercase tracking-wide text-[#5C5763] pt-2 border-t border-[#E9E5ED]">
                Suggested product: {seg.suggestedProductName}
                {seg.observedRedemptionsCount !== undefined
                  ? ` • ${seg.observedRedemptionsCount} redemptions`
                  : ''}
              </p>
            </article>
          ))}
        </div>
      </Card>

      <Card ariaLabel="Campaign suggestions">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E9E5ED] pb-5">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-[#020202]" aria-hidden="true" />
              <h2 className="text-[22px] sm:text-[24px] font-bold leading-snug text-[#020202]">
                Campaign Ideas for Your Product
              </h2>
            </div>
            <p className="text-[16px] sm:text-[17px] leading-[1.5] text-[#5C5763]">
              Three distinct options, each re-verified by the server profit engine.
            </p>
          </div>
          {products.length > 0 && (
            <div className="flex flex-wrap items-end gap-3 w-full sm:w-auto">
              <div className="w-full sm:w-76">
                <Field id="bo-product" label="Pick product for ideas">
                  <select
                    id="bo-product"
                    className={INPUT_CLASSES}
                    value={activeProduct?.id ?? ''}
                    onChange={(e) => setSelectedProductId(e.target.value)}
                  >
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({formatCurrency(p.sellingPrice, profile.currency)})
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
              <Button
                variant="primary"
                disabled={generating || !activeProduct}
                onClick={() => void handleGenerate()}
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <span>{generating ? 'Generating...' : 'Generate Ideas'}</span>
              </Button>
            </div>
          )}
        </div>

        {sugError && (
          <p
            role="alert"
            className="mt-5 rounded-xl border border-[#F49738] bg-[#FDEBD7] px-4 py-3 text-[15px] font-bold"
          >
            {sugError}
          </p>
        )}

        <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-2">
          {displayedSuggestions.map((sug) => (
            <article
              key={sug.id}
              className="rounded-2xl border border-[#E9E5ED] bg-[#F7F5F9] p-5 flex flex-col justify-between gap-5"
            >
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="neutral">{sug.channel}</Badge>
                  <Badge
                    tone={
                      sug.evaluation.safetyStatus === 'Healthy'
                        ? 'green'
                        : sug.evaluation.safetyStatus === 'Tight margin'
                          ? 'orange'
                          : 'danger'
                    }
                  >
                    {sug.evaluation.safetyStatus}
                  </Badge>
                  {sug.isNonDiscount && <Badge tone="purple">Non-discount</Badge>}
                </div>
                <h3 className="text-[19px] sm:text-[20px] font-bold leading-snug text-[#020202]">
                  {sug.title}
                </h3>
                <p className="text-[16px] leading-[1.5] text-[#020202]">
                  <strong>Goal:</strong> {sug.objective}
                </p>
                <p className="text-[16px] leading-[1.5] text-[#5C5763]">
                  <strong>Audience:</strong> {sug.targetSegmentName} — {sug.whySegmentCares}
                </p>
                <p className="text-[16px] leading-[1.5] text-[#020202]">
                  <strong>Offer:</strong> {sug.offerSummary} • Keeps{' '}
                  <strong>
                    {formatCurrency(sug.evaluation.estimatedContribution, profile.currency)}
                  </strong>
                  /order
                </p>
                <p className="text-[15px] leading-[1.5] text-[#5C5763]">
                  <strong>Timing:</strong> {sug.timingNote}
                </p>
                <p className="rounded-xl bg-white p-3.5 text-[15px] sm:text-[16px] leading-[1.5] text-[#020202] border border-[#E9E5ED]">
                  <strong>Why this idea?</strong> {sug.whyThisIdea}
                </p>
              </div>
              <Button variant="primary" fullWidth onClick={() => chooseCampaignSuggestion(sug)}>
                <span>Use in Create Campaign</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </article>
          ))}
        </div>
      </Card>

      <ProfitCheckPanel
        products={products}
        currency={profile.currency}
        marginFloorPct={profile.marginFloorPct}
        selectedProductId={activeProduct?.id}
        onApplyToCampaign={(p) => void handleApplyFromProfitCheck(p)}
      />
    </div>
  );
}
