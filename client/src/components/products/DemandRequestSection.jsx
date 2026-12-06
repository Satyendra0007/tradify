import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  FileText,
  Loader2,
  Package,
  Weight,
} from 'lucide-react';
import { createDemandRequest } from '../../lib/demandRequestService';

const DEFAULT_PRODUCT_TYPES = [
  'Food & Agriculture',
  'Metals & Mining',
  'Energy & Petrochemicals',
  'Industrial Equipment',
  'Electronics & Technology',
  'Textiles & Apparel',
  'Chemicals',
  'Packaging',
  'Home & Kitchen',
];

const UNIT_OPTIONS = ['MT', 'KG', 'pcs', 'L', 'Containers'];

const INITIAL_FORM = {
  productName: '',
  productType: '',
  productQuantity: '',
  unit: '',
  extraInfo: '',
};

const inputCls =
  'w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#245c9d] focus:bg-white focus:ring-4 focus:ring-[#245c9d]/10';

export default function DemandRequestSection({ categories = [], onBackToProducts }) {
  const [form, setForm] = useState(INITIAL_FORM);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [submittedRequest, setSubmittedRequest] = useState(null);

  const productTypeSuggestions = useMemo(() => {
    const merged = [...DEFAULT_PRODUCT_TYPES, ...categories]
      .map((item) => String(item || '').trim())
      .filter(Boolean);
    return [...new Set(merged)];
  }, [categories]);

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (error) setError('');
  };

  const handleReset = () => {
    setForm(INITIAL_FORM);
    setError('');
    setSubmittedRequest(null);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    const productName = form.productName.trim();
    const productType = form.productType.trim();
    const quantityNum = Number(form.productQuantity);

    if (!productName) {
      setError('Please enter the product name.');
      return;
    }
    if (!productType) {
      setError('Please enter or select the product type.');
      return;
    }
    if (!form.productQuantity || !Number.isFinite(quantityNum) || quantityNum <= 0) {
      setError('Please enter a valid positive product quantity.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const created = await createDemandRequest({
        productName,
        productType,
        productQuantity: quantityNum,
        unit: form.unit.trim(),
        extraInfo: form.extraInfo.trim(),
      });
      setSubmittedRequest(created);
      setForm(INITIAL_FORM);
    } catch (submitError) {
      setError(submitError.message || 'Failed to submit demand request.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="overflow-hidden rounded-[30px] border border-[#d8e2ef] bg-white shadow-[0_24px_60px_rgba(15,23,42,0.07)]">
      <div className="flex flex-col gap-4 bg-[linear-gradient(135deg,#0f2846_0%,#173b67_55%,#245c9d_100%)] px-6 py-6 text-white sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <div>
          <div className="inline-flex rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[10px] font-black uppercase tracking-[0.2em] text-sky-100">
            Custom Sourcing
          </div>
          <h2 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
            Demand Request
          </h2>
          <p className="mt-1.5 max-w-2xl text-sm leading-6 text-sky-100/85">
            Can&apos;t find the exact product listing? Submit your required product name, type, quantity, and extra specifications.
          </p>
        </div>

        {onBackToProducts && (
          <button
            type="button"
            onClick={onBackToProducts}
            className="inline-flex shrink-0 items-center gap-2 self-start rounded-2xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20 sm:self-auto"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Products
          </button>
        )}
      </div>

      <div className="p-6 sm:p-8">
        {submittedRequest ? (
          <div className="rounded-[26px] border border-emerald-200 bg-[linear-gradient(180deg,#f7fffb,#eefbf5)] p-6">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-black uppercase tracking-[0.18em] text-emerald-600">
                  Request Submitted
                </p>
                <h3 className="mt-1 text-lg font-bold text-slate-900">
                  Your demand request has been saved
                </h3>
                <p className="mt-1.5 text-sm leading-6 text-slate-600">
                  <span className="font-semibold text-slate-800">{submittedRequest.productName}</span>
                  {' '}({submittedRequest.productType}) — Qty:{' '}
                  <span className="font-semibold text-slate-800">
                    {submittedRequest.productQuantity}
                    {submittedRequest.unit ? ` ${submittedRequest.unit}` : ''}
                  </span>
                </p>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap justify-end gap-3 border-t border-emerald-200/70 pt-4">
              <button
                type="button"
                onClick={handleReset}
                className="rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Submit Another Request
              </button>
              {onBackToProducts && (
                <button
                  type="button"
                  onClick={onBackToProducts}
                  className="rounded-2xl bg-[linear-gradient(135deg,#173b67,#245c9d)] px-5 py-2.5 text-sm font-bold text-white transition hover:-translate-y-0.5"
                >
                  View Products
                </button>
              )}
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            {error && (
              <div className="flex items-center gap-2 rounded-2xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <div className="mb-1.5 flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.18em] text-slate-500">
                  <Package className="h-3.5 w-3.5 text-slate-400" />
                  Product Name *
                </div>
                <input
                  type="text"
                  value={form.productName}
                  onChange={(e) => updateField('productName', e.target.value)}
                  placeholder="e.g. Refined Sunflower Oil"
                  className={inputCls}
                  required
                />
              </label>

              <label className="block">
                <div className="mb-1.5 flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.18em] text-slate-500">
                  <Package className="h-3.5 w-3.5 text-slate-400" />
                  Product Type *
                </div>
                <input
                  type="text"
                  list="demand-product-types"
                  value={form.productType}
                  onChange={(e) => updateField('productType', e.target.value)}
                  placeholder="e.g. Food & Agriculture"
                  className={inputCls}
                  required
                />
                <datalist id="demand-product-types">
                  {productTypeSuggestions.map((type) => (
                    <option key={type} value={type} />
                  ))}
                </datalist>
              </label>
            </div>

            <div className="grid gap-4 sm:grid-cols-[1fr_200px]">
              <label className="block">
                <div className="mb-1.5 flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.18em] text-slate-500">
                  <Weight className="h-3.5 w-3.5 text-slate-400" />
                  Product Quantity *
                </div>
                <input
                  type="number"
                  min="1"
                  step="any"
                  value={form.productQuantity}
                  onChange={(e) => updateField('productQuantity', e.target.value)}
                  placeholder="e.g. 500"
                  className={inputCls}
                  required
                />
              </label>

              <label className="block">
                <div className="mb-1.5 text-[11px] font-black uppercase tracking-[0.18em] text-slate-500">
                  Unit (optional)
                </div>
                <select
                  value={form.unit}
                  onChange={(e) => updateField('unit', e.target.value)}
                  className={`${inputCls} cursor-pointer`}
                >
                  <option value="">Select unit…</option>
                  {UNIT_OPTIONS.map((u) => (
                    <option key={u} value={u}>{u}</option>
                  ))}
                </select>
              </label>
            </div>

            <label className="block">
              <div className="mb-1.5 flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.18em] text-slate-500">
                <FileText className="h-3.5 w-3.5 text-slate-400" />
                Extra Info
              </div>
              <textarea
                rows={4}
                value={form.extraInfo}
                onChange={(e) => updateField('extraInfo', e.target.value)}
                placeholder="Share target specifications, packaging preferences, delivery destination, timeline, or any extra requirements…"
                className={inputCls}
              />
            </label>

            <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-end">
              {onBackToProducts && (
                <button
                  type="button"
                  onClick={onBackToProducts}
                  disabled={loading}
                  className="rounded-2xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-60"
                >
                  Cancel
                </button>
              )}
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[linear-gradient(135deg,#173b67,#245c9d)] px-5 py-2.5 text-sm font-bold text-white transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-70"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Submitting...
                  </>
                ) : (
                  <>
                    Submit Demand Request
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}
