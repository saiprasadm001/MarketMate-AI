import { Link } from 'react-router-dom';
import { ArrowRight, IndianRupee, Megaphone, ReceiptText, TrendingUp } from 'lucide-react';
import { formatCurrency } from '@shared/domain/profitEngine';
import { useWorkspace } from '@/context/workspaceStore';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { CounterModePanel } from '@/components/workflow/CounterModePanel';

export function OverviewPage() {
  const { mode, profile, products, campaigns, redemptions, analytics, recordRedemption } =
    useWorkspace();

  if (!profile || !analytics) return null;

  const currency = profile.currency;
  const isDemo = mode === 'demo';
  const provenanceLabel = isDemo ? 'Demo' : 'Recorded';

  const recommendedNext =
    products.length === 0
      ? {
          title: 'Add your first product with selling price & cost',
          desc: 'Knowing unit cost protects you from margin-destroying discounts.',
          to: '/shop',
          cta: 'Go to Your Shop',
        }
      : campaigns.length === 0
        ? {
            title: 'Check an offer & create your first campaign',
            desc: 'Test a discount or bundle safely in Buyers & Offers before sharing.',
            to: '/buyers-offers',
            cta: 'Find Buyers & Offers',
          }
        : {
            title: 'Log a coupon redemption or review campaign results',
            desc: 'Record counter sales in seconds and see whether your offer is keeping profit.',
            to: '/sales-improve',
            cta: 'Open Sales & Improve',
          };

  return (
    <div className="space-y-7">
      <Card ariaLabel="Shop overview and recommended next step">
        <div className="flex flex-wrap items-center justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2.5">
              <Badge tone={isDemo ? 'orange' : 'purple'}>
                {isDemo ? 'DEMO DATA' : 'MY SHOP'}
              </Badge>
              <span className="text-[15px] font-bold text-[#5C5763]">{profile.area}</span>
            </div>
            <h2 className="text-[22px] sm:text-[26px] font-bold leading-snug text-[#020202]">
              Welcome, {profile.name}
            </h2>
            <p className="text-[16px] sm:text-[17px] leading-[1.5] text-[#5C5763]">
              Next step: <strong className="text-[#020202]">{recommendedNext.title}</strong> —{' '}
              {recommendedNext.desc}
            </p>
          </div>
          <Link
            to={recommendedNext.to}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#C268ED] px-5 py-2.5 text-[16px] font-bold text-[#020202] border border-[#B254DF] hover:bg-[#B455E2]"
          >
            <span>{recommendedNext.cta}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <Card as="article" ariaLabel="Coupon Redemptions">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[15px] font-bold text-[#5C5763]">Coupon Redemptions</p>
            <ReceiptText className="h-5 w-5 text-[#020202] shrink-0" aria-hidden="true" />
          </div>
          <p className="mt-2.5 text-[30px] sm:text-[34px] font-extrabold leading-tight text-[#020202]">
            {analytics.redemptionsCount}
          </p>
          <div className="mt-3">
            <Badge tone={isDemo ? 'orange' : 'neutral'}>{provenanceLabel}</Badge>
          </div>
        </Card>

        <Card as="article" ariaLabel="Tracked Gross Revenue">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[15px] font-bold text-[#5C5763]">Tracked Gross Sales</p>
            <IndianRupee className="h-5 w-5 text-[#020202] shrink-0" aria-hidden="true" />
          </div>
          <p className="mt-2.5 text-[30px] sm:text-[34px] font-extrabold leading-tight text-[#020202]">
            {formatCurrency(analytics.grossRevenue, currency)}
          </p>
          <div className="mt-3">
            <Badge tone={isDemo ? 'orange' : 'neutral'}>{provenanceLabel}</Badge>
          </div>
        </Card>

        <Card as="article" ariaLabel="Estimated Contribution After Spend">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[15px] font-bold text-[#5C5763]">Est. Contribution (Net)</p>
            <TrendingUp className="h-5 w-5 text-[#020202] shrink-0" aria-hidden="true" />
          </div>
          <p className="mt-2.5 text-[30px] sm:text-[34px] font-extrabold leading-tight text-[#020202]">
            {formatCurrency(analytics.estimatedContributionAfterSpend, currency)}
          </p>
          <div className="mt-3">
            <Badge tone={analytics.estimatedContributionAfterSpend >= 0 ? 'green' : 'danger'}>
              Estimated
            </Badge>
          </div>
        </Card>

        <Card as="article" ariaLabel="Campaigns and ROI">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[15px] font-bold text-[#5C5763]">Promo Spend / ROI</p>
            <Megaphone className="h-5 w-5 text-[#020202] shrink-0" aria-hidden="true" />
          </div>
          <p className="mt-2.5 text-[30px] sm:text-[34px] font-extrabold leading-tight text-[#020202]">
            {analytics.roiStatus === 'computed' && analytics.roiPct !== null
              ? `${analytics.roiPct}% ROI`
              : formatCurrency(analytics.totalPromoSpend, currency)}
          </p>
          <div className="mt-3">
            <Badge tone="neutral">
              {analytics.roiStatus === 'computed'
                ? 'Estimated ROI'
                : analytics.roiStatus === 'no_spend'
                  ? 'No promo spend'
                  : 'Need redemptions'}
            </Badge>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-7 lg:grid-cols-12">
        <div className="lg:col-span-7 space-y-6">
          <Card ariaLabel="Active and recent campaigns">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E9E5ED] pb-4">
              <div>
                <h2 className="text-[21px] sm:text-[23px] font-bold leading-snug text-[#020202]">
                  Your Campaigns
                </h2>
                <p className="mt-0.5 text-[16px] leading-[1.5] text-[#5C5763]">
                  {isDemo
                    ? 'Demo campaigns showing margin-checked offers.'
                    : 'Campaigns created in your workspace.'}
                </p>
              </div>
              <Link
                to="/campaigns"
                className="inline-flex min-h-[44px] items-center rounded-xl border border-[#D6CFE0] bg-white px-4 py-2 text-[15px] font-bold text-[#020202] hover:bg-[#F7F5F9]"
              >
                New Campaign
              </Link>
            </div>

            {campaigns.length === 0 ? (
              <div className="mt-5">
                <EmptyState
                  icon={<Megaphone className="h-6 w-6" aria-hidden="true" />}
                  title="No campaigns yet"
                  description="Start in Buyers & Offers to pick a safe discount or bundle for one of your products."
                  action={
                    <Link
                      to="/buyers-offers"
                      className="inline-flex min-h-[44px] items-center rounded-xl bg-[#C268ED] px-4 py-2 text-[16px] font-bold text-[#020202] border border-[#B254DF]"
                    >
                      Create Your First Campaign
                    </Link>
                  }
                />
              </div>
            ) : (
              <div
                className="mt-4 overflow-x-auto rounded-lg"
                tabIndex={0}
                role="region"
                aria-label="Campaigns summary table"
              >
                <table className="w-full text-left border-collapse text-[16px]">
                  <caption className="sr-only">Active and recent campaigns summary</caption>
                  <thead>
                    <tr className="border-b border-[#E9E5ED] text-[14px] text-[#5C5763]">
                      <th scope="col" className="py-3 pr-3 font-bold">
                        Campaign
                      </th>
                      <th scope="col" className="py-3 px-3 font-bold">
                        Code
                      </th>
                      <th scope="col" className="py-3 px-3 font-bold">
                        Safety
                      </th>
                      <th scope="col" className="py-3 pl-3 font-bold">
                        Redemptions
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {campaigns.map((camp) => {
                      const count = redemptions.filter((r) => r.campaignId === camp.id).length;
                      return (
                        <tr key={camp.id} className="border-b border-[#E9E5ED]/70 last:border-0">
                          <th scope="row" className="py-3.5 pr-3 font-bold text-[#020202]">
                            {camp.name}{' '}
                            <span className="text-[14px] font-bold text-[#5C5763]">
                              v{camp.version}
                            </span>
                          </th>
                          <td className="py-3.5 px-3 font-bold">{camp.couponCode}</td>
                          <td className="py-3.5 px-3">
                            <Badge
                              tone={
                                camp.evaluation.safetyStatus === 'Healthy'
                                  ? 'green'
                                  : camp.evaluation.safetyStatus === 'Tight margin'
                                    ? 'orange'
                                    : 'danger'
                              }
                            >
                              {camp.evaluation.safetyStatus}
                            </Badge>
                          </td>
                          <td className="py-3.5 pl-3 font-bold">{count}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>

        <div className="lg:col-span-5">
          <CounterModePanel
            campaigns={campaigns}
            currency={currency}
            onRecord={recordRedemption}
          />
        </div>
      </div>
    </div>
  );
}
