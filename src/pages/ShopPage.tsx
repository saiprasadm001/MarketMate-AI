import { useEffect, useState, type FormEvent } from 'react';
import { AlertTriangle, CheckCircle2, Pencil, Plus, Trash2 } from 'lucide-react';
import { evaluateProductMargin, formatCurrency } from '@shared/domain/profitEngine';
import type { BusinessTone, CurrencyCode, ProductItem } from '@shared/schemas/domain';
import { useWorkspace } from '@/context/workspaceStore';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Field } from '@/components/ui/Field';
import { INPUT_CLASSES } from '@/components/ui/inputStyles';

export function ShopPage() {
  const { profile, products, saveProfile, addProduct, updateProduct, deleteProduct } =
    useWorkspace();

  const [name, setName] = useState(profile?.name ?? '');
  const [category, setCategory] = useState(profile?.category ?? 'Neighborhood Café / Shop');
  const [area, setArea] = useState(profile?.area ?? '');
  const [description, setDescription] = useState(profile?.description ?? '');
  const [currency, setCurrency] = useState<CurrencyCode>(profile?.currency ?? 'INR');
  const [preferredLanguage, setPreferredLanguage] = useState(profile?.preferredLanguage ?? 'English');
  const [tone, setTone] = useState<BusinessTone>(profile?.tone ?? 'friendly');
  const [slowHoursNote, setSlowHoursNote] = useState(profile?.slowHoursNote ?? '');
  const [marginFloorPct, setMarginFloorPct] = useState(String(profile?.marginFloorPct ?? 20));
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileStatus, setProfileStatus] = useState('');
  const [profileError, setProfileError] = useState('');

  useEffect(() => {
    if (!profile) return;
    setName(profile.name);
    setCategory(profile.category);
    setArea(profile.area);
    setDescription(profile.description);
    setCurrency(profile.currency);
    setPreferredLanguage(profile.preferredLanguage);
    setTone(profile.tone);
    setSlowHoursNote(profile.slowHoursNote ?? '');
    setMarginFloorPct(String(profile.marginFloorPct));
  }, [profile]);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [prodName, setProdName] = useState('');
  const [prodCategory, setProdCategory] = useState('Featured');
  const [prodPrice, setProdPrice] = useState('');
  const [prodCost, setProdCost] = useState('');
  const [prodDesc, setProdDesc] = useState('');
  const [savingProd, setSavingProd] = useState(false);
  const [prodError, setProdError] = useState('');
  const [prodStatus, setProdStatus] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const activeCurrency = profile?.currency ?? currency;
  const activeMarginFloor = profile?.marginFloorPct ?? (Number(marginFloorPct) || 20);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (savingProfile) return;
    setProfileError('');
    setProfileStatus('');
    const floor = Number(marginFloorPct);
    if (name.trim().length < 2 || category.trim().length < 2 || area.trim().length < 2) {
      setProfileError('Shop name, category, and area are required.');
      return;
    }
    if (!Number.isFinite(floor) || floor < 5 || floor > 80) {
      setProfileError('Target margin floor must be between 5% and 80%.');
      return;
    }

    setSavingProfile(true);
    try {
      await saveProfile({
        name: name.trim(),
        category: category.trim(),
        area: area.trim(),
        description:
          description.trim().length >= 5
            ? description.trim()
            : `${name.trim()} serving ${area.trim()}.`,
        currency,
        preferredLanguage: preferredLanguage.trim() || 'English',
        tone,
        slowHoursNote: slowHoursNote.trim(),
        marginFloorPct: floor,
      });
      setProfileStatus('Shop profile saved.');
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'Unable to save shop profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const resetProductForm = () => {
    setEditingId(null);
    setProdName('');
    setProdCategory('Featured');
    setProdPrice('');
    setProdCost('');
    setProdDesc('');
    setProdError('');
  };

  const startEditProduct = (item: ProductItem) => {
    setEditingId(item.id);
    setProdName(item.name);
    setProdCategory(item.category);
    setProdPrice(String(item.sellingPrice));
    setProdCost(String(item.unitCost));
    setProdDesc(item.description ?? '');
    setProdError('');
    setProdStatus('');
  };

  const handleSaveProduct = async (e: FormEvent) => {
    e.preventDefault();
    if (savingProd) return;
    setProdError('');
    setProdStatus('');

    if (!profile) {
      setProdError('Save your shop profile above first before adding products.');
      return;
    }
    const price = Number(prodPrice);
    const cost = Number(prodCost);
    if (prodName.trim().length < 2 || prodCategory.trim().length < 2) {
      setProdError('Product name and category are required.');
      return;
    }
    if (!Number.isFinite(price) || price <= 0) {
      setProdError('Selling price must be greater than 0.');
      return;
    }
    if (!Number.isFinite(cost) || cost < 0) {
      setProdError('Unit cost cannot be negative.');
      return;
    }

    setSavingProd(true);
    try {
      if (editingId) {
        await updateProduct(editingId, {
          name: prodName.trim(),
          category: prodCategory.trim(),
          sellingPrice: price,
          unitCost: cost,
          description: prodDesc.trim(),
        });
        setProdStatus(`Updated "${prodName.trim()}".`);
      } else {
        await addProduct({
          name: prodName.trim(),
          category: prodCategory.trim(),
          sellingPrice: price,
          unitCost: cost,
          description: prodDesc.trim(),
          active: true,
        });
        setProdStatus(`Added "${prodName.trim()}" to your catalogue.`);
      }
      resetProductForm();
    } catch (err) {
      setProdError(err instanceof Error ? err.message : 'Unable to save product.');
    } finally {
      setSavingProd(false);
    }
  };

  const handleDeleteProduct = async (id: string) => {
    setProdError('');
    try {
      await deleteProduct(id);
      setConfirmDeleteId(null);
      setProdStatus('Product removed.');
    } catch (err) {
      setProdError(err instanceof Error ? err.message : 'Unable to delete product.');
    }
  };

  return (
    <div className="space-y-7">
      <Card ariaLabel="Business profile">
        <div className="border-b border-[#E9E5ED] pb-4">
          <h2 className="text-[22px] sm:text-[24px] font-bold leading-snug text-[#020202]">
            {profile ? 'Business Profile' : 'Set Up Your Shop Profile'}
          </h2>
          <p className="mt-1 text-[16px] sm:text-[17px] leading-[1.5] text-[#5C5763]">
            Used to tailor customer groups, campaign timing, and local-language copy.
          </p>
        </div>

        <form onSubmit={(e) => void handleSaveProfile(e)} className="mt-6 space-y-5">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <Field id="sp-name" label="Shop name" required>
              <input
                id="sp-name"
                type="text"
                className={INPUT_CLASSES}
                placeholder="e.g., Nila Corner Café"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </Field>
            <Field id="sp-cat" label="Category" required>
              <input
                id="sp-cat"
                type="text"
                className={INPUT_CLASSES}
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              />
            </Field>
            <Field id="sp-area" label="Neighborhood / Area" required>
              <input
                id="sp-area"
                type="text"
                className={INPUT_CLASSES}
                placeholder="e.g., Indiranagar, Bengaluru"
                value={area}
                onChange={(e) => setArea(e.target.value)}
              />
            </Field>
            <Field id="sp-lang" label="Preferred content language">
              <input
                id="sp-lang"
                type="text"
                className={INPUT_CLASSES}
                value={preferredLanguage}
                onChange={(e) => setPreferredLanguage(e.target.value)}
              />
            </Field>
            <Field id="sp-curr" label="Currency">
              <select
                id="sp-curr"
                className={INPUT_CLASSES}
                value={currency}
                onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              >
                <option value="INR">INR (₹)</option>
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
                <option value="GBP">GBP (£)</option>
              </select>
            </Field>
            <Field id="sp-tone" label="Voice / Tone">
              <select
                id="sp-tone"
                className={INPUT_CLASSES}
                value={tone}
                onChange={(e) => setTone(e.target.value as BusinessTone)}
              >
                <option value="friendly">Friendly</option>
                <option value="warm_local">Warm &amp; Local</option>
                <option value="premium">Premium</option>
                <option value="playful">Playful</option>
                <option value="direct">Direct &amp; Crisp</option>
              </select>
            </Field>
          </div>

          <Field id="sp-desc" label="Short shop description">
            <textarea
              id="sp-desc"
              rows={2}
              className={INPUT_CLASSES}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </Field>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <Field
              id="sp-slow"
              label="Optional slow hours"
              hint="Helps suggest timed campaigns (e.g., Weekdays 3–5:30 PM)"
            >
              <input
                id="sp-slow"
                type="text"
                className={INPUT_CLASSES}
                value={slowHoursNote}
                onChange={(e) => setSlowHoursNote(e.target.value)}
              />
            </Field>
            <Field
              id="sp-floor"
              label="Minimum safe margin floor (%)"
              hint="Product setting (default 20%). Offers below this trigger a tight-margin alert."
            >
              <input
                id="sp-floor"
                type="number"
                min={5}
                max={80}
                className={INPUT_CLASSES}
                value={marginFloorPct}
                onChange={(e) => setMarginFloorPct(e.target.value)}
              />
            </Field>
          </div>

          {profileError && (
            <p
              role="alert"
              className="text-[15px] font-bold bg-[#FDEBD7] border border-[#F49738] rounded-xl px-4 py-3"
            >
              {profileError}
            </p>
          )}
          {profileStatus && (
            <p
              role="status"
              aria-live="polite"
              className="flex items-center gap-2 text-[16px] font-bold bg-[#E8F8DF] border border-[#73C449] rounded-xl px-4 py-3"
            >
              <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>{profileStatus}</span>
            </p>
          )}

          <Button type="submit" variant="primary" disabled={savingProfile}>
            {savingProfile ? 'Saving Profile...' : 'Save Shop Profile'}
          </Button>
        </form>
      </Card>

      <div className="grid grid-cols-1 gap-7 lg:grid-cols-12">
        <Card className="lg:col-span-5" ariaLabel="Add or edit product">
          <h2 className="text-[21px] sm:text-[23px] font-bold leading-snug text-[#020202]">
            {editingId ? 'Edit Product / Service' : 'Add Product / Service'}
          </h2>
          <p className="mt-1.5 text-[15px] sm:text-[16px] leading-[1.5] text-[#5C5763]">
            Why enter cost? MarketMate uses unit cost to prevent discounts that silently lose money.
          </p>

          <form onSubmit={(e) => void handleSaveProduct(e)} className="mt-5 space-y-4">
            <Field id="pr-name" label="Product or service name" required>
              <input
                id="pr-name"
                type="text"
                className={INPUT_CLASSES}
                placeholder="e.g., Cardamom Pistachio Croissant"
                value={prodName}
                onChange={(e) => setProdName(e.target.value)}
              />
            </Field>
            <Field id="pr-cat" label="Category" required>
              <input
                id="pr-cat"
                type="text"
                className={INPUT_CLASSES}
                value={prodCategory}
                onChange={(e) => setProdCategory(e.target.value)}
              />
            </Field>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field id="pr-price" label={`Selling price (${activeCurrency})`} required>
                <input
                  id="pr-price"
                  type="number"
                  min={1}
                  step="any"
                  className={INPUT_CLASSES}
                  value={prodPrice}
                  onChange={(e) => setProdPrice(e.target.value)}
                />
              </Field>
              <Field id="pr-cost" label={`Unit cost (${activeCurrency})`} required>
                <input
                  id="pr-cost"
                  type="number"
                  min={0}
                  step="any"
                  className={INPUT_CLASSES}
                  value={prodCost}
                  onChange={(e) => setProdCost(e.target.value)}
                />
              </Field>
            </div>
            <Field id="pr-desc" label="Optional short description">
              <input
                id="pr-desc"
                type="text"
                className={INPUT_CLASSES}
                value={prodDesc}
                onChange={(e) => setProdDesc(e.target.value)}
              />
            </Field>

            {prodError && (
              <p
                role="alert"
                className="text-[15px] font-bold bg-[#FDEBD7] border border-[#F49738] rounded-xl px-4 py-3"
              >
                {prodError}
              </p>
            )}
            {prodStatus && (
              <p
                role="status"
                aria-live="polite"
                className="text-[15px] font-bold bg-[#E8F8DF] border border-[#73C449] rounded-xl px-4 py-3"
              >
                {prodStatus}
              </p>
            )}

            <div className="flex flex-wrap gap-2.5">
              <Button type="submit" variant="dark" disabled={savingProd}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>{savingProd ? 'Saving...' : editingId ? 'Save Changes' : 'Add Product'}</span>
              </Button>
              {editingId && (
                <Button variant="secondary" onClick={resetProductForm}>
                  Cancel Edit
                </Button>
              )}
            </div>
          </form>
        </Card>

        <Card className="lg:col-span-7" ariaLabel="Product catalogue list">
          <h2 className="text-[21px] sm:text-[23px] font-bold leading-snug text-[#020202]">
            Product &amp; Margin Catalogue ({products.length})
          </h2>
          <p className="mt-1.5 text-[15px] sm:text-[16px] leading-[1.5] text-[#5C5763]">
            Unit contribution = selling price minus unit cost.
          </p>

          {products.length === 0 ? (
            <p className="mt-5 text-[16px] leading-[1.5] text-[#5C5763]">
              No products yet. Add your first item on the left to unlock Profit Check and campaign ideas.
            </p>
          ) : (
            <div className="mt-5 space-y-4">
              {products.map((item) => {
                const margin = evaluateProductMargin(
                  item.sellingPrice,
                  item.unitCost,
                  activeMarginFloor,
                );
                return (
                  <article
                    key={item.id}
                    className="rounded-xl border border-[#E9E5ED] bg-[#F7F5F9] p-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-[19px] sm:text-[20px] font-bold leading-snug text-[#020202]">
                          {item.name}
                        </h3>
                        <Badge tone="neutral">{item.category}</Badge>
                        {!item.active && <Badge tone="neutral">Archived</Badge>}
                        <Badge
                          tone={
                            margin.safetyStatus === 'Healthy'
                              ? 'green'
                              : margin.safetyStatus === 'Tight margin'
                                ? 'orange'
                                : 'danger'
                          }
                          icon={
                            margin.costAtOrAbovePrice ? (
                              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : undefined
                          }
                        >
                          {margin.grossMarginPct}% margin
                        </Badge>
                      </div>
                      <p className="text-[16px] sm:text-[17px] leading-[1.5] text-[#020202]">
                        Price <strong>{formatCurrency(item.sellingPrice, activeCurrency)}</strong> •
                        Cost <strong>{formatCurrency(item.unitCost, activeCurrency)}</strong> •
                        Keeps{' '}
                        <strong>{formatCurrency(margin.unitContribution, activeCurrency)}</strong>
                      </p>
                      {item.description && (
                        <p className="text-[15px] leading-[1.5] text-[#5C5763]">
                          {item.description}
                        </p>
                      )}
                      {margin.costAtOrAbovePrice && (
                        <p className="text-[15px] font-bold text-[#020202]">
                          Warning: Unit cost is equal to or higher than selling price.
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <Button
                        variant="secondary"
                        aria-label={`Edit ${item.name}`}
                        onClick={() => startEditProduct(item)}
                      >
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                        <span>Edit</span>
                      </Button>
                      <Button
                        variant="secondary"
                        aria-label={item.active ? `Archive ${item.name}` : `Reactivate ${item.name}`}
                        onClick={() =>
                          void updateProduct(item.id, { active: !item.active })
                            .then(() =>
                              setProdStatus(
                                item.active
                                  ? `Archived "${item.name}". Past campaigns stay intact.`
                                  : `Reactivated "${item.name}".`,
                              ),
                            )
                            .catch((err) =>
                              setProdError(
                                err instanceof Error ? err.message : 'Unable to update product status.',
                              ),
                            )
                        }
                      >
                        <span>{item.active ? 'Archive' : 'Reactivate'}</span>
                      </Button>
                      {confirmDeleteId === item.id ? (
                        <div className="flex items-center gap-1.5">
                          <Button
                            variant="danger"
                            onClick={() => void handleDeleteProduct(item.id)}
                          >
                            Confirm Delete
                          </Button>
                          <Button variant="secondary" onClick={() => setConfirmDeleteId(null)}>
                            Cancel
                          </Button>
                        </div>
                      ) : (
                        <Button
                          variant="ghost"
                          aria-label={`Delete ${item.name}`}
                          onClick={() => setConfirmDeleteId(item.id)}
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                          <span>Delete</span>
                        </Button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
