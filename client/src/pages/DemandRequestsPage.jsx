import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  CalendarDays,
  FileText,
  Loader2,
  MapPin,
  Package,
  Plus,
  Search,
  Weight,
  X,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { AppShell, PublicLayout } from '../components/ui';
import Pagination from '../components/common/Pagination';
import DemandRequestSection from '../components/products/DemandRequestSection';
import { useAuth } from '../hooks/useAuth';
import {
  getMyDemandRequests,
  getPublicDemandRequests,
} from '../lib/demandRequestService';

const LIMIT = 12;
const PUBLIC_PREVIEW_LIMIT = 4;

const STATUS_META = {
  pending: {
    label: 'Open Demand',
    badgeClass: 'border-amber-200 bg-amber-50 text-amber-700',
  },
  reviewing: {
    label: 'In Review',
    badgeClass: 'border-sky-200 bg-sky-50 text-sky-700',
  },
  fulfilled: {
    label: 'Fulfilled',
    badgeClass: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  },
  closed: {
    label: 'Closed',
    badgeClass: 'border-slate-200 bg-slate-100 text-slate-600',
  },
};

const STATUS_FILTERS = [
  { value: '', label: 'All Statuses' },
  { value: 'pending', label: 'Open Demand' },
  { value: 'reviewing', label: 'In Review' },
  { value: 'fulfilled', label: 'Fulfilled' },
];

