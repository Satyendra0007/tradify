import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  BadgeDollarSign,
  Building2,
  CheckCircle2,
  FileText,
  Globe,
  Loader2,
  MapPin,
  Package,
  ShieldCheck,
  ShieldAlert,
  Sparkles,
  Timer,
  X,
} from 'lucide-react';
import { AppShell } from '../components/ui';
import DealDocumentActions from '../components/deal-documents/DealDocumentActions';
import SignaturePad from '../components/deal-documents/SignaturePad';
import { useAuth } from '../hooks/useAuth';
import { getCompanyById } from '../lib/companyService';
import { sendMessage } from '../lib/dealService';
import { createRFQ, getIncomingRFQs, getMyRFQs, convertRFQToDeal } from '../lib/rfqService';
import { buildDocumentContext, uploadPdfToCloudinary } from '../utils/pdf';
import { generateLOI } from '../utils/pdf/generateLOI';
import { generateSPA } from '../utils/pdf/generateSPA';
import { generateNDA } from '../utils/pdf/generateNDA';
import { generatePO } from '../utils/pdf/generatePO';
import { generatePI } from '../utils/pdf/generatePI';

const CATEGORY_OPTIONS = [
  'Food & Agriculture',
  'Metals & Construction',
  'Industrial Equipment',
  'Electronics',
  'Textiles & Apparel',
  'Chemicals',
  'Packaging',
  'Home & Kitchen',
];

const INCOTERMS = ['EXW', 'FCA', 'FOB', 'CFR', 'CIF', 'DAP', 'DDP', 'CPT', 'CIP'];

const initialForm = {
  productName: '',
  category: '',
  quantity: '',
  targetPrice: '',
  destinationCountry: '',
  deliveryTimeline: '',
  incoterm: '',
  supplierHint: '',
  specifications: '',
  remarks: '',
};

function Field({ label, icon: Icon, children, hint }) {
  return (
    <label className="block">
      <div className="mb-1.5 flex items-center gap-2 text-xs font-black uppercase tracking-[0.18em] text-slate-500">
        {Icon && <Icon className="h-4 w-4 text-slate-400" />}
        {label}
      </div>
      {children}
      {hint ? <p className="mt-1.5 text-[11px] leading-5 text-slate-400">{hint}</p> : null}
    </label>
  );
}

function TextInput(props) {
  return (
    <input
      {...props}
      className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#245c9d] focus:bg-white focus:ring-4 focus:ring-[#245c9d]/10"
    />
  );
}

function TextArea(props) {
  return (
    <textarea
      {...props}
      className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#245c9d] focus:bg-white focus:ring-4 focus:ring-[#245c9d]/10"
    />
  );
}

function Select(props) {
  return (
    <select
      {...props}
      className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-[#245c9d] focus:bg-white focus:ring-4 focus:ring-[#245c9d]/10"
    />
  );
}

function DealRequestCard({ rfq, navigate, onOpenRequest, view = 'supplier' }) {
  const createdDate = rfq.createdAt
    ? new Date(rfq.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
    : '—';

  const canOpenDeal = Boolean(rfq.dealId);
  const buyerName = rfq.buyerUserName || 'Buyer';
  const buyerCompany = rfq.buyerCompanyName || 'Company pending';
  const supplierName = rfq.supplierCompanyName || 'Supplier pending';
  const supplierCompany = rfq.supplierCompanyName || 'Company pending';
  const partyLabel = view === 'supplier' ? 'Buyer' : 'Supplier';
  const partyName = view === 'supplier' ? buyerName : supplierName;
  const partyCompany = view === 'supplier' ? buyerCompany : supplierCompany;
  const partyEmail = view === 'supplier' ? rfq.buyerUserEmail : rfq.supplierUserEmail;

  return (
    <article className="rounded-[22px] border border-slate-200 bg-white p-4 shadow-[0_14px_34px_rgba(15,23,42,0.05)]">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="truncate text-[1rem] font-bold text-[#143a6a]">{rfq.productName || 'Deal Request'}</h3>
            <span className="rounded-full border border-sky-100 bg-sky-50 px-2 py-0.5 text-[9px] font-black uppercase tracking-[0.16em] text-sky-700">
              Deal Request
            </span>
          </div>
          <p className="mt-1 text-xs leading-5 text-slate-500">
            {rfq.category || 'Category pending'} · {rfq.quantity ? String(rfq.quantity) : 'Quantity pending'} · {createdDate}
          </p>
        </div>
        <button
          type="button"
          onClick={() => (canOpenDeal ? navigate(`/deal/${rfq.dealId}`) : onOpenRequest?.(rfq))}
          className="inline-flex shrink-0 items-center gap-2 rounded-2xl bg-[linear-gradient(135deg,#173b67,#245c9d)] px-3.5 py-2 text-[11px] font-bold text-white transition hover:-translate-y-0.5"
        >
          {canOpenDeal ? 'Open Deal' : 'View Request'}
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="mt-3 rounded-[18px] bg-slate-50 px-4 py-3 text-xs leading-5 text-slate-500">
        <p className="text-[10px] font-black uppercase tracking-[0.18em] text-slate-400">{partyLabel}</p>
        <p className="font-semibold text-slate-700">{partyName}</p>
        <p>{partyCompany}</p>
        {partyEmail ? <p className="text-slate-400">{partyEmail}</p> : null}
      </div>
    </article>
  );
}

function DealRequestDetailPanel({ request, isSupplier, onClose, navigate }) {
  const [converting, setConverting] = useState(false);
  const [actionError, setActionError] = useState('');

  if (!request) return null;

  const partyLabel = isSupplier ? 'Buyer' : 'Supplier';
  const partyName = isSupplier
    ? (request.buyerUserName || 'Buyer')
    : (request.supplierCompanyName || 'Supplier');
  const partyCompany = isSupplier
    ? (request.buyerCompanyName || 'Company pending')
    : (request.supplierCompanyName || 'Company pending');
  const partyEmail = isSupplier ? request.buyerUserEmail : request.supplierUserEmail;

  const handleConvert = async () => {
    if (!window.confirm('Convert this deal request into a live Deal workspace?')) return;
    setConverting(true);
    setActionError('');
    try {
      const result = await convertRFQToDeal(request._id);
      navigate(`/deal/${result.deal._id}`);
    } catch (err) {
      setActionError(err.response?.data?.message || err.message);
    } finally {
      setConverting(false);
    }
  };

  return (
    <section className="rounded-[30px] border border-slate-200 bg-white p-5 shadow-[0_18px_50px_rgba(15,23,42,0.06)]">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <p className="text-[11px] font-black uppercase tracking-[0.22em] text-slate-500">Request detail</p>
          <h2 className="mt-1 text-[1.35rem] font-black tracking-tight text-[#143a6a]">
            {request.productName || 'Deal request'}
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-full border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"
        >
          Close
        </button>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div className="rounded-[22px] bg-slate-50 px-4 py-4">
          <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">{partyLabel}</p>
          <p className="mt-1 text-base font-bold text-slate-800">{partyName}</p>
          <p className="mt-1 text-sm text-slate-600">{partyCompany}</p>
          {partyEmail ? <p className="mt-1 text-xs text-slate-400">{partyEmail}</p> : null}
        </div>
        <div className="rounded-[22px] bg-slate-50 px-4 py-4">
          <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Status</p>
          <p className="mt-1 text-base font-bold text-slate-800 capitalize">
            {request.status?.replace('_', ' ') || 'open'}
          </p>
          <p className="mt-1 text-sm text-slate-600">
            {request.dealId
              ? 'Deal chat is available now.'
              : 'You can convert this request to start the deal workspace and chat.'}
          </p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-3">
        {actionError && (
          <div className="w-full rounded-[20px] border border-rose-100 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {actionError}
          </div>
        )}
        {request.dealId ? (
          <button
            type="button"
            onClick={() => navigate(`/deal/${request.dealId}`)}
            className="inline-flex items-center gap-2 rounded-2xl bg-[linear-gradient(135deg,#0f2846,#245c9d)] px-5 py-3 text-sm font-bold text-white"
          >
            Open Chat
            <ArrowRight className="h-4 w-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={handleConvert}
            disabled={converting || request.status === 'closed'}
            className="inline-flex items-center gap-2 rounded-2xl bg-[linear-gradient(135deg,#0f2846,#245c9d)] px-5 py-3 text-sm font-bold text-white disabled:opacity-60"
          >
            {converting ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
            {converting ? 'Converting...' : 'Convert to Deal'}
          </button>
        )}
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700"
        >
          Dismiss
        </button>
      </div>
    </section>
  );
}

function BuyerRequestWorkspace({ buyerRequests, buyerLoading, buyerError, navigate, onOpenRequest, emptyMessage }) {
  return (
    <section className="mt-6 rounded-[30px] border border-slate-200 bg-white p-5 shadow-[0_18px_50px_rgba(15,23,42,0.06)]">
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <p className="text-[11px] font-black uppercase tracking-[0.22em] text-slate-500">Buyer workspace</p>
          <h2 className="mt-1 text-[1.35rem] font-black tracking-tight text-[#143a6a]">My deal requests</h2>
        </div>
        <button
          type="button"
          onClick={() => navigate('/my-rfqs')}
          className="text-sm font-medium text-[#245c9d]"
        >
          Open full list
        </button>
      </div>

      <div className="mt-4 space-y-3">
        {buyerLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 2 }).map((_, index) => (
              <div key={index} className="h-24 animate-pulse rounded-[22px] bg-slate-100" />
            ))}
          </div>
        ) : buyerError ? (
          <div className="rounded-[22px] border border-rose-100 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {buyerError}
          </div>
        ) : buyerRequests.length > 0 ? (
          buyerRequests.slice(0, 3).map((request) => (
            <DealRequestCard
              key={request._id}
              rfq={request}
              navigate={navigate}
              onOpenRequest={onOpenRequest}
              view="buyer"
            />
          ))
        ) : (
          <div className="rounded-[22px] border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-sm text-slate-500">
            {emptyMessage || 'No requests are showing yet. Your next request will appear here once submitted.'}
          </div>
        )}
      </div>
    </section>
  );
}

