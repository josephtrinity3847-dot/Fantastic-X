import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { SeoHead } from '../components/SeoHead';
import { useStore } from '../context/StoreContext';

export function CategoriesPage() {
  const { categories } = useStore();

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
      <SeoHead
        title="Product Categories — 10 FiveM Disciplines | FANTASTIC X"
        description="Browse all 10 FANTASTIC X product categories containing 230 unique FiveM vehicles, MLOs, scripts, EUP clothing, HUDs, jobs, props, maps, and dev services."
      />

      <div className="max-w-2xl">
        <p className="font-mono text-xs text-[#A78BFA]">STRUCTURED DIRECTORY</p>
        <h1 className="mt-2 font-display text-3xl sm:text-4xl font-bold text-[#F4F4F8]">
          10 Product Categories · 230 Assets
        </h1>
        <p className="mt-3 text-sm sm:text-base text-[#A1A1AA] leading-relaxed">
          Every category houses 23 distinct products engineered for modern FiveM communities across QBCore, ESX, Qbox, and Standalone servers.
        </p>
      </div>

      <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-6">
        {categories.map((cat) => (
          <Link
            key={cat.id}
            to={`/marketplace/category/${cat.slug}`}
            className="group flex flex-col sm:flex-row bg-[#12131B] border border-white/[0.08] hover:border-[#7C3AED]/60 rounded-xl overflow-hidden transition-all duration-200 hover:-translate-y-0.5"
          >
            <div className="sm:w-56 aspect-[4/3] sm:aspect-auto bg-[#09090D] shrink-0 overflow-hidden">
              <img
                src={cat.heroImage}
                alt={cat.name}
                loading="lazy"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              />
            </div>
            <div className="p-6 flex flex-col justify-between flex-1">
              <div>
                <div className="flex items-center justify-between text-xs font-mono text-[#A78BFA]">
                  <span>CATEGORY {cat.code}</span>
                  <span className="tabular-nums">{cat.productCount || 23} Products</span>
                </div>
                <h2 className="mt-2 font-display text-xl font-semibold text-[#F4F4F8] group-hover:text-[#A78BFA] transition-colors">
                  {cat.name}
                </h2>
                <p className="mt-2 text-sm text-[#A1A1AA] leading-relaxed">{cat.description}</p>
              </div>

              <div className="mt-5 pt-4 border-t border-white/[0.06] flex items-center justify-between text-xs font-medium text-[#E4E4EE]">
                <span>Explore {cat.name}</span>
                <ArrowRight className="w-4 h-4 text-[#8B5CF6] transition-transform group-hover:translate-x-1" />
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
