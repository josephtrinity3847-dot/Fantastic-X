import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, ShoppingBag } from 'lucide-react';
import type { Product } from '../types';
import { useStore } from '../context/StoreContext';

interface ProductCardProps {
  product: Product;
}

export function ProductCard({ product }: ProductCardProps) {
  const { addToCart, wishlistIds, toggleWishlist } = useStore();
  const [imgFailed, setImgFailed] = useState(false);
  const isWishlisted = wishlistIds.includes(product.id);

  return (
    <article className="group flex flex-col bg-[#12131B] border border-white/[0.08] rounded-xl overflow-hidden transition-transform duration-200 ease-out hover:-translate-y-0.5 hover:border-white/[0.16]">
      <div className="relative aspect-[4/3] w-full bg-[#0C0D14] overflow-hidden">
        <Link to={`/product/${product.slug}`} className="block w-full h-full">
          {!imgFailed ? (
            <img
              src={product.previewImage}
              alt={`${product.name} — ${product.categoryName} preview`}
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.02]"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#141522] to-[#09090D]">
              <span className="font-mono text-xs text-[#8B5CF6]">{product.sku}</span>
              <span className="mt-2 font-display text-base font-semibold text-[#F4F4F8]">{product.name}</span>
              <span className="mt-1 text-xs text-[#A1A1AA]">{product.categoryName}</span>
            </div>
          )}
        </Link>

        <button
          type="button"
          onClick={() => void toggleWishlist(product.id)}
          aria-label={isWishlisted ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
          className="absolute top-3 right-3 h-9 w-9 rounded-lg bg-[#09090D]/80 backdrop-blur-md border border-white/10 flex items-center justify-center text-[#D4D4DF] hover:text-white hover:border-[#7C3AED]/60 transition-colors cursor-pointer"
        >
          <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-[#8B5CF6] text-[#8B5CF6]' : ''}`} />
        </button>
      </div>

      <div className="flex flex-col flex-1 p-5">
        <div className="flex items-center gap-2 text-xs text-[#9CA3AF] truncate">
          <span className="font-mono text-[#A78BFA]">{product.sku}</span>
          <span aria-hidden="true">·</span>
          <span className="truncate">{product.categoryName}</span>
        </div>

        <Link
          to={`/product/${product.slug}`}
          className="mt-2 font-display text-base font-semibold text-[#F4F4F8] hover:text-[#A78BFA] transition-colors line-clamp-1"
        >
          {product.name}
        </Link>

        <p className="mt-1.5 text-sm text-[#A1A1AA] line-clamp-2 leading-relaxed flex-1">
          {product.shortDescription}
        </p>

        <div className="mt-3 text-xs text-[#71717A] truncate">
          {product.frameworks.join(' / ')}
          {product.isBestSeller ? ' · Best Seller' : product.isNewArrival ? ' · New Release' : ''}
        </div>

        <div className="mt-4 pt-4 border-t border-white/[0.07] flex items-center justify-between gap-3">
          <div className="flex items-baseline gap-2 tabular-nums">
            <span className="font-mono text-lg font-semibold text-[#F4F4F8]">${product.priceUsd}</span>
            {product.compareAtPrice && product.compareAtPrice > product.priceUsd ? (
              <span className="font-mono text-xs text-[#71717A] line-through">${product.compareAtPrice}</span>
            ) : null}
          </div>

          <button
            type="button"
            onClick={() => addToCart(product, true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#7C3AED] hover:bg-[#8B5CF6] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            Add to Cart
          </button>
        </div>
      </div>
    </article>
  );
}
