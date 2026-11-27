import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2, ExternalLink, Lock, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { SeoHead } from '../components/SeoHead';
import { useStore } from '../context/StoreContext';

export function CartPage() {
  const { cart, updateCartQty, removeFromCart, clearCart } = useStore();
  const navigate = useNavigate();

  const subtotal = cart.reduce((sum, item) => sum + item.priceUsd * item.quantity, 0);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <SeoHead title="Shopping Cart" description="Review your selected FiveM scripts, vehicles, MLOs, and custom packages." />

      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/[0.08] pb-5">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#F4F4F8]">Shopping Cart</h1>
          <p className="text-sm text-[#A1A1AA] mt-1">
            Review items and proceed to verified Tebex digital fulfillment.
          </p>
        </div>
        {cart.length > 0 ? (
          <button
            type="button"
            onClick={clearCart}
            className="text-xs text-[#9CA3AF] hover:text-rose-400 transition-colors cursor-pointer self-start sm:self-auto"
          >
            Clear Cart
          </button>
        ) : null}
      </div>

      {cart.length === 0 ? (
        <div className="py-20 text-center rounded-2xl bg-[#12131B] border border-white/[0.08] space-y-4">
          <ShoppingBag className="w-12 h-12 text-[#52525B] mx-auto" />
          <h2 className="font-display text-xl font-semibold text-[#F4F4F8]">Your cart is empty</h2>
          <p className="text-sm text-[#A1A1AA] max-w-md mx-auto">
            Explore 230 unique FiveM vehicles, MLOs, HUDs, scripts, and custom studio services across 10 categories.
          </p>
          <div className="pt-2">
            <Link
              to="/marketplace"
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#7C3AED] hover:bg-[#8B5CF6] rounded-lg transition-colors"
            >
              Browse Marketplace
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-8 space-y-4">
            {cart.map((item) => (
              <div
                key={item.productId}
                className="flex flex-col sm:flex-row sm:items-center gap-4 p-4 rounded-xl bg-[#12131B] border border-white/[0.08]"
              >
                <img
                  src={item.previewImage}
                  alt={item.name}
                  referrerPolicy="no-referrer"
                  className="w-full sm:w-32 h-24 rounded-lg object-cover bg-[#09090D] shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="font-mono text-xs text-[#A78BFA]">{item.sku} · {item.categoryName}</div>
                  <Link
                    to={`/product/${item.slug}`}
                    className="font-display text-base font-semibold text-[#F4F4F8] hover:text-[#A78BFA] block truncate mt-0.5"
                  >
                    {item.name}
                  </Link>
                  <div className="text-xs text-[#9CA3AF] mt-1 font-mono tabular-nums">
                    ${item.priceUsd} USD each
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-4">
                  <div className="inline-flex items-center border border-white/10 rounded-lg bg-[#09090D]">
                    <button
                      type="button"
                      onClick={() => updateCartQty(item.productId, item.quantity - 1)}
                      aria-label="Decrease quantity"
                      className="p-2 text-[#A1A1AA] hover:text-white cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="px-3 font-mono text-sm tabular-nums">{item.quantity}</span>
                    <button
                      type="button"
                      onClick={() => updateCartQty(item.productId, item.quantity + 1)}
                      aria-label="Increase quantity"
                      className="p-2 text-[#A1A1AA] hover:text-white cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="w-20 text-right font-mono text-base font-semibold text-[#F4F4F8] tabular-nums">
                    ${item.priceUsd * item.quantity}
                  </div>

                  <button
                    type="button"
                    onClick={() => removeFromCart(item.productId)}
                    aria-label={`Remove ${item.name}`}
                    className="p-2 text-[#71717A] hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <aside className="lg:col-span-4">
            <div className="p-6 rounded-2xl bg-[#12131B] border border-white/[0.08] space-y-5 sticky top-24">
              <h2 className="font-display text-lg font-semibold text-[#F4F4F8]">Order Summary</h2>
              <div className="space-y-2.5 text-sm border-b border-white/[0.08] pb-4">
                <div className="flex justify-between text-[#A1A1AA]">
                  <span>Items ({cart.reduce((s, i) => s + i.quantity, 0)})</span>
                  <span className="font-mono tabular-nums">${subtotal} USD</span>
                </div>
                <div className="flex justify-between text-[#A1A1AA]">
                  <span>Promo codes</span>
                  <span className="text-xs text-[#9CA3AF]">Applied at checkout</span>
                </div>
              </div>
              <div className="flex justify-between items-baseline">
                <span className="text-sm font-medium text-[#F4F4F8]">Estimated Subtotal</span>
                <span className="font-mono text-2xl font-semibold text-[#F4F4F8] tabular-nums">${subtotal} USD</span>
              </div>
              <button
                type="button"
                onClick={() => navigate('/checkout')}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-medium text-white bg-[#7C3AED] hover:bg-[#8B5CF6] rounded-lg transition-colors cursor-pointer"
              >
                Proceed to Checkout
                <ArrowRight className="w-4 h-4" />
              </button>
              <Link
                to="/marketplace"
                className="block text-center text-xs text-[#A1A1AA] hover:text-white transition-colors"
              >
                Continue Browsing
              </Link>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}

export function CheckoutPage() {
  const { cart, user, authToken, clearCart, settings, notify } = useStore();
  const [customerName, setCustomerName] = useState(user?.name || '');
  const [customerEmail, setCustomerEmail] = useState(user?.email || '');
  const [discountInput, setDiscountInput] = useState('');
  const [appliedDiscount, setAppliedDiscount] = useState<{ code: string; percentOff: number; discountUsd: number } | null>(null);
  const [validatingCode, setValidatingCode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [createdOrder, setCreatedOrder] = useState<{
    orderNumber: string;
    totalUsd: number;
    paymentStatus: string;
    tebexConfigured: boolean;
    tebexCheckoutUrl: string | null;
    tebexStoreUrl: string;
    message: string;
  } | null>(null);

  const subtotal = cart.reduce((sum, i) => sum + i.priceUsd * i.quantity, 0);
  const discountUsd = appliedDiscount ? appliedDiscount.discountUsd : 0;
  const totalUsd = Math.max(1, subtotal - discountUsd);

  const handleApplyPromo = async () => {
    if (!discountInput.trim()) return;
    setValidatingCode(true);
    try {
      const res = await fetch('/api/discounts/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: discountInput, subtotalUsd: subtotal }),
      });
      const data = (await res.json()) as { code?: string; percentOff?: number; discountUsd?: number; error?: string };
      if (!res.ok || !data.code) {
        setAppliedDiscount(null);
        notify(data.error || 'Invalid discount code.', 'error');
        return;
      }
      setAppliedDiscount({
        code: data.code,
        percentOff: data.percentOff || 0,
        discountUsd: data.discountUsd || 0,
      });
      notify(`Applied ${data.code} (${data.percentOff}% off)`, 'success');
    } catch {
      notify('Could not validate code.', 'error');
    } finally {
      setValidatingCode(false);
    }
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) return;
    setSubmitting(true);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (authToken) headers.Authorization = `Bearer ${authToken}`;
      const res = await fetch('/api/checkout/create', {
        method: 'POST',
        headers,
        credentials: 'include',
        body: JSON.stringify({
          customerName,
          customerEmail,
          discountCode: appliedDiscount?.code || '',
          items: cart.map((c) => ({ productId: c.productId, quantity: c.quantity })),
        }),
      });
      const data = (await res.json()) as {
        orderNumber?: string;
        totalUsd?: number;
        paymentStatus?: string;
        tebexConfigured?: boolean;
        tebexCheckoutUrl?: string | null;
        tebexStoreUrl?: string;
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.orderNumber) {
        notify(data.error || 'Checkout creation failed.', 'error');
        return;
      }
      clearCart();
      setCreatedOrder({
        orderNumber: data.orderNumber,
        totalUsd: data.totalUsd || totalUsd,
        paymentStatus: data.paymentStatus || 'pending',
        tebexConfigured: Boolean(data.tebexConfigured),
        tebexCheckoutUrl: data.tebexCheckoutUrl || null,
        tebexStoreUrl: data.tebexStoreUrl || settings.tebexStoreUrl,
        message: data.message || 'Order created.',
      });
      if (data.tebexCheckoutUrl) {
        window.location.assign(data.tebexCheckoutUrl);
      }
    } catch {
      notify('Network error creating checkout session.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (createdOrder) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16">
        <SeoHead title="Checkout Status" description="Order reference and Tebex fulfillment status." />
        <div className="p-8 rounded-2xl bg-[#12131B] border border-white/[0.08] space-y-6">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-6 h-6 text-[#A78BFA] shrink-0 mt-0.5" />
            <div>
              <div className="font-mono text-xs text-[#A78BFA]">ORDER REFERENCE: {createdOrder.orderNumber}</div>
              <h1 className="font-display text-2xl font-semibold text-[#F4F4F8] mt-1">
                Order Registered ({createdOrder.paymentStatus.replace('_', ' ')})
              </h1>
            </div>
          </div>

          <p className="text-sm text-[#D4D4DF] leading-relaxed">{createdOrder.message}</p>

          <div className="p-4 rounded-xl bg-[#09090D] border border-white/[0.06] grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
            <div>
              <div className="text-xs text-[#71717A]">Order Number</div>
              <div className="font-mono text-[#F4F4F8] mt-0.5">{createdOrder.orderNumber}</div>
            </div>
            <div>
              <div className="text-xs text-[#71717A]">Authoritative Total</div>
              <div className="font-mono text-[#F4F4F8] mt-0.5 tabular-nums">${createdOrder.totalUsd} USD</div>
            </div>
            <div>
              <div className="text-xs text-[#71717A]">Fulfillment</div>
              <div className="font-mono text-[#A78BFA] mt-0.5">{createdOrder.paymentStatus}</div>
            </div>
          </div>

          {createdOrder.tebexCheckoutUrl ? (
            <a
              href={createdOrder.tebexCheckoutUrl}
              className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-white bg-[#7C3AED] hover:bg-[#8B5CF6] rounded-lg"
            >
              Continue to Tebex Payment
              <ExternalLink className="w-4 h-4" />
            </a>
          ) : (
            <div className="p-4 rounded-xl bg-[#0C0D14] border border-white/[0.07] space-y-2 text-xs text-[#A1A1AA]">
              <div className="font-medium text-[#F4F4F8]">Tebex Webhook &amp; Store Checkout Note</div>
              <p>
                Download entitlements remain securely locked until a verified Tebex payment webhook (`POST /api/webhooks/tebex`) or store administrator verifies payment for order <span className="font-mono text-[#F4F4F8]">{createdOrder.orderNumber}</span>.
              </p>
              <a
                href={createdOrder.tebexStoreUrl}
                target="_blank"
                rel="noreferrer noopener"
                className="inline-flex items-center gap-1.5 text-[#A78BFA] hover:text-white pt-1"
              >
                Open FANTASTIC X Tebex Storefront
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          )}

          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              to="/orders"
              className="px-4 py-2.5 text-xs font-medium text-[#F4F4F8] bg-[#161722] border border-white/10 rounded-lg hover:border-[#7C3AED]/50"
            >
              View Order History
            </Link>
            <Link
              to="/marketplace"
              className="px-4 py-2.5 text-xs font-medium text-[#A1A1AA] hover:text-white"
            >
              Return to Marketplace
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <SeoHead title="Checkout" description="Complete your FANTASTIC X digital asset order securely via Tebex." />

      <div className="border-b border-white/[0.08] pb-5">
        <h1 className="font-display text-3xl font-semibold text-[#F4F4F8]">Checkout</h1>
        <p className="text-sm text-[#A1A1AA] mt-1">
          Server-verified pricing with Cfx.re / Tebex webhook fulfillment.
        </p>
      </div>

      {cart.length === 0 ? (
        <div className="p-12 text-center rounded-2xl bg-[#12131B] border border-white/[0.08] space-y-4">
          <p className="text-sm text-[#A1A1AA]">Your cart is empty. Add products before checking out.</p>
          <Link
            to="/marketplace"
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium text-white bg-[#7C3AED] rounded-lg"
          >
            Browse Marketplace
          </Link>
        </div>
      ) : (
        <form onSubmit={handleCheckout} className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 space-y-6">
            <div className="p-6 rounded-2xl bg-[#12131B] border border-white/[0.08] space-y-4">
              <h2 className="font-display text-lg font-semibold text-[#F4F4F8]">Customer &amp; Delivery Details</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[#D4D4DF]">Full Name or Handle *</span>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Player or Studio Name"
                    className="w-full px-3.5 py-2.5 text-sm bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8] focus:outline-none focus:border-[#7C3AED]"
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[#D4D4DF]">Delivery Email *</span>
                  <input
                    type="email"
                    required
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="you@domain.com"
                    className="w-full px-3.5 py-2.5 text-sm bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8] focus:outline-none focus:border-[#7C3AED]"
                  />
                </label>
              </div>
              {!user ? (
                <p className="text-xs text-[#9CA3AF]">
                  Have an account?{' '}
                  <Link to="/login" className="text-[#A78BFA] hover:underline">
                    Sign in first
                  </Link>{' '}
                  so your downloads and license keys automatically link to your Customer Portal.
                </p>
              ) : null}
            </div>

            <div className="p-6 rounded-2xl bg-[#12131B] border border-white/[0.08] space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#F4F4F8]">
                <Lock className="w-4 h-4 text-[#A78BFA]" />
                <span>Tebex Payment Verification</span>
              </div>
              <p className="text-xs text-[#A1A1AA] leading-relaxed">
                {settings.tebexConfigured
                  ? 'Submitting will create a verified Tebex headless basket and redirect you to complete payment.'
                  : 'Submitting records your order with server-verified pricing in pending status. Complete payment via Tebex or contact support once Tebex API keys are enabled.'}
              </p>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-5">
            <div className="p-6 rounded-2xl bg-[#12131B] border border-white/[0.08] space-y-5">
              <h2 className="font-display text-lg font-semibold text-[#F4F4F8]">Order Items</h2>
              <ul className="space-y-3 max-h-64 overflow-y-auto pr-1">
                {cart.map((item) => (
                  <li key={item.productId} className="flex items-center justify-between gap-3 text-sm">
                    <div className="min-w-0">
                      <div className="text-[#F4F4F8] truncate">{item.name}</div>
                      <div className="text-xs text-[#71717A] font-mono">
                        {item.sku} × {item.quantity}
                      </div>
                    </div>
                    <span className="font-mono text-[#F4F4F8] tabular-nums shrink-0">
                      ${item.priceUsd * item.quantity}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="pt-4 border-t border-white/[0.08] space-y-3">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={discountInput}
                    onChange={(e) => setDiscountInput(e.target.value)}
                    placeholder="Promo code (e.g. FANTASTIC10)"
                    aria-label="Discount code"
                    className="flex-1 min-w-0 px-3 py-2 text-xs bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8] uppercase focus:outline-none focus:border-[#7C3AED]"
                  />
                  <button
                    type="button"
                    disabled={validatingCode}
                    onClick={() => void handleApplyPromo()}
                    className="px-3.5 py-2 text-xs font-medium text-[#F4F4F8] bg-[#1A1C28] border border-white/10 hover:border-[#7C3AED]/60 rounded-lg cursor-pointer"
                  >
                    {validatingCode ? '...' : 'Apply'}
                  </button>
                </div>

                <div className="space-y-2 text-sm pt-2">
                  <div className="flex justify-between text-[#A1A1AA]">
                    <span>Subtotal</span>
                    <span className="font-mono tabular-nums">${subtotal} USD</span>
                  </div>
                  {appliedDiscount ? (
                    <div className="flex justify-between text-[#A78BFA]">
                      <span>Discount ({appliedDiscount.code})</span>
                      <span className="font-mono tabular-nums">-${appliedDiscount.discountUsd} USD</span>
                    </div>
                  ) : null}
                  <div className="flex justify-between items-baseline pt-2 border-t border-white/[0.08]">
                    <span className="font-medium text-[#F4F4F8]">Total</span>
                    <span className="font-mono text-2xl font-semibold text-[#F4F4F8] tabular-nums">${totalUsd} USD</span>
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 text-sm font-medium text-white bg-[#7C3AED] hover:bg-[#8B5CF6] disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
              >
                {submitting ? 'Creating Order...' : settings.tebexConfigured ? 'Pay with Tebex' : 'Submit Order'}
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
