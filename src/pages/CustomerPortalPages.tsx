import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, Heart, Key, LogOut, MessageSquare, Package, ShoppingBag, User } from 'lucide-react';
import { ProductCard } from '../components/ProductCard';
import { SeoHead } from '../components/SeoHead';
import { useStore } from '../context/StoreContext';
import type { DownloadEntitlement, OrderRecord, Product, ServiceRequestRecord, SupportTicket } from '../types';

function PortalNav({ active }: { active: 'dashboard' | 'orders' | 'downloads' | 'wishlist' }) {
  const { logout } = useStore();
  const linkClass = (key: string) =>
    `px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
      active === key
        ? 'bg-[#7C3AED] text-white'
        : 'bg-[#12131B] text-[#A1A1AA] border border-white/[0.08] hover:text-white'
    }`;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-5">
      <div className="flex flex-wrap items-center gap-2">
        <Link to="/dashboard" className={linkClass('dashboard')}>
          Overview &amp; Support
        </Link>
        <Link to="/orders" className={linkClass('orders')}>
          Order History
        </Link>
        <Link to="/downloads" className={linkClass('downloads')}>
          Downloads &amp; Keys
        </Link>
        <Link to="/wishlist" className={linkClass('wishlist')}>
          Wishlist
        </Link>
      </div>
      <button
        type="button"
        onClick={() => void logout()}
        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#A1A1AA] hover:text-white bg-[#12131B] border border-white/[0.08] rounded-lg cursor-pointer"
      >
        <LogOut className="w-3.5 h-3.5" />
        Sign Out
      </button>
    </div>
  );
}

function AuthGate({ title }: { title: string }) {
  return (
    <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
      <div className="p-8 rounded-2xl bg-[#12131B] border border-white/[0.08] space-y-4">
        <User className="w-10 h-10 text-[#A78BFA] mx-auto" />
        <h1 className="font-display text-2xl font-semibold text-[#F4F4F8]">Sign In Required</h1>
        <p className="text-sm text-[#A1A1AA]">
          Sign in or register a FANTASTIC X customer account to view your {title}.
        </p>
        <div className="flex justify-center gap-3 pt-2">
          <Link to="/login" className="px-5 py-2.5 text-xs font-medium text-white bg-[#7C3AED] hover:bg-[#8B5CF6] rounded-lg">
            Sign In
          </Link>
          <Link to="/register" className="px-5 py-2.5 text-xs font-medium text-[#E4E4EE] bg-[#181924] border border-white/10 rounded-lg">
            Create Account
          </Link>
        </div>
      </div>
    </div>
  );
}

