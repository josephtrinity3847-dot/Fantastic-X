import { useEffect } from 'react';
import { BrowserRouter, Link, Route, Routes, useLocation } from 'react-router-dom';
import { Layout } from './components/Layout';
import { StoreProvider } from './context/StoreContext';
import { HomePage } from './pages/HomePage';
import { MarketplacePage } from './pages/MarketplacePage';
import { CategoriesPage } from './pages/CategoriesPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { ServicesPage } from './pages/ServicesPage';
import { BundlesPage } from './pages/BundlesPage';
import { CartPage, CheckoutPage } from './pages/CartCheckoutPages';
import { LoginPage, PasswordResetPage, RegisterPage } from './pages/AuthPages';
import { DashboardPage, DownloadsPage, OrdersPage, WishlistPage } from './pages/CustomerPortalPages';
import {
  AboutPage,
  ContactPage,
  DiscordSupportPage,
  FaqPage,
  PrivacyPage,
  RefundPolicyPage,
  TermsPage,
} from './pages/InfoSupportPages';
import { AdminDashboardPage } from './pages/AdminDashboardPage';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function NotFoundPage() {
  return (
    <div className="max-w-xl mx-auto px-4 py-24 text-center space-y-4">
      <div className="font-mono text-xs text-[#A78BFA]">404 — ROUTE NOT FOUND</div>
      <h1 className="font-display text-3xl font-semibold text-[#F4F4F8]">Resource Not Found</h1>
      <p className="text-sm text-[#A1A1AA]">
        The requested page or product route does not exist in the FANTASTIC X catalog.
      </p>
      <div className="pt-2">
        <Link
          to="/marketplace"
          className="inline-block px-5 py-2.5 text-xs font-medium text-white bg-[#7C3AED] hover:bg-[#8B5CF6] rounded-lg"
        >
          Browse Marketplace
        </Link>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <StoreProvider>
        <ScrollToTop />
        <Layout>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/marketplace" element={<MarketplacePage presetMode="all" />} />
            <Route path="/marketplace/category/:categorySlug" element={<MarketplacePage presetMode="all" />} />
            <Route path="/categories" element={<CategoriesPage />} />
            <Route path="/product/:slug" element={<ProductDetailPage />} />
            <Route path="/services" element={<ServicesPage />} />
            <Route path="/bundles" element={<BundlesPage />} />
            <Route path="/best-sellers" element={<MarketplacePage presetMode="best-sellers" />} />
            <Route path="/new-arrivals" element={<MarketplacePage presetMode="new-arrivals" />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/discord" element={<DiscordSupportPage />} />
            <Route path="/cart" element={<CartPage />} />
            <Route path="/checkout" element={<CheckoutPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/reset-password" element={<PasswordResetPage />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/orders" element={<OrdersPage />} />
            <Route path="/downloads" element={<DownloadsPage />} />
            <Route path="/wishlist" element={<WishlistPage />} />
            <Route path="/faq" element={<FaqPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="/refund-policy" element={<RefundPolicyPage />} />
            <Route path="/admin" element={<AdminDashboardPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Layout>
      </StoreProvider>
    </BrowserRouter>
  );
}
