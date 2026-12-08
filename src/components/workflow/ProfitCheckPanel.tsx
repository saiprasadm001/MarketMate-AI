import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, ShieldAlert } from 'lucide-react';
import { evaluateOffer, formatCurrency } from '@shared/domain/profitEngine';
import type {
  CurrencyCode,
  OfferSpec,
  OfferType,
  ProductItem,
  ProfitEvaluation,
  SafetyStatus,
} from '@shared/schemas/domain';
import { Badge, type BadgeTone } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Field } from '../ui/Field';
import { INPUT_CLASSES } from '../ui/inputStyles';

interface ProfitCheckPanelProps {
  products: ProductItem[];
  currency: CurrencyCode;
  marginFloorPct: number;
  selectedProductId?: string;
  initialOffer?: OfferSpec;
  initialPromoSpend?: number;
  onApplyToCampaign?: (payload: {
    productId: string;
    offer: OfferSpec;
    promoSpend: number;
    evaluation: ProfitEvaluation;
  }) => void;
}

const SAFETY_META: Record<
  SafetyStatus,
  { tone: BadgeTone; label: string; icon: typeof CheckCircle2 }
> = {
  Healthy: { tone: 'green', label: 'Healthy margin', icon: CheckCircle2 },
  'Tight margin': { tone: 'orange', label: 'Tight margin', icon: AlertTriangle },
  'Loss-making': { tone: 'danger', label: 'Loss-making — Do not launch as-is', icon: ShieldAlert },
};

