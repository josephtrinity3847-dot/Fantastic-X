import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Menu, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { BrandMark } from './BrandMark';
import { useStore } from '../context/StoreContext';

export function Layout({ children }: { children: React.ReactNode }) {
  const {
    user,
    cart,
    cartOpen,
    setCartOpen,
    removeFromCart,
    updateCartQty,
    settings,
    toasts,
    notify,
  } = useStore();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [submittingNews, setSubmittingNews] = useState(false);
  const navigate = useNavigate();

  const cartCount = cart.reduce((sum, i) => sum + i.quantity, 0);
  const cartSubtotal = cart.reduce((sum, i) => sum + i.priceUsd * i.quantity, 0);

  const handleNewsletter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail.trim()) return;
    setSubmittingNews(true);
    try {
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: newsletterEmail }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string; message?: string };
      if (res.ok) {
        notify(data.message || 'Subscribed to release updates.', 'success');
        setNewsletterEmail('');
      } else {
        notify(data.error || 'Could not subscribe.', 'error');
      }
    } catch {
      notify('Network error while subscribing.', 'error');
    } finally {
      setSubmittingNews(false);
    }
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `text-sm font-medium transition-colors whitespace-nowrap shrink-0 pb-0.5 border-b ${
      isActive
        ? 'text-[#F4F4F8] border-[#8B5CF6]'
        : 'text-[#A1A1AA] border-transparent hover:text-[#F4F4F8] hover:border-white/25'
    }`;

  return (
    <div className="min-h-screen flex flex-col bg-[#09090D] text-[#F4F4F8]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 h-16 bg-[#09090D]/90 backdrop-blur-xl border-b border-white/[0.08]">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
          {/* Zone 1: Brand wordmark only */}
          <Link to="/" className="whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5CF6] rounded-md">
            <BrandMark />
          </Link>

          {/* Zone 2: 5 concise single-line nav links */}
          <nav className="hidden lg:flex items-center gap-7" aria-label="Main navigation">
            <NavLink to="/marketplace" className={navLinkClass}>
              Marketplace
            </NavLink>
            <NavLink to="/categories" className={navLinkClass}>
              Categories
            </NavLink>
            <NavLink to="/services" className={navLinkClass}>
              Services
            </NavLink>
            <NavLink to="/bundles" className={navLinkClass}>
              Bundles
            </NavLink>
            <NavLink to="/discord" className={navLinkClass}>
              Support
            </NavLink>
          </nav>

          {/* Zone 3: Primary Action Cluster */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label={`Open shopping cart with ${cartCount} items`}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#E4E4EE] bg-[#14151E] hover:bg-[#1B1D29] border border-white/10 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
            >
              <ShoppingBag className="w-3.5 h-3.5 text-[#A78BFA]" />
              <span>Cart ({cartCount})</span>
            </button>

            <Link
              to={user ? '/dashboard' : '/login'}
              className="hidden sm:inline-flex items-center px-4 py-2 text-xs font-medium text-white bg-[#7C3AED] hover:bg-[#8B5CF6] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {user ? 'Dashboard' : 'Sign In'}
            </Link>

            <button
              type="button"
              onClick={() => setMobileOpen(!mobileOpen)}
              aria-label="Toggle navigation menu"
              className="lg:hidden h-10 w-10 inline-flex items-center justify-center rounded-lg bg-[#14151E] border border-white/10 text-[#F4F4F8] cursor-pointer"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Navigation Drawer */}
      {mobileOpen ? (
        <div className="lg:hidden fixed inset-x-0 top-16 z-30 bg-[#0D0E14] border-b border-white/10 p-5 space-y-3">
          <div className="grid grid-cols-2 gap-2.5 text-sm">
            {[
              { to: '/marketplace', label: 'Marketplace' },
              { to: '/categories', label: 'Categories' },
              { to: '/services', label: 'Custom Services' },
              { to: '/bundles', label: 'Bundles' },
              { to: '/best-sellers', label: 'Best Sellers' },
              { to: '/new-arrivals', label: 'New Arrivals' },
              { to: '/wishlist', label: 'Wishlist' },
              { to: '/discord', label: 'Discord Support' },
              { to: user ? '/dashboard' : '/login', label: user ? 'Dashboard' : 'Sign In' },
              { to: '/admin', label: 'Admin Portal' },
            ].map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className="px-3.5 py-2.5 rounded-lg bg-[#14151E] border border-white/[0.06] text-[#E4E4EE] hover:border-[#7C3AED]/50"
              >
                {item.label}
              </Link>
            ))}
          </div>
        </div>
      ) : null}

      <main className="flex-1">{children}</main>

      {/* Footer */}
      <footer className="bg-[#07070B] border-t border-white/[0.08] mt-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10">
            <div className="lg:col-span-4 space-y-4">
              <BrandMark />
              <p className="text-sm text-[#A1A1AA] leading-relaxed max-w-sm">
                POWER YOUR FIVE M EXPERIENCE. Custom FiveM vehicles, architectural MLO interiors, low-resmon scripts, EUP apparel, UI systems, and dedicated server engineering.
              </p>
              <form onSubmit={handleNewsletter} className="pt-2 flex gap-2 max-w-sm">
                <input
                  type="email"
                  required
                  value={newsletterEmail}
                  onChange={(e) => setNewsletterEmail(e.target.value)}
                  placeholder="Email for new releases"
                  aria-label="Newsletter email address"
                  className="flex-1 min-w-0 px-3.5 py-2.5 text-sm bg-[#12131B] border border-white/10 rounded-lg text-[#F4F4F8] placeholder:text-[#71717A] focus:outline-none focus:border-[#7C3AED]"
                />
                <button
                  type="submit"
                  disabled={submittingNews}
                  className="px-4 py-2.5 text-xs font-medium text-white bg-[#7C3AED] hover:bg-[#8B5CF6] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {submittingNews ? 'Saving...' : 'Subscribe'}
                </button>
              </form>
            </div>

            <div className="lg:col-span-2 space-y-3">
              <h3 className="font-display text-sm font-semibold text-[#F4F4F8]">Marketplace</h3>
              <ul className="space-y-2 text-sm text-[#A1A1AA]">
                <li><Link to="/marketplace" className="hover:text-white transition-colors">All 230 Products</Link></li>
                <li><Link to="/categories" className="hover:text-white transition-colors">10 Categories</Link></li>
                <li><Link to="/best-sellers" className="hover:text-white transition-colors">Best Sellers</Link></li>
                <li><Link to="/new-arrivals" className="hover:text-white transition-colors">New Arrivals</Link></li>
                <li><Link to="/bundles" className="hover:text-white transition-colors">Bundles & Packages</Link></li>
              </ul>
            </div>

            <div className="lg:col-span-2 space-y-3">
              <h3 className="font-display text-sm font-semibold text-[#F4F4F8]">Studio & Account</h3>
              <ul className="space-y-2 text-sm text-[#A1A1AA]">
                <li><Link to="/services" className="hover:text-white transition-colors">Custom Development</Link></li>
                <li><Link to="/dashboard" className="hover:text-white transition-colors">Customer Dashboard</Link></li>
                <li><Link to="/orders" className="hover:text-white transition-colors">Order History</Link></li>
                <li><Link to="/downloads" className="hover:text-white transition-colors">Downloads Library</Link></li>
                <li><Link to="/wishlist" className="hover:text-white transition-colors">Wishlist</Link></li>
              </ul>
            </div>

            <div className="lg:col-span-2 space-y-3">
              <h3 className="font-display text-sm font-semibold text-[#F4F4F8]">Support</h3>
              <ul className="space-y-2 text-sm text-[#A1A1AA]">
                <li><Link to="/about" className="hover:text-white transition-colors">About Us</Link></li>
                <li><Link to="/contact" className="hover:text-white transition-colors">Contact Us</Link></li>
                <li><Link to="/discord" className="hover:text-white transition-colors">Discord Support</Link></li>
                <li><Link to="/faq" className="hover:text-white transition-colors">FAQ</Link></li>
                <li>
                  <a
                    href={settings.discordInviteUrl}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="text-[#A78BFA] hover:text-[#C4B5FD] transition-colors"
                  >
                    Join Discord
                  </a>
                </li>
              </ul>
            </div>

            <div className="lg:col-span-2 space-y-3">
              <h3 className="font-display text-sm font-semibold text-[#F4F4F8]">Policies & Ops</h3>
              <ul className="space-y-2 text-sm text-[#A1A1AA]">
                <li><Link to="/terms" className="hover:text-white transition-colors">Terms & Conditions</Link></li>
                <li><Link to="/privacy" className="hover:text-white transition-colors">Privacy Policy</Link></li>
                <li><Link to="/refund-policy" className="hover:text-white transition-colors">Refund Policy</Link></li>
                <li><Link to="/admin" className="hover:text-white transition-colors">Admin Dashboard</Link></li>
              </ul>
            </div>
          </div>

          <div className="mt-12 pt-6 border-t border-white/[0.06] flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#71717A]">
            <p>© {new Date().getFullYear()} FANTASTIC X. All rights reserved. Not affiliated with Rockstar Games or Cfx.re.</p>
            <p>USD Pricing ($5 – $50) · Tebex Verified Digital Fulfillment</p>
          </div>
        </div>
      </footer>

      {/* Slide-Over Shopping Cart Drawer */}
      {cartOpen ? (
        <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Shopping cart">
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setCartOpen(false)} />
          <aside className="relative z-10 w-full max-w-md bg-[#0E0F16] border-l border-white/10 h-full flex flex-col">
            <div className="px-6 py-4 border-b border-white/[0.08] flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-[#F4F4F8]">
                Shopping Cart <span className="font-mono text-sm text-[#A1A1AA] tabular-nums">({cartCount})</span>
              </h2>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                aria-label="Close cart drawer"
                className="h-9 w-9 inline-flex items-center justify-center rounded-lg text-[#A1A1AA] hover:text-white hover:bg-white/5 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {cart.length === 0 ? (
                <div className="py-16 text-center space-y-3">
                  <ShoppingBag className="w-10 h-10 text-[#52525B] mx-auto" />
                  <p className="text-sm text-[#A1A1AA]">Your cart is currently empty.</p>
                  <button
                    type="button"
                    onClick={() => {
                      setCartOpen(false);
                      navigate('/marketplace');
                    }}
                    className="px-4 py-2 text-xs font-medium text-white bg-[#7C3AED] hover:bg-[#8B5CF6] rounded-lg cursor-pointer"
                  >
                    Browse 230 Products
                  </button>
                </div>
              ) : (
                cart.map((item) => (
                  <div
                    key={item.productId}
                    className="flex gap-3.5 p-3 rounded-xl bg-[#14151E] border border-white/[0.07]"
                  >
                    <img
                      src={item.previewImage}
                      alt={item.name}
                      referrerPolicy="no-referrer"
                      className="w-20 h-16 rounded-lg object-cover bg-[#09090D] shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <Link
                        to={`/product/${item.slug}`}
                        onClick={() => setCartOpen(false)}
                        className="text-sm font-medium text-[#F4F4F8] hover:text-[#A78BFA] block truncate"
                      >
                        {item.name}
                      </Link>
                      <div className="text-xs text-[#71717A] mt-0.5">
                        {item.sku} · {item.categoryName}
                      </div>
                      <div className="mt-2.5 flex items-center justify-between">
                        <div className="inline-flex items-center border border-white/10 rounded-md bg-[#0C0D14]">
                          <button
                            type="button"
                            onClick={() => updateCartQty(item.productId, item.quantity - 1)}
                            aria-label="Decrease quantity"
                            className="p-1.5 text-[#A1A1AA] hover:text-white cursor-pointer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="px-2.5 font-mono text-xs tabular-nums">{item.quantity}</span>
                          <button
                            type="button"
                            onClick={() => updateCartQty(item.productId, item.quantity + 1)}
                            aria-label="Increase quantity"
                            className="p-1.5 text-[#A1A1AA] hover:text-white cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-mono text-sm font-semibold text-[#F4F4F8] tabular-nums">
                            ${item.priceUsd * item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => removeFromCart(item.productId)}
                            aria-label={`Remove ${item.name}`}
                            className="text-[#71717A] hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {cart.length > 0 ? (
              <div className="p-6 border-t border-white/[0.08] space-y-4 bg-[#0B0C12]">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-[#A1A1AA]">Subtotal</span>
                  <span className="font-mono text-lg font-semibold text-[#F4F4F8] tabular-nums">${cartSubtotal} USD</span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setCartOpen(false);
                      navigate('/cart');
                    }}
                    className="px-4 py-2.5 text-xs font-medium text-[#E4E4EE] bg-[#161722] hover:bg-[#1E202E] border border-white/10 rounded-lg transition-colors cursor-pointer"
                  >
                    View Cart
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCartOpen(false);
                      navigate('/checkout');
                    }}
                    className="px-4 py-2.5 text-xs font-medium text-white bg-[#7C3AED] hover:bg-[#8B5CF6] rounded-lg transition-colors cursor-pointer"
                  >
                    Checkout
                  </button>
                </div>
              </div>
            ) : null}
          </aside>
        </div>
      ) : null}

      {/* Toast Feedback Stack */}
      {toasts.length > 0 ? (
        <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`px-4 py-3 rounded-xl text-xs font-medium border backdrop-blur-lg shadow-lg ${
                t.tone === 'error'
                  ? 'bg-rose-950/90 border-rose-500/40 text-rose-100'
                  : t.tone === 'success'
                  ? 'bg-[#141522]/95 border-[#7C3AED]/50 text-[#F4F4F8]'
                  : 'bg-[#14151E]/95 border-white/15 text-[#E4E4EE]'
              }`}
            >
              {t.text}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
