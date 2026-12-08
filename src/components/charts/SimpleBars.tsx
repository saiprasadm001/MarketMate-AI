import { formatCurrency } from '@shared/domain/profitEngine';
import type { ChannelBreakdown, CurrencyCode } from '@shared/schemas/domain';

interface SimpleChannelChartProps {
  channels: ChannelBreakdown[];
  currency: CurrencyCode;
}

export function SimpleChannelChart({ channels, currency }: SimpleChannelChartProps) {
  const maxRedemptions = Math.max(1, ...channels.map((c) => c.redemptionsCount));

  return (
    <div className="space-y-5">
      {/* Minimal bar visualization */}
      <div className="space-y-3" aria-hidden="true">
        {channels.map((ch) => {
          const widthPct = Math.round((ch.redemptionsCount / maxRedemptions) * 100);
          return (
            <div key={ch.channel} className="space-y-1.5">
              <div className="flex items-center justify-between text-[15px] font-bold text-[#020202]">
                <span>{ch.channel}</span>
                <span>
                  {ch.redemptionsCount} ({ch.shareOfRedemptionsPct}%)
                </span>
              </div>
              <div className="h-4 w-full overflow-hidden rounded-full bg-[#F7F5F9] border border-[#E9E5ED]">
                <div
                  className="h-full rounded-full bg-[#C268ED] transition-all"
                  style={{ width: `${Math.max(widthPct, ch.redemptionsCount > 0 ? 6 : 0)}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Accessible data table summary */}
      <div
        className="overflow-x-auto rounded-lg"
        tabIndex={0}
        role="region"
        aria-label="Channel breakdown table"
      >
        <table className="w-full text-left border-collapse text-[15px]">
          <caption className="sr-only">Recorded redemptions and revenue by channel</caption>
          <thead>
            <tr className="border-b border-[#E9E5ED] text-[14px] text-[#5C5763]">
              <th scope="col" className="py-2.5 pr-3 font-bold">
                Channel
              </th>
              <th scope="col" className="py-2.5 px-3 font-bold">
                Redemptions
              </th>
              <th scope="col" className="py-2.5 px-3 font-bold">
                Gross Revenue
              </th>
              <th scope="col" className="py-2.5 pl-3 font-bold">
                Est. Contribution
              </th>
            </tr>
          </thead>
          <tbody>
            {channels.map((ch) => (
              <tr key={ch.channel} className="border-b border-[#E9E5ED]/70 last:border-0">
                <th scope="row" className="py-3 pr-3 font-bold text-[#020202]">
                  {ch.channel}
                </th>
                <td className="py-3 px-3">
                  {ch.redemptionsCount} ({ch.shareOfRedemptionsPct}%)
                </td>
                <td className="py-3 px-3">{formatCurrency(ch.grossRevenue, currency)}</td>
                <td className="py-3 pl-3">
                  {formatCurrency(ch.estimatedContributionBeforeSpend, currency)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
