import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Layers, PackageCheck, ShoppingBag } from 'lucide-react';
import { SeoHead } from '../components/SeoHead';
import { useStore } from '../context/StoreContext';
import type { Bundle } from '../types';

export function BundlesPage() {
  const { addMultipleToCart } = useStore();
  const [bundles, setBundles] = useState<Bundle[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/bundles');
        if (res.ok && !cancelled) {
          const data = (await res.json()) as { bundles: Bundle[] };
          setBundles(data.bundles);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
      <SeoHead
        title="Bundles & Packages"
        description="Save on curated FiveM vehicle, MLO, HUD, and full-server roleplay resource bundles at FANTASTIC X."
      />

      <div className="max-w-3xl space-y-3">
        <div className="text-xs font-mono uppercase tracking-[0.16em] text-[#A78BFA]">CURATED MULTI-PACKS</div>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#F4F4F8]">
          Bundles &amp; Server Starter Packages
        </h1>
        <p className="text-[#A1A1AA] text-base leading-relaxed">
          Combined FiveM suites engineered to work together seamlessly across vehicles, interiors, scripts, and NUI interfaces.
        </p>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-96 rounded-2xl bg-[#12131B] border border-white/[0.06] animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {bundles.map((bundle) => {
            const items = bundle.products || [];
            const individualTotal = items.reduce((sum, p) => sum + p.priceUsd, 0);
            const savings = Math.max(0, (bundle.compareAtPrice || individualTotal) - bundle.priceUsd);

            return (
              <article
                key={bundle.id}
                className="flex flex-col rounded-2xl bg-[#12131B] border border-white/[0.08] overflow-hidden"
              >
                <div className="aspect-[16/9] w-full bg-[#0C0D14] relative overflow-hidden">
                  <img
                    src={bundle.imageUrl}
                    alt={bundle.name}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#12131B] via-[#12131B]/25 to-transparent" />
                  <div className="absolute bottom-4 left-6 right-6 flex items-end justify-between gap-4">
                    <div>
                      <div className="text-xs font-mono text-[#C4B5FD]">{bundle.tagline}</div>
                      <h2 className="font-display text-2xl font-semibold text-white mt-0.5">{bundle.name}</h2>
                    </div>
                  </div>
                </div>

                <div className="p-6 flex-1 flex flex-col space-y-5">
                  <p className="text-sm text-[#A1A1AA] leading-relaxed">{bundle.description}</p>

                  <div className="space-y-2.5 flex-1">
                    <div className="flex items-center gap-2 text-xs font-medium text-[#D4D4DF]">
                      <Layers className="w-3.5 h-3.5 text-[#A78BFA]" />
                      <span>Included Resources ({items.length})</span>
                    </div>
                    <ul className="space-y-2">
                      {items.map((p) => (
                        <li
                          key={p.id}
                          className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-[#0C0D14] border border-white/[0.06] text-xs"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <PackageCheck className="w-3.5 h-3.5 text-[#8B5CF6] shrink-0" />
                            <Link to={`/product/${p.slug}`} className="text-[#F4F4F8] hover:text-[#A78BFA] truncate font-medium">
                              {p.name}
                            </Link>
                          </div>
                          <span className="font-mono text-[#9CA3AF] tabular-nums shrink-0">${p.priceUsd}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-4 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-4">
                    <div className="tabular-nums">
                      <div className="flex items-baseline gap-2.5">
                        <span className="font-mono text-2xl font-semibold text-[#F4F4F8]">${bundle.priceUsd} USD</span>
                        {bundle.compareAtPrice && bundle.compareAtPrice > bundle.priceUsd ? (
                          <span className="font-mono text-sm text-[#71717A] line-through">${bundle.compareAtPrice}</span>
                        ) : null}
                      </div>
                      {savings > 0 ? (
                        <div className="text-xs text-[#A78BFA] mt-0.5">Save ${savings} compared to individual licenses</div>
                      ) : null}
                    </div>

                    <button
                      type="button"
                      disabled={items.length === 0}
                      onClick={() => addMultipleToCart(items)}
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium text-white bg-[#7C3AED] hover:bg-[#8B5CF6] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <ShoppingBag className="w-4 h-4" />
                      Add Bundle Items to Cart
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