export default function DealRequestPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState(initialForm);
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');
  const [incomingRequests, setIncomingRequests] = useState([]);
  const [incomingLoading, setIncomingLoading] = useState(true);
  const [incomingError, setIncomingError] = useState('');
  const [buyerRequests, setBuyerRequests] = useState([]);
  const [buyerLoading, setBuyerLoading] = useState(true);
  const [buyerError, setBuyerError] = useState('');
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [company, setCompany] = useState(null);
  const [companyLoading, setCompanyLoading] = useState(Boolean(user?.companyId));
  const [documentLoadingKey, setDocumentLoadingKey] = useState('');
  const [documentStatus, setDocumentStatus] = useState('');
  const [documentError, setDocumentError] = useState('');
  const [isLoiModalOpen, setIsLoiModalOpen] = useState(false);
  const [loiForm, setLoiForm] = useState({
    dealName: '',
    quantity: '',
    price: '',
    incoterm: '',
    paymentTerms: '',
    validityDays: '30 days',
    customNotes: '',
  });
  const loiSignatureRef = useRef(null);
  const poSignatureRef = useRef(null);

  const [isPoModalOpen, setIsPoModalOpen] = useState(false);
  const [poForm, setPoForm] = useState({
    dealName: '',
    quantity: '',
    price: '',
    incoterm: '',
    paymentTerms: '',
    deliveryLocation: '',
    deliveryTimeline: '',
    customNotes: '',
  });

  const [isNdaModalOpen, setIsNdaModalOpen] = useState(false);
  const [ndaForm, setNdaForm] = useState({
    dealName: '',
    confidentialityTermYears: '2',
    confidentialitySurvivalYears: '3',
    governingLaw: '',
    customNotes: '',
  });
  const ndaSignatureRef = useRef(null);

  const [isPiModalOpen, setIsPiModalOpen] = useState(false);
  const [piForm, setPiForm] = useState({
    dealName: '',
    quantity: '',
    price: '',
    incoterm: '',
    paymentTerms: '',
    validityDays: '30 days',
    deliveryLocation: '',
    deliveryTimeline: '',
    customNotes: '',
  });
  const piSignatureRef = useRef(null);

  const [isSpaModalOpen, setIsSpaModalOpen] = useState(false);
  const [spaForm, setSpaForm] = useState({
    dealName: '',
    quantity: '',
    price: '',
    incoterm: '',
    paymentTerms: '',
    portOfLoading: '',
    portOfDischarge: '',
    governingLaw: '',
    exclusivityDays: '',
    penaltyPercent: '',
    commissionPercent: '',
    customNotes: '',
  });
  const spaSignatureRef = useRef(null);

  const canCreate = user?.roles?.includes('buyer');
  const isSupplier = user?.roles?.includes('supplier');

  const requestSummary = useMemo(() => {
    return [
      { label: 'Deal Type', value: form.productName || 'Structured trade request' },
      { label: 'Category', value: form.category || 'Category pending' },
      { label: 'Quantity', value: form.quantity ? `${form.quantity} units` : 'Not set' },
      { label: 'Target Price', value: form.targetPrice ? `$${form.targetPrice}` : 'Flexible' },
    ];
  }, [form]);

  const loadIncomingRequests = useCallback(() => {
    if (!isSupplier) return;
    let cancelled = false;
    setIncomingLoading(true);
    setIncomingError('');
    getIncomingRFQs({ page: 1, limit: 6 })
      .then((result) => {
        if (!cancelled) setIncomingRequests(result.rfqs || []);
      })
      .catch((err) => {
        if (!cancelled) setIncomingError(err.response?.data?.message || err.message || 'Failed to load deal requests.');
      })
      .finally(() => {
        if (!cancelled) setIncomingLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isSupplier]);

  const loadBuyerRequests = useCallback(() => {
    if (isSupplier) return;
    let cancelled = false;
    setBuyerLoading(true);
    setBuyerError('');
    getMyRFQs({ page: 1, limit: 10 })
      .then((result) => {
        if (!cancelled) setBuyerRequests(result.rfqs || []);
      })
      .catch((err) => {
        if (!cancelled) setBuyerError(err.response?.data?.message || err.message || 'Failed to load deal requests.');
      })
      .finally(() => {
        if (!cancelled) setBuyerLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isSupplier]);

  useEffect(() => {
    if (isSupplier) return loadIncomingRequests();
    return loadBuyerRequests();
  }, [isSupplier, loadIncomingRequests, loadBuyerRequests]);

  useEffect(() => {
    if (!user?.companyId) {
      setCompany(null);
      setCompanyLoading(false);
      return undefined;
    }

    let cancelled = false;
    setCompanyLoading(true);

    getCompanyById(user.companyId)
      .then((result) => {
        if (!cancelled) setCompany(result || null);
      })
      .catch(() => {
        if (!cancelled) setCompany(null);
      })
      .finally(() => {
        if (!cancelled) setCompanyLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [user?.companyId]);

  const update = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setError('');
  };

  const generateDocument = useCallback(async (documentType, customLoiContext = null) => {
    if (!selectedRequest) {
      setDocumentError('Please select a deal request before generating a document.');
      return;
    }

    // Buyer LOI: open the config modal first (unless already submitted via modal)
    if (documentType === 'loi' && !isSupplier && !customLoiContext) {
      setLoiForm({
        dealName: selectedRequest?.productName || selectedRequest?.dealName || '',
        quantity: selectedRequest?.quantity || '',
        price: selectedRequest?.targetPrice || selectedRequest?.price || '',
        incoterm: selectedRequest?.incoterm || '',
        paymentTerms: selectedRequest?.paymentTerms || '',
        validityDays: selectedRequest?.validityDays || '30 days',
        customNotes: '',
      });
      setIsLoiModalOpen(true);
      return;
    }

    // Buyer PO → open editable PO modal
    if (documentType === 'po' && !isSupplier && !customLoiContext) {
      setPoForm({
        dealName: selectedRequest?.productName || selectedRequest?.dealName || '',
        quantity: selectedRequest?.quantity || '',
        price: selectedRequest?.targetPrice || selectedRequest?.price || '',
        incoterm: selectedRequest?.incoterm || '',
        paymentTerms: selectedRequest?.paymentTerms || '',
        deliveryLocation: selectedRequest?.destinationCountry || '',
        deliveryTimeline: selectedRequest?.deliveryTimeline || '',
        customNotes: '',
      });
      setIsPoModalOpen(true);
      return;
    }

    // NDA → editable modal (both roles)
    if (documentType === 'nda' && !customLoiContext) {
      setNdaForm({
        dealName: selectedRequest?.productName || selectedRequest?.dealName || '',
        confidentialityTermYears: '2',
        confidentialitySurvivalYears: '3',
        governingLaw: selectedRequest?.governingLaw || '',
        customNotes: '',
      });
      setIsNdaModalOpen(true);
      return;
    }

    // PI → editable modal (supplier)
    if (documentType === 'pi' && !customLoiContext) {
      setPiForm({
        dealName: selectedRequest?.productName || selectedRequest?.dealName || '',
        quantity: selectedRequest?.quantity || '',
        price: selectedRequest?.targetPrice || selectedRequest?.price || '',
        incoterm: selectedRequest?.incoterm || '',
        paymentTerms: selectedRequest?.paymentTerms || '',
        validityDays: '30 days',
        deliveryLocation: selectedRequest?.destinationCountry || '',
        deliveryTimeline: selectedRequest?.deliveryTimeline || '',
        customNotes: '',
      });
      setIsPiModalOpen(true);
      return;
    }

    // SPA → editable modal (supplier)
    if (documentType === 'spa' && !customLoiContext) {
      setSpaForm({
        dealName: selectedRequest?.productName || selectedRequest?.dealName || '',
        quantity: selectedRequest?.quantity || '',
        price: selectedRequest?.targetPrice || selectedRequest?.price || '',
        incoterm: selectedRequest?.incoterm || '',
        paymentTerms: selectedRequest?.paymentTerms || '',
        portOfLoading: selectedRequest?.portOfLoading || '',
        portOfDischarge: selectedRequest?.portOfDischarge || selectedRequest?.destinationCountry || '',
        governingLaw: selectedRequest?.governingLaw || '',
        exclusivityDays: '',
        penaltyPercent: '',
        commissionPercent: '',
        customNotes: '',
      });
      setIsSpaModalOpen(true);
      return;
    }

    const generators = {
      loi: generateLOI,
      spa: generateSPA,
      nda: generateNDA,
      po: generatePO,
      pi: generatePI,
    };
    const labels = {
      loi: 'LOI',
      spa: 'SPA',
      nda: 'NDA',
      po: 'PO',
      pi: 'PI',
    };

    const generator = generators[documentType];
    const label = labels[documentType];

    if (!generator) {
      setDocumentError('Unsupported document type.');
      return;
    }

    setDocumentLoadingKey(documentType);
    setDocumentStatus('');
    setDocumentError('');

    try {
      let context = buildDocumentContext({
        user,
        company,
        request: selectedRequest,
        documentType,
        viewerRole: isSupplier ? 'supplier' : 'buyer',
      });

      if (customLoiContext) {
        const extraDetails = [
          ...context.additionalDetails.filter(
            (d) => !['Quantity', 'Target Price', 'Incoterm', 'Payment Terms'].includes(d.label)
          ),
          ...(customLoiContext.customNotes
            ? [{ label: documentType === 'po' ? 'Additional PO Terms / Notes' : 'Additional Buyer Terms / Notes', value: customLoiContext.customNotes }]
            : []),
        ];
        context = {
          ...context,
          dealName: customLoiContext.dealName,
          quantity: customLoiContext.quantity,
          price: customLoiContext.price,
          additionalDetails: extraDetails,
          source: {
            ...context.source,
            validityDays: customLoiContext.validityDays,
            paymentTerms: customLoiContext.paymentTerms,
            incoterm: customLoiContext.incoterm,
            deliveryLocation: customLoiContext.deliveryLocation,
            deliveryTimeline: customLoiContext.deliveryTimeline,
          },
          // Pass e-signature data URL into context for all document types
          ...(customLoiContext.signatureDataUrl ? { signatureDataUrl: customLoiContext.signatureDataUrl } : {}),
          viewerRole: isSupplier ? 'supplier' : 'buyer',
        };
      }

      const result = await generator(context);

      if (selectedRequest.dealId) {
        const attachmentUrl = await uploadPdfToCloudinary(result.blob, result.filename);
        await sendMessage(selectedRequest.dealId, {
          text: `${label} document generated for ${context.dealName}.`,
          attachments: [
            {
              url: attachmentUrl,
              name: result.filename,
              type: 'pdf',
            },
          ],
          type: 'file',
        });
        setDocumentStatus(`${label} generated and attached to chat.`);
      } else {
        setDocumentStatus(`${label} generated and downloaded.`);
      }
    } catch (err) {
      setDocumentError(err?.message || `Failed to generate ${label}.`);
    } finally {
      setDocumentLoadingKey('');
    }
  }, [company, isSupplier, selectedRequest, user]);

  if (isSupplier) {
    const openCount = incomingRequests.filter((request) => !request.dealId).length;
    const convertedCount = incomingRequests.filter((request) => request.dealId).length;

    return (
      <AppShell
        title="Deal Request"
        subtitle="Incoming deal requests from buyers targeting your company."
      >
        <div className="space-y-5">
          <section className="grid gap-3 sm:grid-cols-3">
            {[
              { label: 'Total Requests', value: incomingRequests.length },
              { label: 'Open Requests', value: openCount },
              { label: 'Converted', value: convertedCount },
            ].map((item) => (
              <div key={item.label} className="rounded-[24px] border border-slate-200 bg-white px-4 py-4 shadow-[0_14px_34px_rgba(15,23,42,0.05)]">
                <p className="text-[10px] font-black uppercase tracking-[0.18em] text-slate-400">{item.label}</p>
                <p className="mt-2 text-3xl font-black text-[#0A2540]">{item.value}</p>
              </div>
            ))}
          </section>

          {incomingError && (
            <div className="flex items-center gap-3 rounded-[24px] border border-rose-100 bg-rose-50 px-4 py-4 text-sm text-rose-700">
              <AlertCircle className="h-5 w-5 shrink-0" />
              {incomingError}
              <button onClick={loadIncomingRequests} className="ml-auto text-xs font-semibold underline hover:no-underline">
                Retry
              </button>
            </div>
          )}

          {incomingLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, index) => (
                <div key={index} className="h-24 animate-pulse rounded-[22px] bg-slate-100" />
              ))}
            </div>
          ) : selectedRequest ? (
            <div className="space-y-6">
              <DealRequestDetailPanel
                request={selectedRequest}
                isSupplier
                onClose={() => setSelectedRequest(null)}
                navigate={navigate}
              />
              <DealDocumentActions
                request={selectedRequest}
                loadingKey={documentLoadingKey}
                onGenerate={generateDocument}
                statusMessage={companyLoading ? 'Loading company details for document fields…' : documentStatus}
                errorMessage={documentError}
                viewerRole="supplier"
              />
            </div>
          ) : incomingRequests.length > 0 ? (
            <div className="space-y-3">
              {incomingRequests.map((request) => (
                <DealRequestCard
                  key={request._id}
                  rfq={request}
                  navigate={navigate}
                  onOpenRequest={setSelectedRequest}
                  view="supplier"
                />
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center gap-4 rounded-[30px] border border-dashed border-slate-200 bg-white py-20 text-center">
              <Package className="h-12 w-12 text-slate-200" />
              <div>
                <p className="text-xl font-bold text-slate-700">No incoming deal requests yet</p>
                <p className="mt-2 max-w-md text-sm leading-6 text-slate-500">
                  Buyers have not sent any deal requests to your company yet.
                </p>
              </div>
            </div>
          )}
        </div>
      </AppShell>
    );
  }

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!canCreate) {
      setError('Only buyer accounts can create new deal requests.');
      return;
    }

    if (!form.productName.trim()) {
      setError('Please enter a deal name or product name.');
      return;
    }

    if (!form.quantity || Number(form.quantity) <= 0) {
      setError('Please enter a valid quantity.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      await createRFQ({
        productName: form.productName.trim(),
        category: form.category.trim(),
        quantity: Number(form.quantity),
        ...(form.targetPrice && { targetPrice: Number(form.targetPrice) }),
        ...(form.destinationCountry && { destinationCountry: form.destinationCountry.trim() }),
        ...(form.deliveryTimeline && { deliveryTimeline: form.deliveryTimeline.trim() }),
        ...(form.incoterm && { incoterm: form.incoterm }),
        ...(form.supplierHint && { specifications: `Preferred supplier: ${form.supplierHint.trim()}` }),
        ...(form.specifications && { specifications: form.specifications.trim() }),
        ...(form.remarks && { remarks: form.remarks.trim() }),
      });
      if (!isSupplier) {
        await loadBuyerRequests();
      }
      setSubmitted(true);
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to create deal request.');
    } finally {
      setLoading(false);
    }
  };

  const renderModals = () => {
    return (
      <>
        {isLoiModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <div className="w-full max-w-lg rounded-[28px] border border-slate-200 bg-white p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
              <div className="flex items-start justify-between border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-lg font-black tracking-tight text-[#143a6a]">Customize Letter of Intent (LOI)</h3>
                  <p className="text-xs text-slate-500 mt-0.5">As a Buyer, verify or adjust the commercial terms before submitting.</p>
                </div>
                <button type="button" onClick={() => setIsLoiModalOpen(false)} className="text-slate-400 hover:text-slate-600 rounded-full p-1 hover:bg-slate-100 transition">
                  <X className="h-5 w-5" />
                </button>
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const canvas = loiSignatureRef.current;
                  const signatureDataUrl = canvas ? canvas.toDataURL('image/png') : null;
                  setIsLoiModalOpen(false);
                  await generateDocument('loi', { ...loiForm, signatureDataUrl });
                }}
                className="mt-4 space-y-4"
              >
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">Deal / Product Name</label>
                    <input type="text" required value={loiForm.dealName} onChange={(e) => setLoiForm({ ...loiForm, dealName: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#245c9d]/20 transition" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">Quantity</label>
                    <input type="text" required value={loiForm.quantity} onChange={(e) => setLoiForm({ ...loiForm, quantity: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#245c9d]/20 transition" />
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">Target Price (USD)</label>
                    <input type="number" required value={loiForm.price} onChange={(e) => setLoiForm({ ...loiForm, price: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#245c9d]/20 transition" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">Incoterms</label>
                    <select value={loiForm.incoterm} onChange={(e) => setLoiForm({ ...loiForm, incoterm: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#245c9d]/20 transition">
                      <option value="">Select incoterm</option>
                      {['FOB','CIF','EXW','FCA','CFR','CIP','DAT','DAP','DDP','FAS','CPT'].map((t) => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">Payment Terms</label>
                    <input type="text" required value={loiForm.paymentTerms} onChange={(e) => setLoiForm({ ...loiForm, paymentTerms: e.target.value })} placeholder="e.g. SBLC / LC / TT" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#245c9d]/20 transition" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">LOI Validity</label>
                    <input type="text" required value={loiForm.validityDays} onChange={(e) => setLoiForm({ ...loiForm, validityDays: e.target.value })} placeholder="e.g. 30 days" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#245c9d]/20 transition" />
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">Additional Terms / Notes</label>
                  <textarea value={loiForm.customNotes} onChange={(e) => setLoiForm({ ...loiForm, customNotes: e.target.value })} placeholder="Put any extra conditions, comments, or customized specs here..." rows={4} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#245c9d]/20 transition resize-none" />
                </div>
                {/* E-Signature */}
                <div className="rounded-[18px] border border-slate-100 bg-[#f8fbff] p-3">
                  <SignaturePad canvasRef={loiSignatureRef} />
                </div>
                <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
                  <button type="button" onClick={() => setIsLoiModalOpen(false)} className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 transition">Cancel</button>
                  <button type="submit" className="rounded-xl bg-gradient-to-r from-[#173b67] to-[#245c9d] px-4 py-2 text-xs font-bold text-white shadow-md hover:-translate-y-0.5 transition">Send &amp; Submit LOI</button>
                </div>
              </form>
            </div>
          </div>
        )}

        {isPoModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <div className="w-full max-w-lg rounded-[28px] border border-slate-200 bg-white p-6 shadow-2xl transition-all scale-100 max-h-[90vh] overflow-y-auto">
              <div className="flex items-start justify-between border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-lg font-black tracking-tight text-[#143a6a]">Configure Purchase Order (PO)</h3>
                  <p className="text-xs text-slate-500 mt-0.5">Review and adjust your purchase order details before generating.</p>
                </div>
                <button type="button" onClick={() => setIsPoModalOpen(false)} className="text-slate-400 hover:text-slate-600 rounded-full p-1 hover:bg-slate-100 transition">
                  <X className="h-5 w-5" />
                </button>
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const canvas = poSignatureRef.current;
                  const signatureDataUrl = canvas ? canvas.toDataURL('image/png') : null;
                  setIsPoModalOpen(false);
                  await generateDocument('po', { ...poForm, signatureDataUrl });
                }}
                className="mt-4 space-y-4"
              >
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">Deal / Product Name</label>
                    <input type="text" required value={poForm.dealName} onChange={(e) => setPoForm({ ...poForm, dealName: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#245c9d]/20 transition" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">Quantity</label>
                    <input type="text" required value={poForm.quantity} onChange={(e) => setPoForm({ ...poForm, quantity: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#245c9d]/20 transition" />
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">Unit Price (USD)</label>
                    <input type="number" required value={poForm.price} onChange={(e) => setPoForm({ ...poForm, price: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#245c9d]/20 transition" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">Incoterms</label>
                    <select value={poForm.incoterm} onChange={(e) => setPoForm({ ...poForm, incoterm: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#245c9d]/20 transition">
                      <option value="">Select incoterm</option>
                      {['FOB', 'CIF', 'EXW', 'FCA', 'CFR', 'CIP', 'DAT', 'DAP', 'DDP', 'FAS', 'CPT'].map((term) => (
                        <option key={term} value={term}>{term}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">Payment Terms</label>
                    <input type="text" required value={poForm.paymentTerms} onChange={(e) => setPoForm({ ...poForm, paymentTerms: e.target.value })} placeholder="e.g. LC / SBLC / TT" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#245c9d]/20 transition" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">Delivery Location</label>
                    <input type="text" value={poForm.deliveryLocation} onChange={(e) => setPoForm({ ...poForm, deliveryLocation: e.target.value })} placeholder="e.g. Dubai Port, UAE" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#245c9d]/20 transition" />
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">Delivery Timeline</label>
                  <input type="text" value={poForm.deliveryTimeline} onChange={(e) => setPoForm({ ...poForm, deliveryTimeline: e.target.value })} placeholder="e.g. 14-21 days after LC confirmation" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#245c9d]/20 transition" />
                </div>
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">Additional Terms / Notes</label>
                  <textarea value={poForm.customNotes} onChange={(e) => setPoForm({ ...poForm, customNotes: e.target.value })} placeholder="Packing specs, quality standards, compliance requirements..." rows={3} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#245c9d]/20 transition resize-none" />
                </div>
                {/* E-Signature */}
                <div className="rounded-[18px] border border-slate-100 bg-[#f8fbff] p-3">
                  <SignaturePad canvasRef={poSignatureRef} />
                </div>
                <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
                  <button type="button" onClick={() => setIsPoModalOpen(false)} className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 transition">Cancel</button>
                  <button type="submit" className="rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-md hover:-translate-y-0.5 transition">Generate &amp; Send PO</button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* NDA Editable Modal */}
        {isNdaModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <div className="w-full max-w-lg rounded-[28px] border border-slate-200 bg-white p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
              <div className="flex items-start justify-between border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-lg font-black tracking-tight text-[#143a6a]">Configure Non-Disclosure Agreement (NDA)</h3>
                  <p className="text-xs text-slate-500 mt-0.5">Set confidentiality terms and sign before generating.</p>
                </div>
                <button type="button" onClick={() => setIsNdaModalOpen(false)} className="text-slate-400 hover:text-slate-600 rounded-full p-1 hover:bg-slate-100 transition">
                  <X className="h-5 w-5" />
                </button>
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const canvas = ndaSignatureRef.current;
                  const signatureDataUrl = canvas ? canvas.toDataURL('image/png') : null;
                  setIsNdaModalOpen(false);
                  await generateDocument('nda', { ...ndaForm, signatureDataUrl });
                }}
                className="mt-4 space-y-4"
              >
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">Deal / Product Name</label>
                  <input type="text" required value={ndaForm.dealName} onChange={(e) => setNdaForm({ ...ndaForm, dealName: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#245c9d]/20 transition" />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">Confidentiality Term (Years)</label>
                    <input type="number" min="1" max="10" required value={ndaForm.confidentialityTermYears} onChange={(e) => setNdaForm({ ...ndaForm, confidentialityTermYears: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#245c9d]/20 transition" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">Survival Period (Years)</label>
                    <input type="number" min="1" max="10" required value={ndaForm.confidentialitySurvivalYears} onChange={(e) => setNdaForm({ ...ndaForm, confidentialitySurvivalYears: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#245c9d]/20 transition" />
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">Governing Law / Jurisdiction</label>
                  <input type="text" value={ndaForm.governingLaw} onChange={(e) => setNdaForm({ ...ndaForm, governingLaw: e.target.value })} placeholder="e.g. Laws of UAE / England" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#245c9d]/20 transition" />
                </div>
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">Additional Notes</label>
                  <textarea value={ndaForm.customNotes} onChange={(e) => setNdaForm({ ...ndaForm, customNotes: e.target.value })} placeholder="Any extra provisions or party-specific conditions..." rows={3} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#245c9d]/20 transition resize-none" />
                </div>
                <div className="rounded-[18px] border border-slate-100 bg-[#f8fbff] p-3">
                  <SignaturePad canvasRef={ndaSignatureRef} />
                </div>
                <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
                  <button type="button" onClick={() => setIsNdaModalOpen(false)} className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 transition">Cancel</button>
                  <button type="submit" className="rounded-xl bg-gradient-to-r from-emerald-700 to-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-md hover:-translate-y-0.5 transition">Generate &amp; Send NDA</button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* PI Editable Modal */}
        {isPiModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <div className="w-full max-w-lg rounded-[28px] border border-slate-200 bg-white p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
              <div className="flex items-start justify-between border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-lg font-black tracking-tight text-[#143a6a]">Configure Proforma Invoice (PI)</h3>
                  <p className="text-xs text-slate-500 mt-0.5">Specify commercial terms and sign before generating.</p>
                </div>
                <button type="button" onClick={() => setIsPiModalOpen(false)} className="text-slate-400 hover:text-slate-600 rounded-full p-1 hover:bg-slate-100 transition">
                  <X className="h-5 w-5" />
                </button>
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const canvas = piSignatureRef.current;
                  const signatureDataUrl = canvas ? canvas.toDataURL('image/png') : null;
                  setIsPiModalOpen(false);
                  await generateDocument('pi', { ...piForm, signatureDataUrl });
                }}
                className="mt-4 space-y-4"
              >
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">Deal / Product Name</label>
                    <input type="text" required value={piForm.dealName} onChange={(e) => setPiForm({ ...piForm, dealName: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#245c9d]/20 transition" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">Quantity</label>
                    <input type="text" required value={piForm.quantity} onChange={(e) => setPiForm({ ...piForm, quantity: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#245c9d]/20 transition" />
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">Unit Price (USD)</label>
                    <input type="number" required value={piForm.price} onChange={(e) => setPiForm({ ...piForm, price: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#245c9d]/20 transition" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">Incoterms</label>
                    <select value={piForm.incoterm} onChange={(e) => setPiForm({ ...piForm, incoterm: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#245c9d]/20 transition">
                      <option value="">Select incoterm</option>
                      {['FOB','CIF','EXW','FCA','CFR','CIP','DAT','DAP','DDP','FAS','CPT'].map((t) => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">Payment Terms</label>
                    <input type="text" required value={piForm.paymentTerms} onChange={(e) => setPiForm({ ...piForm, paymentTerms: e.target.value })} placeholder="e.g. LC / SBLC / TT" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#245c9d]/20 transition" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">PI Validity</label>
                    <input type="text" required value={piForm.validityDays} onChange={(e) => setPiForm({ ...piForm, validityDays: e.target.value })} placeholder="e.g. 30 days" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#245c9d]/20 transition" />
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">Delivery Location</label>
                    <input type="text" value={piForm.deliveryLocation} onChange={(e) => setPiForm({ ...piForm, deliveryLocation: e.target.value })} placeholder="e.g. Dubai Port, UAE" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#245c9d]/20 transition" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">Delivery Timeline</label>
                    <input type="text" value={piForm.deliveryTimeline} onChange={(e) => setPiForm({ ...piForm, deliveryTimeline: e.target.value })} placeholder="e.g. 21 days after payment" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#245c9d]/20 transition" />
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">Additional Terms / Notes</label>
                  <textarea value={piForm.customNotes} onChange={(e) => setPiForm({ ...piForm, customNotes: e.target.value })} placeholder="Inspection requirements, packing specs..." rows={3} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#245c9d]/20 transition resize-none" />
                </div>
                <div className="rounded-[18px] border border-slate-100 bg-[#f8fbff] p-3">
                  <SignaturePad canvasRef={piSignatureRef} />
                </div>
                <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
                  <button type="button" onClick={() => setIsPiModalOpen(false)} className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 transition">Cancel</button>
                  <button type="submit" className="rounded-xl bg-gradient-to-r from-amber-600 to-orange-600 px-4 py-2 text-xs font-bold text-white shadow-md hover:-translate-y-0.5 transition">Generate &amp; Send PI</button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* SPA Editable Modal */}
        {isSpaModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <div className="w-full max-w-lg rounded-[28px] border border-slate-200 bg-white p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
              <div className="flex items-start justify-between border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-lg font-black tracking-tight text-[#143a6a]">Configure Sale &amp; Purchase Agreement (SPA)</h3>
                  <p className="text-xs text-slate-500 mt-0.5">Define commercial terms, clauses, and sign before generating.</p>
                </div>
                <button type="button" onClick={() => setIsSpaModalOpen(false)} className="text-slate-400 hover:text-slate-600 rounded-full p-1 hover:bg-slate-100 transition">
                  <X className="h-5 w-5" />
                </button>
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const canvas = spaSignatureRef.current;
                  const signatureDataUrl = canvas ? canvas.toDataURL('image/png') : null;
                  setIsSpaModalOpen(false);
                  await generateDocument('spa', { ...spaForm, signatureDataUrl });
                }}
                className="mt-4 space-y-4"
              >
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">Deal / Product Name</label>
                    <input type="text" required value={spaForm.dealName} onChange={(e) => setSpaForm({ ...spaForm, dealName: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#245c9d]/20 transition" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">Quantity</label>
                    <input type="text" required value={spaForm.quantity} onChange={(e) => setSpaForm({ ...spaForm, quantity: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#245c9d]/20 transition" />
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">Unit Price (USD)</label>
                    <input type="number" required value={spaForm.price} onChange={(e) => setSpaForm({ ...spaForm, price: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#245c9d]/20 transition" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">Incoterms</label>
                    <select value={spaForm.incoterm} onChange={(e) => setSpaForm({ ...spaForm, incoterm: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#245c9d]/20 transition">
                      <option value="">Select incoterm</option>
                      {['FOB','CIF','EXW','FCA','CFR','CIP','DAT','DAP','DDP','FAS','CPT'].map((t) => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">Payment Terms</label>
                    <input type="text" required value={spaForm.paymentTerms} onChange={(e) => setSpaForm({ ...spaForm, paymentTerms: e.target.value })} placeholder="e.g. LC / SBLC / TT" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#245c9d]/20 transition" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">Governing Law</label>
                    <input type="text" value={spaForm.governingLaw} onChange={(e) => setSpaForm({ ...spaForm, governingLaw: e.target.value })} placeholder="e.g. Laws of UAE" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#245c9d]/20 transition" />
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">Port of Loading</label>
                    <input type="text" value={spaForm.portOfLoading} onChange={(e) => setSpaForm({ ...spaForm, portOfLoading: e.target.value })} placeholder="e.g. Shanghai Port" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#245c9d]/20 transition" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">Port of Discharge</label>
                    <input type="text" value={spaForm.portOfDischarge} onChange={(e) => setSpaForm({ ...spaForm, portOfDischarge: e.target.value })} placeholder="e.g. Dubai Port" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#245c9d]/20 transition" />
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">Exclusivity (Days)</label>
                    <input type="text" value={spaForm.exclusivityDays} onChange={(e) => setSpaForm({ ...spaForm, exclusivityDays: e.target.value })} placeholder="e.g. 30 days" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#245c9d]/20 transition" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">Penalty %</label>
                    <input type="text" value={spaForm.penaltyPercent} onChange={(e) => setSpaForm({ ...spaForm, penaltyPercent: e.target.value })} placeholder="e.g. 2%" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#245c9d]/20 transition" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">Commission %</label>
                    <input type="text" value={spaForm.commissionPercent} onChange={(e) => setSpaForm({ ...spaForm, commissionPercent: e.target.value })} placeholder="e.g. 1.5%" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#245c9d]/20 transition" />
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">Additional Terms / Notes</label>
                  <textarea value={spaForm.customNotes} onChange={(e) => setSpaForm({ ...spaForm, customNotes: e.target.value })} placeholder="Inspection, arbitration body, force majeure details..." rows={3} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#245c9d]/20 transition resize-none" />
                </div>
                <div className="rounded-[18px] border border-slate-100 bg-[#f8fbff] p-3">
                  <SignaturePad canvasRef={spaSignatureRef} />
                </div>
                <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
                  <button type="button" onClick={() => setIsSpaModalOpen(false)} className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 transition">Cancel</button>
                  <button type="submit" className="rounded-xl bg-gradient-to-r from-slate-900 to-slate-700 px-4 py-2 text-xs font-bold text-white shadow-md hover:-translate-y-0.5 transition">Generate &amp; Send SPA</button>
                </div>
              </form>
            </div>
          </div>
        )}
      </>
    );
  };

  if (submitted) {
    return (
      <AppShell title="Deal Request Submitted" subtitle="">
        <div className="space-y-6">
          <div className="mx-auto max-w-3xl rounded-[32px] border border-emerald-100 bg-[linear-gradient(135deg,#f0fdf8,#ecfdf5)] p-8 text-center shadow-[0_24px_60px_rgba(15,23,42,0.08)]">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <h1 className="mt-5 text-3xl font-black tracking-tight text-slate-950">Your deal request is ready</h1>
            <p className="mt-3 text-sm leading-6 text-slate-600">
              The request has been created and is now available for follow-up in the workspace.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button
                onClick={() => navigate('/my-rfqs')}
                className="inline-flex items-center gap-2 rounded-2xl bg-[linear-gradient(135deg,#0f2846,#245c9d)] px-5 py-3 text-sm font-bold text-white"
              >
                View My Requests
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                onClick={() => navigate('/deals')}
                className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700"
              >
                Open Deals
              </button>
            </div>
          </div>

          {!isSupplier && !selectedRequest && (
            <BuyerRequestWorkspace
              buyerRequests={buyerRequests}
              buyerLoading={buyerLoading}
              buyerError={buyerError}
              navigate={navigate}
              onOpenRequest={setSelectedRequest}
              emptyMessage="No requests are showing yet. Your next request will appear here once submitted."
            />
          )}
          {!isSupplier && (
            <DealRequestDetailPanel
              request={selectedRequest}
              isSupplier={false}
              onClose={() => setSelectedRequest(null)}
              navigate={navigate}
            />
          )}
          {!isSupplier && selectedRequest && (
            <DealDocumentActions
              request={selectedRequest}
              loadingKey={documentLoadingKey}
              onGenerate={generateDocument}
              statusMessage={companyLoading ? 'Loading company details for document fields…' : documentStatus}
              errorMessage={documentError}
              viewerRole="buyer"
            />
          )}
        </div>

        {renderModals()}
      </AppShell>
    );
  }

  return (
    <AppShell
      title="Deal Request"
      subtitle="Create a structured trade request with the same clarity you would expect from a company verification form."
    >
      {!isSupplier && !selectedRequest && (
        <BuyerRequestWorkspace
          buyerRequests={buyerRequests}
          buyerLoading={buyerLoading}
          buyerError={buyerError}
          navigate={navigate}
          onOpenRequest={setSelectedRequest}
          emptyMessage="No deal requests are showing yet. Your submitted requests will appear here."
        />
      )}

      {!isSupplier && selectedRequest && (
        <div className="mt-6 space-y-6">
          <DealRequestDetailPanel
            request={selectedRequest}
            isSupplier={false}
            onClose={() => setSelectedRequest(null)}
            navigate={navigate}
          />
          <DealDocumentActions
            request={selectedRequest}
            loadingKey={documentLoadingKey}
            onGenerate={generateDocument}
            statusMessage={companyLoading ? 'Loading company details for document fields…' : documentStatus}
            errorMessage={documentError}
            viewerRole="buyer"
          />
        </div>
      )}

      <div className={`${!isSupplier ? 'mt-6' : ''} grid gap-6 xl:grid-cols-[0.86fr_1.14fr]`}>
        <section className="overflow-hidden rounded-[30px] border border-slate-200 bg-[linear-gradient(180deg,#0c1f38_0%,#143a6a_100%)] p-6 text-white shadow-[0_24px_60px_rgba(15,23,42,0.14)]">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/10 px-3 py-1.5 text-[10px] font-black uppercase tracking-[0.22em] text-sky-100">
            <Sparkles className="h-3.5 w-3.5 text-amber-300" />
            Buyer workflow
          </div>
          <h1 className="mt-4 text-3xl font-black leading-tight tracking-tight">
            Create a clean, structured request.
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-sky-100/85">
            Enter the trade details once and route them into your workspace with clear commercial context, logistics expectations, and pricing guidance.
          </p>

          <div className="mt-6 space-y-3 rounded-[24px] border border-white/10 bg-white/8 p-4 backdrop-blur">
            {[
              { icon: FileText, label: 'Commercial scope', copy: 'Add product name, category, and quantity.' },
              { icon: Globe, label: 'Logistics context', copy: 'Set destination, incoterm, and timing.' },
              { icon: ShieldCheck, label: 'Professional routing', copy: 'The request can be reviewed in your Deal Requests workspace.' },
            ].map(({ icon, label, copy }) => (
              <div key={label} className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/10">
                  {React.createElement(icon, { className: 'h-4.5 w-4.5 text-white' })}
                </div>
                <div>
                  <p className="font-bold text-white">{label}</p>
                  <p className="mt-0.5 text-sm leading-6 text-sky-100/75">{copy}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3">
            {requestSummary.map((item) => (
              <div key={item.label} className="rounded-[20px] border border-white/10 bg-white/8 p-4">
                <p className="text-[10px] font-black uppercase tracking-[0.18em] text-sky-100/70">{item.label}</p>
                <p className="mt-1 text-sm font-bold text-white">{item.value}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="overflow-hidden rounded-[30px] border border-slate-200 bg-white shadow-[0_24px_60px_rgba(15,23,42,0.08)]">
          <div className="border-b border-slate-100 px-6 py-5">
            <p className="text-[11px] font-black uppercase tracking-[0.22em] text-slate-500">Request form</p>
            <h2 className="mt-1 text-[1.5rem] font-black tracking-tight text-[#143a6a]">Deal request details</h2>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6 p-6">
            {!canCreate && (
              <div className="flex items-start gap-3 rounded-[24px] border border-amber-200 bg-amber-50 px-4 py-4 text-amber-900">
                <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                <div>
                  <p className="font-bold">Buyer account required</p>
                  <p className="mt-1 text-sm leading-6 text-amber-900/80">
                    Deal requests are created by buyer accounts. You can still review the form, but submission is disabled for this role.
                  </p>
                </div>
              </div>
            )}

            {error && (
              <div className="flex items-start gap-3 rounded-[24px] border border-rose-100 bg-rose-50 px-4 py-4 text-rose-700">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
                <p className="text-sm font-medium">{error}</p>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Deal name / product" icon={Package}>
                <TextInput
                  value={form.productName}
                  onChange={(e) => update('productName', e.target.value)}
                  placeholder="e.g. Sunflower Oil to Dubai"
                  disabled={!canCreate}
                />
              </Field>
              <Field label="Category" icon={Building2}>
                <Select
                  value={form.category}
                  onChange={(e) => update('category', e.target.value)}
                  disabled={!canCreate}
                >
                  <option value="">Select category</option>
                  {CATEGORY_OPTIONS.map((item) => <option key={item} value={item}>{item}</option>)}
                </Select>
              </Field>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Quantity" icon={BadgeDollarSign} hint="Use a unit count or tonnage equivalent.">
                <TextInput
                  type="number"
                  min="1"
                  value={form.quantity}
                  onChange={(e) => update('quantity', e.target.value)}
                  placeholder="e.g. 2500"
                  disabled={!canCreate}
                />
              </Field>
              <Field label="Target price" icon={ShieldCheck} hint="Optional benchmark price for the deal.">
                <TextInput
                  type="number"
                  min="0"
                  value={form.targetPrice}
                  onChange={(e) => update('targetPrice', e.target.value)}
                  placeholder="e.g. 850"
                  disabled={!canCreate}
                />
              </Field>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Destination country" icon={MapPin}>
                <TextInput
                  value={form.destinationCountry}
                  onChange={(e) => update('destinationCountry', e.target.value)}
                  placeholder="e.g. United Arab Emirates"
                  disabled={!canCreate}
                />
              </Field>
              <Field label="Delivery timeline" icon={Timer}>
                <TextInput
                  value={form.deliveryTimeline}
                  onChange={(e) => update('deliveryTimeline', e.target.value)}
                  placeholder="e.g. 14-21 days"
                  disabled={!canCreate}
                />
              </Field>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Incoterm" icon={Globe}>
                <Select
                  value={form.incoterm}
                  onChange={(e) => update('incoterm', e.target.value)}
                  disabled={!canCreate}
                >
                  <option value="">Select incoterm</option>
                  {INCOTERMS.map((term) => <option key={term} value={term}>{term}</option>)}
                </Select>
              </Field>
              <Field label="Preferred supplier" icon={Building2} hint="Optional. Leave blank if you want supplier matching.">
                <TextInput
                  value={form.supplierHint}
                  onChange={(e) => update('supplierHint', e.target.value)}
                  placeholder="Company or supplier name"
                  disabled={!canCreate}
                />
              </Field>
            </div>

            <Field label="Deal specifications" icon={FileText} hint="Describe quality, packaging, certifications, and any commercial expectations.">
              <TextArea
                rows="4"
                value={form.specifications}
                onChange={(e) => update('specifications', e.target.value)}
                placeholder="e.g. Food-grade, 50kg bags, export documentation required"
                disabled={!canCreate}
              />
            </Field>

            <Field label="Additional notes" icon={ArrowRight} hint="Anything the team should know before routing the request.">
              <TextArea
                rows="4"
                value={form.remarks}
                onChange={(e) => update('remarks', e.target.value)}
                placeholder="Payment preferences, urgency, compliance or shipping notes"
                disabled={!canCreate}
              />
            </Field>

            <div className="flex flex-col gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm leading-6 text-slate-500">
                This request is created as a structured trade record and can be reviewed inside the workspace.
              </p>
              <button
                type="submit"
                disabled={!canCreate || loading}
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[linear-gradient(135deg,#0f2846,#245c9d)] px-5 py-3 text-sm font-bold text-white transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
                Submit Deal Request
              </button>
            </div>
          </form>
        </section>
      </div>

      {!isSupplier && (
        <div className="mt-6">
          <DealRequestDetailPanel
            request={selectedRequest}
            isSupplier={false}
            onClose={() => setSelectedRequest(null)}
            navigate={navigate}
          />
          {selectedRequest && (
            <div className="mt-4">
              <DealDocumentActions
                request={selectedRequest}
                loadingKey={documentLoadingKey}
                onGenerate={generateDocument}
                statusMessage={companyLoading ? 'Loading company details for document fields…' : documentStatus}
                errorMessage={documentError}
                viewerRole="buyer"
              />
            </div>
          )}
        </div>
      )}

      {renderModals()}
    </AppShell>
  );
}
