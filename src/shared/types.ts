export type ProductCategory = 'BRAND_NEW' | 'SECOND_HAND';
export type ProductSort = 'newest' | 'price-asc' | 'price-desc';
export type OrderStatus = 'PENDING' | 'APPROVED' | 'COMPLETED' | 'DECLINED';
export type DeliveryMethod = 'PICKUP' | 'LALAMOVE' | 'JNT';

export interface Product {
  id: number;
  name: string;
  slug: string;
  description: string;
  priceCentavos: number;
  category: ProductCategory;
  sizeStock: Record<string, number>;
  totalStock: number;
  images: string[];
  isNew: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Order {
  id: number;
  reference: string;
  productId: number | null;
  productName: string;
  productImage: string;
  size: string;
  quantity: number;
  unitPriceCentavos: number;
  totalCentavos: number;
  customerName: string;
  contact: string;
  deliveryMethod: DeliveryMethod;
  address: string;
  notes: string;
  status: OrderStatus;
  createdAt: string;
  updatedAt: string;
}

export interface StoreSettings {
  tagline: string;
  heroTagline: string;
  heroImage: string;
  announcement: string;
  location: string;
  shipping: string;
  about: string;
  facebookUrl: string;
  instagramUrl: string;
  tiktokUrl: string;
  threadsUrl: string;
}

export interface Pagination {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

export interface Paginated<T> {
  data: T[];
  pagination: Pagination;
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export interface AdminSession {
  authenticated: boolean;
  username: string | null;
}

export interface ProductQuery {
  category?: ProductCategory | 'ALL';
  newArrival?: boolean;
  search?: string;
  size?: string;
  sort?: ProductSort;
  page?: number;
  pageSize?: number;
}

export interface AdminOverview {
  activeProducts: number;
  newArrivals: number;
  pendingRequests: number;
  lowStock: number;
  soldOut: number;
}

export interface CreateOrderInput {
  productId: number;
  size: string;
  customerName: string;
  contact: string;
  deliveryMethod: DeliveryMethod;
  address: string;
  notes?: string;
}

export const PRODUCT_CATEGORIES: ProductCategory[] = ['BRAND_NEW', 'SECOND_HAND'];

export const SIZE_OPTIONS = ['XS', 'S', 'M', 'L', 'XL', '2XL', 'Free Size'];

export const CATEGORY_LABELS: Record<ProductCategory, string> = {
  BRAND_NEW: 'Brand new',
  SECOND_HAND: 'Pre-loved',
};

export const DELIVERY_LABELS: Record<DeliveryMethod, string> = {
  PICKUP: 'Pick up in Pasay',
  LALAMOVE: 'Lalamove',
  JNT: 'J&T',
};

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  PENDING: 'Pending approval',
  APPROVED: 'Approved',
  COMPLETED: 'Completed',
  DECLINED: 'Declined',
};
