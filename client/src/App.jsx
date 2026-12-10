import React from 'react';
import { Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { useAuth } from './hooks/useAuth';
import { useSupplierOnboarding } from './hooks/useSupplierOnboarding';
import MarketingTracker from './components/MarketingTracker';

// ─── Page imports ─────────────────────────────────────────────────────────────
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/Login';
import RegisterPage from './pages/Register';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import DashboardPage from './components/Dashboard';
import CompanySetupPage from './pages/CompanySetupPage';
import ProductsPage from './pages/ProductsPage';
import ProductDetailPage from './pages/ProductDetailPage';
import DemandRequestsPage from './pages/DemandRequestsPage';
import PremiumPlansPage from './pages/PremiumPlansPage';

import RequestQuotePage from './components/RequestQuotePage';
import DealRequestPage from './pages/DealRequestPage';
import RFQListPage from './components/RFQListPage';
import EditRFQPage from './pages/EditRFQPage';
import DealsPage from './components/DealsPage';
import DealPage from './components/DealPage';
import EditDealPage from './pages/EditDealPage';
import TransportBidsPage from './components/TransportBidsPage';
import AdminPage from './components/AdminPage';
import MyProductsPage from './pages/MyProductsPage';
import CreateProductPage from './pages/CreateProductPage';
import EditProductPage from './pages/EditProductPage';
import CompanyDetailPage from './pages/CompanyDetailPage';
import EditCompanyPage from './pages/EditCompanyPage';
import DealSupportPage from './components/DealSupportPage';
import DealVerificationPage from './pages/DealVerificationPage';
import DealSupportLegalReviewPage from './pages/DealSupportLegalReviewPage';
import DealSupportLegalSupportPage from './pages/DealSupportLegalSupportPage';
import DealSupportTradifyLabelPage from './pages/DealSupportTradifyLabelPage';
import DealSupportCustomServicePage from './pages/DealSupportCustomServicePage';
import DealSupportCredibilityPage from './pages/DealSupportCredibilityPage';
import DealSupportPrivateLabelingPage from './pages/DealSupportPrivateLabelingPage';
import VerifyPhonePage from './pages/VerifyPhonePage';
import PhoneVerifyPage from './pages/PhoneVerifyPage';
import PricingPage     from './pages/PricingPage';
import BillingSuccessPage from './pages/BillingSuccessPage';
import NewsPage from './pages/NewsPage';
import EventsPage from './pages/EventsPage';
import BlogPage from './pages/BlogPage';
import NotFound from './pages/NotFound';



// ─── Route guards ─────────────────────────────────────────────────────────────

/** Redirects to /login when there is no active session. */
function RequireAuth() {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  return <Outlet />;
}

/**
 * Global phone verification gate — redirects unverified users to /phone/verify.
 *
 * Sits between RequireAuth and all workspace/onboarding routes.
 * Admins are exempt. /phone/verify itself is placed OUTSIDE this guard.
 */
function RequirePhoneVerified() {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;

  // Admins are exempt from phone verification
  if (user.roles?.includes('admin')) return <Outlet />;

  // If phone not verified, redirect to verification page
  if (!user.isPhoneVerified) {
    return <Navigate to="/phone/verify" replace />;
  }

  return <Outlet />;
}

/** Redirects non-admin users to /dashboard. */
function RequireAdmin() {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (!user.roles?.includes('admin')) return <Navigate to="/dashboard" replace />;
  return <Outlet />;
}

/** Redirects non-supplier users to /dashboard. */
function RequireSupplier() {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (!user.roles?.includes('supplier')) return <Navigate to="/dashboard" replace />;
  return <Outlet />;
}

/**
 * Supplier onboarding gate — redirects Suppliers with incomplete
 * onboarding to the appropriate setup step.
 *
 * Exempted roles: admin, shipping_agent, buyer (all pass through).
 * Exempted routes: onboarding destinations are placed OUTSIDE this
 * guard in the route tree to prevent redirect loops.
 */
function RequireSupplierOnboarding() {
  const { user } = useAuth();
  const { isSupplier, loading, onboardingComplete, currentStep } = useSupplierOnboarding();

  if (!user) return <Navigate to="/login" replace />;

  // Non-suppliers always pass through
  if (!isSupplier) return <Outlet />;

  // While checking product count, render nothing (avoids flash)
  if (loading) return null;

  // Onboarding complete — allow normal access
  if (onboardingComplete) return <Outlet />;

  // Redirect to the appropriate onboarding step
  if (currentStep === 'company') {
    return <Navigate to="/company/setup?onboarding=1&next=/supplier/products/create" replace />;
  }
  if (currentStep === 'product') {
    return <Navigate to="/supplier/products/create?onboarding=1" replace />;
  }

  return <Outlet />;
}

/**
 * Redirects already-authenticated users away from public-only pages
 * (login, register). Prevents the stale-session redirect bug where a
 * logged-in user visiting /login sees the error flash then gets pushed
 * to /dashboard by the existing session.
 */
function RedirectIfAuth() {
  const { user } = useAuth();
  if (user) return <Navigate to="/dashboard" replace />;
  return <Outlet />;
}

// ─── App — pure route config, no state, no handlers ──────────────────────────

export default function App() {
  return (
    <>
      <MarketingTracker />
      <Routes>
        {/* ── Public ── */}
        <Route path="/" element={<LandingPage />} />
        {/* ── Public (unauthenticated only) ── */}
        <Route element={<RedirectIfAuth />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        </Route>

        {/* OTP verification — public, accessible right after registration */}
        <Route path="/verify-phone" element={<VerifyPhonePage />} />

        <Route path="/products" element={<ProductsPage />} />
        <Route path="/product/:productId" element={<ProductDetailPage />} />
        <Route path="/demand-requests" element={<DemandRequestsPage />} />
        <Route path="/pricing" element={<PricingPage />} />
        <Route path="/premium-plans" element={<PremiumPlansPage />} />
        <Route path="/news" element={<NewsPage />} />
        <Route path="/events" element={<EventsPage />} />
        <Route path="/blog" element={<BlogPage />} />

        {/* ── Authenticated ── */}
        <Route element={<RequireAuth />}>
          {/* Phone verify page MUST be outside the phone guard (prevents loops) */}
          <Route path="/phone/verify"             element={<PhoneVerifyPage />} />
          <Route path="/billing/success"          element={<BillingSuccessPage />} />

          {/* Everything below requires phone verification first */}
          <Route element={<RequirePhoneVerified />}>
            {/* Onboarding destination routes — outside supplier onboarding guard */}
            <Route path="/company/setup"           element={<CompanySetupPage />} />
            <Route path="/company/:id"             element={<CompanyDetailPage />} />
            <Route path="/company/:id/edit"        element={<EditCompanyPage />} />

            {/* Workspace routes — guarded by Supplier onboarding */}
            <Route element={<RequireSupplierOnboarding />}>
              <Route path="/dashboard"              element={<DashboardPage />} />
              <Route path="/deal-request" element={<DealRequestPage />} />
              <Route path="/my-rfqs"                 element={<RFQListPage incoming={false} />} />
              <Route path="/incoming-rfqs"           element={<RFQListPage incoming={true} />} />
              <Route path="/rfq/:rfqId/edit"         element={<EditRFQPage />} />
              <Route path="/deals"                   element={<DealsPage />} />
              <Route path="/deal/:dealId"            element={<DealPage />} />
              <Route path="/deal/:dealId/edit"       element={<EditDealPage />} />
              <Route path="/transport-bids"          element={<TransportBidsPage />} />
              <Route path="/deal-support"            element={<DealSupportPage />} />
              <Route path="/request-quote/:productId" element={<RequestQuotePage />} />
              <Route path="/deal-support/verification" element={<DealVerificationPage />} />
              <Route path="/deal-support/legal-review" element={<DealSupportLegalReviewPage />} />
              <Route path="/deal-support/legal-support" element={<DealSupportLegalSupportPage />} />
              <Route path="/deal-support/tradify-label" element={<DealSupportTradifyLabelPage />} />
              <Route path="/deal-support/custom-service" element={<DealSupportCustomServicePage />} />
              <Route path="/deal-support/credibility-report" element={<DealSupportCredibilityPage />} />
              <Route path="/deal-support/private-labeling" element={<DealSupportPrivateLabelingPage />} />
              <Route path="/products/edit/:productId" element={<EditProductPage />} />
            </Route>
          </Route>
        </Route>

        {/* ── Admin only ── */}
        <Route element={<RequireAdmin />}>
          <Route path="/admin" element={<AdminPage />} />
        </Route>

        {/* ── Supplier only ── */}
        <Route element={<RequireSupplier />}>
          <Route path="/supplier/products" element={<MyProductsPage />} />
          <Route path="/supplier/products/create" element={<CreateProductPage />} />
          <Route path="/supplier/products/edit/:productId" element={<EditProductPage />} />
        </Route>

        <Route path="*" element={<NotFound />} />
      </Routes>
    </>
  );
}