export function ProfitCheckPanel({
  products,
  currency,
  marginFloorPct,
  selectedProductId,
  initialOffer,
  initialPromoSpend = 200,
  onApplyToCampaign,
}: ProfitCheckPanelProps) {
  const defaultProduct = products.find((p) => p.id === selectedProductId) ?? products[0];

  const [productId, setProductId] = useState<string>(defaultProduct?.id ?? '');
  const [offerType, setOfferType] = useState<OfferType>(initialOffer?.type ?? 'percentage');
  const [percentageOff, setPercentageOff] = useState<number>(initialOffer?.percentageOff ?? 15);
  const [flatAmountOff, setFlatAmountOff] = useState<number>(initialOffer?.flatAmountOff ?? 40);
  const [bundlePrice, setBundlePrice] = useState<number>(
    initialOffer?.bundlePrice ?? Math.round((defaultProduct?.sellingPrice ?? 200) * 1.5),
  );
  const [addonName, setAddonName] = useState<string>('Side Drink / Add-on');
  const [addonPrice, setAddonPrice] = useState<number>(120);
  const [addonCost, setAddonCost] = useState<number>(40);
  const [minBasketValue, setMinBasketValue] = useState<number>(initialOffer?.minBasketValue ?? 0);
  const [promoSpend, setPromoSpend] = useState<number>(initialPromoSpend);

  const lastSyncedPropIdRef = useRef<string | undefined>(selectedProductId);

  useEffect(() => {
    if (selectedProductId && selectedProductId !== lastSyncedPropIdRef.current) {
      if (products.some((p) => p.id === selectedProductId)) {
        lastSyncedPropIdRef.current = selectedProductId;
        setProductId(selectedProductId);
      }
      return;
    }
    setProductId((prev) => (products.some((p) => p.id === prev) ? prev : products[0]?.id ?? ''));
  }, [selectedProductId, products]);

  useEffect(() => {
    if (!initialOffer) return;
    setOfferType(initialOffer.type);
    if (initialOffer.percentageOff !== undefined) setPercentageOff(initialOffer.percentageOff);
    if (initialOffer.flatAmountOff !== undefined) setFlatAmountOff(initialOffer.flatAmountOff);
    if (initialOffer.bundlePrice !== undefined) setBundlePrice(initialOffer.bundlePrice);
    setMinBasketValue(initialOffer.minBasketValue ?? 0);
  }, [initialOffer]);

  const activeProduct = products.find((p) => p.id === productId) ?? products[0];

  const currentOffer: OfferSpec = useMemo(() => {
    if (!activeProduct) {
      return { type: 'percentage', percentageOff: 10, minBasketValue: 0 };
    }
    if (offerType === 'percentage') {
      return {
        type: 'percentage',
        percentageOff: Math.min(95, Math.max(0, Number.isFinite(percentageOff) ? percentageOff : 0)),
        minBasketValue: Math.max(0, Number.isFinite(minBasketValue) ? minBasketValue : 0),
      };
    }
    if (offerType === 'flat') {
      return {
        type: 'flat',
        flatAmountOff: Math.max(0, Number.isFinite(flatAmountOff) ? flatAmountOff : 0),
        minBasketValue: Math.max(0, Number.isFinite(minBasketValue) ? minBasketValue : 0),
      };
    }
    return {
      type: 'bundle',
      bundlePrice: Math.max(1, Number.isFinite(bundlePrice) ? bundlePrice : activeProduct.sellingPrice),
      minBasketValue: Math.max(0, Number.isFinite(minBasketValue) ? minBasketValue : 0),
      bundleItems: [
        {
          productId: activeProduct.id,
          name: activeProduct.name,
          quantity: 1,
          unitSellingPrice: activeProduct.sellingPrice,
          unitCost: activeProduct.unitCost,
          isCostEstimated: false,
        },
        {
          name: addonName.trim() || 'Bundle add-on',
          quantity: 1,
          unitSellingPrice: Math.max(0, Number.isFinite(addonPrice) ? addonPrice : 0),
          unitCost: Math.max(0, Number.isFinite(addonCost) ? addonCost : 0),
          isCostEstimated: true,
        },
      ],
    };
  }, [
    activeProduct,
    offerType,
    percentageOff,
    flatAmountOff,
    bundlePrice,
    addonName,
    addonPrice,
    addonCost,
    minBasketValue,
  ]);

  const evaluation = useMemo(() => {
    if (!activeProduct) return null;
    return evaluateOffer({
      sellingPrice: activeProduct.sellingPrice,
      unitCost: activeProduct.unitCost,
      offer: currentOffer,
      promoSpend: Math.max(0, Number.isFinite(promoSpend) ? promoSpend : 0),
      marginFloorPct,
      currency,
    });
  }, [activeProduct, currentOffer, promoSpend, marginFloorPct, currency]);

  if (!activeProduct || !evaluation) {
    return (
      <Card>
        <p className="text-[16px] sm:text-[17px] leading-[1.5] text-[#5C5763]">
          Add at least one product with selling price and cost in Your Shop to run a Profit Check.
        </p>
      </Card>
    );
  }

  const safety = SAFETY_META[evaluation.safetyStatus];
  const SafetyIcon = safety.icon;

  const applyAlternative = (altOffer: OfferSpec) => {
    setOfferType(altOffer.type);
    if (altOffer.percentageOff !== undefined) setPercentageOff(altOffer.percentageOff);
    if (altOffer.flatAmountOff !== undefined) setFlatAmountOff(altOffer.flatAmountOff);
    if (altOffer.bundlePrice !== undefined) setBundlePrice(altOffer.bundlePrice);
    setMinBasketValue(altOffer.minBasketValue ?? 0);
  };

  return (
    <Card ariaLabel="Safe to Discount Profit Check">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E9E5ED] pb-5">
        <div className="space-y-1">
          <p className="text-[14px] font-bold uppercase tracking-wider text-[#5C5763]">
            Deterministic Profit Check
          </p>
          <h2 className="text-[22px] sm:text-[24px] font-bold leading-snug text-[#020202]">
            Safe to Discount?
          </h2>
          <p className="text-[16px] sm:text-[17px] leading-[1.5] text-[#5C5763]">
            Test any offer before launching. Calculations use your entered price and unit cost (target floor: {marginFloorPct}%).
          </p>
        </div>
        <Badge tone={safety.tone} icon={<SafetyIcon className="h-4 w-4" aria-hidden="true" />}>
          {safety.label}
        </Badge>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-7 xl:grid-cols-12">
        {/* Controls */}
        <div className="space-y-5 xl:col-span-6">
          <Field id="pc-product" label="Product to promote">
            <select
              id="pc-product"
              className={INPUT_CLASSES}
              value={activeProduct.id}
              onChange={(e) => {
                const nextProd = products.find((p) => p.id === e.target.value);
                setProductId(e.target.value);
                if (nextProd && offerType === 'bundle') {
                  setBundlePrice(Math.round((nextProd.sellingPrice + addonPrice) * 0.85));
                }
              }}
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} — Price {formatCurrency(p.sellingPrice, currency)} / Cost{' '}
                  {formatCurrency(p.unitCost, currency)}
                </option>
              ))}
            </select>
          </Field>

          <fieldset>
            <legend className="text-[15px] font-bold leading-snug text-[#020202] mb-2">
              Offer type
            </legend>
            <div className="grid grid-cols-3 gap-2.5">
              {(['percentage', 'flat', 'bundle'] as const).map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setOfferType(type)}
                  aria-pressed={offerType === type}
                  className={`min-h-[46px] rounded-xl border px-3 py-2 text-[16px] font-bold capitalize cursor-pointer transition-colors ${
                    offerType === type
                      ? 'bg-[#C268ED] text-[#020202] border-[#020202]'
                      : 'bg-white text-[#020202] border-[#D6CFE0] hover:bg-[#F7F5F9]'
                  }`}
                >
                  {type === 'percentage' ? '% Off' : type === 'flat' ? 'Flat Off' : 'Bundle'}
                </button>
              ))}
            </div>
          </fieldset>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {offerType === 'percentage' && (
              <Field id="pc-pct" label="Discount (%)">
                <input
                  id="pc-pct"
                  type="number"
                  min={0}
                  max={95}
                  step={1}
                  className={INPUT_CLASSES}
                  value={percentageOff}
                  onChange={(e) => setPercentageOff(Number(e.target.value))}
                />
              </Field>
            )}

            {offerType === 'flat' && (
              <Field id="pc-flat" label={`Flat discount (${currency})`}>
                <input
                  id="pc-flat"
                  type="number"
                  min={0}
                  step={5}
                  className={INPUT_CLASSES}
                  value={flatAmountOff}
                  onChange={(e) => setFlatAmountOff(Number(e.target.value))}
                />
              </Field>
            )}

            {offerType === 'bundle' && (
              <Field id="pc-bundle-price" label={`Bundle price (${currency})`}>
                <input
                  id="pc-bundle-price"
                  type="number"
                  min={1}
                  step={10}
                  className={INPUT_CLASSES}
                  value={bundlePrice}
                  onChange={(e) => setBundlePrice(Number(e.target.value))}
                />
              </Field>
            )}

            <Field
              id="pc-min-basket"
              label={`Min basket (${currency})`}
              hint="0 means no minimum order"
            >
              <input
                id="pc-min-basket"
                type="number"
                min={0}
                step={10}
                className={INPUT_CLASSES}
                value={minBasketValue}
                onChange={(e) => setMinBasketValue(Number(e.target.value))}
              />
            </Field>
          </div>

          {offerType === 'bundle' && (
            <div className="rounded-xl border border-[#E9E5ED] bg-[#F7F5F9] p-4 space-y-3">
              <p className="text-[15px] font-bold text-[#020202]">
                Second item in bundle (marked as estimated cost)
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <Field id="pc-addon-name" label="Add-on item">
                  <input
                    id="pc-addon-name"
                    type="text"
                    className={INPUT_CLASSES}
                    value={addonName}
                    onChange={(e) => setAddonName(e.target.value)}
                  />
                </Field>
                <Field id="pc-addon-price" label="Regular price">
                  <input
                    id="pc-addon-price"
                    type="number"
                    min={0}
                    className={INPUT_CLASSES}
                    value={addonPrice}
                    onChange={(e) => setAddonPrice(Number(e.target.value))}
                  />
                </Field>
                <Field id="pc-addon-cost" label="Est. unit cost">
                  <input
                    id="pc-addon-cost"
                    type="number"
                    min={0}
                    className={INPUT_CLASSES}
                    value={addonCost}
                    onChange={(e) => setAddonCost(Number(e.target.value))}
                  />
                </Field>
              </div>
            </div>
          )}

          <Field
            id="pc-spend"
            label={`Optional promo / print spend (${currency})`}
            hint="Used to calculate how many orders recover your spend"
          >
            <input
              id="pc-spend"
              type="number"
              min={0}
              step={50}
              className={INPUT_CLASSES}
              value={promoSpend}
              onChange={(e) => setPromoSpend(Number(e.target.value))}
            />
          </Field>
        </div>

        {/* Live deterministic breakdown */}
        <div className="flex flex-col justify-between gap-5 rounded-2xl border border-[#E9E5ED] bg-[#F7F5F9] p-5 sm:p-6 xl:col-span-6">
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-xl bg-white p-4 border border-[#E9E5ED]">
                <p className="text-[14px] font-bold uppercase tracking-wide text-[#5C5763]">
                  Net collected
                </p>
                <p className="mt-1 text-[28px] sm:text-[32px] font-extrabold leading-tight text-[#020202]">
                  {formatCurrency(evaluation.netCollected, currency)}
                </p>
              </div>
              <div className="rounded-xl bg-white p-4 border border-[#E9E5ED]">
                <p className="text-[14px] font-bold uppercase tracking-wide text-[#5C5763]">
                  Discount
                </p>
                <p className="mt-1 text-[28px] sm:text-[32px] font-extrabold leading-tight text-[#020202]">
                  {formatCurrency(evaluation.discountAmount, currency)}
                </p>
              </div>
              <div className="rounded-xl bg-white p-4 border border-[#E9E5ED]">
                <p className="text-[14px] font-bold uppercase tracking-wide text-[#5C5763]">
                  {evaluation.isCostEstimate ? 'Est. cost' : 'Unit cost'}
                </p>
                <p className="mt-1 text-[28px] sm:text-[32px] font-extrabold leading-tight text-[#020202]">
                  {formatCurrency(evaluation.estimatedCost, currency)}
                </p>
              </div>
              <div className="rounded-xl bg-white p-4 border border-[#E9E5ED]">
                <p className="text-[14px] font-bold uppercase tracking-wide text-[#5C5763]">
                  Money kept
                </p>
                <p className="mt-1 text-[28px] sm:text-[32px] font-extrabold leading-tight text-[#020202]">
                  {formatCurrency(evaluation.estimatedContribution, currency)}
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-white p-4 sm:p-5 border border-[#E9E5ED] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[17px] font-bold text-[#020202]">
                  Post-offer margin:{' '}
                  {evaluation.postDiscountMarginPct !== null
                    ? `${evaluation.postDiscountMarginPct}%`
                    : 'N/A (0 collected)'}
                </span>
                <span className="text-[15px] font-bold text-[#5C5763]">
                  Break-even: {evaluation.breakEvenLabel}
                </span>
              </div>
              <p className="text-[16px] sm:text-[17px] leading-[1.5] text-[#020202]" aria-live="polite">
                {evaluation.explanation}
              </p>
              <p className="flex items-start gap-2 text-[14px] sm:text-[15px] leading-[1.45] text-[#5C5763]">
                <Info className="h-4 w-4 mt-1 shrink-0" aria-hidden="true" />
                <span>{evaluation.costAssumptionNote}</span>
              </p>
            </div>

            {evaluation.saferAlternatives.length > 0 && (
              <div className="rounded-xl border border-[#F49738] bg-[#FDEBD7] p-4 sm:p-5 space-y-3">
                <p className="text-[16px] sm:text-[17px] font-bold text-[#020202]">
                  Safer alternatives to protect your margin:
                </p>
                <div className="space-y-2.5">
                  {evaluation.saferAlternatives.map((alt) => (
                    <div
                      key={alt.label}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-4 border border-[#E9E5ED]"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="text-[17px] font-bold text-[#020202]">{alt.label}</p>
                        <p className="text-[15px] leading-[1.5] text-[#5C5763]">
                          {alt.reason} (Keeps {formatCurrency(alt.projectedContribution, currency)}
                          {alt.projectedMarginPct !== null ? ` • ${alt.projectedMarginPct}%` : ''})
                        </p>
                      </div>
                      <Button variant="secondary" onClick={() => applyAlternative(alt.offer)}>
                        Try this
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {onApplyToCampaign && (
            <Button
              variant={evaluation.safetyStatus === 'Loss-making' ? 'danger' : 'primary'}
              fullWidth
              onClick={() =>
                onApplyToCampaign({
                  productId: activeProduct.id,
                  offer: currentOffer,
                  promoSpend: Math.max(0, promoSpend),
                  evaluation,
                })
              }
            >
              {evaluation.safetyStatus === 'Loss-making'
                ? 'Use in Campaign (Requires Override Warning)'
                : 'Use This Offer in Create Campaign'}
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}
