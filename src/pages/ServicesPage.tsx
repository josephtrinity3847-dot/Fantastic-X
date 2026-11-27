import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Code2, Layers, Shield, Wrench } from 'lucide-react';
import { ProductCard } from '../components/ProductCard';
import { SeoHead } from '../components/SeoHead';
import { useStore } from '../context/StoreContext';
import type { Product } from '../types';

export function ServicesPage() {
  const { user, authToken, notify } = useStore();
  const [serviceProducts, setServiceProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  const [customerName, setCustomerName] = useState(user?.name || '');
  const [customerEmail, setCustomerEmail] = useState(user?.email || '');
  const [discordHandle, setDiscordHandle] = useState(user?.discordHandle || '');
  const [serverFramework, setServerFramework] = useState('QBCore');
  const [selectedProductId, setSelectedProductId] = useState('');
  const [budgetRange, setBudgetRange] = useState('$50 – $150');
  const [projectSummary, setProjectSummary] = useState('');
  const [requirements, setRequirements] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedId, setSubmittedId] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setCustomerName((prev) => prev || user.name);
      setCustomerEmail((prev) => prev || user.email);
      setDiscordHandle((prev) => prev || user.discordHandle);
    }
  }, [user]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/catalog?serviceOnly=true&limit=60');
        if (res.ok && !cancelled) {
          const data = (await res.json()) as { products: Product[] };
          setServiceProducts(data.products);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (authToken) headers.Authorization = `Bearer ${authToken}`;
      const res = await fetch('/api/services/request', {
        method: 'POST',
        headers,
        credentials: 'include',
        body: JSON.stringify({
          customerName,
          customerEmail,
          discordHandle,
          serverFramework,
          productId: selectedProductId || null,
          budgetRange,
          projectSummary,
          requirements,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; requestId?: string; error?: string; message?: string };
      if (!res.ok) {
        notify(data.error || 'Could not submit service request.', 'error');
        return;
      }
      setSubmittedId(data.requestId || 'LOGGED');
      setProjectSummary('');
      setRequirements('');
      notify(data.message || 'Custom project request submitted.', 'success');
    } catch {
      notify('Network error submitting request.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-16">
      <SeoHead
        title="Custom FiveM Development Services"
        description="Book bespoke FiveM script engineering, custom MLO builds, vehicle handling tuning, and complete server setups from FANTASTIC X."
      />

      {/* Studio Banner */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center rounded-2xl bg-[#12131B] border border-white/[0.08] overflow-hidden">
        <div className="lg:col-span-7 p-8 sm:p-10 space-y-5">
          <div className="text-xs font-mono uppercase tracking-[0.16em] text-[#A78BFA]">
            FANTASTIC X ENGINEERING STUDIO
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#F4F4F8]">
            Custom FiveM Development &amp; Server Engineering
          </h1>
          <p className="text-[#A1A1AA] text-base leading-relaxed max-w-2xl">
            From full QBCore, ESX, or Qbox server builds to custom MLO architecture, resource optimization, and dedicated feature commissions, work directly with our studio engineers.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            {[
              { icon: Code2, title: 'Bespoke Lua & TS', desc: 'Clean, documented server & NUI codebases.' },
              { icon: Wrench, title: 'Server Overhauls', desc: 'Resmon profiling, database indexing, & migrations.' },
              { icon: Shield, title: 'Direct Support', desc: 'Tracked milestones in your portal & Discord.' },
            ].map((item) => (
              <div key={item.title} className="p-4 rounded-xl bg-[#0C0D14] border border-white/[0.07] space-y-1.5">
                <item.icon className="w-4 h-4 text-[#A78BFA]" />
                <div className="font-display text-sm font-semibold text-[#F4F4F8]">{item.title}</div>
                <p className="text-xs text-[#9CA3AF] leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
        <div className="lg:col-span-5 h-full min-h-[260px] bg-[#0B0C12] relative">
          <img
            src="/src/assets/images/showcase_dev_studio_1795811490750.jpg"
            alt="FANTASTIC X development engineering studio workstation"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#09090D]/80 via-transparent to-transparent" />
        </div>
      </section>

      {/* Request Intake Form */}
      <section id="commission-form" className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-5 space-y-4">
          <h2 className="font-display text-2xl font-semibold text-[#F4F4F8]">Request a Custom Build</h2>
          <p className="text-sm text-[#A1A1AA] leading-relaxed">
            Submit your server framework, project scope, and technical requirements. Every request is stored in our studio queue and visible inside your Customer Dashboard.
          </p>
          <div className="p-5 rounded-xl bg-[#12131B] border border-white/[0.08] space-y-3 text-sm text-[#D4D4DF]">
            <div className="flex items-center gap-2 font-medium text-[#F4F4F8]">
              <Layers className="w-4 h-4 text-[#A78BFA]" />
              <span>Typical Delivery Workflow</span>
            </div>
            <ol className="space-y-2 text-xs text-[#A1A1AA] list-decimal list-inside">
              <li>Scope &amp; framework compatibility review within 24 hours.</li>
              <li>Clear milestone breakdown and fixed quote via Tebex.</li>
              <li>Staging verification on test server before final delivery.</li>
            </ol>
            <div className="pt-2">
              <Link to="/discord" className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A78BFA] hover:text-white">
                Need live pre-sales discussion? Visit Discord Support
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7">
          <form
            onSubmit={handleSubmit}
            className="p-6 sm:p-8 rounded-2xl bg-[#12131B] border border-white/[0.08] space-y-5"
          >
            {submittedId ? (
              <div className="p-4 rounded-xl bg-emerald-950/40 border border-emerald-500/30 flex items-start gap-3 text-sm text-emerald-100">
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold">Project brief recorded ({submittedId.slice(0, 8).toUpperCase()})</div>
                  <p className="text-xs text-emerald-200/80 mt-1">
                    Track review status in your Customer Dashboard or share the reference code in Discord support.
                  </p>
                </div>
              </div>
            ) : null}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#D4D4DF]">Your Name *</span>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Alex Mercer"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8] focus:outline-none focus:border-[#7C3AED]"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#D4D4DF]">Contact Email *</span>
                <input
                  type="email"
                  required
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="owner@yourserver.gg"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8] focus:outline-none focus:border-[#7C3AED]"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#D4D4DF]">Discord Handle</span>
                <input
                  type="text"
                  value={discordHandle}
                  onChange={(e) => setDiscordHandle(e.target.value)}
                  placeholder="@handle"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8] focus:outline-none focus:border-[#7C3AED]"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#D4D4DF]">Framework</span>
                <select
                  value={serverFramework}
                  onChange={(e) => setServerFramework(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8] focus:outline-none focus:border-[#7C3AED]"
                >
                  <option value="QBCore">QBCore</option>
                  <option value="Qbox">Qbox</option>
                  <option value="ESX">ESX Legacy</option>
                  <option value="Standalone">Standalone</option>
                </select>
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#D4D4DF]">Estimated Scope</span>
                <select
                  value={budgetRange}
                  onChange={(e) => setBudgetRange(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8] focus:outline-none focus:border-[#7C3AED]"
                >
                  <option value="$25 – $50">Standard Package ($25 – $50)</option>
                  <option value="$50 – $150">Custom Script / Tuning ($50 – $150)</option>
                  <option value="$150 – $400">Multi-System Build ($150 – $400)</option>
                  <option value="$400+">Full Server Engineering ($400+)</option>
                </select>
              </label>
            </div>

            {serviceProducts.length > 0 ? (
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#D4D4DF]">Related Service Package (Optional)</span>
                <select
                  value={selectedProductId}
                  onChange={(e) => setSelectedProductId(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8] focus:outline-none focus:border-[#7C3AED]"
                >
                  <option value="">General Custom Inquiry</option>
                  {serviceProducts.map((sp) => (
                    <option key={sp.id} value={sp.id}>
                      {sp.sku} — {sp.name} (${sp.priceUsd})
                    </option>
                  ))}
                </select>
              </label>
            ) : null}

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#D4D4DF]">Project Summary *</span>
              <input
                type="text"
                required
                value={projectSummary}
                onChange={(e) => setProjectSummary(e.target.value)}
                placeholder="e.g., Custom Qbox Economy & Multi-Job MDT Integration"
                className="w-full px-3.5 py-2.5 text-sm bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8] focus:outline-none focus:border-[#7C3AED]"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#D4D4DF]">Detailed Technical Requirements *</span>
              <textarea
                required
                rows={4}
                value={requirements}
                onChange={(e) => setRequirements(e.target.value)}
                placeholder="Describe target inventories, dependencies (ox_lib, oxmysql, etc.), UI references, and target launch date."
                className="w-full px-3.5 py-2.5 text-sm bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8] focus:outline-none focus:border-[#7C3AED]"
              />
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="w-full sm:w-auto px-6 py-3 text-sm font-medium text-white bg-[#7C3AED] hover:bg-[#8B5CF6] disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
            >
              {submitting ? 'Submitting Request...' : 'Submit Development Request'}
            </button>
          </form>
        </div>
      </section>

      {/* Fixed-Price Studio Service Packages */}
      <section className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/[0.08] pb-4">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#F4F4F8]">
              Fixed-Scope Service &amp; Server Packages
            </h2>
            <p className="text-sm text-[#A1A1AA] mt-1">
              Pre-scoped FiveM development, optimization, and turnkey server packs ready to add directly to cart.
            </p>
          </div>
          <Link to="/marketplace/category/custom-development-services" className="text-xs font-medium text-[#A78BFA] hover:text-white whitespace-nowrap shrink-0">
            View Category Archive
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="h-80 rounded-xl bg-[#12131B] border border-white/[0.06] animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {serviceProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
