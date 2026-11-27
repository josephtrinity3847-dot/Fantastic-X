import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { CartItem, Category, Product, PublicSettings, UserProfile } from '../types';

interface ToastMessage {
  id: string;
  text: string;
  tone: 'info' | 'success' | 'error';
}

interface StoreContextValue {
  user: UserProfile | null;
  authReady: boolean;
  authToken: string | null;
  adminToken: string | null;
  categories: Category[];
  settings: PublicSettings;
  cart: CartItem[];
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  wishlistIds: string[];
  recentlyViewed: Product[];
  toasts: ToastMessage[];
  notify: (text: string, tone?: 'info' | 'success' | 'error') => void;
  addToCart: (product: Product, openDrawer?: boolean) => void;
  addMultipleToCart: (products: Product[]) => void;
  removeFromCart: (productId: string) => void;
  updateCartQty: (productId: string, qty: number) => void;
  clearCart: () => void;
  toggleWishlist: (productId: string) => Promise<void>;
  recordView: (product: Product) => void;
  setSession: (token: string | null, profile: UserProfile | null) => void;
  setAdminSessionToken: (token: string | null) => void;
  logout: () => Promise<void>;
  refreshWishlist: () => Promise<void>;
  refreshPublicSettings: () => Promise<void>;
  refreshCategories: () => Promise<void>;
}

const DEFAULT_SETTINGS: PublicSettings = {
  discordInviteUrl: 'https://discord.gg/fantasticx',
  discordSupportUrl: 'https://discord.gg/fantasticx',
  tebexStoreUrl: 'https://fantasticx.tebex.io',
  tebexConfigured: false,
  siteAnnouncement: '230+ FiveM resources & custom studio services',
};

const StoreContext = createContext<StoreContextValue | null>(null);

function loadStoredJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [settings, setSettings] = useState<PublicSettings>(DEFAULT_SETTINGS);
  const [cart, setCart] = useState<CartItem[]>(() => loadStoredJson<CartItem[]>('fx_cart_v1', []));
  const [cartOpen, setCartOpen] = useState(false);
  const [wishlistIds, setWishlistIds] = useState<string[]>(() => loadStoredJson<string[]>('fx_wishlist_guest_v1', []));
  const [recentlyViewed, setRecentlyViewed] = useState<Product[]>(() => loadStoredJson<Product[]>('fx_recent_v1', []));
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((text: string, tone: 'info' | 'success' | 'error' = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, text, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('fx_cart_v1', JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem('fx_recent_v1', JSON.stringify(recentlyViewed.slice(0, 8)));
    } catch {
      // Ignore
    }
  }, [recentlyViewed]);

  const refreshCategories = useCallback(async () => {
    try {
      const res = await fetch('/api/catalog/categories');
      if (res.ok) {
        const data = (await res.json()) as { categories: Category[] };
        setCategories(data.categories);
      }
    } catch {
      // Ignore transient network errors
    }
  }, []);

  const refreshPublicSettings = useCallback(async () => {
    try {
      const res = await fetch('/api/settings/public');
      if (res.ok) {
        const data = (await res.json()) as PublicSettings;
        setSettings(data);
      }
    } catch {
      // Ignore
    }
  }, []);

  const refreshWishlist = useCallback(async (tokenOverride?: string | null) => {
    const activeToken = tokenOverride !== undefined ? tokenOverride : authToken;
    try {
      const headers: Record<string, string> = {};
      if (activeToken) headers.Authorization = `Bearer ${activeToken}`;
      const res = await fetch('/api/customer/wishlist', { headers, credentials: 'include' });
      if (res.ok) {
        const data = (await res.json()) as { products: Product[] };
        setWishlistIds(data.products.map((p) => p.id));
      }
    } catch {
      // Ignore
    }
  }, [authToken]);

  useEffect(() => {
    void refreshCategories();
    void refreshPublicSettings();

    (async () => {
      try {
        const res = await fetch('/api/auth/me', { credentials: 'include' });
        if (res.ok) {
          const data = (await res.json()) as { user: UserProfile };
          setUser(data.user);
          await refreshWishlist(null);
        }
      } catch {
        // Guest session
      } finally {
        setAuthReady(true);
      }
    })();
  }, [refreshCategories, refreshPublicSettings, refreshWishlist]);

  const setSession = useCallback((token: string | null, profile: UserProfile | null) => {
    setAuthToken(token);
    setUser(profile);
    if (profile) {
      void refreshWishlist(token);
    } else {
      setWishlistIds(loadStoredJson<string[]>('fx_wishlist_guest_v1', []));
    }
  }, [refreshWishlist]);

  const setAdminSessionToken = useCallback((token: string | null) => {
    setAdminToken(token);
  }, []);

  const logout = useCallback(async () => {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
    setAuthToken(null);
    setAdminToken(null);
    setUser(null);
    setWishlistIds(loadStoredJson<string[]>('fx_wishlist_guest_v1', []));
    notify('Signed out cleanly.', 'info');
  }, [notify]);

  const addToCart = useCallback(
    (product: Product, openDrawer = true) => {
      setCart((prev) => {
        const existing = prev.find((item) => item.productId === product.id);
        if (existing) {
          return prev.map((item) =>
            item.productId === product.id ? { ...item, quantity: Math.min(10, item.quantity + 1) } : item
          );
        }
        return [
          ...prev,
          {
            productId: product.id,
            sku: product.sku,
            slug: product.slug,
            name: product.name,
            categoryName: product.categoryName,
            priceUsd: product.priceUsd,
            previewImage: product.previewImage,
            isService: product.isService,
            quantity: 1,
          },
        ];
      });
      notify(`${product.name} added to cart`, 'success');
      if (openDrawer) setCartOpen(true);
    },
    [notify]
  );

  const addMultipleToCart = useCallback(
    (products: Product[]) => {
      setCart((prev) => {
        const next = [...prev];
        for (const product of products) {
          const idx = next.findIndex((i) => i.productId === product.id);
          if (idx >= 0) {
            next[idx] = { ...next[idx], quantity: Math.min(10, next[idx].quantity + 1) };
          } else {
            next.push({
              productId: product.id,
              sku: product.sku,
              slug: product.slug,
              name: product.name,
              categoryName: product.categoryName,
              priceUsd: product.priceUsd,
              previewImage: product.previewImage,
              isService: product.isService,
              quantity: 1,
            });
          }
        }
        return next;
      });
      notify(`Added ${products.length} bundle items to cart`, 'success');
      setCartOpen(true);
    },
    [notify]
  );

  const removeFromCart = useCallback((productId: string) => {
    setCart((prev) => prev.filter((item) => item.productId !== productId));
  }, []);

  const updateCartQty = useCallback((productId: string, qty: number) => {
    if (qty <= 0) {
      setCart((prev) => prev.filter((item) => item.productId !== productId));
      return;
    }
    setCart((prev) =>
      prev.map((item) => (item.productId === productId ? { ...item, quantity: Math.min(10, qty) } : item))
    );
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  const toggleWishlist = useCallback(
    async (productId: string) => {
      const isSaved = wishlistIds.includes(productId);
      if (user) {
        const headers: Record<string, string> = {};
        if (authToken) headers.Authorization = `Bearer ${authToken}`;
        const res = await fetch(`/api/customer/wishlist/${encodeURIComponent(productId)}`, {
          method: isSaved ? 'DELETE' : 'POST',
          headers,
          credentials: 'include',
        });
        if (res.ok) {
          setWishlistIds((prev) => (isSaved ? prev.filter((id) => id !== productId) : [...prev, productId]));
          notify(isSaved ? 'Removed from wishlist' : 'Saved to wishlist', 'info');
        }
      } else {
        const next = isSaved ? wishlistIds.filter((id) => id !== productId) : [...wishlistIds, productId];
        setWishlistIds(next);
        try {
          localStorage.setItem('fx_wishlist_guest_v1', JSON.stringify(next));
        } catch {
          // Ignore
        }
        notify(isSaved ? 'Removed from wishlist' : 'Saved to wishlist', 'info');
      }
    },
    [authToken, notify, user, wishlistIds]
  );

  const recordView = useCallback((product: Product) => {
    setRecentlyViewed((prev) => [product, ...prev.filter((p) => p.id !== product.id)].slice(0, 8));
  }, []);

  return (
    <StoreContext.Provider
      value={{
        user,
        authReady,
        authToken,
        adminToken,
        categories,
        settings,
        cart,
        cartOpen,
        setCartOpen,
        wishlistIds,
        recentlyViewed,
        toasts,
        notify,
        addToCart,
        addMultipleToCart,
        removeFromCart,
        updateCartQty,
        clearCart,
        toggleWishlist,
        recordView,
        setSession,
        setAdminSessionToken,
        logout,
        refreshWishlist,
        refreshPublicSettings,
        refreshCategories,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
