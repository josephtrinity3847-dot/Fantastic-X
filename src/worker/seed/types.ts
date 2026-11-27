import type { DeliveryType, Framework, ProductSpec } from '../../types.ts';

export interface SeedItem {
  name: string;
  price: number;
  compareAt: number | null;
  angle: string;
  detail: string;
  frameworks: Framework[];
  tags: string[];
  specs: ProductSpec[];
  features: string[];
  deps: string[];
  featured?: boolean;
  bestSeller?: boolean;
  newArrival?: boolean;
  trending?: boolean;
}

export interface CategoryDef {
  id: string;
  code: string;
  slug: string;
  name: string;
  description: string;
  heroImage: string;
  sortOrder: number;
  deliveryType: DeliveryType;
  escrowStatus: string;
  isService: boolean;
  items: SeedItem[];
}
