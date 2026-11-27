import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { SeoHead } from '../components/SeoHead';
import { ProductCard } from '../components/ProductCard';
import { useStore } from '../context/StoreContext';
import type { Product } from '../types';

interface MarketplacePageProps {
  presetMode?: 'all' | 'best-sellers' | 'new-arrivals';
}

const FRAMEWORKS = ['all', 'QBCore', 'ESX', 'Qbox', 'Standalone'];
const PRICE_BUCKETS = [
  { id: 'all', label: 'All Prices ($5–$50)', min: 0, max: 1000 },
  { id: 'entry', label: '$5 – $15', min: 5, max: 15 },
  { id: 'mid', label: '$20 – $30', min: 20, max: 30 },
  { id: 'flagship', label: '$35 – $50', min: 35, max: 50 },
];

export function MarketplacePage({ presetMode = 'all' }: MarketplacePageProps) {
  const { categorySlug } = useParams<{ categorySlug?: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const { categories, recentlyViewed } = useStore();

  const [q, setQ] = useState(searchParams.get('q') || '');
  const [selectedCategory, setSelectedCategory] = useState(categorySlug || searchParams.get('category') || 'all');
  const [selectedFramework, setSelectedFramework] = useState(searchParams.get('framework') || 'all');
  const [priceBucket, setPriceBucket] = useState('all');
  const [selectedTag, setSelectedTag] = useState(searchParams.get('tag') || '');
  const [sort, setSort] = useState(
    presetMode === 'new-arrivals' ? 'newest' : searchParams.get('sort') || 'popular'
  );
  const [onlyFeatured, setOnlyFeatured] = useState(searchParams.get('featured') === 'true');
  const [onlyBestSeller, setOnlyBestSeller] = useState(presetMode === 'best-sellers');
  const [onlyNew, setOnlyNew] = useState(presetMode === 'new-arrivals');
  const [page, setPage] = useState(1);

  const [products, setProducts] = useState<Product[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (categorySlug) setSelectedCategory(categorySlug);
  }, [categorySlug]);

  useEffect(() => {
    setOnlyBestSeller(presetMode === 'best-sellers');
    setOnlyNew(presetMode === 'new-arrivals');
    if (presetMode === 'new-arrivals') setSort('newest');
    setPage(1);
  }, [presetMode]);

  useEffect(() => {
    const controller = new AbortController();
    const bucket = PRICE_BUCKETS.find((b) => b.id === priceBucket) || PRICE_BUCKETS[0];

    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (selectedCategory !== 'all') params.set('category', selectedCategory);
    if (selectedFramework !== 'all') params.set('framework', selectedFramework);
    if (selectedTag.trim()) params.set('tag', selectedTag.trim());
    params.set('minPrice', String(bucket.min));
    params.set('maxPrice', String(bucket.max));
    params.set('sort', sort);
    if (onlyFeatured) params.set('featured', 'true');
    if (onlyBestSeller) params.set('bestSeller', 'true');
    if (onlyNew) params.set('newArrival', 'true');
    params.set('page', String(page));
    params.set('limit', '24');

    setLoading(true);
    fetch(`/api/catalog?${params.toString()}`, { signal: controller.signal })
      .then((res) => res.json())
      .then((data: { products: Product[]; total: number; totalPages: number }) => {
        setProducts(data.products || []);
        setTotal(data.total || 0);
        setTotalPages(data.totalPages || 1);
      })
      .catch(() => {
        // Ignore abort errors
      })
      .finally(() => setLoading(false));

    return () => controller.abort();
  }, [q, selectedCategory, selectedFramework, priceBucket, selectedTag, sort, onlyFeatured, onlyBestSeller, onlyNew, page]);

  const activeCategoryObj = categories.find((c) => c.slug === selectedCategory);
  const pageTitle =
    presetMode === 'best-sellers'
      ? 'Best Sellers'
      : presetMode === 'new-arrivals'
      ? 'New Arrivals'
      : activeCategoryObj
      ? activeCategoryObj.name
      : 'FiveM Marketplace — All 230 Products';

  const clearFilters = () => {
    setQ('');
    setSelectedCategory('all');
    setSelectedFramework('all');
    setPriceBucket('all');
    setSelectedTag('');
    setOnlyFeatured(false);
    setOnlyBestSeller(false);
    setOnlyNew(false);
    setSort('popular');
    setPage(1);
    setSearchParams({});
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <SeoHead
        title={`${pageTitle} — FANTASTIC X`}
        description="Browse 230+ FiveM custom vehicles, MLO interiors, QBCore/ESX/Qbox scripts, EUP clothing, HUDs, and bespoke server services."
      />

      {/* Page Header */}
      <div className="pb-8 border-b border-white/[0.08] flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div>
          <p className="font-mono text-xs text-[#A78BFA]">
            {activeCategoryObj ? `CATEGORY ${activeCategoryObj.code}` : 'FANTASTIC X CATALOG'}
          </p>
          <h1 className="mt-2 font-display text-3xl sm:text-4xl font-bold text-[#F4F4F8]">{pageTitle}</h1>
          <p className="mt-2 text-sm text-[#A1A1AA] max-w-2xl">
            {activeCategoryObj
              ? activeCategoryObj.description
              : 'Explore all 230 curated FiveM assets, scripts, interiors, and studio development services across 10 specialized categories.'}
          </p>
        </div>

        <div className="font-mono text-xs text-[#A1A1AA] tabular-nums shrink-0">
          Showing {products.length} of {total} products
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="mt-8 p-5 rounded-xl bg-[#12131B] border border-white/[0.08] space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-4 relative">
            <Search className="w-4 h-4 text-[#71717A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Search 230 products, SKUs, tags..."
              aria-label="Search marketplace products"
              className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8] placeholder:text-[#71717A] focus:outline-none focus:border-[#7C3AED]"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={selectedCategory}
              onChange={(e) => {
                setSelectedCategory(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by category"
              className="w-full px-3.5 py-2.5 text-sm bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8] focus:outline-none focus:border-[#7C3AED]"
            >
              <option value="all">All 10 Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.slug}>
                  {c.code}. {c.name} ({c.productCount || 23})
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={priceBucket}
              onChange={(e) => {
                setPriceBucket(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by price range"
              className="w-full px-3.5 py-2.5 text-sm bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8] focus:outline-none focus:border-[#7C3AED]"
            >
              {PRICE_BUCKETS.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.label}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              value={sort}
              onChange={(e) => {
                setSort(e.target.value);
                setPage(1);
              }}
              aria-label="Sort products"
              className="w-full px-3.5 py-2.5 text-sm bg-[#09090D] border border-white/10 rounded-lg text-[#F4F4F8] focus:outline-none focus:border-[#7C3AED]"
            >
              <option value="popular">Sort: Popularity</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="newest">Newest Releases</option>
              <option value="name_asc">Alphabetical (A–Z)</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/[0.06]">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1.5 text-xs text-[#71717A] mr-2">
              <SlidersHorizontal className="w-3.5 h-3.5" /> Framework:
            </span>
            {FRAMEWORKS.map((fw) => (
              <button
                key={fw}
                type="button"
                onClick={() => {
                  setSelectedFramework(fw);
                  setPage(1);
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  selectedFramework === fw
                    ? 'bg-[#7C3AED] text-white'
                    : 'bg-[#181924] text-[#A1A1AA] hover:text-white'
                }`}
              >
                {fw === 'all' ? 'All Frameworks' : fw}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setOnlyFeatured(!onlyFeatured);
                setPage(1);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                onlyFeatured ? 'bg-[#7C3AED] text-white' : 'bg-[#181924] text-[#A1A1AA] hover:text-white'
              }`}
            >
              Featured
            </button>
            <button
              type="button"
              onClick={() => {
                setOnlyBestSeller(!onlyBestSeller);
                setPage(1);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                onlyBestSeller ? 'bg-[#7C3AED] text-white' : 'bg-[#181924] text-[#A1A1AA] hover:text-white'
              }`}
            >
              Best Sellers
            </button>
            <button
              type="button"
              onClick={() => {
                setOnlyNew(!onlyNew);
                setPage(1);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                onlyNew ? 'bg-[#7C3AED] text-white' : 'bg-[#181924] text-[#A1A1AA] hover:text-white'
              }`}
            >
              New
            </button>
            {(q || selectedCategory !== 'all' || selectedFramework !== 'all' || priceBucket !== 'all' || selectedTag || onlyFeatured || onlyBestSeller || onlyNew) ? (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs text-[#D4D4DF] hover:text-white bg-white/5 rounded-md cursor-pointer"
              >
                <X className="w-3.5 h-3.5" /> Reset
              </button>
            ) : null}
          </div>
        </div>
      </div>

      {/* Product Grid */}
      {loading ? (
        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-96 rounded-xl bg-[#12131B] border border-white/[0.06] animate-pulse" />
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="mt-12 py-16 text-center rounded-xl bg-[#12131B] border border-white/[0.08] space-y-3">
          <p className="font-display text-lg font-semibold text-[#F4F4F8]">No matching products found</p>
          <p className="text-sm text-[#A1A1AA]">Try broadening your search terms or clearing active framework/price filters.</p>
          <button
            type="button"
            onClick={clearFilters}
            className="mt-2 px-4 py-2 text-xs font-medium text-white bg-[#7C3AED] hover:bg-[#8B5CF6] rounded-lg cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 ? (
        <div className="mt-10 flex items-center justify-center gap-2 flex-wrap">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => {
              setPage((p) => Math.max(1, p - 1));
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="px-3.5 py-2 text-xs font-medium rounded-lg bg-[#14151E] border border-white/10 text-[#E4E4EE] disabled:opacity-40 hover:border-[#7C3AED] cursor-pointer"
          >
            Previous
          </button>
          {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pNum) => (
            <button
              key={pNum}
              type="button"
              onClick={() => {
                setPage(pNum);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`w-9 h-9 text-xs font-mono rounded-lg tabular-nums cursor-pointer ${
                pNum === page
                  ? 'bg-[#7C3AED] text-white font-semibold'
                  : 'bg-[#14151E] border border-white/10 text-[#A1A1AA] hover:text-white'
              }`}
            >
              {pNum}
            </button>
          ))}
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => {
              setPage((p) => Math.min(totalPages, p + 1));
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="px-3.5 py-2 text-xs font-medium rounded-lg bg-[#14151E] border border-white/10 text-[#E4E4EE] disabled:opacity-40 hover:border-[#7C3AED] cursor-pointer"
          >
            Next
          </button>
        </div>
      ) : null}

      {/* Recently Viewed Strip */}
      {recentlyViewed.length > 0 ? (
        <section className="mt-16 pt-12 border-t border-white/[0.08]">
          <div className="flex items-center justify-between mb-6">
            <h2 className="font-display text-xl font-semibold text-[#F4F4F8]">Recently Viewed</h2>
            <Link to="/marketplace" className="text-xs text-[#A78BFA] hover:underline">
              Browse Full Catalog
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {recentlyViewed.slice(0, 4).map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
