import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';

export function AboutPage() {
  return (
    <div className="space-y-7">
      <Card ariaLabel="Why MarketMate AI">
        <div className="space-y-3 max-w-3xl">
          <Badge tone="purple">Product &amp; Business Model</Badge>
          <h2 className="text-[22px] sm:text-[26px] font-bold leading-snug text-[#020202]">
            Why MarketMate AI Exists
          </h2>
          <p className="text-[16px] sm:text-[17px] leading-[1.5] text-[#5C5763]">
            Neighborhood cafés, bakeries, salons, retail shops, and home-based sellers rarely have
            agency budgets or time for complex CRMs—and guessing discounts can quietly wipe out
            their profit margin. MarketMate connects product unit costs to customer groups,
            margin-checked offers, ready-to-share local copy, a fast counter coupon ledger, and
            evidence-based v2 improvements.
          </p>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-7 md:grid-cols-2">
        <Card ariaLabel="Target customers">
          <h2 className="text-[21px] sm:text-[23px] font-bold leading-snug text-[#020202]">
            1. Target Customers
          </h2>
          <ul className="mt-4 list-disc pl-5 space-y-2.5 text-[16px] sm:text-[17px] leading-[1.5] text-[#020202]">
            <li>
              <strong>Local food &amp; beverage:</strong> cafés, bakeries, tiffin kitchens, juice
              bars, and cloud kitchens.
            </li>
            <li>
              <strong>Neighborhood retail &amp; services:</strong> salons, boutiques, florists,
              repair studios, and independent stores.
            </li>
            <li>
              <strong>Home-based micro-sellers:</strong> home bakers, gift hampers, and
              WhatsApp/Instagram-first makers.
            </li>
          </ul>
        </Card>

        <Card ariaLabel="Small business benefits">
          <h2 className="text-[21px] sm:text-[23px] font-bold leading-snug text-[#020202]">
            2. How Small Businesses Benefit
          </h2>
          <ul className="mt-4 list-disc pl-5 space-y-2.5 text-[16px] sm:text-[17px] leading-[1.5] text-[#020202]">
            <li>Prevents accidental loss-making discounts using deterministic unit-cost checks.</li>
            <li>Saves time drafting WhatsApp, Instagram, and storefront copy in plain local language.</li>
            <li>Tracks real walk-in and chat coupon sales without requiring complex POS hardware.</li>
            <li>Uses recorded sales—not vanity metrics—to shape the next campaign version.</li>
          </ul>
        </Card>
      </div>

      <Card ariaLabel="Proposed revenue model">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[21px] sm:text-[23px] font-bold leading-snug text-[#020202]">
            3. Proposed Revenue Model
          </h2>
          <Badge tone="orange">Business-Model Hypothesis (No billing active in prototype)</Badge>
        </div>
        <p className="mt-2 text-[16px] leading-[1.5] text-[#5C5763]">
          Proposed freemium SaaS tiers for validation with local merchants (illustrative pricing
          hypotheses for India, not validated market pricing):
        </p>
        <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-3">
          <div className="rounded-xl border border-[#E9E5ED] bg-[#F7F5F9] p-5">
            <h3 className="text-[19px] font-bold text-[#020202]">Starter — Free</h3>
            <p className="text-[16px] leading-[1.5] text-[#5C5763] mt-2">
              1 shop profile, core product catalogue, deterministic Profit Check, basic coupon ledger.
            </p>
          </div>
          <div className="rounded-xl border border-[#E9E5ED] bg-[#F3E2FC] p-5">
            <h3 className="text-[19px] font-bold text-[#020202]">Growth — Proposed Paid Tier</h3>
            <p className="text-[16px] leading-[1.5] text-[#020202] mt-2">
              Expanded product catalogue, full campaign v1→vN history, higher AI generation limits,
              multi-language export.
            </p>
          </div>
          <div className="rounded-xl border border-[#E9E5ED] bg-[#F7F5F9] p-5">
            <h3 className="text-[19px] font-bold text-[#020202]">Multi-Outlet — Proposed Paid Tier</h3>
            <p className="text-[16px] leading-[1.5] text-[#5C5763] mt-2">
              Multiple branches with strict tenant isolation, counter staff roles, and outlet
              comparison reports.
            </p>
          </div>
        </div>
      </Card>

      <Card ariaLabel="Competitor scope comparison">
        <h2 className="text-[21px] sm:text-[23px] font-bold leading-snug text-[#020202]">
          4. Competitor Scope Comparison (Non-Benchmark)
        </h2>
        <p className="mt-1.5 text-[16px] leading-[1.5] text-[#5C5763]">
          Existing tools solve valuable parts of digital marketing; they are not one-to-one
          substitutes. MarketMate focuses on combining unit-cost profit checks with counter-level
          coupon tracking for small local shops.
        </p>
        <div
          className="mt-5 overflow-x-auto rounded-lg"
          tabIndex={0}
          role="region"
          aria-label="Competitor scope comparison table"
        >
          <table className="w-full text-left border-collapse text-[16px]">
            <caption className="sr-only">Feature-scope comparison against established tools</caption>
            <thead>
              <tr className="border-b border-[#E9E5ED] text-[14px] text-[#5C5763]">
                <th scope="col" className="py-3 pr-4 font-bold">Platform</th>
                <th scope="col" className="py-3 px-4 font-bold">Primary Strength</th>
                <th scope="col" className="py-3 pl-4 font-bold">How MarketMate Differs</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-[#E9E5ED]/70">
                <th scope="row" className="py-3.5 pr-4 font-bold">
                  <a
                    href="https://www.canva.com/help/using-magic-write/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline"
                  >
                    Canva Magic Write
                  </a>
                </th>
                <td className="py-3.5 px-4">Visual design studio and AI copy drafting</td>
                <td className="py-3.5 pl-4">
                  Connects copy directly to product unit-cost margin checks and counter coupon sales.
                </td>
              </tr>
              <tr className="border-b border-[#E9E5ED]/70">
                <th scope="row" className="py-3.5 pr-4 font-bold">
                  <a
                    href="https://www.facebook.com/business/tools/meta-business-suite"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline"
                  >
                    Meta Business Suite
                  </a>
                </th>
                <td className="py-3.5 px-4">Facebook/Instagram scheduling, inbox &amp; social insights</td>
                <td className="py-3.5 pl-4">
                  Works without social account linking and tracks walk-in/WhatsApp coupon redemptions against cost.
                </td>
              </tr>
              <tr className="border-b border-[#E9E5ED]/70">
                <th scope="row" className="py-3.5 pr-4 font-bold">
                  <a
                    href="https://support.google.com/business"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline"
                  >
                    Google Business Profile
                  </a>
                </th>
                <td className="py-3.5 px-4">Local search/Maps views, calls, direction &amp; click metrics</td>
                <td className="py-3.5 pl-4">
                  Helps decide which offer is profitable before launch and logs bill-level coupon revenue.
                </td>
              </tr>
              <tr>
                <th scope="row" className="py-3.5 pr-4 font-bold">
                  <a
                    href="https://www.hubspot.com/products/marketing/analytics"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline"
                  >
                    HubSpot Marketing Analytics
                  </a>
                </th>
                <td className="py-3.5 px-4">Full-funnel CRM segmentation &amp; multi-channel analytics</td>
                <td className="py-3.5 pl-4">
                  Lightweight for a 1–5 person local shop with zero CRM setup or contact-database overhead.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </Card>

      <Card ariaLabel="Expansion path">
        <h2 className="text-[21px] sm:text-[23px] font-bold leading-snug text-[#020202]">
          5. Staged Scalability Path
        </h2>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { stage: 'Stage 1 (Current Prototype)', text: 'Single-location shops, manual share handoffs, fast counter coupon logging.' },
            { stage: 'Stage 2', text: 'Richer regional languages, deeper category templates, staff counter permissions.' },
            { stage: 'Stage 3', text: 'Multi-outlet workspaces with tenant isolation and branch comparison.' },
            { stage: 'Stage 4', text: 'Optional authorized POS, WhatsApp Business, or social API integrations.' },
          ].map((item) => (
            <div key={item.stage} className="rounded-xl border border-[#E9E5ED] bg-[#F7F5F9] p-4">
              <h3 className="text-[18px] font-bold text-[#020202]">{item.stage}</h3>
              <p className="mt-1.5 text-[15px] sm:text-[16px] leading-[1.5] text-[#5C5763]">
                {item.text}
              </p>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
