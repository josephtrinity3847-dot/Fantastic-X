import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronDown, Code2, Cpu, Layers, ShieldCheck } from 'lucide-react';
import { SeoHead } from '../components/SeoHead';
import { ProductCard } from '../components/ProductCard';
import { useStore } from '../context/StoreContext';
import type { Bundle, Product } from '../types';

const TESTIMONIALS = [
  {
    name: 'Marcus Vance',
    role: 'Server Director',
    org: 'Apex Horizon Roleplay (220 Avg Players)',
    quote:
      'Before switching to FANTASTIC X, our legacy inventory and HUD scripts pushed client frame time past 2.4ms. After deploying the Premium FiveM Script Bundle and NUI suite, client resmon dropped below 0.08ms and crash tickets fell by 65% in three weeks.',
  },
  {
    name: 'Elena Rostova',
    role: 'Lead Vehicle Developer',
    org: 'Vanguard Metro RP',
    quote:
      'Every vehicle pack arrived with proper L0–L3 LOD stages and clean YTD texture budgets under 14MB. Players noticed smoother city driving immediately without texture pop-in near Legion Square.',
  },
  {
    name: 'Devon Mercer',
    role: 'Founder',
    org: 'Silverline State Department RP',
    quote:
      'Their Custom Police Station MLO, Pursuit Fleet, and MDT System synced cleanly on day one. Having unified documentation and Discord setup support saved our dev team over 40 hours of integration work.',
  },
];

const HOME_FAQS = [
  {
    q: 'How are digital products delivered after checkout?',
    a: 'Instant digital archives and CFX Asset Escrow packages are unlocked automatically once Tebex confirms your payment webhook. Open your Downloads Library anytime to view license keys and setup instructions.',
  },
  {
    q: 'Which FiveM frameworks do FANTASTIC X resources support?',
    a: 'Compatibility is explicitly listed on every product card and detail page across QBCore, ESX, Qbox, and Standalone architectures. Required dependencies such as ox_lib or oxmysql are documented upfront.',
  },
  {
    q: 'How do Custom Development & Server Setup services work?',
    a: 'Service items (Categories I & J) enter manual studio fulfillment. You can purchase a package or submit a Custom Project Request brief on the product page to align scope, framework, and staging milestones.',
  },
  {
    q: 'Can store prices, descriptions, and assets be managed without editing code?',
    a: 'Yes. The FANTASTIC X Admin Dashboard includes a full product editor, gallery uploader, bundle manager, discount codes, order controls, and Discord link settings backed by our server database.',
  },
];

