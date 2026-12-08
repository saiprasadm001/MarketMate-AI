import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BarChart3, Info, Sparkles } from 'lucide-react';
import { generateDeterministicOptimization } from '@shared/domain/analyticsEngine';
import {
  buildDeterministicCampaignContent,
  buildNextVersionCouponCode,
  describeOfferSummary,
} from '@shared/domain/contentTemplates';
import { formatCurrency } from '@shared/domain/profitEngine';
import type { CampaignOptimization } from '@shared/schemas/domain';
import { useWorkspace } from '@/context/workspaceStore';
import { SimpleChannelChart } from '@/components/charts/SimpleBars';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Field } from '@/components/ui/Field';
import { INPUT_CLASSES } from '@/components/ui/inputStyles';
import { CounterModePanel } from '@/components/workflow/CounterModePanel';

export function SalesImprovePage() {
  const {
    mode,
    profile,
    products,
    campaigns,
    redemptions,
    analytics,
    recordRedemption,
    optimizeCampaign,
    generateContent,
    createCampaign,
  } = useWorkspace();

  const [selectedCampaignId, setSelectedCampaignId] = useState<string>(campaigns[0]?.id ?? '');
  const [liveOpt, setLiveOpt] = useState<CampaignOptimization | null>(null);
  const [optimizing, setOptimizing] = useState(false);
  const [creatingV2, setCreatingV2] = useState(false);
  const [v2Msg, setV2Msg] = useState('');
  const [optError, setOptError] = useState('');

  const activeCampaign =
    campaigns.find((c) => c.id === selectedCampaignId) ?? campaigns[0] ?? null;

  useEffect(() => {
    setLiveOpt(null);
  }, [activeCampaign?.id, redemptions.length]);

  if (!profile || !analytics) {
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

  const currency = profile.currency;
  const isDemo = mode === 'demo';
  const recordedBadgeTone = isDemo ? 'orange' : 'neutral';
  const recordedBadgeLabel = isDemo ? 'Demo' : 'Recorded';

  const activeProduct = activeCampaign
    ? products.find((p) => p.id === activeCampaign.productId)
    : undefined;

  const optimization: CampaignOptimization | null =
    liveOpt && liveOpt.campaignId === activeCampaign?.id
      ? liveOpt
      : activeCampaign && activeProduct
        ? generateDeterministicOptimization(
            activeCampaign,
            redemptions,
            activeProduct,
            profile.marginFloorPct,
          )
        : null;

  const handleRunOptimizer = async () => {
    if (!activeCampaign || optimizing) return;
    setOptError('');
    setOptimizing(true);
    try {
      const res = await optimizeCampaign(activeCampaign.id);
      setLiveOpt(res);
    } catch (err) {
      setOptError(err instanceof Error ? err.message : 'Unable to run optimizer.');
    } finally {
      setOptimizing(false);
    }
  };

  const handleCreateV2 = async () => {
    if (!activeCampaign || !optimization || !activeProduct || creatingV2) return;
    setOptError('');
    setV2Msg('');
    setCreatingV2(true);
    try {
      const nextVersion = activeCampaign.version + 1;
      const activeCodes = campaigns
        .filter((c) => c.status === 'active')
        .map((c) => c.couponCode);
      const v2Code = buildNextVersionCouponCode(
        activeCampaign.couponCode,
        nextVersion,
        activeCodes,
      );
      const v2Goal = `${activeCampaign.goal} (v${nextVersion})`;
      const v2Offer = optimization.proposedV2Offer;
      const v2Channel = optimization.proposedV2Channel;

      let v2Content = buildDeterministicCampaignContent({
        profile,
        product: activeProduct,
        targetSegmentName: activeCampaign.targetSegmentName,
        couponCode: v2Code,
        offer: v2Offer,
        validityDays: activeCampaign.validityDays,
      });

      try {
        const gen = await generateContent({
          productId: activeCampaign.productId,
          campaignName: optimization.proposedV2Title,
          goal: v2Goal,
          targetSegmentName: activeCampaign.targetSegmentName,
          channel: v2Channel,
          couponCode: v2Code,
          offer: v2Offer,
          validityDays: activeCampaign.validityDays,
          refineAction: 'generate',
          platformOnly: 'all',
        });
        v2Content = gen.content;
      } catch {
        // Keep the V2-offer deterministic copy if content generation fails transiently
      }

      const created = await createCampaign({
        name: optimization.proposedV2Title,
        goal: v2Goal,
        productId: activeCampaign.productId,
        targetSegmentName: activeCampaign.targetSegmentName,
        channel: v2Channel,
        timingNote: activeCampaign.timingNote,
        offer: v2Offer,
        couponCode: v2Code,
        promoSpend: activeCampaign.promoSpend,
        validityDays: activeCampaign.validityDays,
        parentCampaignId: activeCampaign.id,
        content: v2Content,
      });
      setSelectedCampaignId(created.id);
      setV2Msg(
        `Created "${created.name}" (${created.couponCode} • ${describeOfferSummary(v2Offer, currency)}) while preserving v${activeCampaign.version} history.`,
      );
    } catch (err) {
      setOptError(err instanceof Error ? err.message : 'Unable to create v2 campaign.');
    } finally {
      setCreatingV2(false);
    }
  };

  return (
    <div className="space-y-7">
      <div className="grid grid-cols-1 gap-7 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <CounterModePanel
            campaigns={campaigns}
            currency={currency}
            onRecord={recordRedemption}
          />
        </div>

        <Card className="lg:col-span-7" ariaLabel="Marketing performance summary">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E9E5ED] pb-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-[#020202]" aria-hidden="true" />
                <h2 className="text-[22px] sm:text-[24px] font-bold leading-snug text-[#020202]">
                  Campaign &amp; Coupon Analytics
                </h2>
              </div>
              <p className="text-[16px] leading-[1.5] text-[#5C5763]">
                Computed strictly from logged coupon sales and entered promo spend.
              </p>
            </div>
            <Badge tone={recordedBadgeTone}>{isDemo ? 'DEMO DATA' : 'RECORDED IN APP'}</Badge>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-xl bg-[#F7F5F9] p-4 border border-[#E9E5ED]">
              <p className="text-[14px] font-bold uppercase tracking-wide text-[#5C5763]">
                Redemptions
              </p>
              <p className="mt-1 text-[28px] sm:text-[32px] font-extrabold leading-tight">
                {analytics.redemptionsCount}
              </p>
              <Badge tone={recordedBadgeTone} className="mt-2">
                {recordedBadgeLabel}
              </Badge>
            </div>
            <div className="rounded-xl bg-[#F7F5F9] p-4 border border-[#E9E5ED]">
              <p className="text-[14px] font-bold uppercase tracking-wide text-[#5C5763]">
                Gross Revenue
              </p>
              <p className="mt-1 text-[28px] sm:text-[32px] font-extrabold leading-tight">
                {formatCurrency(analytics.grossRevenue, currency)}
              </p>
              <Badge tone={recordedBadgeTone} className="mt-2">
                {recordedBadgeLabel}
              </Badge>
            </div>
            <div className="rounded-xl bg-[#F7F5F9] p-4 border border-[#E9E5ED]">
              <p className="text-[14px] font-bold uppercase tracking-wide text-[#5C5763]">
                Total Discounts
              </p>
              <p className="mt-1 text-[28px] sm:text-[32px] font-extrabold leading-tight">
                {formatCurrency(analytics.totalDiscounts, currency)}
              </p>
              <Badge tone={recordedBadgeTone} className="mt-2">
                {recordedBadgeLabel}
              </Badge>
            </div>
            <div className="rounded-xl bg-[#F7F5F9] p-4 border border-[#E9E5ED]">
              <p className="text-[14px] font-bold uppercase tracking-wide text-[#5C5763]">
                Est. Product Cost
              </p>
              <p className="mt-1 text-[28px] sm:text-[32px] font-extrabold leading-tight">
                {formatCurrency(analytics.estimatedProductCost, currency)}
              </p>
              <Badge tone="purple" className="mt-2">
                Estimated
              </Badge>
            </div>
            <div className="rounded-xl bg-[#F7F5F9] p-4 border border-[#E9E5ED]">
              <p className="text-[14px] font-bold uppercase tracking-wide text-[#5C5763]">
                Est. Contribution (Net)
              </p>
              <p className="mt-1 text-[28px] sm:text-[32px] font-extrabold leading-tight">
                {formatCurrency(analytics.estimatedContributionAfterSpend, currency)}
              </p>
              <Badge
                tone={analytics.estimatedContributionAfterSpend >= 0 ? 'green' : 'danger'}
                className="mt-2"
              >
                Estimated
              </Badge>
            </div>
            <div className="rounded-xl bg-[#F7F5F9] p-4 border border-[#E9E5ED]">
              <p className="text-[14px] font-bold uppercase tracking-wide text-[#5C5763]">
                Average Order Value
              </p>
              <p className="mt-1 text-[28px] sm:text-[32px] font-extrabold leading-tight">
                {analytics.averageOrderValue !== null
                  ? formatCurrency(analytics.averageOrderValue, currency)
                  : '—'}
              </p>
              <Badge tone={recordedBadgeTone} className="mt-2">
                {recordedBadgeLabel}
              </Badge>
            </div>
          </div>

          <div className="mt-5 rounded-xl border border-[#E9E5ED] bg-[#F7F5F9] p-4 text-[15px] sm:text-[16px] leading-[1.5] text-[#5C5763] space-y-2">
            <p className="flex items-start gap-2">
              <Info className="h-5 w-5 mt-0.5 shrink-0 text-[#020202]" aria-hidden="true" />
              <span>
                <strong className="text-[#020202]">Provenance:</strong>{' '}
                {analytics.provenanceNotes.recordedMetrics}{' '}
                {analytics.provenanceNotes.estimatedMetrics}
              </span>
            </p>
            <p className="text-[15px] leading-[1.5]">{analytics.roiFormulaNote}</p>
          </div>
        </Card>
      </div>

      {analytics.redemptionsCount === 0 && campaigns.length === 0 ? (
        <EmptyState
          icon={<BarChart3 className="h-6 w-6" aria-hidden="true" />}
          title="No recorded coupon sales yet"
          description="Create a campaign in Step 3, share the coupon code, and log your first counter sale above to see channel and profit breakdowns."
        />
      ) : (
        <div className="grid grid-cols-1 gap-7 lg:grid-cols-12">
          <Card className="lg:col-span-5" ariaLabel="Channel breakdown">
            <h2 className="text-[21px] sm:text-[23px] font-bold leading-snug text-[#020202]">
              Channel Breakdown
            </h2>
            <p className="mt-1 mb-5 text-[16px] leading-[1.5] text-[#5C5763]">
              Where recorded coupon redemptions came from.
            </p>
            <SimpleChannelChart channels={analytics.channelBreakdown} currency={currency} />
          </Card>

          <Card className="lg:col-span-7" ariaLabel="Campaign performance table">
            <h2 className="text-[21px] sm:text-[23px] font-bold leading-snug text-[#020202]">
              Performance by Campaign
            </h2>
            <p className="mt-1 mb-5 text-[16px] leading-[1.5] text-[#5C5763]">
              Every version keeps its own redemption and spend history.
            </p>
            <div
              className="overflow-x-auto rounded-lg"
              tabIndex={0}
              role="region"
              aria-label="Performance by campaign table"
            >
              <table className="w-full text-left border-collapse text-[15px]">
                <caption className="sr-only">Campaign metrics breakdown</caption>
                <thead>
                  <tr className="border-b border-[#E9E5ED] text-[14px] text-[#5C5763]">
                    <th scope="col" className="py-2.5 pr-3 font-bold">
                      Campaign
                    </th>
                    <th scope="col" className="py-2.5 px-3 font-bold">
                      Sales
                    </th>
                    <th scope="col" className="py-2.5 px-3 font-bold">
                      Gross
                    </th>
                    <th scope="col" className="py-2.5 px-3 font-bold">
                      Discounts
                    </th>
                    <th scope="col" className="py-2.5 px-3 font-bold">
                      Est. Net Contrib.
                    </th>
                    <th scope="col" className="py-2.5 pl-3 font-bold">
                      ROI
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {analytics.campaignBreakdown.map((row) => (
                    <tr key={row.campaignId} className="border-b border-[#E9E5ED]/70 last:border-0">
                      <th scope="row" className="py-3.5 pr-3 font-bold text-[#020202]">
                        {row.campaignName} (v{row.version})
                        <span className="block text-[14px] font-medium text-[#5C5763]">
                          {row.couponCode}
                        </span>
                      </th>
                      <td className="py-3.5 px-3">{row.redemptionsCount}</td>
                      <td className="py-3.5 px-3">{formatCurrency(row.grossRevenue, currency)}</td>
                      <td className="py-3.5 px-3">
                        {formatCurrency(row.totalDiscounts, currency)}
                      </td>
                      <td className="py-3.5 px-3 font-bold">
                        {formatCurrency(row.estimatedContributionAfterSpend, currency)}
                      </td>
                      <td className="py-3.5 pl-3">
                        {row.roiStatus === 'computed' && row.roiPct !== null
                          ? `${row.roiPct}%`
                          : row.roiStatus === 'no_spend'
                            ? 'No spend'
                            : 'Need sales'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {activeCampaign && optimization && (
        <Card ariaLabel="Evidence-based campaign optimizer">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E9E5ED] pb-5">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-[#020202]" aria-hidden="true" />
                <h2 className="text-[22px] sm:text-[24px] font-bold leading-snug text-[#020202]">
                  Evidence-Based Next Campaign (v{activeCampaign.version + 1})
                </h2>
              </div>
              <p className="text-[16px] sm:text-[17px] leading-[1.5] text-[#5C5763]">
                Reads recorded redemptions honestly—never invents missing data.
              </p>
            </div>
            <div className="flex flex-wrap items-end gap-3 w-full sm:w-auto">
              <div className="w-full sm:w-76">
                <Field id="opt-camp" label="Inspect campaign">
                  <select
                    id="opt-camp"
                    className={INPUT_CLASSES}
                    value={activeCampaign.id}
                    onChange={(e) => {
                      setSelectedCampaignId(e.target.value);
                      setV2Msg('');
                    }}
                  >
                    {campaigns.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} (v{c.version} • {c.couponCode})
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
              <Button
                variant="secondary"
                disabled={optimizing}
                onClick={() => void handleRunOptimizer()}
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <span>{optimizing ? 'Analyzing...' : 'Refresh Insights'}</span>
              </Button>
            </div>
          </div>

          <div className="mt-5 space-y-5">
            <div className="flex flex-wrap items-center gap-2.5">
              <Badge
                tone={
                  optimization.confidence === 'none'
                    ? 'orange'
                    : optimization.confidence === 'early_signal'
                      ? 'purple'
                      : 'green'
                }
              >
                {optimization.confidence === 'none'
                  ? 'Not enough data yet (0 redemptions)'
                  : optimization.confidence === 'early_signal'
                    ? `Early signal (${optimization.basedOnRedemptions} redemptions)`
                    : `Directional (${optimization.basedOnRedemptions} redemptions)`}
              </Badge>
              <Badge tone={optimization.aiSource === 'live' ? 'green' : 'neutral'}>
                {optimization.aiSource === 'live'
                  ? 'AI: Live Gemini'
                  : 'AI: Built-in Fallback'}
              </Badge>
            </div>

            {optError && (
              <p
                role="alert"
                className="rounded-xl border border-[#F49738] bg-[#FDEBD7] px-4 py-3 text-[15px] font-bold"
              >
                {optError}
              </p>
            )}

            <p className="text-[17px] font-bold leading-[1.5] text-[#020202]">
              {optimization.evidenceSummary}
            </p>
            <p className="rounded-xl border border-[#E9E5ED] bg-[#F7F5F9] p-4 text-[15px] sm:text-[16px] leading-[1.5] text-[#5C5763]">
              <strong className="text-[#020202]">What data cannot prove yet:</strong>{' '}
              {optimization.limitationsNote}
            </p>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
              <div className="rounded-xl border border-[#E9E5ED] bg-[#E8F8DF] p-5 space-y-2.5">
                <h3 className="text-[18px] sm:text-[19px] font-bold text-[#020202]">
                  What appears to work
                </h3>
                <ul className="list-disc pl-5 space-y-1.5 text-[16px] leading-[1.5] text-[#020202]">
                  {optimization.whatWorked.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-xl border border-[#F49738] bg-[#FDEBD7] p-5 space-y-2.5">
                <h3 className="text-[18px] sm:text-[19px] font-bold text-[#020202]">
                  Weaknesses or risks
                </h3>
                <ul className="list-disc pl-5 space-y-1.5 text-[16px] leading-[1.5] text-[#020202]">
                  {optimization.whatIsWeakOrRisky.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-xl border border-[#E9E5ED] bg-[#F3E2FC] p-5 space-y-2.5">
                <h3 className="text-[18px] sm:text-[19px] font-bold text-[#020202]">
                  Suggested changes for v{activeCampaign.version + 1}
                </h3>
                <ul className="list-disc pl-5 space-y-1.5 text-[16px] leading-[1.5] text-[#020202]">
                  {optimization.recommendedChanges.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="rounded-xl border border-[#E9E5ED] bg-[#F7F5F9] p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1.5 max-w-2xl">
                <p className="text-[18px] font-bold text-[#020202]">
                  Proposed: {optimization.proposedV2Title} ({optimization.proposedV2Channel}) —{' '}
                  {describeOfferSummary(optimization.proposedV2Offer, currency)}
                </p>
                <p className="text-[16px] leading-[1.5] text-[#5C5763]">
                  Profit Check: <strong className="text-[#020202]">{optimization.proposedV2Evaluation.safetyStatus}</strong> •{' '}
                  {optimization.proposedV2Evaluation.explanation}
                </p>
              </div>
              <Button
                variant="primary"
                disabled={creatingV2}
                onClick={() => void handleCreateV2()}
              >
                <span>
                  {creatingV2
                    ? 'Saving v2...'
                    : `Create v${activeCampaign.version + 1} (Keep v${activeCampaign.version} History)`}
                </span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>

            {v2Msg && (
              <p
                role="status"
                aria-live="polite"
                className="rounded-xl border border-[#73C449] bg-[#E8F8DF] px-4 py-3 text-[16px] font-bold"
              >
                {v2Msg}
              </p>
            )}
          </div>
        </Card>
      )}
    </div>
  );
}
