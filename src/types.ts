export type Framework = 'QBCore' | 'ESX' | 'Qbox' | 'Standalone';

export type DeliveryType = 'Instant Digital Archive' | 'Tebex Escrow Asset' | 'Custom Fulfillment';

export interface ProductSpec {
  label: string;
  value: string;
}

export interface Product {
  id: string;
  sku: string;
  slug: string;
  name: string;
  categoryId: string;
  categorySlug: string;
  categoryName: string;
  shortDescription: string;
  fullDescription: string;
  priceUsd: number;
  compareAtPrice: number | null;
  frameworks: Framework[];
  tags: string[];
  specs: ProductSpec[];
  features: string[];
  dependencies: string[];
  version: string;
  deliveryType: DeliveryType;
  escrowStatus: string;
  gameBuild: string;
  installInstructions: string;
  documentation: string;
  previewImage: string;
  galleryImages: string[];
  isFeatured: boolean;
  isBestSeller: boolean;
  isNewArrival: boolean;
  isTrending: boolean;
  isService: boolean;
  popularityScore: number;
  createdAt: string;
  updatedAt: string;
}

export interface Category {
  id: string;
  code: string;
  slug: string;
  name: string;
  description: string;
  heroImage: string;
  sortOrder: number;
  productCount?: number;
}

export interface Bundle {
  id: string;
  slug: string;
  name: string;
  description: string;
  priceUsd: number;
  compareAtPrice: number | null;
  productIds: string[];
  products?: Product[];
  imageUrl: string;
  tagline: string;
  isFeatured: boolean;
}

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  role: 'customer' | 'admin';
  discordHandle: string;
  fivemCfxId: string;
  createdAt: string;
}

export interface CartItem {
  productId: string;
  sku: string;
  slug: string;
  name: string;
  categoryName: string;
  priceUsd: number;
  previewImage: string;
  isService: boolean;
  quantity: number;
}

export interface OrderRecord {
  id: string;
  orderNumber: string;
  userId: string | null;
  customerEmail: string;
  customerName: string;
  items: CartItem[];
  subtotalUsd: number;
  discountUsd: number;
  totalUsd: number;
  discountCode: string | null;
  paymentProvider: string;
  paymentStatus: 'pending' | 'awaiting_webhook' | 'paid' | 'failed' | 'refunded';
  tebexBasketIdent: string | null;
  tebexTransactionId: string | null;
  fulfillmentStatus: 'pending' | 'delivered' | 'manual_review';
  createdAt: string;
  paidAt: string | null;
}

export interface DownloadEntitlement {
  id: string;
  orderId: string;
  orderNumber: string;
  productId: string;
  productName: string;
  productSlug: string;
  sku: string;
  version: string;
  previewImage: string;
  licenseKey: string;
  downloadCount: number;
  maxDownloads: number;
  unlockedAt: string;
}

export interface SupportTicket {
  id: string;
  userId: string;
  customerEmail?: string;
  customerName?: string;
  subject: string;
  category: string;
  orderNumber: string;
  message: string;
  status: 'open' | 'in_progress' | 'resolved';
  adminReply: string;
  createdAt: string;
  updatedAt: string;
}

export interface ServiceRequestRecord {
  id: string;
  userId: string | null;
  productId: string | null;
  productName?: string;
  customerName: string;
  customerEmail: string;
  discordHandle: string;
  serverFramework: string;
  projectSummary: string;
  requirements: string;
  budgetRange: string;
  status: 'submitted' | 'reviewing' | 'quoted' | 'completed';
  createdAt: string;
}

export interface DiscountCode {
  id: string;
  code: string;
  percentOff: number;
  active: boolean;
  minOrderUsd: number;
  maxUses: number;
  usesCount: number;
}

export interface PublicSettings {
  discordInviteUrl: string;
  discordSupportUrl: string;
  tebexStoreUrl: string;
  tebexConfigured: boolean;
  siteAnnouncement: string;
}