export function DashboardPage() {
  const { user, authReady, authToken, notify } = useStore();
  const [name, setName] = useState('');
  const [discordHandle, setDiscordHandle] = useState('');
  const [fivemCfxId, setFivemCfxId] = useState('');
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [serviceRequests, setServiceRequests] = useState<ServiceRequestRecord[]>([]);
  const [ordersCount, setOrdersCount] = useState(0);
  const [downloadsCount, setDownloadsCount] = useState(0);

  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketCategory, setTicketCategory] = useState('Order Support');
  const [ticketOrderNumber, setTicketOrderNumber] = useState('');
  const [ticketMessage, setTicketMessage] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [sendingTicket, setSendingTicket] = useState(false);

  useEffect(() => {
    if (!user) return;
    setName(user.name);
    setDiscordHandle(user.discordHandle || '');
    setFivemCfxId(user.fivemCfxId || '');

    const headers: Record<string, string> = {};
    if (authToken) headers.Authorization = `Bearer ${authToken}`;

    Promise.all([
      fetch('/api/customer/tickets', { headers, credentials: 'include' }).then((r) => (r.ok ? r.json() : { tickets: [] })),
      fetch('/api/customer/service-requests', { headers, credentials: 'include' }).then((r) => (r.ok ? r.json() : { requests: [] })),
      fetch('/api/customer/orders', { headers, credentials: 'include' }).then((r) => (r.ok ? r.json() : { orders: [] })),
      fetch('/api/customer/downloads', { headers, credentials: 'include' }).then((r) => (r.ok ? r.json() : { downloads: [] })),
    ])
      .then(([tData, sData, oData, dData]) => {
        setTickets((tData as { tickets: SupportTicket[] }).tickets || []);
        setServiceRequests((sData as { requests: ServiceRequestRecord[] }).requests || []);
        setOrdersCount(((oData as { orders: OrderRecord[] }).orders || []).length);
        setDownloadsCount(((dData as { downloads: DownloadEntitlement[] }).downloads || []).length);
      })
      .catch(() => {});
  }, [authToken, user]);

  if (!authReady) return <div className="max-w-7xl mx-auto px-4 py-16 text-sm text-[#A1A1AA]">Loading account...</div>;
  if (!user) return <AuthGate title="Customer Dashboard" />;

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (authToken) headers.Authorization = `Bearer ${authToken}`;
      const res = await fetch('/api/auth/profile', {
        method: 'PATCH',
        headers,
        credentials: 'include',
        body: JSON.stringify({ name, discordHandle, fivemCfxId }),
      });
      if (res.ok) notify('Profile settings updated.', 'success');
      else notify('Could not save profile.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendingTicket(true);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (authToken) headers.Authorization = `Bearer ${authToken}`;
      const res = await fetch('/api/customer/tickets', {
        method: 'POST',
        headers,
        credentials: 'include',
        body: JSON.stringify({
          subject: ticketSubject,
          category: ticketCategory,
          orderNumber: ticketOrderNumber,
          message: ticketMessage,
        }),
      });
      if (res.ok) {
        notify('Support ticket opened.', 'success');
        setTicketSubject('');
        setTicketOrderNumber('');
        setTicketMessage('');
        const refreshed = await fetch('/api/customer/tickets', { headers, credentials: 'include' });
        if (refreshed.ok) {
          const data = (await refreshed.json()) as { tickets: SupportTicket[] };
          setTickets(data.tickets);
        }
      } else {
        notify('Failed to submit ticket.', 'error');
      }
    } finally {
      setSendingTicket(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <SeoHead title="Customer Dashboard" description="Manage your FANTASTIC X profile, Cfx.re ID, support tickets, and custom project briefs." />
      <PortalNav active="dashboard" />

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        {[
          { label: 'Signed In As', value: user.name },
          { label: 'Orders Placed', value: String(ordersCount) },
          { label: 'Unlocked Downloads', value: String(downloadsCount) },
          { label: 'Open / Logged Tickets', value: String(tickets.length) },
        ].map((stat) => (
          <div key={stat.label} className="p-5 rounded-xl bg-[#12131B] border border-white/[0.08]">
            <div className="text-xs text-[#71717A]">{stat.label}</div>
            <div className="font-display text-xl font-semibold text-[#F4F4F8] mt-1 truncate tabular-nums">
              {stat.value}
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Profile Form */}
        <form onSubmit={handleProfileSave} className="lg:col-span-5 p-6 rounded-2xl bg-[#12131B] border border-white/[0.08] space-y-4 h-fit">
          <h2 className="font-display text-lg font-semibold text-[#F4F4F8]">Account &amp; Cfx.re Identity</h2>
          <label className="block space-y-1.5">
            <span className="text-xs text-[#A1A1AA]">Email Address</span>
            <input
              type="text"
              disabled
              value={user.email}
              className="w-full px-3.5 py-2.5 text-sm bg-[#09090D]/60 border border-white/5 rounded-lg text-[#71717A]"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs text-[#D4D4DF]">Display Name</span>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8]"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs text-[#D4D4DF]">Discord Handle</span>
            <input
              type="text"
              value={discordHandle}
              onChange={(e) => setDiscordHandle(e.target.value)}
              placeholder="@handle"
              className="w-full px-3.5 py-2.5 text-sm bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8]"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs text-[#D4D4DF]">Cfx.re Username / Keymaster ID</span>
            <input
              type="text"
              value={fivemCfxId}
              onChange={(e) => setFivemCfxId(e.target.value)}
              placeholder="CfxUsername"
              className="w-full px-3.5 py-2.5 text-sm bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8]"
            />
          </label>
          <button
            type="submit"
            disabled={savingProfile}
            className="px-5 py-2.5 text-xs font-medium text-white bg-[#7C3AED] hover:bg-[#8B5CF6] rounded-lg cursor-pointer"
          >
            {savingProfile ? 'Saving...' : 'Save Profile'}
          </button>
        </form>

        {/* Support Tickets & Service Requests */}
        <div className="lg:col-span-7 space-y-6">
          <form onSubmit={handleCreateTicket} className="p-6 rounded-2xl bg-[#12131B] border border-white/[0.08] space-y-4">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-[#A78BFA]" />
              <h2 className="font-display text-lg font-semibold text-[#F4F4F8]">Open Support Ticket</h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block space-y-1.5">
                <span className="text-xs text-[#D4D4DF]">Subject *</span>
                <input
                  type="text"
                  required
                  value={ticketSubject}
                  onChange={(e) => setTicketSubject(e.target.value)}
                  placeholder="Asset setup or Keymaster assistance"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8]"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs text-[#D4D4DF]">Category</span>
                <select
                  value={ticketCategory}
                  onChange={(e) => setTicketCategory(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8]"
                >
                  <option value="Order Support">Order Support</option>
                  <option value="Installation Help">Installation Help</option>
                  <option value="Asset Escrow / Keymaster">Asset Escrow / Keymaster</option>
                  <option value="Custom Project">Custom Project</option>
                </select>
              </label>
            </div>
            <label className="block space-y-1.5">
              <span className="text-xs text-[#D4D4DF]">Order Reference (Optional)</span>
              <input
                type="text"
                value={ticketOrderNumber}
                onChange={(e) => setTicketOrderNumber(e.target.value)}
                placeholder="FX-..."
                className="w-full px-3.5 py-2.5 text-sm bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8] font-mono"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs text-[#D4D4DF]">Details *</span>
              <textarea
                required
                rows={3}
                value={ticketMessage}
                onChange={(e) => setTicketMessage(e.target.value)}
                placeholder="Include FiveM artifact version, framework (QBCore/ESX/Qbox), and error output if applicable."
                className="w-full px-3.5 py-2.5 text-sm bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8]"
              />
            </label>
            <button
              type="submit"
              disabled={sendingTicket}
              className="px-5 py-2.5 text-xs font-medium text-white bg-[#7C3AED] hover:bg-[#8B5CF6] rounded-lg cursor-pointer"
            >
              {sendingTicket ? 'Submitting...' : 'Submit Ticket'}
            </button>
          </form>

          {tickets.length > 0 ? (
            <div className="space-y-3">
              <h3 className="font-display text-base font-semibold text-[#F4F4F8]">Recent Support Tickets</h3>
              {tickets.map((t) => (
                <div key={t.id} className="p-4 rounded-xl bg-[#12131B] border border-white/[0.08] space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-medium text-sm text-[#F4F4F8]">{t.subject}</span>
                    <span className="font-mono text-xs text-[#A78BFA] uppercase">{t.status.replace('_', ' ')}</span>
                  </div>
                  <p className="text-xs text-[#A1A1AA]">{t.message}</p>
                  {t.adminReply ? (
                    <div className="p-3 rounded-lg bg-[#09090D] border border-[#7C3AED]/30 text-xs text-[#E4E4EE]">
                      <span className="font-semibold text-[#A78BFA]">Studio Reply: </span>
                      {t.adminReply}
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          ) : null}

          {serviceRequests.length > 0 ? (
            <div className="space-y-3">
              <h3 className="font-display text-base font-semibold text-[#F4F4F8]">Custom Service Briefs</h3>
              {serviceRequests.map((sr) => (
                <div key={sr.id} className="p-4 rounded-xl bg-[#12131B] border border-white/[0.08] space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-[#F4F4F8]">{sr.projectSummary}</span>
                    <span className="font-mono text-xs text-[#A78BFA] uppercase">{sr.status}</span>
                  </div>
                  <div className="text-xs text-[#9CA3AF]">
                    {sr.serverFramework} · Budget {sr.budgetRange}
                  </div>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export function OrdersPage() {
  const { user, authReady, authToken } = useStore();
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    const headers: Record<string, string> = {};
    if (authToken) headers.Authorization = `Bearer ${authToken}`;
    fetch('/api/customer/orders', { headers, credentials: 'include' })
      .then((r) => (r.ok ? r.json() : { orders: [] }))
      .then((d) => setOrders((d as { orders: OrderRecord[] }).orders || []))
      .finally(() => setLoading(false));
  }, [authToken, user]);

  if (!authReady) return <div className="max-w-7xl mx-auto px-4 py-16 text-sm text-[#A1A1AA]">Loading...</div>;
  if (!user) return <AuthGate title="Order History" />;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <SeoHead title="Order History" description="Review your FANTASTIC X orders and Tebex payment statuses." />
      <PortalNav active="orders" />

      <h1 className="font-display text-2xl font-semibold text-[#F4F4F8]">Order History</h1>

      {loading ? (
        <div className="h-40 rounded-xl bg-[#12131B] animate-pulse" />
      ) : orders.length === 0 ? (
        <div className="p-10 text-center rounded-2xl bg-[#12131B] border border-white/[0.08] space-y-3">
          <Package className="w-10 h-10 text-[#52525B] mx-auto" />
          <p className="text-sm text-[#A1A1AA]">No orders found for {user.email}.</p>
          <Link to="/marketplace" className="inline-block px-4 py-2 text-xs font-medium text-white bg-[#7C3AED] rounded-lg">
            Browse Catalog
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <div key={order.id} className="p-5 rounded-xl bg-[#12131B] border border-white/[0.08] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.06] pb-3">
                <div>
                  <span className="font-mono text-sm font-semibold text-[#F4F4F8]">{order.orderNumber}</span>
                  <span className="ml-3 text-xs text-[#71717A]">{new Date(order.createdAt).toLocaleString()}</span>
                </div>
                <div className="flex items-center gap-4 text-xs font-mono">
                  <span className={order.paymentStatus === 'paid' ? 'text-emerald-400' : 'text-[#A78BFA]'}>
                    PAYMENT: {order.paymentStatus.toUpperCase()}
                  </span>
                  <span className="text-[#F4F4F8] font-semibold tabular-nums">${order.totalUsd} USD</span>
                </div>
              </div>
              <ul className="space-y-1.5 text-sm">
                {order.items.map((item) => (
                  <li key={`${order.id}-${item.productId}`} className="flex justify-between text-[#D4D4DF]">
                    <span>
                      {item.name} <span className="font-mono text-xs text-[#71717A]">× {item.quantity}</span>
                    </span>
                    <span className="font-mono tabular-nums">${item.priceUsd * item.quantity}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function DownloadsPage() {
  const { user, authReady, authToken, notify } = useStore();
  const [downloads, setDownloads] = useState<DownloadEntitlement[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeManifest, setActiveManifest] = useState<{
    orderNumber: string;
    sku: string;
    productName: string;
    version: string;
    licenseKey: string;
    installInstructions: string;
    documentation: string;
    note: string;
  } | null>(null);

  useEffect(() => {
    if (!user) return;
    const headers: Record<string, string> = {};
    if (authToken) headers.Authorization = `Bearer ${authToken}`;
    fetch('/api/customer/downloads', { headers, credentials: 'include' })
      .then((r) => (r.ok ? r.json() : { downloads: [] }))
      .then((d) => setDownloads((d as { downloads: DownloadEntitlement[] }).downloads || []))
      .finally(() => setLoading(false));
  }, [authToken, user]);

  if (!authReady) return <div className="max-w-7xl mx-auto px-4 py-16 text-sm text-[#A1A1AA]">Loading...</div>;
  if (!user) return <AuthGate title="Downloads Library" />;

  const handleOpenPackage = async (entitlementId: string) => {
    const headers: Record<string, string> = {};
    if (authToken) headers.Authorization = `Bearer ${authToken}`;
    const res = await fetch(`/api/customer/downloads/${encodeURIComponent(entitlementId)}/download`, {
      method: 'POST',
      headers,
      credentials: 'include',
    });
    const data = (await res.json()) as { manifest?: typeof activeManifest; error?: string };
    if (!res.ok || !data.manifest) {
      notify(data.error || 'Could not retrieve package manifest.', 'error');
      return;
    }
    setActiveManifest(data.manifest);
    setDownloads((prev) =>
      prev.map((d) => (d.id === entitlementId ? { ...d, downloadCount: d.downloadCount + 1 } : d))
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <SeoHead title="Downloads & License Keys" description="Download verified FiveM packages and inspect license keys." />
      <PortalNav active="downloads" />

      <h1 className="font-display text-2xl font-semibold text-[#F4F4F8]">Downloads &amp; License Keys</h1>

      {activeManifest ? (
        <div className="p-6 rounded-2xl bg-[#141524] border border-[#7C3AED]/40 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <div className="font-mono text-xs text-[#A78BFA]">
                {activeManifest.sku} · v{activeManifest.version} · {activeManifest.orderNumber}
              </div>
              <h2 className="font-display text-xl font-semibold text-white">{activeManifest.productName}</h2>
            </div>
            <button
              type="button"
              onClick={() => setActiveManifest(null)}
              className="text-xs text-[#A1A1AA] hover:text-white cursor-pointer"
            >
              Close
            </button>
          </div>
          <div className="p-3 rounded-lg bg-[#09090D] font-mono text-xs text-[#E4E4EE]">
            License Key: {activeManifest.licenseKey}
          </div>
          <p className="text-xs text-[#D4D4DF] leading-relaxed">
            <strong>Install:</strong> {activeManifest.installInstructions}
          </p>
          <p className="text-xs text-[#A1A1AA] leading-relaxed">{activeManifest.documentation}</p>
          <p className="text-xs text-[#A78BFA]">{activeManifest.note}</p>
        </div>
      ) : null}

      {loading ? (
        <div className="h-40 rounded-xl bg-[#12131B] animate-pulse" />
      ) : downloads.length === 0 ? (
        <div className="p-10 text-center rounded-2xl bg-[#12131B] border border-white/[0.08] space-y-3">
          <Download className="w-10 h-10 text-[#52525B] mx-auto" />
          <p className="text-sm text-[#A1A1AA]">
            Paid digital resources unlock here automatically once Tebex confirms payment.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {downloads.map((d) => (
            <div key={d.id} className="p-5 rounded-xl bg-[#12131B] border border-white/[0.08] flex gap-4 items-center">
              <img
                src={d.previewImage}
                alt={d.productName}
                referrerPolicy="no-referrer"
                className="w-24 h-20 rounded-lg object-cover bg-[#09090D] shrink-0"
              />
              <div className="flex-1 min-w-0 space-y-1.5">
                <div className="font-mono text-xs text-[#A78BFA]">
                  {d.sku} · v{d.version}
                </div>
                <Link to={`/product/${d.productSlug}`} className="font-display text-base font-semibold text-[#F4F4F8] block truncate">
                  {d.productName}
                </Link>
                <div className="flex items-center gap-1.5 font-mono text-xs text-[#9CA3AF]">
                  <Key className="w-3 h-3" />
                  <span className="truncate">{d.licenseKey}</span>
                </div>
                <div className="flex items-center justify-between pt-1">
                  <span className="font-mono text-xs text-[#71717A] tabular-nums">
                    {d.downloadCount}/{d.maxDownloads} pulls
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleOpenPackage(d.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#7C3AED] hover:bg-[#8B5CF6] rounded-lg cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Access Package
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function WishlistPage() {
  const { user, wishlistIds, authToken } = useStore();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        if (user) {
          const headers: Record<string, string> = {};
          if (authToken) headers.Authorization = `Bearer ${authToken}`;
          const res = await fetch('/api/customer/wishlist', { headers, credentials: 'include' });
          if (res.ok && !cancelled) {
            const data = (await res.json()) as { products: Product[] };
            setProducts(data.products);
          }
        } else if (wishlistIds.length > 0) {
          const res = await fetch('/api/catalog?limit=250');
          if (res.ok && !cancelled) {
            const data = (await res.json()) as { products: Product[] };
            setProducts(data.products.filter((p) => wishlistIds.includes(p.id)));
          }
        } else if (!cancelled) {
          setProducts([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [authToken, user, wishlistIds]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <SeoHead title="Wishlist" description="Your saved FiveM vehicles, MLOs, HUDs, and server resources." />
      {user ? <PortalNav active="wishlist" /> : null}

      <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#F4F4F8]">Saved Wishlist</h1>
          <p className="text-sm text-[#A1A1AA] mt-1">
            <span className="font-mono tabular-nums">{products.length}</span> saved items
          </p>
        </div>
        <Link to="/marketplace" className="text-xs font-medium text-[#A78BFA] hover:text-white">
          Browse Marketplace
        </Link>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-80 rounded-xl bg-[#12131B] animate-pulse" />
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="py-16 text-center rounded-2xl bg-[#12131B] border border-white/[0.08] space-y-3">
          <Heart className="w-10 h-10 text-[#52525B] mx-auto" />
          <p className="text-sm text-[#A1A1AA]">No resources saved in your wishlist yet.</p>
          <Link to="/marketplace" className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#7C3AED] rounded-lg">
            <ShoppingBag className="w-3.5 h-3.5" />
            Explore 230 Products
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {products.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
    </div>
  );
}