export function HomePage() {
  const { categories, settings, addMultipleToCart } = useStore();
  const [bestSellers, setBestSellers] = useState<Product[]>([]);
  const [newArrivals, setNewArrivals] = useState<Product[]>([]);
  const [trending, setTrending] = useState<Product[]>([]);
  const [bundles, setBundles] = useState<Bundle[]>([]);
  const [showcaseTab, setShowcaseTab] = useState<'new' | 'trending'>('new');
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  useEffect(() => {
    void (async () => {
      try {
        const [bsRes, naRes, trRes, bRes] = await Promise.all([
          fetch('/api/catalog?bestSeller=true&limit=6'),
          fetch('/api/catalog?newArrival=true&limit=6'),
          fetch('/api/catalog?trending=true&limit=6'),
          fetch('/api/bundles'),
        ]);
        if (bsRes.ok) setBestSellers(((await bsRes.json()) as { products: Product[] }).products);
        if (naRes.ok) setNewArrivals(((await naRes.json()) as { products: Product[] }).products);
        if (trRes.ok) setTrending(((await trRes.json()) as { products: Product[] }).products);
        if (bRes.ok) setBundles(((await bRes.json()) as { bundles: Bundle[] }).bundles);
      } catch {
        // Ignore transient fetch errors
      }
    })();
  }, []);

  const activeShowcase = showcaseTab === 'new' ? newArrivals : trending;

  return (
    <div>
      <SeoHead
        title="FANTASTIC X — Power Your FiveM Experience | 230+ FiveM Assets & Custom Dev"
        description="Discover 230+ FiveM scripts, custom vehicles, architectural MLO interiors, EUP clothing, HUD systems, and bespoke server development services at FANTASTIC X."
      />

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-white/[0.08]">
        <div className="absolute inset-0">
          <img
            src="/src/assets/images/hero_fantasticx_studio_1795811489050.jpg"
            alt="FANTASTIC X obsidian architectural showcase"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-center opacity-50"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#09090D] via-[#09090D]/85 to-[#09090D]/45" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#09090D] via-transparent to-[#09090D]/60" />
        </div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-28">
          <div className="max-w-2xl">
            <p className="font-mono text-xs tracking-wider text-[#A78BFA] uppercase">
              FANTASTIC X · FiveM Engineering & Digital Storefront
            </p>
            <h1 className="mt-4 font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-[#F4F4F8] leading-[1.08] [text-wrap:balance]">
              POWER YOUR FIVE M EXPERIENCE.
            </h1>
            <p className="mt-5 text-base sm:text-lg text-[#D4D4DF] leading-relaxed max-w-xl">
              Discover premium FiveM scripts, custom vehicles, exclusive MLOs, clothing, UI systems and professional server development services.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link
                to="/marketplace"
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#7C3AED] hover:bg-[#8B5CF6] rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Explore Marketplace
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/services"
                className="inline-flex items-center px-5 py-3 text-sm font-medium text-[#F4F4F8] bg-[#14151E]/90 hover:bg-[#1D1F2C] border border-white/15 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Our Services
              </Link>
              <a
                href={settings.discordInviteUrl}
                target="_blank"
                rel="noreferrer noopener"
                className="inline-flex items-center px-5 py-3 text-sm font-medium text-[#D4D4DF] hover:text-white bg-transparent hover:bg-white/[0.05] border border-white/10 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Join Discord
              </a>
            </div>
          </div>

          {/* 4-column summary strip below hero */}
          <div className="mt-14 pt-8 border-t border-white/10 grid grid-cols-2 lg:grid-cols-4 gap-6">
            <div>
              <div className="font-mono text-2xl font-semibold text-[#F4F4F8] tabular-nums">230</div>
              <div className="mt-1 text-xs text-[#A1A1AA]">Distinct FiveM products & services</div>
            </div>
            <div>
              <div className="font-mono text-2xl font-semibold text-[#F4F4F8] tabular-nums">10</div>
              <div className="mt-1 text-xs text-[#A1A1AA]">Specialized asset categories (23 each)</div>
            </div>
            <div>
              <div className="font-mono text-2xl font-semibold text-[#F4F4F8] tabular-nums">$5 – $50</div>
              <div className="mt-1 text-xs text-[#A1A1AA]">Transparent USD catalog pricing</div>
            </div>
            <div>
              <div className="font-mono text-2xl font-semibold text-[#F4F4F8]">Tebex</div>
              <div className="mt-1 text-xs text-[#A1A1AA]">Webhook-verified digital fulfillment</div>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Categories (10 Categories) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="font-mono text-xs text-[#A78BFA]">10 SPECIALIZED DISCIPLINES</p>
            <h2 className="mt-2 font-display text-2xl sm:text-3xl font-bold text-[#F4F4F8]">
              Explore by Category
            </h2>
          </div>
          <Link to="/categories" className="text-sm font-medium text-[#A78BFA] hover:text-[#C4B5FD] inline-flex items-center gap-1.5">
            View all categories <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {categories.map((cat) => (
            <Link
              key={cat.id}
              to={`/marketplace/category/${cat.slug}`}
              className="group relative flex flex-col justify-between p-5 rounded-xl bg-[#12131B] border border-white/[0.08] hover:border-[#7C3AED]/60 transition-all duration-200 hover:-translate-y-0.5"
            >
              <div>
                <div className="flex items-center justify-between text-xs font-mono text-[#71717A]">
                  <span>CAT {cat.code}</span>
                  <span className="tabular-nums text-[#A78BFA]">{cat.productCount || 23} items</span>
                </div>
                <h3 className="mt-3 font-display text-base font-semibold text-[#F4F4F8] group-hover:text-[#A78BFA] transition-colors">
                  {cat.name}
                </h3>
                <p className="mt-1.5 text-xs text-[#A1A1AA] line-clamp-2 leading-relaxed">
                  {cat.description}
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-white/[0.06] flex items-center justify-between text-xs font-medium text-[#D4D4DF]">
                <span>Browse</span>
                <ArrowRight className="w-3.5 h-3.5 text-[#8B5CF6] transition-transform group-hover:translate-x-0.5" />
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Best-Selling Products */}
      <section className="border-y border-white/[0.06] bg-[#0C0D13]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="font-mono text-xs text-[#A78BFA]">COMMUNITY FAVORITES</p>
              <h2 className="mt-2 font-display text-2xl sm:text-3xl font-bold text-[#F4F4F8]">
                Best-Selling Products
              </h2>
            </div>
            <Link to="/best-sellers" className="text-sm font-medium text-[#A78BFA] hover:text-[#C4B5FD] inline-flex items-center gap-1.5">
              See all best sellers <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {bestSellers.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </div>
      </section>

      {/* New Arrivals & Trending Tabbed Showcase */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="font-mono text-xs text-[#A78BFA]">LATEST RELEASES</p>
            <h2 className="mt-2 font-display text-2xl sm:text-3xl font-bold text-[#F4F4F8]">
              New Arrivals & Trending
            </h2>
          </div>

          <div className="inline-flex items-center p-1 bg-[#14151E] border border-white/10 rounded-lg self-start">
            <button
              type="button"
              onClick={() => setShowcaseTab('new')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                showcaseTab === 'new' ? 'bg-[#7C3AED] text-white' : 'text-[#A1A1AA] hover:text-white'
              }`}
            >
              New Arrivals
            </button>
            <button
              type="button"
              onClick={() => setShowcaseTab('trending')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                showcaseTab === 'trending' ? 'bg-[#7C3AED] text-white' : 'text-[#A1A1AA] hover:text-white'
              }`}
            >
              Trending Now
            </button>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {activeShowcase.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      </section>

      {/* Exclusive Bundles */}
      <section className="border-y border-white/[0.06] bg-[#0C0D13]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="font-mono text-xs text-[#A78BFA]">CURATED PACKAGES</p>
              <h2 className="mt-2 font-display text-2xl sm:text-3xl font-bold text-[#F4F4F8]">
                Exclusive Studio Bundles
              </h2>
            </div>
            <Link to="/bundles" className="text-sm font-medium text-[#A78BFA] hover:text-[#C4B5FD] inline-flex items-center gap-1.5">
              Compare all bundles <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="mt-8 grid grid-cols-1 lg:grid-cols-2 gap-6">
            {bundles.slice(0, 4).map((bundle) => (
              <div
                key={bundle.id}
                className="flex flex-col sm:flex-row bg-[#12131B] border border-white/[0.08] rounded-xl overflow-hidden"
              >
                <div className="sm:w-52 aspect-[4/3] sm:aspect-auto bg-[#09090D] shrink-0">
                  <img
                    src={bundle.imageUrl}
                    alt={bundle.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-6 flex flex-col justify-between flex-1">
                  <div>
                    <div className="text-xs font-mono text-[#A78BFA]">
                      {bundle.tagline} · {bundle.productIds.length} Resources
                    </div>
                    <h3 className="mt-1.5 font-display text-lg font-semibold text-[#F4F4F8]">{bundle.name}</h3>
                    <p className="mt-2 text-sm text-[#A1A1AA] line-clamp-2">{bundle.description}</p>
                  </div>
                  <div className="mt-5 pt-4 border-t border-white/[0.07] flex items-center justify-between gap-4">
                    <div className="flex items-baseline gap-2 tabular-nums">
                      <span className="font-mono text-xl font-semibold text-[#F4F4F8]">${bundle.priceUsd}</span>
                      {bundle.compareAtPrice ? (
                        <span className="font-mono text-xs text-[#71717A] line-through">${bundle.compareAtPrice}</span>
                      ) : null}
                    </div>
                    <button
                      type="button"
                      onClick={() => bundle.products && addMultipleToCart(bundle.products)}
                      className="px-4 py-2 text-xs font-medium text-white bg-[#7C3AED] hover:bg-[#8B5CF6] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Add Bundle to Cart
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Custom Development Showcase & Why Choose Fantastic X */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 rounded-xl overflow-hidden border border-white/[0.08] bg-[#12131B]">
            <img
              src="/src/assets/images/showcase_dev_studio_1795811490750.jpg"
              alt="FANTASTIC X Custom FiveM Engineering Studio"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover min-h-[320px]"
            />
          </div>

          <div className="lg:col-span-6 flex flex-col justify-between space-y-6">
            <div>
              <p className="font-mono text-xs text-[#A78BFA]">CUSTOM STUDIO ENGINEERING</p>
              <h2 className="mt-2 font-display text-2xl sm:text-3xl font-bold text-[#F4F4F8] [text-wrap:balance]">
                Bespoke FiveM Development Built to Specification
              </h2>
              <p className="mt-3 text-sm sm:text-base text-[#A1A1AA] leading-relaxed">
                Need a custom MLO compound, bespoke NUI interface, full Qbox server architecture, or dedicated optimization sprint? Our engineers scope, build, and verify custom deliverables directly for your server.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-[#12131B] border border-white/[0.08]">
                <Cpu className="w-5 h-5 text-[#A78BFA]" />
                <h3 className="mt-2.5 font-display text-sm font-semibold text-[#F4F4F8]">Low-Resmon Discipline</h3>
                <p className="mt-1 text-xs text-[#A1A1AA]">Event-driven Lua and TypeScript loops engineered to avoid idle client overhead.</p>
              </div>
              <div className="p-4 rounded-xl bg-[#12131B] border border-white/[0.08]">
                <ShieldCheck className="w-5 h-5 text-[#A78BFA]" />
                <h3 className="mt-2.5 font-display text-sm font-semibold text-[#F4F4F8]">Server-Authoritative</h3>
                <p className="mt-1 text-xs text-[#A1A1AA]">Inventory, economy, and payout logic validated server-side with prepared SQL.</p>
              </div>
              <div className="p-4 rounded-xl bg-[#12131B] border border-white/[0.08]">
                <Layers className="w-5 h-5 text-[#A78BFA]" />
                <h3 className="mt-2.5 font-display text-sm font-semibold text-[#F4F4F8]">Multi-Framework Bridges</h3>
                <p className="mt-1 text-xs text-[#A1A1AA]">Clear support labels across QBCore, ESX, Qbox, and Standalone setups.</p>
              </div>
              <div className="p-4 rounded-xl bg-[#12131B] border border-white/[0.08]">
                <Code2 className="w-5 h-5 text-[#A78BFA]" />
                <h3 className="mt-2.5 font-display text-sm font-semibold text-[#F4F4F8]">Clean Documentation</h3>
                <p className="mt-1 text-xs text-[#A1A1AA]">Every asset lists dependencies, game build notes, and step-by-step setup guides.</p>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <Link
                to="/services"
                className="px-5 py-2.5 text-xs font-semibold text-white bg-[#7C3AED] hover:bg-[#8B5CF6] rounded-lg transition-colors"
              >
                Explore Custom Services
              </Link>
              <Link
                to="/contact"
                className="px-5 py-2.5 text-xs font-medium text-[#E4E4EE] bg-[#14151E] hover:bg-[#1C1E2B] border border-white/10 rounded-lg transition-colors"
              >
                Request Project Quote
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Customer Testimonials */}
      <section className="border-y border-white/[0.06] bg-[#0C0D13]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
          <div className="max-w-2xl">
            <p className="font-mono text-xs text-[#A78BFA]">COMMUNITY OUTCOMES</p>
            <h2 className="mt-2 font-display text-2xl sm:text-3xl font-bold text-[#F4F4F8]">
              Trusted by FiveM Server Owners
            </h2>
          </div>

          <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-6">
            {TESTIMONIALS.map((t) => (
              <blockquote
                key={t.name}
                className="p-6 rounded-xl bg-[#12131B] border border-white/[0.08] flex flex-col justify-between"
              >
                <p className="text-sm text-[#D4D4DF] leading-relaxed">“{t.quote}”</p>
                <footer className="mt-6 pt-4 border-t border-white/[0.06]">
                  <div className="font-display text-sm font-semibold text-[#F4F4F8]">{t.name}</div>
                  <div className="text-xs text-[#9CA3AF]">
                    {t.role} · {t.org}
                  </div>
                </footer>
              </blockquote>
            ))}
          </div>
        </div>
      </section>

      {/* Frequently Asked Questions */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="text-center">
          <p className="font-mono text-xs text-[#A78BFA]">SUPPORT & FULFILLMENT</p>
          <h2 className="mt-2 font-display text-2xl sm:text-3xl font-bold text-[#F4F4F8]">
            Frequently Asked Questions
          </h2>
        </div>

        <div className="mt-8 space-y-3">
          {HOME_FAQS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={item.q} className="rounded-xl bg-[#12131B] border border-white/[0.08] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="w-full px-6 py-4 text-left flex items-center justify-between gap-4 cursor-pointer"
                >
                  <span className="font-display text-sm sm:text-base font-medium text-[#F4F4F8]">{item.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#A78BFA] shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                  />
                </button>
                {isOpen ? (
                  <div className="px-6 pb-5 text-sm text-[#A1A1AA] leading-relaxed border-t border-white/[0.05] pt-3">
                    {item.a}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>

        <div className="mt-6 text-center">
          <Link to="/faq" className="text-xs font-medium text-[#A78BFA] hover:text-[#C4B5FD]">
            Read full FAQ directory →
          </Link>
        </div>
      </section>

      {/* Discord Community Banner */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-8">
        <div className="p-8 sm:p-12 rounded-2xl bg-gradient-to-br from-[#161426] via-[#12131B] to-[#0D0E15] border border-[#7C3AED]/30 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          <div className="max-w-xl">
            <p className="font-mono text-xs text-[#A78BFA]">DISCORD COMMUNITY & TICKET DESK</p>
            <h2 className="mt-2 font-display text-2xl sm:text-3xl font-bold text-[#F4F4F8]">
              Connect with the FANTASTIC X Studio
            </h2>
            <p className="mt-2 text-sm text-[#D4D4DF] leading-relaxed">
              Join our Discord for release changelogs, compatibility announcements, pre-sale questions, and direct support tickets linked to your order number.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <a
              href={settings.discordInviteUrl}
              target="_blank"
              rel="noreferrer noopener"
              className="px-6 py-3 text-sm font-semibold text-white bg-[#7C3AED] hover:bg-[#8B5CF6] rounded-lg transition-colors whitespace-nowrap"
            >
              Join Discord Server
            </a>
            <Link
              to="/discord"
              className="px-5 py-3 text-sm font-medium text-[#F4F4F8] bg-[#14151E] hover:bg-[#1E202E] border border-white/10 rounded-lg transition-colors whitespace-nowrap"
            >
              Support Center
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
