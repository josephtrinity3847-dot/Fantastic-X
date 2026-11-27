import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Check,
  Download,
  Edit3,
  Layers,
  Lock,
  MessageSquare,
  Package,
  Plus,
  Search,
  Settings,
  ShoppingCart,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { SeoHead } from '../components/SeoHead';
import { useStore } from '../context/StoreContext';
import type {
  Bundle,
  DeliveryType,
  DiscountCode,
  Framework,
  OrderRecord,
  Product,
  ServiceRequestRecord,
  SupportTicket,
} from '../types';

type AdminTab = 'analytics' | 'products' | 'orders' | 'customers' | 'tickets' | 'bundles' | 'settings';

interface AnalyticsData {
  totalProducts: number;
  totalCustomers: number;
  totalOrders: number;
  paidOrders: number;
  totalRevenueUsd: number;
  openTickets: number;
  activeServiceRequests: number;
  categoryBreakdown: Array<{ name: string; count: number; avg_price: number }>;
}

interface CustomerRow {
  id: string;
  email: string;
  name: string;
  discordHandle: string;
  fivemCfxId: string;
  orderCount: number;
  totalSpentUsd: number;
  createdAt: string;
}

interface ProductFormState {
  id?: string;
  sku: string;
  name: string;
  categoryId: string;
  priceUsd: number;
  compareAtPrice: string;
  shortDescription: string;
  fullDescription: string;
  frameworks: Framework[];
  tagsText: string;
  featuresText: string;
  dependenciesText: string;
  version: string;
  deliveryType: DeliveryType;
  escrowStatus: string;
  gameBuild: string;
  installInstructions: string;
  documentation: string;
  previewImage: string;
  galleryText: string;
  isFeatured: boolean;
  isBestSeller: boolean;
  isNewArrival: boolean;
  isTrending: boolean;
  isService: boolean;
}

const FRAMEWORKS: Framework[] = ['QBCore', 'ESX', 'Qbox', 'Standalone'];
const PRICE_TIERS = [5, 10, 15, 20, 25, 30, 35, 40, 45, 50];

