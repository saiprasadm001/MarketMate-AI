import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Megaphone,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import {
  buildDeterministicCampaignContent,
  describeOfferSummary,
} from '@shared/domain/contentTemplates';
import { evaluateOffer, formatCurrency } from '@shared/domain/profitEngine';
import type { ChannelType, OfferSpec } from '@shared/schemas/domain';
import { useWorkspace } from '@/context/workspaceStore';
import { buildCouponQrUrl } from '@/services/qrUrl';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Field } from '@/components/ui/Field';
import { INPUT_CLASSES } from '@/components/ui/inputStyles';

function describeOffer(offer: OfferSpec, currency: 'INR' | 'USD' | 'EUR' | 'GBP'): string {
  return describeOfferSummary(offer, currency);
}

export function CampaignsPage() {
  const {
    profile,
    products,
    segments,
    campaignDraft,
    generateContent,
    createCampaign,
  } = useWorkspace();
  const navigate = useNavigate();

  const initialProduct =
    products.find((p) => p.id === campaignDraft?.productId) ?? products[0];

  const [name, setName] = useState(
    campaignDraft?.name ?? (initialProduct ? `${initialProduct.name} Offer` : 'Neighborhood Offer'),
  );
  const [goal, setGoal] = useState(
    campaignDraft?.goal ?? 'Bring steady local orders while keeping healthy margin',
  );
  const [productId, setProductId] = useState(initialProduct?.id ?? '');
  const [targetSegmentName, setTargetSegmentName] = useState(
    campaignDraft?.targetSegmentName ?? segments[0]?.name ?? 'Nearby Regulars',
  );
  const [channel, setChannel] = useState<ChannelType>(campaignDraft?.channel ?? 'WhatsApp');
  const [timingNote, setTimingNote] = useState(
    campaignDraft?.timingNote ?? profile?.slowHoursNote ?? 'All operating hours',
  );
  const [couponCode, setCouponCode] = useState(campaignDraft?.couponCode ?? 'LOCAL10');
  const [promoSpend, setPromoSpend] = useState(String(campaignDraft?.promoSpend ?? 0));
  const [validityDays, setValidityDays] = useState('14');
  const [offer, setOffer] = useState<OfferSpec>(
    campaignDraft?.offer ?? {
      type: 'percentage',
      percentageOff: 10,
      minBasketValue: initialProduct?.sellingPrice ?? 150,
    },
  );
  const [overrideReason, setOverrideReason] = useState('');
  const [customQrUrl, setCustomQrUrl] = useState('');

  const selectedProduct = products.find((p) => p.id === productId) ?? products[0];
  const offerSummary = profile ? describeOffer(offer, profile.currency) : '';

  const [whatsappCopy, setWhatsappCopy] = useState(() =>
    profile && selectedProduct
      ? `Hi neighbor! Visit ${profile.name} (${profile.area}) for ${selectedProduct.name} — ${describeOffer(offer, profile.currency)}. Show coupon code ${campaignDraft?.couponCode ?? 'LOCAL10'} at billing.`
      : '',
  );
  const [instagramCopy, setInstagramCopy] = useState(() =>
    profile && selectedProduct
      ? `Fresh from ${profile.name} in ${profile.area}: ${selectedProduct.name}. ${describeOffer(offer, profile.currency)} with code ${campaignDraft?.couponCode ?? 'LOCAL10'} at the counter. #LocalBusiness`
      : '',
  );
  const [storefrontCopy, setStorefrontCopy] = useState(() =>
    selectedProduct
      ? `${selectedProduct.name}: ${describeOffer(offer, profile?.currency ?? 'INR')} • Mention code ${campaignDraft?.couponCode ?? 'LOCAL10'}`
      : '',
  );
  const [posterHeadline, setPosterHeadline] = useState(
    selectedProduct ? selectedProduct.name.toUpperCase() : 'TODAY AT OUR SHOP',
  );
  const [posterSubline, setPosterSubline] = useState(
    `${offerSummary} • Code: ${campaignDraft?.couponCode ?? 'LOCAL10'}`,
  );
  const [lastDayReminder, setLastDayReminder] = useState(
    `Last day to use code ${campaignDraft?.couponCode ?? 'LOCAL10'} at billing before this offer closes!`,
  );

  const lastSyncedDraftRef = useRef<typeof campaignDraft>(campaignDraft);

  useEffect(() => {
    if (!campaignDraft || lastSyncedDraftRef.current === campaignDraft) return;
    lastSyncedDraftRef.current = campaignDraft;
    const draftProd = products.find((p) => p.id === campaignDraft.productId) ?? products[0];
    setName(campaignDraft.name);
    setGoal(campaignDraft.goal);
    if (draftProd) setProductId(draftProd.id);
    const segmentLabel = campaignDraft.targetSegmentName ?? segments[0]?.name ?? 'Nearby Regulars';
    setTargetSegmentName(segmentLabel);
    setChannel(campaignDraft.channel);
    setTimingNote(campaignDraft.timingNote ?? profile?.slowHoursNote ?? 'All operating hours');
    const nextCode = campaignDraft.couponCode ?? 'LOCAL10';
    setCouponCode(nextCode);
    setPromoSpend(String(campaignDraft.promoSpend));
    setOffer(campaignDraft.offer);
    setAiSource(null);
    if (profile && draftProd) {
      const nextCopy = buildDeterministicCampaignContent({
        profile,
        product: draftProd,
        targetSegmentName: segmentLabel,
        couponCode: nextCode,
        offer: campaignDraft.offer,
        validityDays: 14,
      });
      setWhatsappCopy(nextCopy.whatsapp);
      setInstagramCopy(nextCopy.instagram);
      setStorefrontCopy(nextCopy.storefront);
      setPosterHeadline(nextCopy.posterHeadline);
      setPosterSubline(nextCopy.posterSubline);
      setLastDayReminder(nextCopy.lastDayReminder);
    }
  }, [campaignDraft, products, profile, segments]);

  const [aiSource, setAiSource] = useState<'live' | 'fallback' | null>(null);
  const [generatingCopy, setGeneratingCopy] = useState(false);
  const [savingCampaign, setSavingCampaign] = useState(false);
  const [downloadingPoster, setDownloadingPoster] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copyFeedback, setCopyFeedback] = useState('');
  const [saveError, setSaveError] = useState('');

  const cleanCode = couponCode.toUpperCase().replace(/[^A-Z0-9_-]/g, '');

  const qrInfo = useMemo(
    () =>
      buildCouponQrUrl(
        profile?.name ?? 'Local Shop',
        cleanCode || 'LOCAL10',
        customQrUrl,
      ),
    [profile?.name, cleanCode, customQrUrl],
  );

  useEffect(() => {
    let active = true;
    void import('@/services/posterExport')
      .then((m) => m.generateQrDataUrl(qrInfo.url))
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [qrInfo.url]);

  const evaluation = useMemo(() => {
    if (!profile || !selectedProduct) return null;
    return evaluateOffer({
      sellingPrice: selectedProduct.sellingPrice,
      unitCost: selectedProduct.unitCost,
      offer,
      promoSpend: Math.max(0, Number(promoSpend) || 0),
      marginFloorPct: profile.marginFloorPct,
      currency: profile.currency,
    });
  }, [profile, selectedProduct, offer, promoSpend]);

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

  const whatsappShareUrl = `https://wa.me/?text=${encodeURIComponent(whatsappCopy)}`;

  const copyText = async (label: string, text: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      }
      setCopyFeedback(`${label} copied to clipboard.`);
    } catch {
      setCopyFeedback(`Select and copy the ${label} text directly.`);
    }
  };

  const handleGenerateContent = async (
    refineAction: 'generate' | 'shorten' | 'friendly' | 'premium' | 'urgent',
  ) => {
    if (!selectedProduct || generatingCopy) return;
    if (cleanCode.length < 3) {
      setSaveError('Enter a coupon code of at least 3 letters/numbers before generating copy.');
      return;
    }
    setSaveError('');
    setGeneratingCopy(true);
    try {
      const res = await generateContent({
        productId: selectedProduct.id,
        campaignName: name.trim() || `${selectedProduct.name} Campaign`,
        goal: goal.trim() || 'Drive profitable local sales',
        targetSegmentName: targetSegmentName.trim() || 'Nearby Regulars',
        channel,
        couponCode: cleanCode,
        offer,
        validityDays: Math.max(1, Math.min(365, Number(validityDays) || 14)),
        refineAction,
        platformOnly: 'all',
      });
      setWhatsappCopy(res.content.whatsapp);
      setInstagramCopy(res.content.instagram);
      setStorefrontCopy(res.content.storefront);
      setPosterHeadline(res.content.posterHeadline);
      setPosterSubline(res.content.posterSubline);
      setLastDayReminder(res.content.lastDayReminder);
      setAiSource(res.aiSource);
      setCopyFeedback(
        res.aiSource === 'live'
          ? 'Generated fresh copy with Gemini.'
          : 'Generated copy using deterministic fallback templates.',
      );
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Unable to generate content.');
    } finally {
      setGeneratingCopy(false);
    }
  };

  const handleDownloadPoster = async () => {
    if (downloadingPoster) return;
    setSaveError('');
    setDownloadingPoster(true);
    try {
      const { renderPosterPngDataUrl, triggerPngDownload } = await import('@/services/posterExport');
      const pngUrl = await renderPosterPngDataUrl({
        shopName: profile.name,
        area: profile.area,
        headline: posterHeadline.trim() || 'LOCAL OFFER',
        subline: posterSubline.trim() || offerSummary,
        couponCode: cleanCode || 'LOCAL10',
        validityDays: Math.max(1, Math.min(365, Number(validityDays) || 14)),
        qrTargetUrl: qrInfo.url,
        qrCaption: qrInfo.description,
      });
      triggerPngDownload(pngUrl, `${(cleanCode || 'marketmate').toLowerCase()}-poster.png`);
      setCopyFeedback('Downloaded PNG poster with embedded QR code.');
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Could not export PNG poster.');
    } finally {
      setDownloadingPoster(false);
    }
  };

  const handleSaveCampaign = async (e: FormEvent) => {
    e.preventDefault();
    if (savingCampaign) return;
    setSaveError('');
    if (!selectedProduct || !evaluation) {
      setSaveError('Add a product in Your Shop before saving a campaign.');
      return;
    }
    if (cleanCode.length < 3) {
      setSaveError('Coupon code must be at least 3 letters/numbers (A–Z, 0–9).');
      return;
    }
    if (evaluation.safetyStatus === 'Loss-making' && overrideReason.trim().length < 5) {
      setSaveError(
        'This offer is loss-making. Enter an explicit override reason (or adjust the offer in Buyers & Offers) before saving.',
      );
      return;
    }

    setSavingCampaign(true);
    try {
      await createCampaign({
        name: name.trim(),
        goal: goal.trim(),
        productId: selectedProduct.id,
        targetSegmentName: targetSegmentName.trim(),
        channel,
        timingNote: timingNote.trim(),
        offer,
        couponCode: cleanCode,
        promoSpend: Math.max(0, Number(promoSpend) || 0),
        validityDays: Math.max(1, Math.min(365, Number(validityDays) || 14)),
        parentCampaignId: campaignDraft?.parentCampaignId,
        overrideReason:
          evaluation.safetyStatus === 'Loss-making' ? overrideReason.trim() : undefined,
        content: {
          whatsapp: whatsappCopy.trim(),
          instagram: instagramCopy.trim(),
          storefront: storefrontCopy.trim(),
          posterHeadline: posterHeadline.trim(),
          posterSubline: posterSubline.trim(),
          lastDayReminder: lastDayReminder.trim(),
        },
      });
      navigate('/sales-improve');
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Unable to save campaign.');
    } finally {
      setSavingCampaign(false);
    }
  };

  return (
    <form onSubmit={(e) => void handleSaveCampaign(e)} className="space-y-7">
      <Card ariaLabel="Campaign details and margin summary">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E9E5ED] pb-4">
          <div className="space-y-1 max-w-2xl">
            <div className="flex items-center gap-2">
              <Megaphone className="h-5 w-5 text-[#020202]" aria-hidden="true" />
              <h2 className="text-[22px] sm:text-[24px] font-bold leading-snug text-[#020202]">
                Campaign Setup
              </h2>
            </div>
            <p className="text-[16px] sm:text-[17px] leading-[1.5] text-[#5C5763]">
              Review your offer, customize every message below, download a QR poster, and save your coupon code.
            </p>
          </div>
          {aiSource && (
            <Badge tone={aiSource === 'live' ? 'green' : 'neutral'}>
              {aiSource === 'live' ? 'AI: Live Gemini' : 'AI: Built-in Fallback'}
            </Badge>
          )}
        </div>

        <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Field id="cp-name" label="Campaign name" required>
            <input
              id="cp-name"
              type="text"
              className={INPUT_CLASSES}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </Field>
          <Field id="cp-product" label="Product / Service">
            <select
              id="cp-product"
              className={INPUT_CLASSES}
              value={selectedProduct?.id ?? ''}
              onChange={(e) => setProductId(e.target.value)}
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({formatCurrency(p.sellingPrice, profile.currency)})
                </option>
              ))}
            </select>
          </Field>
          <Field id="cp-goal" label="Goal" required>
            <input
              id="cp-goal"
              type="text"
              className={INPUT_CLASSES}
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
            />
          </Field>
          <Field id="cp-seg" label="Target customer group" required>
            <input
              id="cp-seg"
              type="text"
              className={INPUT_CLASSES}
              value={targetSegmentName}
              onChange={(e) => setTargetSegmentName(e.target.value)}
            />
          </Field>
          <Field id="cp-channel" label="Primary channel">
            <select
              id="cp-channel"
              className={INPUT_CLASSES}
              value={channel}
              onChange={(e) => setChannel(e.target.value as ChannelType)}
            >
              <option value="WhatsApp">WhatsApp</option>
              <option value="Instagram">Instagram</option>
              <option value="Storefront">Storefront</option>
              <option value="Walk-In">Walk-In</option>
              <option value="Other">Other</option>
            </select>
          </Field>
          <Field id="cp-code" label="Coupon code" hint="Uppercase letters/numbers, e.g. BREW40">
            <input
              id="cp-code"
              type="text"
              maxLength={24}
              className={INPUT_CLASSES}
              value={couponCode}
              onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
            />
          </Field>
          <Field id="cp-timing" label="When it runs">
            <input
              id="cp-timing"
              type="text"
              className={INPUT_CLASSES}
              value={timingNote}
              onChange={(e) => setTimingNote(e.target.value)}
            />
          </Field>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field id="cp-spend" label={`Promo spend (${profile.currency})`}>
              <input
                id="cp-spend"
                type="number"
                min={0}
                className={INPUT_CLASSES}
                value={promoSpend}
                onChange={(e) => setPromoSpend(e.target.value)}
              />
            </Field>
            <Field id="cp-days" label="Validity (days)">
              <input
                id="cp-days"
                type="number"
                min={1}
                max={365}
                className={INPUT_CLASSES}
                value={validityDays}
                onChange={(e) => setValidityDays(e.target.value)}
              />
            </Field>
          </div>
        </div>

        {evaluation && (
          <div className="mt-6 rounded-xl border border-[#E9E5ED] bg-[#F7F5F9] p-5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[18px] font-bold text-[#020202]">Offer summary: {offerSummary}</p>
              <Badge
                tone={
                  evaluation.safetyStatus === 'Healthy'
                    ? 'green'
                    : evaluation.safetyStatus === 'Tight margin'
                      ? 'orange'
                      : 'danger'
                }
              >
                {evaluation.safetyStatus}
              </Badge>
            </div>
            <p className="text-[16px] leading-[1.5] text-[#5C5763]">{evaluation.explanation}</p>

            {evaluation.safetyStatus === 'Loss-making' && (
              <div className="rounded-xl border border-[#F49738] bg-[#FDEBD7] p-4 space-y-2.5">
                <p className="flex items-center gap-2 text-[15px] font-bold text-[#020202]">
                  <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Loss-making offer override required before saving:</span>
                </p>
                <Field id="cp-override" label="Why are you still running this loss-making offer?">
                  <input
                    id="cp-override"
                    type="text"
                    placeholder="e.g., Clearing perishable stock today"
                    className={INPUT_CLASSES}
                    value={overrideReason}
                    onChange={(e) => setOverrideReason(e.target.value)}
                  />
                </Field>
              </div>
            )}
          </div>
        )}
      </Card>

      <Card ariaLabel="Editable promotional content and poster export">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E9E5ED] pb-4">
          <div className="space-y-1 max-w-2xl">
            <h2 className="text-[22px] sm:text-[24px] font-bold leading-snug text-[#020202]">
              Editable Promotional Copy
            </h2>
            <p className="text-[16px] sm:text-[17px] leading-[1.5] text-[#5C5763]">
              Edit any message before copying or opening WhatsApp. MarketMate never claims to auto-post.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Button
              variant="primary"
              disabled={generatingCopy}
              onClick={() => void handleGenerateContent('generate')}
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>{generatingCopy ? 'Generating...' : 'Generate Copy'}</span>
            </Button>
            <Button
              variant="secondary"
              disabled={generatingCopy}
              onClick={() => void handleGenerateContent('shorten')}
            >
              Shorten
            </Button>
            <Button
              variant="secondary"
              disabled={generatingCopy}
              onClick={() => void handleGenerateContent('urgent')}
            >
              Urgent Tone
            </Button>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="space-y-3">
            <Field id="cp-wa" label="WhatsApp message">
              <textarea
                id="cp-wa"
                rows={4}
                className={INPUT_CLASSES}
                value={whatsappCopy}
                onChange={(e) => setWhatsappCopy(e.target.value)}
              />
            </Field>
            <div className="flex flex-wrap gap-2.5">
              <Button variant="secondary" onClick={() => void copyText('WhatsApp message', whatsappCopy)}>
                <Copy className="h-4 w-4" aria-hidden="true" />
                <span>Copy WhatsApp</span>
              </Button>
              <a
                href={whatsappShareUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#D6CFE0] bg-white px-4 py-2 text-[16px] font-bold text-[#020202] hover:bg-[#F7F5F9]"
              >
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
                <span>Open in WhatsApp (you press Send)</span>
              </a>
            </div>
          </div>

          <div className="space-y-3">
            <Field id="cp-ig" label="Instagram caption">
              <textarea
                id="cp-ig"
                rows={4}
                className={INPUT_CLASSES}
                value={instagramCopy}
                onChange={(e) => setInstagramCopy(e.target.value)}
              />
            </Field>
            <Button
              variant="secondary"
              onClick={() => void copyText('Instagram caption', instagramCopy)}
            >
              <Copy className="h-4 w-4" aria-hidden="true" />
              <span>Copy Instagram</span>
            </Button>
          </div>

          <div className="space-y-3">
            <Field id="cp-sf" label="Storefront / counter sign copy">
              <textarea
                id="cp-sf"
                rows={3}
                className={INPUT_CLASSES}
                value={storefrontCopy}
                onChange={(e) => setStorefrontCopy(e.target.value)}
              />
            </Field>
            <Button
              variant="secondary"
              onClick={() => void copyText('Storefront copy', storefrontCopy)}
            >
              <Copy className="h-4 w-4" aria-hidden="true" />
              <span>Copy Storefront</span>
            </Button>
          </div>

          <div className="space-y-3">
            <Field id="cp-ldr" label="Last-day reminder">
              <textarea
                id="cp-ldr"
                rows={3}
                className={INPUT_CLASSES}
                value={lastDayReminder}
                onChange={(e) => setLastDayReminder(e.target.value)}
              />
            </Field>
          </div>
        </div>

        {/* Poster + Client-Side QR Export */}
        <div className="mt-7 grid grid-cols-1 gap-6 lg:grid-cols-12 items-start border-t border-[#E9E5ED] pt-6">
          <div className="space-y-4 lg:col-span-6">
            <Field id="cp-ph" label="Poster headline">
              <input
                id="cp-ph"
                type="text"
                className={INPUT_CLASSES}
                value={posterHeadline}
                onChange={(e) => setPosterHeadline(e.target.value)}
              />
            </Field>
            <Field id="cp-ps" label="Poster subline">
              <input
                id="cp-ps"
                type="text"
                className={INPUT_CLASSES}
                value={posterSubline}
                onChange={(e) => setPosterSubline(e.target.value)}
              />
            </Field>
            <Field
              id="cp-qr-url"
              label="Optional QR destination URL"
              hint="Leave blank to encode a WhatsApp pre-filled coupon claim message."
            >
              <input
                id="cp-qr-url"
                type="url"
                placeholder="https://..."
                className={INPUT_CLASSES}
                value={customQrUrl}
                onChange={(e) => setCustomQrUrl(e.target.value)}
              />
            </Field>
            <p className="text-[15px] font-medium leading-[1.5] text-[#5C5763]">
              {qrInfo.description}.
            </p>
            <Button
              variant="dark"
              disabled={downloadingPoster}
              onClick={() => void handleDownloadPoster()}
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>{downloadingPoster ? 'Rendering PNG...' : 'Download Poster (PNG + QR)'}</span>
            </Button>
          </div>

          <div className="lg:col-span-6">
            <div className="rounded-2xl border-2 border-[#020202] bg-[#C268ED] p-6 text-[#020202] flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
              <div className="min-w-0 flex-1 space-y-2">
                <p className="text-[14px] font-extrabold uppercase tracking-wider">
                  {profile.name}
                </p>
                <p className="text-[24px] font-extrabold leading-tight">{posterHeadline}</p>
                <p className="text-[17px] font-bold leading-snug">{posterSubline}</p>
                <div className="pt-2">
                  <span className="inline-block rounded-xl bg-white px-4 py-2 text-[17px] font-extrabold text-[#020202] border border-[#020202]">
                    CODE: {cleanCode || 'LOCAL10'}
                  </span>
                </div>
              </div>
              {qrDataUrl && (
                <div className="shrink-0 rounded-xl bg-white p-2.5 border-2 border-[#020202]">
                  <img
                    src={qrDataUrl}
                    alt={`QR code for ${cleanCode || 'LOCAL10'}`}
                    width={116}
                    height={116}
                  />
                </div>
              )}
            </div>
          </div>
        </div>

        {copyFeedback && (
          <p
            role="status"
            aria-live="polite"
            className="mt-5 flex items-center gap-2 rounded-xl border border-[#73C449] bg-[#E8F8DF] px-4 py-3 text-[16px] font-bold"
          >
            <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>{copyFeedback}</span>
          </p>
        )}

        {saveError && (
          <p
            role="alert"
            className="mt-5 rounded-xl border border-[#F49738] bg-[#FDEBD7] px-4 py-3 text-[15px] font-bold"
          >
            {saveError}
          </p>
        )}

        <div className="mt-6 flex flex-wrap gap-3">
          <Button type="submit" variant="primary" disabled={savingCampaign}>
            {savingCampaign ? 'Saving Campaign...' : 'Save Campaign & Go to Sales Tracking'}
          </Button>
        </div>
      </Card>
    </form>
  );
}