function formatDate(iso) {
  if (!iso) return 'Recently posted';
  return new Date(iso).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function DemandRequestSkeleton() {
  return (
    <div className="flex flex-col justify-between rounded-[24px] border border-slate-200/80 bg-white p-5 shadow-sm">
      <div className="space-y-3 animate-pulse">
        <div className="flex items-center justify-between gap-2">
          <div className="h-5 w-24 rounded-full bg-slate-100" />
          <div className="h-5 w-20 rounded-full bg-slate-100" />
        </div>
        <div className="h-6 w-3/4 rounded-lg bg-slate-100" />
        <div className="h-12 w-full rounded-xl bg-slate-50" />
        <div className="h-16 w-full rounded-xl bg-slate-50" />
      </div>
      <div className="mt-4 h-10 w-full rounded-xl bg-slate-100 animate-pulse" />
    </div>
  );
}

function DemandRequestCard({ item, onSelect, isGuest = false }) {
  const statusInfo = STATUS_META[item.status] || STATUS_META.pending;
  const companyName = item.companyId?.name;
  const companyLocation = [item.companyId?.city, item.companyId?.country]
    .filter(Boolean)
    .join(', ');

  return (
    <article
      onClick={() => onSelect(item)}
      className="group flex cursor-pointer flex-col justify-between rounded-[24px] border border-slate-200/90 bg-white p-5 shadow-[0_14px_34px_rgba(15,23,42,0.05)] transition-all duration-300 hover:-translate-y-1 hover:border-[#b9cde6] hover:shadow-[0_20px_44px_rgba(10,37,64,0.1)]"
    >
      <div className="space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#d6e4f3] bg-[#f3f8fe] px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.14em] text-[#1d4d88]">
            <Package className="h-3 w-3" />
            {item.productType || 'General'}
          </span>
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.14em] ${statusInfo.badgeClass}`}
          >
            {statusInfo.label}
          </span>
        </div>

        <div>
          <h3 className="line-clamp-2 text-lg font-bold tracking-tight text-[#0A2540]">
            {item.productName}
          </h3>
          <div className="mt-2 inline-flex items-center gap-2 rounded-xl border border-slate-100 bg-slate-50 px-3 py-1.5 text-xs font-bold text-[#143a6a]">
            <Weight className="h-3.5 w-3.5 text-[#E5A93D]" />
            <span>
              Required Qty: {item.productQuantity}
              {item.unit ? ` ${item.unit}` : ''}
            </span>
          </div>
        </div>

        <p className="line-clamp-3 min-h-[3.75rem] text-sm leading-5 text-slate-600">
          {item.extraInfo?.trim()
            ? item.extraInfo
            : 'No extra specifications provided yet.'}
        </p>

        <div className="space-y-1.5 rounded-2xl border border-slate-100 bg-slate-50/80 px-3.5 py-2.5 text-xs text-slate-500">
          {companyName ? (
            <div className="flex items-center gap-2 font-semibold text-slate-700">
              <Building2 className="h-3.5 w-3.5 shrink-0 text-[#245c9d]" />
              <span className="truncate">{companyName}</span>
            </div>
          ) : null}
          {companyLocation ? (
            <div className="flex items-center gap-2">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              <span className="truncate">{companyLocation}</span>
            </div>
          ) : null}
          <div className="flex items-center gap-2">
            <CalendarDays className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span>Posted {formatDate(item.createdAt)}</span>
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onSelect(item);
        }}
        className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[linear-gradient(135deg,#13355e,#245c9d)] px-4 py-2.5 text-xs font-bold text-white transition hover:opacity-95"
      >
        {isGuest ? 'Log In to View Request' : 'View Specifications'}
        <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
      </button>
    </article>
  );
}

function DemandRequestDetailModal({ item, user, onClose, onNavigate }) {
  if (!item) return null;

  const statusInfo = STATUS_META[item.status] || STATUS_META.pending;
  const companyName = item.companyId?.name;
  const companyLocation = [item.companyId?.city, item.companyId?.country]
    .filter(Boolean)
    .join(', ');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-xl overflow-hidden rounded-[28px] border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 bg-[linear-gradient(135deg,#0f2846_0%,#173b67_55%,#245c9d_100%)] px-6 py-5 text-white">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-[0.18em] text-sky-100">
              {item.productType || 'Demand Request'}
            </div>
            <h2 className="mt-2 text-xl font-bold tracking-tight sm:text-2xl">
              {item.productName}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close demand request details"
            className="rounded-xl border border-white/15 bg-white/10 p-2 text-white transition hover:bg-white/20"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-6">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-slate-100 bg-slate-50 px-4 py-3">
              <p className="text-[10px] font-black uppercase tracking-[0.18em] text-slate-400">
                Required Quantity
              </p>
              <p className="mt-1 text-base font-bold text-[#0A2540]">
                {item.productQuantity}
                {item.unit ? ` ${item.unit}` : ''}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-100 bg-slate-50 px-4 py-3">
              <p className="text-[10px] font-black uppercase tracking-[0.18em] text-slate-400">
                Request Status
              </p>
              <div className="mt-1">
                <span
                  className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${statusInfo.badgeClass}`}
                >
                  {statusInfo.label}
                </span>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
            <p className="text-[10px] font-black uppercase tracking-[0.18em] text-slate-400">
              Extra Specifications & Notes
            </p>
            <p className="mt-2 whitespace-pre-line text-sm leading-6 text-slate-700">
              {item.extraInfo?.trim()
                ? item.extraInfo
                : 'No additional specifications were attached to this demand request.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <div className="flex flex-wrap items-center gap-3">
              {companyName && (
                <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                  <Building2 className="h-3.5 w-3.5 text-[#245c9d]" />
                  {companyName}
                </span>
              )}
              {companyLocation && (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-slate-400" />
                  {companyLocation}
                </span>
              )}
            </div>
            <span>Posted {formatDate(item.createdAt)}</span>
          </div>

          <div className="flex flex-col-reverse gap-2.5 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              className="rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => onNavigate(user ? '/products' : '/login')}
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#E5A93D] px-5 py-2.5 text-sm font-black text-[#0A2540] transition hover:bg-[#FF8A00]"
            >
              {user ? 'Browse Related Products' : 'Sign In to Respond'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function DemandRequestsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [viewMode, setViewMode] = useState('public'); // 'public' | 'my' | 'create'
  const [requests, setRequests] = useState([]);
  const [productTypes, setProductTypes] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);

  const [search, setSearch] = useState('');
  const [debSearch, setDebSearch] = useState('');
  const [productType, setProductType] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedRequest, setSelectedRequest] = useState(null);

  const debounceRef = useRef(null);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setDebSearch(search);
      setPage(1);
    }, 350);
    return () => clearTimeout(debounceRef.current);
  }, [search]);

  const fetchRequests = useCallback(async () => {
    if (viewMode === 'create') return;

    setLoading(true);
    setError('');
    try {
      if (viewMode === 'my' && user) {
        const params = { page, limit: LIMIT };
        if (statusFilter) params.status = statusFilter;
        const result = await getMyDemandRequests(params);
        const filtered = (result.requests || []).filter((item) => {
          const matchesType =
            !productType ||
            item.productType?.toLowerCase() === productType.toLowerCase();
          const q = debSearch.trim().toLowerCase();
          const matchesSearch =
            !q ||
            item.productName?.toLowerCase().includes(q) ||
            item.productType?.toLowerCase().includes(q) ||
            item.extraInfo?.toLowerCase().includes(q);
          return matchesType && matchesSearch;
        });
        setRequests(filtered);
        setTotal(result.total || filtered.length);
        setTotalPages(result.totalPages || 1);
      } else if (!user) {
        const result = await getPublicDemandRequests({ page: 1, limit: PUBLIC_PREVIEW_LIMIT });
        setRequests(result.requests);
        setTotal(result.total);
        setTotalPages(1);
        if (result.productTypes?.length) {
          setProductTypes(result.productTypes);
        }
      } else {
        const params = { page, limit: LIMIT };
        if (debSearch.trim()) params.search = debSearch.trim();
        if (productType) params.productType = productType;
        if (statusFilter) params.status = statusFilter;

        const result = await getPublicDemandRequests(params);
        setRequests(result.requests);
        setTotal(result.total);
        setTotalPages(result.totalPages);
        if (result.productTypes?.length) {
          setProductTypes(result.productTypes);
        }
      }
    } catch (err) {
      setError(err.message || 'Failed to load demand requests.');
    } finally {
      setLoading(false);
    }
  }, [viewMode, user, page, debSearch, productType, statusFilter]);

  useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

  const typePills = useMemo(() => productTypes.slice(0, 6), [productTypes]);
  const hasFilters = Boolean(search || productType || statusFilter);

  const handleClearFilters = () => {
    setSearch('');
    setDebSearch('');
    setProductType('');
    setStatusFilter('');
    setPage(1);
  };

  const handleSelectRequest = (item) => {
    if (!user) {
      navigate('/login');
      return;
    }
    setSelectedRequest(item);
  };

  const handleSubmitDemandClick = () => {
    if (user) {
      setViewMode('create');
    } else {
      navigate('/login');
    }
  };

  const mainSection =
    viewMode === 'create' && user ? (
      <DemandRequestSection
        categories={productTypes}
        onBackToProducts={() => {
          setViewMode('public');
          setPage(1);
        }}
      />
    ) : (
      <div className="space-y-6">
        {/* Hero Banner */}
        <section className="relative overflow-hidden rounded-[30px] border border-slate-300/40 bg-[#0c1f38] p-6 text-white shadow-xl lg:p-8">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(56,189,248,0.22),transparent_42%),radial-gradient(circle_at_bottom_left,rgba(229,169,61,0.16),transparent_42%)]" />

          <div className="relative z-10 flex flex-col gap-8 xl:flex-row xl:items-center xl:justify-between">
            <div className="space-y-4 xl:max-w-xl">
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full border border-[#245c9d]/40 bg-[#245c9d]/25 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-sky-200">
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-75" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-amber-400" />
                  </span>
                  Live Buyer Demand
                </div>
                <h2 className="mt-3 text-[1.6rem] font-bold tracking-tight text-white sm:text-3xl">
                  View Demand Requests
                </h2>
                <p className="mt-2 max-w-xl text-sm leading-6 text-slate-300">
                  Explore active bulk sourcing requests submitted by buyers across global corridors, or post a new demand request for verified suppliers.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-6">
                <div>
                  <div className="text-xl font-bold text-white">
                    {loading && total === 0 ? '…' : total}
                  </div>
                  <div className="text-[10px] font-semibold uppercase tracking-[0.1em] text-slate-400">
                    {viewMode === 'my' ? 'My Requests' : 'Active Requests'}
                  </div>
                </div>
                {productTypes.length > 0 && (
                  <div>
                    <div className="text-xl font-bold text-white">{productTypes.length}</div>
                    <div className="text-[10px] font-semibold uppercase tracking-[0.1em] text-slate-400">
                      Product Sectors
                    </div>
                  </div>
                )}
                <button
                  type="button"
                  onClick={handleSubmitDemandClick}
                  className="inline-flex items-center gap-2 rounded-2xl bg-[#E5A93D] px-4 py-2.5 text-xs font-black text-[#0A2540] shadow-[0_10px_24px_rgba(229,169,61,0.28)] transition hover:-translate-y-0.5 hover:bg-[#FF8A00]"
                >
                  <Plus className="h-4 w-4" />
                  Submit Demand Request
                </button>
              </div>
            </div>

            {/* Search & Filters (authenticated) / Guest Preview CTA */}
            {user ? (
              <div className="w-full xl:w-[500px] xl:shrink-0">
                <div className="rounded-[20px] border border-white/10 bg-white/5 p-3.5 shadow-inner backdrop-blur-sm">
                  <label className="flex items-center gap-2.5 rounded-[14px] bg-[#071120]/60 px-4 py-3 ring-1 ring-white/10 transition focus-within:ring-sky-400/50">
                    <Search className="h-4 w-4 shrink-0 text-slate-400" />
                    <input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Search product name, sector, or specifications…"
                      className="w-full bg-transparent text-sm text-white outline-none placeholder:text-slate-500"
                    />
                    {loading && search && (
                      <Loader2 className="h-4 w-4 shrink-0 animate-spin text-slate-400" />
                    )}
                  </label>

                  <div className="mt-3 flex flex-wrap items-center gap-2 px-1">
                    <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Status:
                    </span>
                    {STATUS_FILTERS.map((opt) => (
                      <button
                        key={opt.value || 'all'}
                        type="button"
                        onClick={() => {
                          setStatusFilter(opt.value);
                          setPage(1);
                        }}
                        className={`rounded-lg px-2.5 py-1 text-[10px] font-semibold tracking-wide transition ${
                          statusFilter === opt.value
                            ? 'bg-sky-500 text-white'
                            : 'bg-white/5 text-slate-300 hover:bg-white/15'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  {typePills.length > 0 && (
                    <div className="mt-2.5 flex items-center gap-2 overflow-x-auto px-1 pb-1 sm:flex-wrap sm:overflow-visible">
                      <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Sector:
                      </span>
                      {typePills.map((type) => (
                        <button
                          key={type}
                          type="button"
                          onClick={() => {
                            setProductType((prev) => (prev === type ? '' : type));
                            setPage(1);
                          }}
                          className={`shrink-0 rounded-lg px-2.5 py-1 text-[10px] font-semibold tracking-wide transition ${
                            productType === type
                              ? 'bg-[#E5A93D] text-[#0A2540]'
                              : 'bg-white/5 text-slate-300 hover:bg-white/15'
                          }`}
                        >
                          {type}
                        </button>
                      ))}
                      {hasFilters && (
                        <button
                          type="button"
                          onClick={handleClearFilters}
                          className="shrink-0 rounded-lg bg-rose-500/20 px-2.5 py-1 text-[10px] font-semibold text-rose-300 transition hover:bg-rose-500/30"
                        >
                          ✕ Clear
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="w-full xl:w-[420px] xl:shrink-0">
                <div className="rounded-[20px] border border-white/15 bg-white/10 p-5 backdrop-blur-sm">
                  <p className="text-[11px] font-black uppercase tracking-[0.2em] text-amber-300">
                    Preview Access
                  </p>
                  <p className="mt-2 text-sm leading-6 text-sky-100">
                    Showing the latest demand requests below. Select any demand request or log in to view full specifications, filter all requests, and respond.
                  </p>
                  <button
                    type="button"
                    onClick={() => navigate('/login')}
                    className="mt-4 inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-xs font-black text-[#0A2540] transition hover:bg-sky-50"
                  >
                    Log In to Unlock Full Access
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Error */}
        {error && (
          <div className="flex items-center gap-3 rounded-2xl border border-rose-100 bg-rose-50 px-5 py-4 text-sm font-medium text-rose-700">
            <AlertCircle className="h-5 w-5 shrink-0 text-rose-500" />
            <span className="flex-1">{error}</span>
            <button
              type="button"
              onClick={fetchRequests}
              className="text-xs font-semibold underline hover:no-underline"
            >
              Retry
            </button>
          </div>
        )}

        {/* Cards Grid */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {loading ? (
            Array.from({ length: user ? 8 : PUBLIC_PREVIEW_LIMIT }).map((_, idx) => (
              <DemandRequestSkeleton key={idx} />
            ))
          ) : requests.length > 0 ? (
            requests.map((item) => (
              <DemandRequestCard
                key={item._id}
                item={item}
                onSelect={handleSelectRequest}
                isGuest={!user}
              />
            ))
          ) : (
            !error && (
              <div className="col-span-full flex flex-col items-center gap-4 rounded-[28px] border border-dashed border-slate-200 bg-white px-6 py-16 text-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-50">
                  <FileText className="h-8 w-8 text-slate-300" />
                </div>
                <div>
                  <p className="text-lg font-bold text-slate-800">
                    {hasFilters
                      ? 'No matching demand requests'
                      : 'No demand requests posted yet'}
                  </p>
                  <p className="mt-1 max-w-md text-sm text-slate-500">
                    {hasFilters
                      ? 'Try adjusting your search keywords, sector, or status filter.'
                      : 'Be the first to submit a custom sourcing request for suppliers to review.'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-3">
                  {hasFilters && (
                    <button
                      type="button"
                      onClick={handleClearFilters}
                      className="rounded-2xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                    >
                      Clear filters
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleSubmitDemandClick}
                    className="inline-flex items-center gap-2 rounded-2xl bg-[#0A2540] px-5 py-2.5 text-sm font-bold text-white transition hover:-translate-y-0.5"
                  >
                    <Plus className="h-4 w-4" />
                    Submit Demand Request
                  </button>
                </div>
              </div>
            )
          )}
        </div>

        {user ? (
          <Pagination
            page={page}
            totalPages={totalPages}
            total={total}
            limit={LIMIT}
            onPage={setPage}
            itemLabel="demand request"
          />
        ) : (
          !loading &&
          requests.length > 0 && (
            <div className="flex flex-col items-start justify-between gap-4 rounded-[24px] border border-[#d6e4f3] bg-white px-6 py-5 shadow-sm sm:flex-row sm:items-center">
              <div>
                <p className="text-sm font-bold text-[#0A2540]">
                  Showing the latest {requests.length}
                  {total > requests.length ? ` of ${total}` : ''} demand requests
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  Log in to browse all demand requests, view full buyer specifications, or submit a request.
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/login')}
                className="inline-flex shrink-0 items-center gap-2 rounded-2xl bg-[#E5A93D] px-5 py-2.5 text-xs font-black text-[#0A2540] transition hover:bg-[#FF8A00]"
              >
                Log In to Continue
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )
        )}
      </div>
    );

  if (!user) {
    return (
      <PublicLayout>
        <section className="mt-8 space-y-6 pb-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-slate-500">
                Demand Board
              </p>
              <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
                Buyer Demand Requests
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
                Browse live product sourcing requirements from verified businesses — sign in to submit your own demand request or respond.
              </p>
            </div>
          </div>
          {mainSection}
        </section>
        <DemandRequestDetailModal
          item={selectedRequest}
          user={user}
          onClose={() => setSelectedRequest(null)}
          onNavigate={navigate}
        />
      </PublicLayout>
    );
  }

  return (
    <AppShell
      title="View Demand Request"
      subtitle="Browse active buyer demand requests across the platform, review your submitted requests, or post a new sourcing requirement."
      titleContent={
        <div
          role="tablist"
          aria-label="Demand request views"
          className="inline-flex flex-wrap items-center gap-1.5 rounded-2xl border border-[#d4e0ee] bg-[#f4f8fc] p-1 shadow-sm"
        >
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'public'}
            onClick={() => {
              setViewMode('public');
              setPage(1);
            }}
            className={`rounded-xl px-4 py-1.5 text-sm font-bold transition sm:text-base ${
              viewMode === 'public'
                ? 'bg-[linear-gradient(135deg,#13355e,#245c9d)] text-white shadow-sm'
                : 'text-[#13355e] hover:bg-white'
            }`}
          >
            All Demand Requests
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'my'}
            onClick={() => {
              setViewMode('my');
              setPage(1);
            }}
            className={`rounded-xl px-4 py-1.5 text-sm font-bold transition sm:text-base ${
              viewMode === 'my'
                ? 'bg-[linear-gradient(135deg,#13355e,#245c9d)] text-white shadow-sm'
                : 'text-[#13355e] hover:bg-white'
            }`}
          >
            My Requests
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'create'}
            onClick={() => setViewMode('create')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-1.5 text-sm font-bold transition sm:text-base ${
              viewMode === 'create'
                ? 'bg-[linear-gradient(135deg,#13355e,#245c9d)] text-white shadow-sm'
                : 'text-[#13355e] hover:bg-white'
            }`}
          >
            <Plus className="h-4 w-4" />
            Submit Request
          </button>
        </div>
      }
    >
      {mainSection}
      <DemandRequestDetailModal
        item={selectedRequest}
        user={user}
        onClose={() => setSelectedRequest(null)}
        onNavigate={navigate}
      />
    </AppShell>
  );
}
