import type {
  AdminOverview,
  AdminSession,
  ApiErrorBody,
  CreateOrderInput,
  Order,
  OrderStatus,
  Paginated,
  Product,
  ProductQuery,
  StoreSettings,
} from '../shared/types';

export class ApiRequestError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(message: string, status = 0, code = 'REQUEST_FAILED', details?: unknown) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (path.startsWith('/api/admin')) headers.set('X-Requested-With', 'bjb-admin');
  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  let response: Response;
  try {
    response = await fetch(path, { ...options, headers, credentials: 'same-origin' });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new ApiRequestError('Could not reach the shop server. Check your connection and try again.');
  }

  if (response.status === 204) return undefined as T;

  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    // Some errors, such as a proxy failure, can return a non-JSON page.
  }

  if (!response.ok) {
    const errorBody = body as Partial<ApiErrorBody> | null;
    throw new ApiRequestError(
      errorBody?.error?.message ?? `The request failed (${response.status}). Please try again.`,
      response.status,
      errorBody?.error?.code ?? 'REQUEST_FAILED',
      errorBody?.error?.details,
    );
  }

  return body as T;
}

function buildQuery(params: Record<string, string | number | boolean | undefined | null>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : '';
}

function orderStatusPath(id: number): string {
  return `/api/admin/orders/${encodeURIComponent(String(id))}/status`;
}

export const api = {
  getProducts(query: ProductQuery = {}, signal?: AbortSignal): Promise<Paginated<Product>> {
    const search = buildQuery({
      category: query.category === 'ALL' ? undefined : query.category,
      newArrival: query.newArrival ? 'true' : undefined,
      search: query.search,
      size: query.size === 'ALL' ? undefined : query.size,
      sort: query.sort,
      page: query.page,
      pageSize: query.pageSize,
    });
    return request<Paginated<Product>>(`/api/products${search}`, { signal });
  },

  getProduct(slug: string): Promise<Product> {
    return request<Product>(`/api/products/${encodeURIComponent(slug)}`);
  },

  getSettings(): Promise<StoreSettings> {
    return request<StoreSettings>('/api/settings');
  },

  createOrder(input: CreateOrderInput): Promise<Order> {
    return request<Order>('/api/orders', { method: 'POST', body: JSON.stringify(input) });
  },

  admin: {
    getSession(): Promise<AdminSession> {
      return request<AdminSession>('/api/admin/session');
    },

    login(username: string, password: string): Promise<AdminSession> {
      return request<AdminSession>('/api/admin/login', {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      });
    },

    logout(): Promise<void> {
      return request<void>('/api/admin/logout', { method: 'POST' });
    },

    getOverview(): Promise<AdminOverview> {
      return request<AdminOverview>('/api/admin/overview');
    },

    getProducts(pageSize = 100): Promise<Paginated<Product>> {
      return request<Paginated<Product>>(`/api/admin/products?pageSize=${pageSize}`);
    },

    getOrders(pageSize = 100): Promise<Paginated<Order>> {
      return request<Paginated<Order>>(`/api/admin/orders?pageSize=${pageSize}`);
    },

    createProduct(formData: FormData): Promise<Product> {
      return request<Product>('/api/admin/products', { method: 'POST', body: formData });
    },

    updateProduct(id: number, formData: FormData): Promise<Product> {
      return request<Product>(`/api/admin/products/${encodeURIComponent(String(id))}`, {
        method: 'PATCH',
        body: formData,
      });
    },

    deleteProduct(id: number): Promise<void> {
      return request<void>(`/api/admin/products/${encodeURIComponent(String(id))}`, {
        method: 'DELETE',
      });
    },

    updateOrderStatus(id: number, status: Exclude<OrderStatus, 'PENDING'>): Promise<Order> {
      return request<Order>(orderStatusPath(id), {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
    },

    deleteOrder(id: number): Promise<void> {
      return request<void>(`/api/admin/orders/${encodeURIComponent(String(id))}`, {
        method: 'DELETE',
      });
    },

    getSettings(): Promise<StoreSettings> {
      return request<StoreSettings>('/api/admin/settings');
    },

    updateSettings(patch: Partial<StoreSettings>): Promise<StoreSettings> {
      return request<StoreSettings>('/api/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
    },

    uploadLandingImage(file: File): Promise<StoreSettings> {
      const formData = new FormData();
      formData.append('image', file, file.name);
      return request<StoreSettings>('/api/admin/landing-image', {
        method: 'POST',
        body: formData,
      });
    },
  },
};
