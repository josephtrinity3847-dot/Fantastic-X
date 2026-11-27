import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Check, Expand, Heart, ShoppingBag, X, ZoomIn } from 'lucide-react';
import { SeoHead } from '../components/SeoHead';
import { ProductCard } from '../components/ProductCard';
import { useStore } from '../context/StoreContext';
import type { Product } from '../types';

export function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { addToCart, toggleWishlist, wishlistIds, recordView, user, notify, settings } = useStore();

  const [product, setProduct] = useState<Product | null>(null);
  const [related, setRelated] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const [activeTab, setActiveTab] = useState<'overview' | 'specs' | 'install' | 'docs'>('overview');

  // Custom Service Request state
  const [reqName, setReqName] = useState(user?.name || '');
  const [reqEmail, setReqEmail] = useState(user?.email || '');
  const [reqDiscord, setReqDiscord] = useState(user?.discordHandle || '');
  const [reqFramework, setReqFramework] = useState('QBCore');
  const [reqSummary, setReqSummary] = useState('');
  const [reqDetails, setReqDetails] = useState('');
  const [reqBudget, setReqBudget] = useState('$50');
  const [submittingReq, setSubmittingReq] = useState(false);
  const [reqSubmittedId, setReqSubmittedId] = useState<string | null>(null);

  useEffect(() => {
    if (!slug) return;
    setLoading(true);
    setActiveImageIdx(0);
    setReqSubmittedId(null);
    fetch(`/api/products/${encodeURIComponent(slug)}`)
      .then((res) => {
        if (!res.ok) throw new Error('Not found');
        return res.json();
      })
      .then((data: { product: Product; related: Product[] }) => {
        setProduct(data.product);
        setRelated(data.related || []);
        recordView(data.product);
      })
      .catch(() => setProduct(null))
      .finally(() => setLoading(false));
  }, [slug, recordView]);

  useEffect(() => {
    if (user) {
      if (!reqName) setReqName(user.name);
      if (!reqEmail) setReqEmail(user.email);
      if (!reqDiscord && user.discordHandle) setReqDiscord(user.discordHandle);
    }
  }, [user, reqDiscord, reqEmail, reqName]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="h-[480px] rounded-2xl bg-[#12131B] animate-pulse" />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-24 text-center space-y-4">
        <h1 className="font-display text-3xl font-bold text-[#F4F4F8]">Product Not Found</h1>
        <p className="text-sm text-[#A1A1AA]">The requested FiveM product could not be located in the catalog.</p>
        <Link to="/marketplace" className="inline-block px-5 py-2.5 text-xs font-medium text-white bg-[#7C3AED] rounded-lg">
          Return to Marketplace
        </Link>
      </div>
    );
  }

  const gallery = product.galleryImages.length > 0 ? product.galleryImages : [product.previewImage];
  const currentImg = gallery[activeImageIdx] || product.previewImage;
  const isWishlisted = wishlistIds.includes(product.id);

  const handleServiceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingReq(true);
    try {
      const res = await fetch('/api/services/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          productId: product.id,
          customerName: reqName,
          customerEmail: reqEmail,
          discordHandle: reqDiscord,
          serverFramework: reqFramework,
          projectSummary: reqSummary || `${product.name} Inquiry`,
          requirements: reqDetails,
          budgetRange: reqBudget,
        }),
      });
      const data = (await res.json()) as { requestId?: string; message?: string; error?: string };
      if (res.ok) {
        setReqSubmittedId(data.requestId || 'CONFIRMED');
        notify(data.message || 'Project request submitted.', 'success');
        setReqSummary('');
        setReqDetails('');
      } else {
        notify(data.error || 'Could not submit request.', 'error');
      }
    } catch {
      notify('Network error submitting project request.', 'error');
    } finally {
      setSubmittingReq(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <SeoHead title={product.name} description={product.shortDescription} />

      {/* Breadcrumbs */}
      <nav aria-label="Breadcrumb" className="text-xs text-[#71717A] flex items-center gap-2 flex-wrap mb-8">
        <Link to="/" className="hover:text-white">Home</Link>
        <span>/</span>
        <Link to="/marketplace" className="hover:text-white">Marketplace</Link>
        <span>/</span>
        <Link to={`/marketplace/category/${product.categorySlug}`} className="hover:text-white">
          {product.categoryName}
        </Link>
        <span>/</span>
        <span className="text-[#E4E4EE]">{product.name}</span>
      </nav>

      {/* Main Contiguous Split Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Left: Product Image Gallery */}
        <div className="lg:col-span-7 space-y-4">
          <div className="relative aspect-[4/3] w-full rounded-2xl overflow-hidden bg-[#101119] border border-white/[0.08] group">
            <img
              src={currentImg}
              alt={`${product.name} preview ${activeImageIdx + 1}`}
              referrerPolicy="no-referrer"
              onClick={() => setLightboxOpen(true)}
              className="w-full h-full object-cover cursor-zoom-in transition-transform duration-300 group-hover:scale-[1.015]"
            />
            <button
              type="button"
              onClick={() => setLightboxOpen(true)}
              aria-label="Open full screen preview"
              className="absolute bottom-4 right-4 inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#09090D]/85 backdrop-blur-md text-[#F4F4F8] border border-white/15 rounded-lg hover:border-[#7C3AED] cursor-pointer"
            >
              <Expand className="w-3.5 h-3.5" />
              Full Screen
            </button>
          </div>

          {gallery.length > 1 ? (
            <div className="grid grid-cols-3 gap-3">
              {gallery.map((src, idx) => (
                <button
                  key={`${src}-${idx}`}
                  type="button"
                  onClick={() => setActiveImageIdx(idx)}
                  className={`aspect-[4/3] rounded-xl overflow-hidden border transition-all cursor-pointer bg-[#101119] ${
                    idx === activeImageIdx
                      ? 'border-[#8B5CF6] ring-1 ring-[#8B5CF6]/60'
                      : 'border-white/[0.08] opacity-75 hover:opacity-100'
                  }`}
                >
                  <img
                    src={src}
                    alt={`${product.name} thumbnail ${idx + 1}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          ) : null}
        </div>

        {/* Right: Sticky Purchase Module */}
        <div className="lg:col-span-5 lg:sticky lg:top-24 p-6 sm:p-7 rounded-2xl bg-[#12131B] border border-white/[0.08] space-y-6">
          <div>
            <div className="text-xs font-mono text-[#A78BFA]">
              {product.sku} · {product.categoryName}
            </div>
            <h1 className="mt-2 font-display text-2xl sm:text-3xl font-bold text-[#F4F4F8] [text-wrap:balance]">
              {product.name}
            </h1>
            <p className="mt-3 text-sm text-[#A1A1AA] leading-relaxed">{product.shortDescription}</p>
          </div>

          <div className="flex items-baseline gap-3 pb-5 border-b border-white/[0.08] tabular-nums">
            <span className="font-mono text-3xl font-bold text-[#F4F4F8]">${product.priceUsd} USD</span>
            {product.compareAtPrice && product.compareAtPrice > product.priceUsd ? (
              <span className="font-mono text-base text-[#71717A] line-through">${product.compareAtPrice} USD</span>
            ) : null}
          </div>

          {/* Compatibility & Delivery Metadata */}
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-xs">
            <div>
              <dt className="text-[#71717A]">Frameworks</dt>
              <dd className="mt-0.5 font-medium text-[#E4E4EE]">{product.frameworks.join(' / ')}</dd>
            </div>
            <div>
              <dt className="text-[#71717A]">Delivery Type</dt>
              <dd className="mt-0.5 font-medium text-[#E4E4EE]">{product.deliveryType}</dd>
            </div>
            <div>
              <dt className="text-[#71717A]">Version / Tier</dt>
              <dd className="mt-0.5 font-mono text-[#E4E4EE]">{product.version}</dd>
            </div>
            <div>
              <dt className="text-[#71717A]">Escrow / Licensing</dt>
              <dd className="mt-0.5 font-medium text-[#E4E4EE]">{product.escrowStatus}</dd>
            </div>
            <div>
              <dt className="text-[#71717A]">Game Build</dt>
              <dd className="mt-0.5 font-mono text-[#E4E4EE]">{product.gameBuild}</dd>
            </div>
            <div>
              <dt className="text-[#71717A]">Dependencies</dt>
              <dd className="mt-0.5 font-medium text-[#E4E4EE]">{product.dependencies.join(', ')}</dd>
            </div>
          </dl>

          {/* Primary Actions */}
          <div className="space-y-3 pt-2">
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => addToCart(product, true)}
                className="inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold text-white bg-[#7C3AED] hover:bg-[#8B5CF6] rounded-lg transition-colors cursor-pointer"
              >
                <ShoppingBag className="w-4 h-4" />
                Add to Cart
              </button>
              <button
                type="button"
                onClick={() => {
                  addToCart(product, false);
                  navigate('/checkout');
                }}
                className="inline-flex items-center justify-center px-4 py-3 text-sm font-semibold text-[#F4F4F8] bg-[#1C1E2B] hover:bg-[#252839] border border-white/15 rounded-lg transition-colors cursor-pointer"
              >
                Buy Now
              </button>
            </div>

            <button
              type="button"
              onClick={() => void toggleWishlist(product.id)}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-[#D4D4DF] bg-[#0B0C12] hover:bg-[#171925] border border-white/10 rounded-lg transition-colors cursor-pointer"
            >
              <Heart className={`w-3.5 h-3.5 ${isWishlisted ? 'fill-[#8B5CF6] text-[#8B5CF6]' : ''}`} />
              {isWishlisted ? 'Saved in Wishlist' : 'Add to Wishlist'}
            </button>
          </div>

          <div className="pt-4 border-t border-white/[0.06] text-xs text-[#9CA3AF] space-y-1">
            <div>Tags: {product.tags.join(' · ')}</div>
            <div>
              Pre-sale questions?{' '}
              <a
                href={settings.discordSupportUrl}
                target="_blank"
                rel="noreferrer noopener"
                className="text-[#A78BFA] hover:underline"
              >
                Ask in Discord Support
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Detailed Tabs */}
      <section className="mt-14 pt-10 border-t border-white/[0.08]">
        <div className="flex flex-wrap gap-2 mb-6">
          {[
            { id: 'overview', label: 'Overview & Features' },
            { id: 'specs', label: 'Technical Specifications' },
            { id: 'install', label: 'Installation & Requirements' },
            { id: 'docs', label: 'Documentation & Support' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className={`px-4 py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-[#7C3AED] text-white'
                  : 'bg-[#12131B] border border-white/[0.08] text-[#A1A1AA] hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="p-6 sm:p-8 rounded-2xl bg-[#12131B] border border-white/[0.08]">
          {activeTab === 'overview' ? (
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-xl font-semibold text-[#F4F4F8]">Product Overview</h2>
                <p className="mt-3 text-sm sm:text-base text-[#D4D4DF] leading-relaxed">{product.fullDescription}</p>
              </div>
              <div>
                <h3 className="font-display text-base font-semibold text-[#F4F4F8]">Key Capabilities</h3>
                <ul className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-3">
                  {product.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2.5 text-sm text-[#D4D4DF]">
                      <Check className="w-4 h-4 text-[#8B5CF6] shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ) : null}

          {activeTab === 'specs' ? (
            <div>
              <h2 className="font-display text-xl font-semibold text-[#F4F4F8]">Technical Specifications</h2>
              <div className="mt-4 divide-y divide-white/[0.07]">
                {product.specs.map((spec) => (
                  <div key={spec.label} className="py-3 flex items-center justify-between gap-4 text-sm">
                    <span className="text-[#A1A1AA]">{spec.label}</span>
                    <span className="font-mono text-[#F4F4F8] tabular-nums">{spec.value}</span>
                  </div>
                ))}
                <div className="py-3 flex items-center justify-between gap-4 text-sm">
                  <span className="text-[#A1A1AA]">Supported Frameworks</span>
                  <span className="font-mono text-[#F4F4F8]">{product.frameworks.join(', ')}</span>
                </div>
                <div className="py-3 flex items-center justify-between gap-4 text-sm">
                  <span className="text-[#A1A1AA]">Target Game Build</span>
                  <span className="font-mono text-[#F4F4F8]">{product.gameBuild}</span>
                </div>
              </div>
            </div>
          ) : null}

          {activeTab === 'install' ? (
            <div className="space-y-4">
              <h2 className="font-display text-xl font-semibold text-[#F4F4F8]">Installation Instructions</h2>
              <pre className="p-4 rounded-xl bg-[#09090D] border border-white/[0.07] text-xs sm:text-sm font-mono text-[#D4D4DF] whitespace-pre-wrap leading-relaxed">
                {product.installInstructions}
              </pre>
              <div className="text-xs text-[#9CA3AF]">
                Dependencies required: {product.dependencies.join(', ')}
              </div>
            </div>
          ) : null}

          {activeTab === 'docs' ? (
            <div className="space-y-4">
              <h2 className="font-display text-xl font-semibold text-[#F4F4F8]">Documentation & Support</h2>
              <pre className="p-4 rounded-xl bg-[#09090D] border border-white/[0.07] text-xs sm:text-sm font-mono text-[#D4D4DF] whitespace-pre-wrap leading-relaxed">
                {product.documentation}
              </pre>
              <p className="text-xs text-[#A1A1AA]">
                Need setup assistance? Open a ticket in your{' '}
                <Link to="/dashboard" className="text-[#A78BFA] hover:underline">
                  Customer Dashboard
                </Link>{' '}
                or visit our{' '}
                <Link to="/discord" className="text-[#A78BFA] hover:underline">
                  Discord Support page
                </Link>
                .
              </p>
            </div>
          ) : null}
        </div>
      </section>

      {/* Custom Project Request Form for Service Products */}
      {product.isService ? (
        <section className="mt-12 p-6 sm:p-8 rounded-2xl bg-[#12131B] border border-[#7C3AED]/30">
          <div className="max-w-2xl">
            <p className="font-mono text-xs text-[#A78BFA]">CUSTOM FULFILLMENT BRIEF</p>
            <h2 className="mt-1.5 font-display text-2xl font-bold text-[#F4F4F8]">
              Submit Project Requirements for {product.name}
            </h2>
            <p className="mt-2 text-sm text-[#A1A1AA]">
              Share your server framework, timeline, and feature specifications so our engineers can confirm scope before or alongside your order.
            </p>
          </div>

          {reqSubmittedId ? (
            <div className="mt-6 p-4 rounded-xl bg-emerald-950/40 border border-emerald-500/30 text-sm text-emerald-200">
              Request logged cleanly (Reference: <span className="font-mono">{reqSubmittedId}</span>). Our studio team will follow up via email or Discord.
            </div>
          ) : (
            <form onSubmit={handleServiceSubmit} className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
              <input
                type="text"
                required
                value={reqName}
                onChange={(e) => setReqName(e.target.value)}
                placeholder="Your Name / Studio Handle"
                className="px-4 py-2.5 text-sm bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8] focus:outline-none focus:border-[#7C3AED]"
              />
              <input
                type="email"
                required
                value={reqEmail}
                onChange={(e) => setReqEmail(e.target.value)}
                placeholder="Contact Email"
                className="px-4 py-2.5 text-sm bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8] focus:outline-none focus:border-[#7C3AED]"
              />
              <input
                type="text"
                value={reqDiscord}
                onChange={(e) => setReqDiscord(e.target.value)}
                placeholder="Discord Handle (e.g. @username)"
                className="px-4 py-2.5 text-sm bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8] focus:outline-none focus:border-[#7C3AED]"
              />
              <select
                value={reqFramework}
                onChange={(e) => setReqFramework(e.target.value)}
                className="px-4 py-2.5 text-sm bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8] focus:outline-none focus:border-[#7C3AED]"
              >
                <option value="QBCore">Framework: QBCore</option>
                <option value="ESX">Framework: ESX Legacy</option>
                <option value="Qbox">Framework: Qbox</option>
                <option value="Standalone">Framework: Standalone</option>
              </select>
              <input
                type="text"
                required
                value={reqSummary}
                onChange={(e) => setReqSummary(e.target.value)}
                placeholder="Project Title / Brief Summary"
                className="md:col-span-2 px-4 py-2.5 text-sm bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8] focus:outline-none focus:border-[#7C3AED]"
              />
              <textarea
                rows={4}
                required
                value={reqDetails}
                onChange={(e) => setReqDetails(e.target.value)}
                placeholder="Describe technical requirements, server build, MLO coordinates, or custom UI preferences..."
                className="md:col-span-2 px-4 py-2.5 text-sm bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8] focus:outline-none focus:border-[#7C3AED]"
              />
              <div className="md:col-span-2 flex flex-wrap items-center justify-between gap-4">
                <select
                  value={reqBudget}
                  onChange={(e) => setReqBudget(e.target.value)}
                  className="px-4 py-2.5 text-sm bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8] focus:outline-none focus:border-[#7C3AED]"
                >
                  <option value="$15 - $30">Target Tier: $15 – $30</option>
                  <option value="$35 - $50">Target Tier: $35 – $50</option>
                  <option value="Custom Quote ($50+)">Custom Multi-Sprint Quote</option>
                </select>
                <button
                  type="submit"
                  disabled={submittingReq}
                  className="px-6 py-2.5 text-sm font-semibold text-white bg-[#7C3AED] hover:bg-[#8B5CF6] disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
                >
                  {submittingReq ? 'Submitting...' : 'Submit Project Request'}
                </button>
              </div>
            </form>
          )}
        </section>
      ) : null}

      {/* Related Products */}
      {related.length > 0 ? (
        <section className="mt-16 pt-12 border-t border-white/[0.08]">
          <div className="flex items-center justify-between mb-6">
            <h2 className="font-display text-2xl font-bold text-[#F4F4F8]">Related in {product.categoryName}</h2>
            <Link to={`/marketplace/category/${product.categorySlug}`} className="text-xs text-[#A78BFA] hover:underline">
              View all 23 in category →
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      ) : null}

      {/* Lightbox Modal with Zoom */}
      {lightboxOpen ? (
        <div
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex flex-col items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-5xl flex items-center justify-between mb-3">
            <span className="font-mono text-xs text-[#D4D4DF]">
              {product.sku} · {product.name} ({activeImageIdx + 1}/{gallery.length})
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setZoomed(!zoomed)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-[#181924] text-white rounded-lg border border-white/15 cursor-pointer"
              >
                <ZoomIn className="w-3.5 h-3.5" /> {zoomed ? 'Reset Zoom' : 'Zoom 1.5x'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setLightboxOpen(false);
                  setZoomed(false);
                }}
                aria-label="Close lightbox"
                className="p-2 bg-[#181924] text-white rounded-lg border border-white/15 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
          <div className="max-w-5xl max-h-[80vh] overflow-auto rounded-xl border border-white/10 bg-[#09090D]">
            <img
              src={currentImg}
              alt={product.name}
              referrerPolicy="no-referrer"
              className={`transition-transform duration-200 ${zoomed ? 'scale-150 origin-center' : 'max-h-[78vh] w-auto'}`}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