export function AdminDashboardPage() {
  const { adminToken, setAdminSessionToken, categories, settings, refreshPublicSettings, refreshCategories, notify } =
    useStore();

  const [checkingAuth, setCheckingAuth] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [envConfigured, setEnvConfigured] = useState(false);

  const [claimEmail, setClaimEmail] = useState('admin@fantasticx.dev');
  const [adminPassword, setAdminPassword] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>('analytics');
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [productQuery, setProductQuery] = useState('');
  const [productCategoryFilter, setProductCategoryFilter] = useState('all');
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [serviceRequests, setServiceRequests] = useState<ServiceRequestRecord[]>([]);
  const [discounts, setDiscounts] = useState<DiscountCode[]>([]);
  const [bundles, setBundles] = useState<Bundle[]>([]);

  const [editingForm, setEditingForm] = useState<ProductFormState | null>(null);
  const [savingProduct, setSavingProduct] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // GTA5-Mods Image Importer state
  const [gta5ModsUrl, setGta5ModsUrl] = useState('');
  const [gta5ModsQuery, setGta5ModsQuery] = useState('');
  const [gta5ModsResults, setGta5ModsResults] = useState<Array<{ title: string; imageUrl: string; modSlug: string; modUrl: string }>>([]);
  const [gta5ModsBusy, setGta5ModsBusy] = useState(false);

  // Admin Settings State
  const [discordInviteUrl, setDiscordInviteUrl] = useState(settings.discordInviteUrl);
  const [discordSupportUrl, setDiscordSupportUrl] = useState(settings.discordSupportUrl);
  const [tebexStoreUrl, setTebexStoreUrl] = useState(settings.tebexStoreUrl);
  const [siteAnnouncement, setSiteAnnouncement] = useState(settings.siteAnnouncement);

  // Discount creation
  const [newPromoCode, setNewPromoCode] = useState('');
  const [newPromoPercent, setNewPromoPercent] = useState(15);
  const [newPromoMin, setNewPromoMin] = useState(20);

  // Bundle creation
  const [newBundleName, setNewBundleName] = useState('');
  const [newBundlePrice, setNewBundlePrice] = useState(45);
  const [newBundleCompare, setNewBundleCompare] = useState(75);
  const [newBundleTagline, setNewBundleTagline] = useState('Curated Studio Pack');
  const [newBundleDesc, setNewBundleDesc] = useState('');
  const [newBundleSkus, setNewBundleSkus] = useState('');

  // Ticket reply draft
  const [ticketReplies, setTicketReplies] = useState<Record<string, { status: string; adminReply: string }>>({});
  const [txRefs, setTxRefs] = useState<Record<string, string>>({});

  const adminHeaders = useCallback(
    (json = false): Record<string, string> => {
      const h: Record<string, string> = {};
      if (json) h['Content-Type'] = 'application/json';
      if (adminToken) h['X-Admin-Token'] = adminToken;
      return h;
    },
    [adminToken]
  );

  useEffect(() => {
    setDiscordInviteUrl(settings.discordInviteUrl);
    setDiscordSupportUrl(settings.discordSupportUrl);
    setTebexStoreUrl(settings.tebexStoreUrl);
    setSiteAnnouncement(settings.siteAnnouncement);
  }, [settings]);

  const handleInspectGta5ModsUrl = async (targetUrl?: string) => {
    const modUrl = (targetUrl || gta5ModsUrl).trim();
    if (!modUrl) return;
    setGta5ModsBusy(true);
    try {
      const res = await fetch('/api/admin/gta5mods/inspect', {
        method: 'POST',
        headers: adminHeaders(true),
        credentials: 'include',
        body: JSON.stringify({ modUrl }),
      });
      const data = (await res.json()) as { previewImage?: string; galleryImages?: string[]; error?: string };
      if (!res.ok || !data.previewImage) {
        notify(data.error || 'Could not import images from GTA5-Mods URL.', 'error');
        return;
      }
      setEditingForm((prev) =>
        prev
          ? {
              ...prev,
              previewImage: data.previewImage!,
              galleryText: (data.galleryImages || [data.previewImage!]).join('\n'),
            }
          : prev
      );
      notify(`Imported ${data.galleryImages?.length || 1} GTA5-Mods image(s).`, 'success');
    } finally {
      setGta5ModsBusy(false);
    }
  };

  const handleSearchGta5Mods = async () => {
    const q = gta5ModsQuery.trim();
    if (!q) return;
    setGta5ModsBusy(true);
    try {
      const res = await fetch('/api/admin/gta5mods/search', {
        method: 'POST',
        headers: adminHeaders(true),
        credentials: 'include',
        body: JSON.stringify({ query: q }),
      });
      const data = (await res.json()) as { results?: Array<{ title: string; imageUrl: string; modSlug: string; modUrl: string }>; error?: string };
      if (!res.ok) {
        notify(data.error || 'GTA5-Mods search failed.', 'error');
        return;
      }
      setGta5ModsResults(data.results || []);
      if ((data.results || []).length === 0) notify('No GTA5-Mods previews matched that search.', 'info');
    } finally {
      setGta5ModsBusy(false);
    }
  };

  const loadTabData = useCallback(
    async (tab: AdminTab) => {
      const opts = { headers: adminHeaders(), credentials: 'include' as RequestCredentials };
      if (tab === 'analytics') {
        const res = await fetch('/api/admin/analytics', opts);
        if (res.ok) setAnalytics((await res.json()) as AnalyticsData);
      } else if (tab === 'products') {
        const res = await fetch('/api/catalog?limit=250', opts);
        if (res.ok) setProducts(((await res.json()) as { products: Product[] }).products);
      } else if (tab === 'orders') {
        const res = await fetch('/api/admin/orders', opts);
        if (res.ok) setOrders(((await res.json()) as { orders: OrderRecord[] }).orders);
      } else if (tab === 'customers') {
        const res = await fetch('/api/admin/customers', opts);
        if (res.ok) setCustomers(((await res.json()) as { customers: CustomerRow[] }).customers);
      } else if (tab === 'tickets') {
        const [tRes, sRes] = await Promise.all([
          fetch('/api/admin/tickets', opts),
          fetch('/api/admin/service-requests', opts),
        ]);
        if (tRes.ok) {
          const tList = ((await tRes.json()) as { tickets: SupportTicket[] }).tickets;
          setTickets(tList);
          const drafts: Record<string, { status: string; adminReply: string }> = {};
          for (const t of tList) drafts[t.id] = { status: t.status, adminReply: t.adminReply || '' };
          setTicketReplies(drafts);
        }
        if (sRes.ok) setServiceRequests(((await sRes.json()) as { requests: ServiceRequestRecord[] }).requests);
      } else if (tab === 'bundles') {
        const [dRes, bRes, pRes] = await Promise.all([
          fetch('/api/admin/discounts', opts),
          fetch('/api/bundles'),
          products.length === 0 ? fetch('/api/catalog?limit=250') : Promise.resolve(null),
        ]);
        if (dRes.ok) setDiscounts(((await dRes.json()) as { discounts: DiscountCode[] }).discounts);
        if (bRes.ok) setBundles(((await bRes.json()) as { bundles: Bundle[] }).bundles);
        if (pRes && pRes.ok) setProducts(((await pRes.json()) as { products: Product[] }).products);
      }
    },
    [adminHeaders, products.length]
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [bootRes, sessRes] = await Promise.all([
          fetch('/api/admin/bootstrap-status'),
          fetch('/api/admin/session', { headers: adminHeaders(), credentials: 'include' }),
        ]);
        if (cancelled) return;
        if (bootRes.ok) {
          const boot = (await bootRes.json()) as { needsSetup: boolean; envConfigured: boolean };
          setNeedsSetup(boot.needsSetup);
          setEnvConfigured(boot.envConfigured);
        }
        if (sessRes.ok) {
          setAuthenticated(true);
        }
      } finally {
        if (!cancelled) setCheckingAuth(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [adminHeaders]);

  useEffect(() => {
    if (authenticated) {
      void loadTabData(activeTab);
    }
  }, [activeTab, authenticated, loadTabData]);

  const handleClaimOrLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthSubmitting(true);
    try {
      const endpoint = needsSetup ? '/api/admin/claim' : '/api/admin/login';
      const body = needsSetup ? { email: claimEmail, password: adminPassword } : { password: adminPassword };
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(body),
      });
      const data = (await res.json()) as { ok?: boolean; token?: string; error?: string };
      if (!res.ok) {
        notify(data.error || 'Admin authentication failed.', 'error');
        return;
      }
      setAdminSessionToken(data.token || null);
      setAuthenticated(true);
      setNeedsSetup(false);
      setAdminPassword('');
      notify(needsSetup ? 'Admin credentials claimed cleanly.' : 'Signed in to Admin Portal.', 'success');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const filteredProducts = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (productCategoryFilter !== 'all' && p.categoryId !== productCategoryFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.categoryName.toLowerCase().includes(q)
      );
    });
  }, [productCategoryFilter, productQuery, products]);

  const openNewProductModal = () => {
    const firstCat = categories[0];
    setEditingForm({
      sku: '',
      name: '',
      categoryId: firstCat?.id || 'cat-a',
      priceUsd: 25,
      compareAtPrice: '',
      shortDescription: '',
      fullDescription: '',
      frameworks: ['QBCore', 'ESX', 'Qbox'],
      tagsText: 'FiveM, Optimized',
      featuresText: 'Clean resource structure\nLow resmon impact\nFull documentation included',
      dependenciesText: 'ox_lib',
      version: '1.0.0',
      deliveryType: 'Tebex Escrow Asset',
      escrowStatus: 'CFX Asset Escrow',
      gameBuild: '2802+',
      installInstructions: 'Extract package to resources folder and add ensure statement to server.cfg.',
      documentation: 'Configuration options reside in config.lua.',
      previewImage: '',
      galleryText: '',
      isFeatured: false,
      isBestSeller: false,
      isNewArrival: true,
      isTrending: false,
      isService: false,
    });
  };

  const openEditProductModal = (p: Product) => {
    setEditingForm({
      id: p.id,
      sku: p.sku,
      name: p.name,
      categoryId: p.categoryId,
      priceUsd: p.priceUsd,
      compareAtPrice: p.compareAtPrice ? String(p.compareAtPrice) : '',
      shortDescription: p.shortDescription,
      fullDescription: p.fullDescription,
      frameworks: p.frameworks,
      tagsText: p.tags.join(', '),
      featuresText: p.features.join('\n'),
      dependenciesText: p.dependencies.join(', '),
      version: p.version,
      deliveryType: p.deliveryType,
      escrowStatus: p.escrowStatus,
      gameBuild: p.gameBuild,
      installInstructions: p.installInstructions,
      documentation: p.documentation,
      previewImage: p.previewImage,
      galleryText: p.galleryImages.join('\n'),
      isFeatured: p.isFeatured,
      isBestSeller: p.isBestSeller,
      isNewArrival: p.isNewArrival,
      isTrending: p.isTrending,
      isService: p.isService,
    });
  };

  const handleUploadImage = async (file: File, target: 'preview' | 'gallery') => {
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      const res = await fetch('/api/admin/products/upload-image', {
        method: 'POST',
        headers: adminHeaders(true),
        credentials: 'include',
        body: JSON.stringify({ dataUrl }),
      });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        notify(data.error || 'Image upload failed.', 'error');
        return;
      }
      setEditingForm((prev) => {
        if (!prev) return prev;
        if (target === 'preview') return { ...prev, previewImage: data.url! };
        const existing = prev.galleryText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean);
        return { ...prev, galleryText: [...existing, data.url!].join('\n') };
      });
      notify('Asset image uploaded.', 'success');
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingForm) return;
    setSavingProduct(true);
    try {
      const galleryImages = editingForm.galleryText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      const payload = {
        sku: editingForm.sku.trim() || undefined,
        name: editingForm.name.trim(),
        categoryId: editingForm.categoryId,
        priceUsd: Number(editingForm.priceUsd),
        compareAtPrice: editingForm.compareAtPrice.trim() ? Number(editingForm.compareAtPrice) : null,
        shortDescription: editingForm.shortDescription.trim(),
        fullDescription: editingForm.fullDescription.trim(),
        frameworks: editingForm.frameworks,
        tags: editingForm.tagsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        features: editingForm.featuresText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        dependencies: editingForm.dependenciesText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        version: editingForm.version.trim(),
        deliveryType: editingForm.deliveryType,
        escrowStatus: editingForm.escrowStatus.trim(),
        gameBuild: editingForm.gameBuild.trim(),
        installInstructions: editingForm.installInstructions.trim(),
        documentation: editingForm.documentation.trim(),
        previewImage: editingForm.previewImage.trim() || undefined,
        galleryImages: galleryImages.length > 0 ? galleryImages : undefined,
        isFeatured: editingForm.isFeatured,
        isBestSeller: editingForm.isBestSeller,
        isNewArrival: editingForm.isNewArrival,
        isTrending: editingForm.isTrending,
        isService: editingForm.isService,
      };

      const isEdit = Boolean(editingForm.id);
      const url = isEdit ? `/api/admin/products/${editingForm.id}` : '/api/admin/products';
      const res = await fetch(url, {
        method: isEdit ? 'PATCH' : 'POST',
        headers: adminHeaders(true),
        credentials: 'include',
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { product?: Product; error?: string };
      if (!res.ok || !data.product) {
        notify(data.error || 'Could not save product.', 'error');
        return;
      }
      setEditingForm(null);
      await loadTabData('products');
      await refreshCategories();
      notify(isEdit ? 'Product updated.' : 'New product published.', 'success');
    } finally {
      setSavingProduct(false);
    }
  };

  const handleDeleteProduct = async (id: string) => {
    const res = await fetch(`/api/admin/products/${id}`, {
      method: 'DELETE',
      headers: adminHeaders(),
      credentials: 'include',
    });
    if (res.ok) {
      setProducts((prev) => prev.filter((p) => p.id !== id));
      setConfirmDeleteId(null);
      await refreshCategories();
      notify('Product removed from catalog.', 'info');
    } else {
      notify('Could not delete product.', 'error');
    }
  };

  const handleExport = async (format: 'json' | 'csv') => {
    const res = await fetch(`/api/admin/export/products?format=${format}`, {
      headers: adminHeaders(),
      credentials: 'include',
    });
    if (!res.ok) {
      notify('Export failed.', 'error');
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fantasticx-products.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleUpdateOrder = async (orderId: string, paymentStatus: string, fulfillmentStatus: string) => {
    const res = await fetch(`/api/admin/orders/${orderId}`, {
      method: 'PATCH',
      headers: adminHeaders(true),
      credentials: 'include',
      body: JSON.stringify({
        paymentStatus,
        fulfillmentStatus,
        tebexTransactionId: txRefs[orderId] || '',
      }),
    });
    if (res.ok) {
      notify('Order updated.', 'success');
      void loadTabData('orders');
    } else {
      notify('Failed to update order.', 'error');
    }
  };

  const handleUpdateTicket = async (ticketId: string) => {
    const draft = ticketReplies[ticketId];
    if (!draft) return;
    const res = await fetch(`/api/admin/tickets/${ticketId}`, {
      method: 'PATCH',
      headers: adminHeaders(true),
      credentials: 'include',
      body: JSON.stringify(draft),
    });
    if (res.ok) {
      notify('Ticket response saved.', 'success');
      void loadTabData('tickets');
    }
  };

  const handleUpdateServiceReq = async (reqId: string, status: string) => {
    const res = await fetch(`/api/admin/service-requests/${reqId}`, {
      method: 'PATCH',
      headers: adminHeaders(true),
      credentials: 'include',
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      notify('Service request status updated.', 'success');
      void loadTabData('tickets');
    }
  };

  const handleCreatePromo = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/discounts', {
      method: 'POST',
      headers: adminHeaders(true),
      credentials: 'include',
      body: JSON.stringify({ code: newPromoCode, percentOff: newPromoPercent, minOrderUsd: newPromoMin }),
    });
    if (res.ok) {
      setNewPromoCode('');
      notify('Promo code created.', 'success');
      void loadTabData('bundles');
    } else {
      notify('Could not create promo code.', 'error');
    }
  };

  const handleCreateBundle = async (e: React.FormEvent) => {
    e.preventDefault();
    const skuList = newBundleSkus
      .split(',')
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean);
    const productIds = products.filter((p) => skuList.includes(p.sku.toUpperCase())).map((p) => p.id);
    const res = await fetch('/api/admin/bundles', {
      method: 'POST',
      headers: adminHeaders(true),
      credentials: 'include',
      body: JSON.stringify({
        name: newBundleName,
        priceUsd: newBundlePrice,
        compareAtPrice: newBundleCompare,
        tagline: newBundleTagline,
        description: newBundleDesc,
        productIds,
      }),
    });
    if (res.ok) {
      setNewBundleName('');
      setNewBundleDesc('');
      setNewBundleSkus('');
      notify('Bundle published.', 'success');
      void loadTabData('bundles');
    } else {
      notify('Bundle creation failed.', 'error');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/settings', {
      method: 'PATCH',
      headers: adminHeaders(true),
      credentials: 'include',
      body: JSON.stringify({ discordInviteUrl, discordSupportUrl, tebexStoreUrl, siteAnnouncement }),
    });
    if (res.ok) {
      await refreshPublicSettings();
      notify('Store settings updated.', 'success');
    } else {
      notify('Invalid URL or settings error.', 'error');
    }
  };

  if (checkingAuth) {
    return <div className="max-w-7xl mx-auto px-4 py-16 text-sm text-[#A1A1AA]">Checking admin session...</div>;
  }

  if (!authenticated) {
    return (
      <div className="max-w-md mx-auto px-4 py-16">
        <SeoHead title="Admin Portal" description="FANTASTIC X operations and catalog management console." />
        <div className="p-8 rounded-2xl bg-[#12131B] border border-white/[0.08] space-y-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2 font-mono text-xs text-[#A78BFA]">
              <Lock className="w-4 h-4" />
              <span>ADMIN OPERATIONS PORTAL</span>
            </div>
            <h1 className="font-display text-2xl font-semibold text-[#F4F4F8]">
              {needsSetup ? 'Claim First-Run Admin Access' : 'Admin Sign In'}
            </h1>
            <p className="text-xs text-[#A1A1AA] leading-relaxed">
              {needsSetup
                ? 'Set your primary studio administrator password (or configure ADMIN_PASSCODE in server environment secrets).'
                : envConfigured
                ? 'Enter the server ADMIN_PASSCODE configured in your environment.'
                : 'Sign in with your claimed FANTASTIC X administrator password.'}
            </p>
          </div>

          <form onSubmit={handleClaimOrLogin} className="space-y-4">
            {needsSetup ? (
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#D4D4DF]">Administrator Email</span>
                <input
                  type="email"
                  required
                  value={claimEmail}
                  onChange={(e) => setClaimEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8]"
                />
              </label>
            ) : null}

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#D4D4DF]">
                {needsSetup ? 'Create Admin Password (min. 8 chars)' : 'Admin Password / Passcode'}
              </span>
              <input
                type="password"
                required
                minLength={needsSetup ? 8 : 1}
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 text-sm bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8]"
              />
            </label>

            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full py-2.5 text-sm font-medium text-white bg-[#7C3AED] hover:bg-[#8B5CF6] rounded-lg cursor-pointer"
            >
              {authSubmitting ? 'Verifying...' : needsSetup ? 'Claim Admin Access' : 'Unlock Admin Dashboard'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const tabs: Array<{ id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'products', label: 'Products (230+)', icon: Package },
    { id: 'orders', label: 'Orders', icon: ShoppingCart },
    { id: 'customers', label: 'Customers', icon: Users },
    { id: 'tickets', label: 'Tickets & Services', icon: MessageSquare },
    { id: 'bundles', label: 'Bundles & Promos', icon: Layers },
    { id: 'settings', label: 'Settings & Tebex', icon: Settings },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <SeoHead title="Admin Dashboard" description="Manage FANTASTIC X catalog, pricing, images, orders, and Tebex integration." />

      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] pb-5">
        <div>
          <div className="font-mono text-xs text-[#A78BFA]">FANTASTIC X OPERATIONS</div>
          <h1 className="font-display text-3xl font-semibold text-[#F4F4F8] mt-1">Admin Control Center</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleExport('json')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#E4E4EE] bg-[#14151E] border border-white/10 rounded-lg hover:border-[#7C3AED]/60 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export JSON
          </button>
          <button
            type="button"
            onClick={() => void handleExport('csv')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#E4E4EE] bg-[#14151E] border border-white/10 rounded-lg hover:border-[#7C3AED]/60 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Tab Bar */}
      <div className="flex flex-wrap gap-2">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                active
                  ? 'bg-[#7C3AED] text-white'
                  : 'bg-[#12131B] text-[#A1A1AA] border border-white/[0.08] hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: ANALYTICS */}
      {activeTab === 'analytics' && analytics ? (
        <div className="space-y-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Total Revenue', value: `$${analytics.totalRevenueUsd} USD` },
              { label: 'Paid / Total Orders', value: `${analytics.paidOrders} / ${analytics.totalOrders}` },
              { label: 'Catalog Products', value: String(analytics.totalProducts) },
              { label: 'Registered Customers', value: String(analytics.totalCustomers) },
              { label: 'Open Tickets', value: String(analytics.openTickets) },
              { label: 'Active Custom Briefs', value: String(analytics.activeServiceRequests) },
            ].map((kpi) => (
              <div key={kpi.label} className="p-5 rounded-xl bg-[#12131B] border border-white/[0.08]">
                <div className="text-xs text-[#71717A]">{kpi.label}</div>
                <div className="font-mono text-2xl font-semibold text-[#F4F4F8] mt-1 tabular-nums">{kpi.value}</div>
              </div>
            ))}
          </div>

          <div className="rounded-xl bg-[#12131B] border border-white/[0.08] overflow-hidden">
            <div className="px-5 py-4 border-b border-white/[0.08]">
              <h2 className="font-display text-base font-semibold text-[#F4F4F8]">Category Inventory Breakdown</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#0C0D14] text-xs text-[#9CA3AF]">
                  <tr>
                    <th className="px-5 py-3 font-medium">Category</th>
                    <th className="px-5 py-3 font-medium text-right">Products</th>
                    <th className="px-5 py-3 font-medium text-right">Average USD Price</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {analytics.categoryBreakdown.map((row) => (
                    <tr key={row.name}>
                      <td className="px-5 py-3 text-[#F4F4F8]">{row.name}</td>
                      <td className="px-5 py-3 text-right font-mono tabular-nums text-[#D4D4DF]">{row.count}</td>
                      <td className="px-5 py-3 text-right font-mono tabular-nums text-[#A78BFA]">${row.avg_price}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : null}

      {/* TAB 2: PRODUCTS */}
      {activeTab === 'products' ? (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[260px]">
              <div className="relative flex-1 min-w-[200px] max-w-sm">
                <Search className="w-4 h-4 text-[#71717A] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={productQuery}
                  onChange={(e) => setProductQuery(e.target.value)}
                  placeholder="Search SKU, product name, category..."
                  className="w-full pl-9 pr-3 py-2 text-xs bg-[#12131B] border border-white/10 rounded-lg text-[#F4F4F8]"
                />
              </div>
              <select
                value={productCategoryFilter}
                onChange={(e) => setProductCategoryFilter(e.target.value)}
                className="px-3 py-2 text-xs bg-[#12131B] border border-white/10 rounded-lg text-[#F4F4F8]"
              >
                <option value="all">All 10 Categories ({products.length})</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={openNewProductModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#7C3AED] hover:bg-[#8B5CF6] rounded-lg cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add New Product
            </button>
          </div>

          <div className="rounded-xl bg-[#12131B] border border-white/[0.08] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#0C0D14] text-[#9CA3AF]">
                  <tr>
                    <th className="px-4 py-3">Preview</th>
                    <th className="px-4 py-3">SKU</th>
                    <th className="px-4 py-3">Product Name</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Frameworks</th>
                    <th className="px-4 py-3 text-right">Price</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {filteredProducts.map((p) => (
                    <tr key={p.id} className="hover:bg-white/[0.02]">
                      <td className="px-4 py-2.5">
                        <img
                          src={p.previewImage}
                          alt={p.name}
                          referrerPolicy="no-referrer"
                          className="w-12 h-9 rounded object-cover bg-[#09090D]"
                        />
                      </td>
                      <td className="px-4 py-2.5 font-mono text-[#A78BFA] whitespace-nowrap">{p.sku}</td>
                      <td className="px-4 py-2.5 text-[#F4F4F8] font-medium max-w-xs truncate">{p.name}</td>
                      <td className="px-4 py-2.5 text-[#A1A1AA]">{p.categoryName}</td>
                      <td className="px-4 py-2.5 text-[#9CA3AF]">{p.frameworks.join(', ')}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#F4F4F8]">${p.priceUsd}</td>
                      <td className="px-4 py-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditProductModal(p)}
                            className="p-1.5 rounded bg-[#181924] text-[#E4E4EE] hover:text-[#A78BFA] cursor-pointer"
                            aria-label={`Edit ${p.name}`}
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          {confirmDeleteId === p.id ? (
                            <button
                              type="button"
                              onClick={() => void handleDeleteProduct(p.id)}
                              className="px-2 py-1 text-[11px] rounded bg-rose-600 text-white cursor-pointer"
                            >
                              Confirm
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(p.id)}
                              className="p-1.5 rounded bg-[#181924] text-[#9CA3AF] hover:text-rose-400 cursor-pointer"
                              aria-label={`Delete ${p.name}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : null}

      {/* TAB 3: ORDERS */}
      {activeTab === 'orders' ? (
        <div className="space-y-4">
          {orders.length === 0 ? (
            <div className="p-10 text-center rounded-xl bg-[#12131B] border border-white/[0.08] text-sm text-[#A1A1AA]">
              No customer orders have been placed yet.
            </div>
          ) : (
            orders.map((o) => (
              <div key={o.id} className="p-5 rounded-xl bg-[#12131B] border border-white/[0.08] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <span className="font-mono text-sm font-semibold text-[#F4F4F8]">{o.orderNumber}</span>
                    <span className="ml-3 text-xs text-[#A1A1AA]">
                      {o.customerName} ({o.customerEmail})
                    </span>
                  </div>
                  <div className="font-mono text-sm font-semibold text-[#A78BFA] tabular-nums">
                    ${o.totalUsd} USD · {o.paymentStatus.toUpperCase()}
                  </div>
                </div>
                <div className="text-xs text-[#9CA3AF]">
                  Items: {o.items.map((i) => `${i.name} ×${i.quantity}`).join(', ')}
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <input
                    type="text"
                    placeholder="Verified Tebex Tx ID (tbx-...)"
                    value={txRefs[o.id] ?? (o.tebexTransactionId || '')}
                    onChange={(e) => setTxRefs((prev) => ({ ...prev, [o.id]: e.target.value }))}
                    className="px-3 py-1.5 text-xs bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8] font-mono"
                  />
                  {o.paymentStatus !== 'paid' ? (
                    <button
                      type="button"
                      onClick={() => void handleUpdateOrder(o.id, 'paid', 'delivered')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Verify Paid &amp; Unlock
                    </button>
                  ) : (
                    <span className="text-xs text-emerald-400 font-mono">
                      Unlocked ({o.tebexTransactionId || 'Verified'})
                    </span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      ) : null}

      {/* TAB 4: CUSTOMERS */}
      {activeTab === 'customers' ? (
        <div className="rounded-xl bg-[#12131B] border border-white/[0.08] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#0C0D14] text-[#9CA3AF]">
                <tr>
                  <th className="px-5 py-3">Name</th>
                  <th className="px-5 py-3">Email</th>
                  <th className="px-5 py-3">Discord</th>
                  <th className="px-5 py-3">Cfx.re ID</th>
                  <th className="px-5 py-3 text-right">Orders</th>
                  <th className="px-5 py-3 text-right">Paid Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {customers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-8 text-center text-[#A1A1AA]">
                      No registered customer accounts yet.
                    </td>
                  </tr>
                ) : (
                  customers.map((c) => (
                    <tr key={c.id}>
                      <td className="px-5 py-3 text-[#F4F4F8] font-medium">{c.name}</td>
                      <td className="px-5 py-3 text-[#D4D4DF]">{c.email}</td>
                      <td className="px-5 py-3 text-[#9CA3AF]">{c.discordHandle || '—'}</td>
                      <td className="px-5 py-3 text-[#9CA3AF] font-mono">{c.fivemCfxId || '—'}</td>
                      <td className="px-5 py-3 text-right font-mono tabular-nums">{c.orderCount}</td>
                      <td className="px-5 py-3 text-right font-mono tabular-nums text-[#A78BFA]">${c.totalSpentUsd}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {/* TAB 5: TICKETS & SERVICE REQUESTS */}
      {activeTab === 'tickets' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="space-y-4">
            <h2 className="font-display text-lg font-semibold text-[#F4F4F8]">Support Tickets ({tickets.length})</h2>
            {tickets.length === 0 ? (
              <p className="text-xs text-[#A1A1AA]">No support tickets opened.</p>
            ) : (
              tickets.map((t) => {
                const draft = ticketReplies[t.id] || { status: t.status, adminReply: t.adminReply };
                return (
                  <div key={t.id} className="p-4 rounded-xl bg-[#12131B] border border-white/[0.08] space-y-3">
                    <div className="flex justify-between gap-2">
                      <span className="text-sm font-semibold text-[#F4F4F8]">{t.subject}</span>
                      <span className="font-mono text-xs text-[#A78BFA]">{t.status}</span>
                    </div>
                    <div className="text-xs text-[#71717A]">
                      {t.customerName} ({t.customerEmail}) · {t.category}
                    </div>
                    <p className="text-xs text-[#D4D4DF]">{t.message}</p>
                    <div className="space-y-2 pt-2 border-t border-white/[0.06]">
                      <select
                        value={draft.status}
                        onChange={(e) =>
                          setTicketReplies((prev) => ({ ...prev, [t.id]: { ...draft, status: e.target.value } }))
                        }
                        className="px-3 py-1.5 text-xs bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8]"
                      >
                        <option value="open">Open</option>
                        <option value="in_progress">In Progress</option>
                        <option value="resolved">Resolved</option>
                      </select>
                      <textarea
                        rows={2}
                        placeholder="Studio support reply..."
                        value={draft.adminReply}
                        onChange={(e) =>
                          setTicketReplies((prev) => ({ ...prev, [t.id]: { ...draft, adminReply: e.target.value } }))
                        }
                        className="w-full px-3 py-2 text-xs bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8]"
                      />
                      <button
                        type="button"
                        onClick={() => void handleUpdateTicket(t.id)}
                        className="px-3.5 py-1.5 text-xs font-medium text-white bg-[#7C3AED] rounded-lg cursor-pointer"
                      >
                        Save Reply
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="space-y-4">
            <h2 className="font-display text-lg font-semibold text-[#F4F4F8]">
              Custom Development Briefs ({serviceRequests.length})
            </h2>
            {serviceRequests.length === 0 ? (
              <p className="text-xs text-[#A1A1AA]">No custom development briefs submitted yet.</p>
            ) : (
              serviceRequests.map((sr) => (
                <div key={sr.id} className="p-4 rounded-xl bg-[#12131B] border border-white/[0.08] space-y-2">
                  <div className="flex justify-between gap-2">
                    <span className="text-sm font-semibold text-[#F4F4F8]">{sr.projectSummary}</span>
                    <select
                      value={sr.status}
                      onChange={(e) => void handleUpdateServiceReq(sr.id, e.target.value)}
                      className="px-2.5 py-1 text-xs bg-[#09090D] border border-white/10 rounded text-[#A78BFA]"
                    >
                      <option value="submitted">Submitted</option>
                      <option value="reviewing">Reviewing</option>
                      <option value="quoted">Quoted</option>
                      <option value="completed">Completed</option>
                    </select>
                  </div>
                  <div className="text-xs text-[#9CA3AF]">
                    {sr.customerName} ({sr.customerEmail}) · {sr.serverFramework} · {sr.budgetRange}
                  </div>
                  <p className="text-xs text-[#D4D4DF]">{sr.requirements}</p>
                </div>
              ))
            )}
          </div>
        </div>
      ) : null}

      {/* TAB 6: BUNDLES & DISCOUNTS */}
      {activeTab === 'bundles' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="space-y-5">
            <form onSubmit={handleCreatePromo} className="p-5 rounded-xl bg-[#12131B] border border-white/[0.08] space-y-4">
              <h2 className="font-display text-lg font-semibold text-[#F4F4F8]">Create Discount Code</h2>
              <div className="grid grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  placeholder="CODE"
                  value={newPromoCode}
                  onChange={(e) => setNewPromoCode(e.target.value)}
                  className="px-3 py-2 text-xs bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8] uppercase font-mono"
                />
                <input
                  type="number"
                  min={1}
                  max={90}
                  value={newPromoPercent}
                  onChange={(e) => setNewPromoPercent(Number(e.target.value))}
                  aria-label="Percent off"
                  className="px-3 py-2 text-xs bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8] font-mono"
                />
                <input
                  type="number"
                  min={0}
                  value={newPromoMin}
                  onChange={(e) => setNewPromoMin(Number(e.target.value))}
                  aria-label="Min order USD"
                  className="px-3 py-2 text-xs bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8] font-mono"
                />
              </div>
              <button type="submit" className="px-4 py-2 text-xs font-medium text-white bg-[#7C3AED] rounded-lg cursor-pointer">
                Add Promo Code
              </button>
            </form>

            <div className="space-y-2.5">
              {discounts.map((d) => (
                <div key={d.id} className="flex items-center justify-between p-4 rounded-xl bg-[#12131B] border border-white/[0.08] text-xs">
                  <div>
                    <span className="font-mono font-semibold text-[#F4F4F8]">{d.code}</span>
                    <span className="ml-3 text-[#A78BFA]">{d.percentOff}% OFF</span>
                    <span className="ml-3 text-[#71717A]">Min ${d.minOrderUsd} · Uses {d.usesCount}/{d.maxUses}</span>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await fetch(`/api/admin/discounts/${d.id}`, {
                        method: 'DELETE',
                        headers: adminHeaders(),
                        credentials: 'include',
                      });
                      void loadTabData('bundles');
                    }}
                    className="text-[#71717A] hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-5">
            <form onSubmit={handleCreateBundle} className="p-5 rounded-xl bg-[#12131B] border border-white/[0.08] space-y-3">
              <h2 className="font-display text-lg font-semibold text-[#F4F4F8]">Create Product Bundle</h2>
              <input
                type="text"
                required
                placeholder="Bundle Name"
                value={newBundleName}
                onChange={(e) => setNewBundleName(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8]"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="number"
                  required
                  placeholder="Price USD"
                  value={newBundlePrice}
                  onChange={(e) => setNewBundlePrice(Number(e.target.value))}
                  className="px-3 py-2 text-xs bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8] font-mono"
                />
                <input
                  type="number"
                  placeholder="Compare At USD"
                  value={newBundleCompare}
                  onChange={(e) => setNewBundleCompare(Number(e.target.value))}
                  className="px-3 py-2 text-xs bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8] font-mono"
                />
              </div>
              <input
                type="text"
                placeholder="Tagline"
                value={newBundleTagline}
                onChange={(e) => setNewBundleTagline(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8]"
              />
              <input
                type="text"
                placeholder="Included SKUs comma-separated (e.g. FX-A01, FX-B03, FX-C01)"
                value={newBundleSkus}
                onChange={(e) => setNewBundleSkus(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8] font-mono"
              />
              <textarea
                rows={2}
                placeholder="Description"
                value={newBundleDesc}
                onChange={(e) => setNewBundleDesc(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8]"
              />
              <button type="submit" className="px-4 py-2 text-xs font-medium text-white bg-[#7C3AED] rounded-lg cursor-pointer">
                Publish Bundle
              </button>
            </form>

            <div className="space-y-2.5">
              {bundles.map((b) => (
                <div key={b.id} className="flex items-center justify-between p-4 rounded-xl bg-[#12131B] border border-white/[0.08] text-xs">
                  <div>
                    <div className="font-semibold text-[#F4F4F8]">{b.name}</div>
                    <div className="text-[#A78BFA] font-mono">
                      ${b.priceUsd} USD · {b.productIds.length} products
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await fetch(`/api/admin/bundles/${b.id}`, {
                        method: 'DELETE',
                        headers: adminHeaders(),
                        credentials: 'include',
                      });
                      void loadTabData('bundles');
                    }}
                    className="text-[#71717A] hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {/* TAB 7: SETTINGS & TEBEX */}
      {activeTab === 'settings' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <form onSubmit={handleSaveSettings} className="lg:col-span-7 p-6 rounded-2xl bg-[#12131B] border border-white/[0.08] space-y-4">
            <h2 className="font-display text-lg font-semibold text-[#F4F4F8]">Public Storefront &amp; Discord Links</h2>
            <label className="block space-y-1.5">
              <span className="text-xs text-[#D4D4DF]">Discord Invite URL</span>
              <input
                type="url"
                required
                value={discordInviteUrl}
                onChange={(e) => setDiscordInviteUrl(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8]"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs text-[#D4D4DF]">Discord Support Channel URL</span>
              <input
                type="url"
                required
                value={discordSupportUrl}
                onChange={(e) => setDiscordSupportUrl(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8]"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs text-[#D4D4DF]">Tebex Storefront URL</span>
              <input
                type="url"
                required
                value={tebexStoreUrl}
                onChange={(e) => setTebexStoreUrl(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8]"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs text-[#D4D4DF]">Storefront Announcement Copy</span>
              <input
                type="text"
                value={siteAnnouncement}
                onChange={(e) => setSiteAnnouncement(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8]"
              />
            </label>
            <button type="submit" className="px-5 py-2.5 text-xs font-medium text-white bg-[#7C3AED] hover:bg-[#8B5CF6] rounded-lg cursor-pointer">
              Save Public Settings
            </button>
          </form>

          <div className="lg:col-span-5 p-6 rounded-2xl bg-[#12131B] border border-white/[0.08] space-y-4">
            <h2 className="font-display text-lg font-semibold text-[#F4F4F8]">Server-Side Tebex &amp; Security Env</h2>
            <p className="text-xs text-[#A1A1AA] leading-relaxed">
              For security, Tebex API secrets and webhook verification tokens are loaded strictly from server environment variables (never stored in browser state).
            </p>
            <div className="p-4 rounded-xl bg-[#09090D] border border-white/[0.06] font-mono text-xs space-y-2 text-[#D4D4DF]">
              <div>TEBEX_PUBLIC_TOKEN — {settings.tebexConfigured ? 'Configured' : 'Not Set'}</div>
              <div>TEBEX_SECRET_KEY — {settings.tebexConfigured ? 'Configured' : 'Not Set'}</div>
              <div>TEBEX_WEBHOOK_SECRET — Required for POST /api/webhooks/tebex</div>
              <div>ADMIN_PASSCODE — Optional env override for /admin login</div>
              <div>SESSION_SECRET — HMAC session signing key</div>
            </div>
          </div>
        </div>
      ) : null}

      {/* PRODUCT CREATE / EDIT MODAL */}
      {editingForm ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm overflow-y-auto">
          <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[#11121A] border border-white/15 p-6 sm:p-8 space-y-5">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
              <h2 className="font-display text-xl font-semibold text-[#F4F4F8]">
                {editingForm.id ? `Edit ${editingForm.sku}` : 'Add New FiveM Product'}
              </h2>
              <button
                type="button"
                onClick={() => setEditingForm(null)}
                className="p-1.5 text-[#A1A1AA] hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <label className="sm:col-span-2 block space-y-1">
                  <span className="text-xs text-[#D4D4DF]">Product Name *</span>
                  <input
                    type="text"
                    required
                    value={editingForm.name}
                    onChange={(e) => setEditingForm({ ...editingForm, name: e.target.value })}
                    className="w-full px-3 py-2 text-sm bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8]"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-[#D4D4DF]">Category *</span>
                  <select
                    value={editingForm.categoryId}
                    onChange={(e) => setEditingForm({ ...editingForm, categoryId: e.target.value })}
                    className="w-full px-3 py-2 text-sm bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8]"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2 space-y-1.5">
                  <span className="text-xs text-[#D4D4DF] block">USD Price *</span>
                  <div className="flex flex-wrap gap-1.5">
                    {PRICE_TIERS.map((tier) => (
                      <button
                        key={tier}
                        type="button"
                        onClick={() => setEditingForm({ ...editingForm, priceUsd: tier })}
                        className={`px-2.5 py-1 text-xs font-mono rounded cursor-pointer ${
                          editingForm.priceUsd === tier
                            ? 'bg-[#7C3AED] text-white'
                            : 'bg-[#09090D] border border-white/10 text-[#A1A1AA]'
                        }`}
                      >
                        ${tier}
                      </button>
                    ))}
                    <input
                      type="number"
                      min={1}
                      value={editingForm.priceUsd}
                      onChange={(e) => setEditingForm({ ...editingForm, priceUsd: Number(e.target.value) })}
                      className="w-20 px-2.5 py-1 text-xs font-mono bg-[#09090D] border border-white/10 rounded text-[#F4F4F8]"
                    />
                  </div>
                </div>
                <label className="block space-y-1">
                  <span className="text-xs text-[#D4D4DF]">Compare At USD (Optional Sale)</span>
                  <input
                    type="number"
                    min={1}
                    placeholder="None"
                    value={editingForm.compareAtPrice}
                    onChange={(e) => setEditingForm({ ...editingForm, compareAtPrice: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8]"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <label className="block space-y-1">
                  <span className="text-xs text-[#D4D4DF]">Version</span>
                  <input
                    type="text"
                    value={editingForm.version}
                    onChange={(e) => setEditingForm({ ...editingForm, version: e.target.value })}
                    className="w-full px-3 py-2 text-xs font-mono bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8]"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-[#D4D4DF]">Delivery Type</span>
                  <select
                    value={editingForm.deliveryType}
                    onChange={(e) => setEditingForm({ ...editingForm, deliveryType: e.target.value as DeliveryType })}
                    className="w-full px-3 py-2 text-xs bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8]"
                  >
                    <option value="Tebex Escrow Asset">Tebex Escrow Asset</option>
                    <option value="Instant Digital Archive">Instant Digital Archive</option>
                    <option value="Custom Fulfillment">Custom Fulfillment</option>
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-[#D4D4DF]">Escrow / Protection</span>
                  <input
                    type="text"
                    value={editingForm.escrowStatus}
                    onChange={(e) => setEditingForm({ ...editingForm, escrowStatus: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8]"
                  />
                </label>
              </div>

              <div className="space-y-1.5">
                <span className="text-xs text-[#D4D4DF] block">Frameworks</span>
                <div className="flex flex-wrap gap-3">
                  {FRAMEWORKS.map((fw) => {
                    const checked = editingForm.frameworks.includes(fw);
                    return (
                      <label key={fw} className="inline-flex items-center gap-2 text-xs text-[#D4D4DF] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setEditingForm({
                              ...editingForm,
                              frameworks: checked
                                ? editingForm.frameworks.filter((f) => f !== fw)
                                : [...editingForm.frameworks, fw],
                            })
                          }
                        />
                        <span>{fw}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <label className="block space-y-1">
                <span className="text-xs text-[#D4D4DF]">Short Description *</span>
                <input
                  type="text"
                  required
                  value={editingForm.shortDescription}
                  onChange={(e) => setEditingForm({ ...editingForm, shortDescription: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8]"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs text-[#D4D4DF]">Full Description</span>
                <textarea
                  rows={3}
                  value={editingForm.fullDescription}
                  onChange={(e) => setEditingForm({ ...editingForm, fullDescription: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8]"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <span className="text-xs text-[#D4D4DF] block">Main Preview Image URL or Upload</span>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={editingForm.previewImage}
                      onChange={(e) => setEditingForm({ ...editingForm, previewImage: e.target.value })}
                      placeholder="/api/previews/FX-A01.svg?view=hero"
                      className="flex-1 min-w-0 px-3 py-2 text-xs bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8]"
                    />
                    <label className="inline-flex items-center gap-1 px-3 py-2 text-xs bg-[#181924] border border-white/10 rounded-lg text-[#E4E4EE] cursor-pointer shrink-0">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Upload</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) void handleUploadImage(f, 'preview');
                        }}
                      />
                    </label>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-[#D4D4DF]">Gallery Image URLs (1 per line)</span>
                    <label className="text-[11px] text-[#A78BFA] hover:underline cursor-pointer">
                      + Upload Gallery Photo
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) void handleUploadImage(f, 'gallery');
                        }}
                      />
                    </label>
                  </div>
                  <textarea
                    rows={2}
                    value={editingForm.galleryText}
                    onChange={(e) => setEditingForm({ ...editingForm, galleryText: e.target.value })}
                    className="w-full px-3 py-1.5 text-xs bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8] font-mono"
                  />
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#09090D] border border-white/[0.08] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#A78BFA]">Import Images Directly from GTA5-Mods</span>
                  <span className="text-[11px] text-[#71717A]">Official gta5-mods.com URLs or keyword search</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="flex gap-2">
                    <input
                      type="url"
                      value={gta5ModsUrl}
                      onChange={(e) => setGta5ModsUrl(e.target.value)}
                      placeholder="https://www.gta5-mods.com/vehicles/..."
                      className="flex-1 min-w-0 px-3 py-1.5 text-xs bg-[#12131B] border border-white/10 rounded-lg text-[#F4F4F8]"
                    />
                    <button
                      type="button"
                      disabled={gta5ModsBusy}
                      onClick={() => void handleInspectGta5ModsUrl()}
                      className="px-3 py-1.5 text-xs font-medium text-white bg-[#7C3AED] hover:bg-[#8B5CF6] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {gta5ModsBusy ? '...' : 'Fetch URL'}
                    </button>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={gta5ModsQuery}
                      onChange={(e) => setGta5ModsQuery(e.target.value)}
                      placeholder="Search GTA5-Mods (e.g. BMW M4, Mansion)"
                      className="flex-1 min-w-0 px-3 py-1.5 text-xs bg-[#12131B] border border-white/10 rounded-lg text-[#F4F4F8]"
                    />
                    <button
                      type="button"
                      disabled={gta5ModsBusy}
                      onClick={() => void handleSearchGta5Mods()}
                      className="px-3 py-1.5 text-xs font-medium text-[#E4E4EE] bg-[#181924] border border-white/10 hover:border-[#7C3AED]/60 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Search
                    </button>
                  </div>
                </div>
                {gta5ModsResults.length > 0 ? (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
                    {gta5ModsResults.map((r) => (
                      <button
                        key={r.modSlug}
                        type="button"
                        onClick={() => {
                          setGta5ModsUrl(r.modUrl);
                          void handleInspectGta5ModsUrl(r.modUrl);
                        }}
                        className="group text-left rounded-lg overflow-hidden bg-[#12131B] border border-white/10 hover:border-[#7C3AED] transition-colors cursor-pointer"
                      >
                        <img
                          src={r.imageUrl}
                          alt={r.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-16 object-cover bg-[#09090D]"
                        />
                        <div className="px-2 py-1 text-[10px] text-[#D4D4DF] truncate">{r.title}</div>
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1">
                  <span className="text-xs text-[#D4D4DF]">Tags (comma-separated)</span>
                  <input
                    type="text"
                    value={editingForm.tagsText}
                    onChange={(e) => setEditingForm({ ...editingForm, tagsText: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8]"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-[#D4D4DF]">Dependencies (comma-separated)</span>
                  <input
                    type="text"
                    value={editingForm.dependenciesText}
                    onChange={(e) => setEditingForm({ ...editingForm, dependenciesText: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8]"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-xs text-[#D4D4DF]">Features (one per line)</span>
                <textarea
                  rows={3}
                  value={editingForm.featuresText}
                  onChange={(e) => setEditingForm({ ...editingForm, featuresText: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8]"
                />
              </label>

              <div className="flex flex-wrap gap-5 pt-1 text-xs text-[#D4D4DF]">
                {[
                  { key: 'isFeatured', label: 'Featured' },
                  { key: 'isBestSeller', label: 'Best Seller' },
                  { key: 'isNewArrival', label: 'New Arrival' },
                  { key: 'isTrending', label: 'Trending' },
                  { key: 'isService', label: 'Studio Service' },
                ].map((flag) => (
                  <label key={flag.key} className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(editingForm[flag.key as keyof ProductFormState])}
                      onChange={(e) =>
                        setEditingForm({ ...editingForm, [flag.key]: e.target.checked } as ProductFormState)
                      }
                    />
                    <span>{flag.label}</span>
                  </label>
                ))}
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setEditingForm(null)}
                  className="px-4 py-2 text-xs font-medium text-[#A1A1AA] hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProduct}
                  className="px-5 py-2 text-xs font-medium text-white bg-[#7C3AED] hover:bg-[#8B5CF6] rounded-lg cursor-pointer"
                >
                  {savingProduct ? 'Saving...' : 'Save Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
