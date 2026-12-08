import { useState, type FormEvent } from 'react';
import { CheckCircle2, ReceiptText } from 'lucide-react';
import { formatCurrency } from '@shared/domain/profitEngine';
import type { Campaign, CurrencyCode, RedemptionChannel } from '@shared/schemas/domain';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Field } from '../ui/Field';
import { INPUT_CLASSES } from '../ui/inputStyles';

interface CounterModePanelProps {
  campaigns: Campaign[];
  currency: CurrencyCode;
  onRecord: (input: {
    campaignId: string;
    orderAmount: number;
    channel: RedemptionChannel;
    note?: string;
  }) => Promise<unknown> | void;
}

const CHANNELS: RedemptionChannel[] = ['Walk-In', 'WhatsApp', 'Instagram', 'Other'];

export function CounterModePanel({ campaigns, currency, onRecord }: CounterModePanelProps) {
  const activeOrAll = campaigns.filter((c) => c.status === 'active');
  const selectable = activeOrAll.length > 0 ? activeOrAll : campaigns;

  const [campaignId, setCampaignId] = useState<string>(selectable[0]?.id ?? '');
  const [orderAmount, setOrderAmount] = useState<string>(
    selectable[0] ? String(selectable[0].evaluation.qualifyingAmount) : '320',
  );
  const [channel, setChannel] = useState<RedemptionChannel>('Walk-In');
  const [note, setNote] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string>('');
  const [lastSavedMsg, setLastSavedMsg] = useState<string>('');

  const effectiveCampaignId = selectable.some((c) => c.id === campaignId)
    ? campaignId
    : selectable[0]?.id ?? '';
  const selectedCampaign = selectable.find((c) => c.id === effectiveCampaignId);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError('');
    setLastSavedMsg('');
    if (!selectedCampaign) {
      setError('Create a campaign first before recording a coupon sale.');
      return;
    }
    const parsedAmount = Number(orderAmount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError('Enter an order total greater than 0.');
      return;
    }

    setSubmitting(true);
    try {
      await onRecord({
        campaignId: selectedCampaign.id,
        orderAmount: parsedAmount,
        channel,
        note: note.trim() || undefined,
      });

      setLastSavedMsg(
        `Saved ${selectedCampaign.couponCode} sale (${formatCurrency(parsedAmount, currency)} via ${channel}).`,
      );
      setNote('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save redemption.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card ariaLabel="Fast Counter Mode — Record a Coupon Sale">
      <div className="flex items-start gap-3 border-b border-[#E9E5ED] pb-4">
        <div className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#C268ED] text-[#020202]">
          <ReceiptText className="h-5 w-5" aria-hidden="true" />
        </div>
        <div>
          <h2 className="text-[21px] sm:text-[23px] font-bold leading-snug text-[#020202]">
            Record a Coupon Sale
          </h2>
          <p className="mt-0.5 text-[15px] leading-[1.45] text-[#5C5763]">
            Fast counter flow—no customer phone numbers or personal data needed.
          </p>
        </div>
      </div>

      {selectable.length === 0 ? (
        <p className="mt-5 text-[16px] leading-[1.5] text-[#5C5763]">
          No campaigns yet. Create a campaign in Step 3 to generate a coupon code first.
        </p>
      ) : (
        <form onSubmit={(e) => void handleSubmit(e)} noValidate className="mt-5 space-y-5">
          <Field id="cm-campaign" label="Campaign / Coupon code">
            <select
              id="cm-campaign"
              className={INPUT_CLASSES}
              value={effectiveCampaignId}
              onChange={(e) => {
                setCampaignId(e.target.value);
                const next = selectable.find((c) => c.id === e.target.value);
                if (next) setOrderAmount(String(next.evaluation.qualifyingAmount));
              }}
            >
              {selectable.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.couponCode} — {c.name}
                </option>
              ))}
            </select>
          </Field>

          <Field
            id="cm-amount"
            label={`Bill / Order total (${currency})`}
            error={error || undefined}
          >
            <input
              id="cm-amount"
              type="number"
              min={1}
              step="any"
              className={INPUT_CLASSES}
              value={orderAmount}
              onChange={(e) => setOrderAmount(e.target.value)}
            />
          </Field>

          <fieldset>
            <legend className="text-[15px] font-bold leading-snug text-[#020202] mb-2">
              Where did this customer come from?
            </legend>
            <div className="grid grid-cols-2 gap-2.5">
              {CHANNELS.map((ch) => (
                <button
                  key={ch}
                  type="button"
                  onClick={() => setChannel(ch)}
                  aria-pressed={channel === ch}
                  className={`min-h-[46px] rounded-xl border px-3 py-2 text-[16px] font-bold cursor-pointer transition-colors ${
                    channel === ch
                      ? 'bg-[#020202] text-white border-[#020202]'
                      : 'bg-white text-[#020202] border-[#D6CFE0] hover:bg-[#F7F5F9]'
                  }`}
                >
                  {ch}
                </button>
              ))}
            </div>
          </fieldset>

          <Field id="cm-note" label="Optional short note" hint="E.g. Evening tea rush">
            <input
              id="cm-note"
              type="text"
              maxLength={160}
              placeholder="Optional order note"
              className={INPUT_CLASSES}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </Field>

          <Button type="submit" variant="primary" fullWidth disabled={submitting}>
            {submitting ? 'Saving...' : 'Save Coupon Sale'}
          </Button>

          {lastSavedMsg && (
            <div
              role="status"
              aria-live="polite"
              className="flex items-center gap-2 rounded-xl border border-[#73C449] bg-[#E8F8DF] px-4 py-3 text-[16px] font-bold leading-[1.45] text-[#020202]"
            >
              <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>{lastSavedMsg}</span>
            </div>
          )}
        </form>
      )}
    </Card>
  );
}
