import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import cookieParser from 'cookie-parser';
import multer from 'multer';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { db, defaultSettings } from './db.js';
import {
  checkLoginRateLimit,
  clearLoginAttempts,
  createSessionToken,
  getCookieName,
  getSessionTtlMs,
  verifyAdminCredentials,
  verifySessionToken,
} from './auth.js';
import type {
  AdminOverview,
  AdminSession,
  DeliveryMethod,
  Order,
  OrderStatus,
  Paginated,
  Product,
  ProductCategory,
  ProductSort,
  StoreSettings,
} from '../src/shared/types.js';

const PORT = Number(process.env.PORT) || 5173;
const IS_PROD = process.env.NODE_ENV === 'production';
const CLIENT_DIR =
  process.env.NODE_ENV === 'production'
    ? path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'client')
    : path.join(process.cwd(), 'dist', 'client');
const UPLOADS_DIR = path.join(process.cwd(), 'uploads');

class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function parseOrThrow<T>(schema: z.ZodTypeAny, data: unknown): T {
  const result = schema.safeParse(data);
  if (!result.success) {
    const issues = result.error.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message,
    }));
    throw new ApiError(422, 'VALIDATION_ERROR', issues[0]?.message ?? 'Please check the form.', {
      issues,
    });
  }
  return result.data as T;
}

type ProductRow = {
  id: number;
  name: string;
  slug: string;
  description: string;
  price_centavos: number;
  category: ProductCategory;
  size_stock: string;
  is_new: number;
  is_active: number;
  created_at: string;
  updated_at: string;
};

type OrderRow = {
  id: number;
  reference: string;
  product_id: number | null;
  product_name: string;
  product_image: string;
  size: string;
  quantity: number;
  unit_price_centavos: number;
  total_centavos: number;
  customer_name: string;
  contact: string;
  delivery_method: DeliveryMethod;
  address: string;
  notes: string;
  status: OrderStatus;
  created_at: string;
  updated_at: string;
};

function parseSizeStock(raw: string): Record<string, number> {
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const result: Record<string, number> = {};
    for (const [size, stock] of Object.entries(parsed)) {
      if (typeof stock === 'number' && Number.isFinite(stock)) result[size] = stock;
    }
    return result;
  } catch {
    return {};
  }
}

function getImagesForProducts(productIds: number[]): Map<number, string[]> {
  const map = new Map<number, string[]>();
  if (productIds.length === 0) return map;
  const placeholders = productIds.map(() => '?').join(', ');
  const rows = db
    .prepare(
      `SELECT product_id, url FROM product_images WHERE product_id IN (${placeholders}) ORDER BY position ASC, id ASC`,
    )
    .all(...productIds) as unknown as Array<{ product_id: number; url: string }>;
  for (const row of rows) {
    const list = map.get(row.product_id) ?? [];
    list.push(row.url);
    map.set(row.product_id, list);
  }
  return map;
}

function mapProduct(row: ProductRow, images: Map<number, string[]>): Product {
  const sizeStock = parseSizeStock(row.size_stock);
  return {
    id: Number(row.id),
    name: row.name,
    slug: row.slug,
    description: row.description,
    priceCentavos: Number(row.price_centavos),
    category: row.category,
    sizeStock,
    totalStock: Object.values(sizeStock).reduce((sum, stock) => sum + stock, 0),
    images: images.get(Number(row.id)) ?? [],
    isNew: Boolean(row.is_new),
    isActive: Boolean(row.is_active),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function clampInt(value: unknown, fallback: number, min: number, max: number): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, Math.trunc(parsed)));
}

type ListProductOptions = {
  includeInactive: boolean;
  category?: ProductCategory;
  newArrival?: boolean;
  search?: string;
  size?: string;
  sort?: ProductSort;
  page: number;
  pageSize: number;
};

function listProducts(options: ListProductOptions): Paginated<Product> {
  const where: string[] = [];
  const params: Array<string | number> = [];

  if (!options.includeInactive) where.push('is_active = 1');
  if (options.category) {
    where.push('category = ?');
    params.push(options.category);
  }
  if (options.newArrival) where.push('is_new = 1');
  if (options.size) {
    where.push(
      'EXISTS (SELECT 1 FROM json_each(products.size_stock) WHERE json_each.key = ? AND json_each.value > 0)',
    );
    params.push(options.size);
  }
  if (options.search) {
    where.push('(instr(lower(name), lower(?)) > 0 OR instr(lower(description), lower(?)) > 0)');
    params.push(options.search, options.search);
  }

  const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
  const orderSql =
    options.sort === 'price-asc'
      ? 'price_centavos ASC, id DESC'
      : options.sort === 'price-desc'
        ? 'price_centavos DESC, id DESC'
        : 'created_at DESC, id DESC';

  const totalRow = db
    .prepare(`SELECT COUNT(*) AS count FROM products ${whereSql}`)
    .get(...params) as { count: number };
  const totalItems = Number(totalRow.count);
  const totalPages = Math.max(1, Math.ceil(totalItems / options.pageSize));
  const page = Math.min(options.page, totalPages);
  const offset = (page - 1) * options.pageSize;

  const rows = db
    .prepare(
      `SELECT id, name, slug, description, price_centavos, category, size_stock, is_new, is_active, created_at, updated_at
       FROM products ${whereSql}
       ORDER BY ${orderSql}
       LIMIT ? OFFSET ?`,
    )
    .all(...params, options.pageSize, offset) as unknown as ProductRow[];

  const images = getImagesForProducts(rows.map((row) => Number(row.id)));
  return {
    data: rows.map((row) => mapProduct(row, images)),
    pagination: { page, pageSize: options.pageSize, totalItems, totalPages },
  };
}

function getProductById(id: number): Product | null {
  const row = db
    .prepare(
      `SELECT id, name, slug, description, price_centavos, category, size_stock, is_new, is_active, created_at, updated_at
       FROM products WHERE id = ?`,
    )
    .get(id) as unknown as ProductRow | undefined;
  if (!row) return null;
  return mapProduct(row, getImagesForProducts([Number(row.id)]));
}

function mapOrder(row: OrderRow): Order {
  return {
    id: Number(row.id),
    reference: row.reference,
    productId: row.product_id === null ? null : Number(row.product_id),
    productName: row.product_name,
    productImage: row.product_image,
    size: row.size,
    quantity: Number(row.quantity),
    unitPriceCentavos: Number(row.unit_price_centavos),
    totalCentavos: Number(row.total_centavos),
    customerName: row.customer_name,
    contact: row.contact,
    deliveryMethod: row.delivery_method,
    address: row.address,
    notes: row.notes,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

const ORDER_COLUMNS = `id, reference, product_id, product_name, product_image, size, quantity,
  unit_price_centavos, total_centavos, customer_name, contact, delivery_method, address, notes,
  status, created_at, updated_at`;

function getOrderById(id: number): Order | null {
  const row = db
    .prepare(`SELECT ${ORDER_COLUMNS} FROM orders WHERE id = ?`)
    .get(id) as unknown as OrderRow | undefined;
  return row ? mapOrder(row) : null;
}

function listOrders(options: {
  status?: OrderStatus;
  page: number;
  pageSize: number;
}): Paginated<Order> {
  const whereSql = options.status ? 'WHERE status = ?' : '';
  const params: string[] = options.status ? [options.status] : [];
  const totalRow = db
    .prepare(`SELECT COUNT(*) AS count FROM orders ${whereSql}`)
    .get(...params) as { count: number };
  const totalItems = Number(totalRow.count);
  const totalPages = Math.max(1, Math.ceil(totalItems / options.pageSize));
  const page = Math.min(options.page, totalPages);
  const offset = (page - 1) * options.pageSize;
  const rows = db
    .prepare(
      `SELECT ${ORDER_COLUMNS} FROM orders ${whereSql} ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?`,
    )
    .all(...params, options.pageSize, offset) as unknown as OrderRow[];
  return {
    data: rows.map(mapOrder),
    pagination: { page, pageSize: options.pageSize, totalItems, totalPages },
  };
}

function getSettings(): StoreSettings {
  const rows = db.prepare('SELECT key, value FROM settings').all() as unknown as Array<{
    key: string;
    value: string;
  }>;
  const values: Record<string, string> = { ...defaultSettings };
  for (const row of rows) values[row.key] = row.value;
  return {
    tagline: values.tagline ?? '',
    heroTagline: values.heroTagline ?? defaultSettings.heroTagline ?? '',
    heroImage: values.heroImage ?? defaultSettings.heroImage ?? '',
    announcement: values.announcement ?? '',
    location: values.location ?? '',
    shipping: values.shipping ?? '',
    about: values.about ?? '',
    facebookUrl: values.facebookUrl ?? '',
    instagramUrl: values.instagramUrl ?? '',
    tiktokUrl: values.tiktokUrl ?? '',
    threadsUrl: values.threadsUrl ?? '',
  };
}

function withTransaction<T>(fn: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // Ignore rollback errors; the original error is more useful.
    }
    throw error;
  }
}

function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 70);
}

function makeUniqueSlug(name: string): string {
  const base = slugify(name) || 'denim-shorts';
  const exists = db.prepare('SELECT 1 AS found FROM products WHERE slug = ?');
  let candidate = base;
  let counter = 2;
  while (exists.get(candidate)) {
    candidate = `${base}-${counter}`;
    counter += 1;
  }
  return candidate;
}

function makeOrderReference(): string {
  const exists = db.prepare('SELECT 1 AS found FROM orders WHERE reference = ?');
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const reference = `BJB-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    if (!exists.get(reference)) return reference;
  }
  return `BJB-${Date.now().toString(36).toUpperCase()}`;
}

// ---------- Uploads ----------

const ALLOWED_IMAGE_TYPES: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 6 * 1024 * 1024, files: 4 },
  fileFilter: (_req, file, callback) => {
    if (ALLOWED_IMAGE_TYPES[file.mimetype]) {
      callback(null, true);
    } else {
      callback(new ApiError(422, 'INVALID_IMAGE', 'Use a JPG, PNG, or WebP image.'));
    }
  },
});

function asFiles(files: Express.Multer.File[] | { [fieldname: string]: Express.Multer.File[] } | undefined): Express.Multer.File[] {
  return Array.isArray(files) ? files : [];
}

function saveUploadedImages(files: Express.Multer.File[]): string[] {
  if (files.length === 0) return [];
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  const saved: string[] = [];
  for (const file of files) {
    const extension = ALLOWED_IMAGE_TYPES[file.mimetype];
    if (!extension) throw new ApiError(422, 'INVALID_IMAGE', 'Use a JPG, PNG, or WebP image.');
    const filename = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${extension}`;
    fs.writeFileSync(path.join(UPLOADS_DIR, filename), file.buffer);
    saved.push(`/uploads/${filename}`);
  }
  return saved;
}

function removeUploadedUrls(urls: string[]): void {
  for (const url of urls) {
    if (!url.startsWith('/uploads/')) continue;
    const filePath = path.join(UPLOADS_DIR, path.basename(url));
    try {
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    } catch {
      // Leftover uploads are harmless; do not mask the main result.
    }
  }
}

// ---------- Validation schemas ----------

const productFieldsSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(80, 'Name must be 80 characters or less.'),
  description: z
    .string()
    .trim()
    .min(10, 'Description must be at least 10 characters.')
    .max(1500, 'Description must be 1,500 characters or less.'),
  price: z.coerce
    .number('Enter a valid price.')
    .finite('Enter a valid price.')
    .min(1, 'Price must be at least ₱1.')
    .max(100000, 'Price must be ₱100,000 or less.'),
  category: z.enum(['BRAND_NEW', 'SECOND_HAND'], 'Choose Brand new or Pre-loved.'),
  sizeStock: z.string().trim().min(2, 'Add at least one size and its stock.'),
  isNew: z.enum(['true', 'false']).optional(),
  isActive: z.enum(['true', 'false']).optional(),
  existingImages: z.string().optional(),
});

const sizeStockSchema = z
  .record(
    z
      .string()
      .trim()
      .min(1, 'Size name is required.')
      .max(12, 'Size names must be 12 characters or less.')
      .regex(/^[A-Za-z0-9 ]+$/, 'Size names can only use letters and numbers.'),
    z
      .number('Stock must be a number.')
      .int('Stock must be a whole number.')
      .min(0, 'Stock cannot be negative.')
      .max(999, 'Stock must be 999 or less.'),
  )
  .refine((value) => Object.keys(value).length > 0, 'Add at least one size.')
  .refine((value) => Object.keys(value).length <= 12, 'Use 12 sizes or fewer.');

function parseProductFields(body: unknown, isCreate: boolean) {
  const fields = parseOrThrow<z.infer<typeof productFieldsSchema>>(productFieldsSchema, body);

  const priceCentavos = Math.round(fields.price * 100);
  if (Math.abs(fields.price * 100 - priceCentavos) > 0.0001) {
    throw new ApiError(422, 'VALIDATION_ERROR', 'Price can have up to 2 decimal places.');
  }

  let rawStock: unknown;
  try {
    rawStock = JSON.parse(fields.sizeStock);
  } catch {
    throw new ApiError(422, 'VALIDATION_ERROR', 'Size and stock data is not valid.');
  }
  if (!rawStock || typeof rawStock !== 'object' || Array.isArray(rawStock)) {
    throw new ApiError(422, 'VALIDATION_ERROR', 'Size and stock data is not valid.');
  }
  const normalizedStock: Record<string, number> = {};
  for (const [size, stock] of Object.entries(rawStock as Record<string, unknown>)) {
    normalizedStock[size.trim()] = stock as number;
  }
  const sizeStock = parseOrThrow<Record<string, number>>(sizeStockSchema, normalizedStock);
  const totalStock = Object.values(sizeStock).reduce((sum, stock) => sum + stock, 0);
  if (isCreate && totalStock <= 0) {
    throw new ApiError(422, 'VALIDATION_ERROR', 'Add stock for at least one size.');
  }

  return {
    name: fields.name,
    description: fields.description,
    priceCentavos,
    category: fields.category,
    sizeStock,
    isNew: fields.isNew === undefined ? undefined : fields.isNew === 'true',
    isActive: fields.isActive === undefined ? undefined : fields.isActive === 'true',
    existingImages: fields.existingImages,
  };
}

function parseExistingImages(raw: string | undefined, current: string[]): string[] {
  if (raw === undefined) return current;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new ApiError(422, 'VALIDATION_ERROR', 'Existing images data is not valid.');
  }
  if (!Array.isArray(parsed) || parsed.some((item) => typeof item !== 'string')) {
    throw new ApiError(422, 'VALIDATION_ERROR', 'Existing images data is not valid.');
  }
  const allowed = new Set(current);
  return current.filter((url) => (parsed as string[]).includes(url) && allowed.has(url));
}

const createOrderSchema = z
  .object({
    productId: z.coerce.number().int().positive('Choose a product.'),
    size: z.string().trim().min(1, 'Choose a size.').max(12, 'Choose a valid size.'),
    customerName: z
      .string()
      .trim()
      .min(2, 'Please enter your name.')
      .max(80, 'Name must be 80 characters or less.'),
    contact: z
      .string()
      .trim()
      .min(5, 'Enter your mobile number or social media handle.')
      .max(120, 'Contact must be 120 characters or less.'),
    deliveryMethod: z.enum(['PICKUP', 'LALAMOVE', 'JNT'], 'Choose a delivery method.'),
    address: z.string().trim().max(500, 'Address must be 500 characters or less.').optional().default(''),
    notes: z.string().trim().max(500, 'Notes must be 500 characters or less.').optional().default(''),
  })
  .superRefine((value, ctx) => {
    if (value.deliveryMethod !== 'PICKUP' && value.address.length < 8) {
      ctx.addIssue({
        code: 'custom',
        path: ['address'],
        message: 'Add a complete delivery address for Lalamove or J&T.',
      });
    }
  });

const SOCIAL_FIELDS = ['facebookUrl', 'instagramUrl', 'tiktokUrl', 'threadsUrl'] as const;
type SocialField = (typeof SOCIAL_FIELDS)[number];

const SOCIAL_LABELS: Record<SocialField, string> = {
  facebookUrl: 'Facebook',
  instagramUrl: 'Instagram',
  tiktokUrl: 'TikTok',
  threadsUrl: 'Threads',
};

const settingsPatchSchema = z.object({
  tagline: z.string().trim().max(160, 'Tagline must be 160 characters or less.').optional(),
  heroTagline: z.string().trim().max(120, 'Landing headline must be 120 characters or less.').optional(),
  announcement: z.string().trim().max(200, 'Announcement must be 200 characters or less.').optional(),
  location: z.string().trim().max(120, 'Location must be 120 characters or less.').optional(),
  shipping: z.string().trim().max(160, 'Shipping note must be 160 characters or less.').optional(),
  about: z.string().trim().max(600, 'About text must be 600 characters or less.').optional(),
  facebookUrl: z.string().trim().max(500).optional(),
  instagramUrl: z.string().trim().max(500).optional(),
  tiktokUrl: z.string().trim().max(500).optional(),
  threadsUrl: z.string().trim().max(500).optional(),
});

function normalizeSocialUrl(raw: string, field: SocialField): string {
  const value = raw.trim();
  if (!value) return '';
  const candidate = /^https?:\/\//i.test(value) ? value : `https://${value}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') throw new Error('protocol');
    return parsed.toString();
  } catch {
    throw new ApiError(422, 'VALIDATION_ERROR', `${SOCIAL_LABELS[field]} link is not a valid web address.`, {
      field,
    });
  }
}

// ---------- App ----------

const app = express();
app.disable('x-powered-by');
app.use(cookieParser());
app.use(express.json({ limit: '1mb' }));

function requireAdmin(req: Request, _res: Response, next: NextFunction): void {
  const token = (req.cookies as Record<string, string | undefined> | undefined)?.[getCookieName()];
  const username = verifySessionToken(token);
  if (!username) {
    next(new ApiError(401, 'UNAUTHORIZED', 'Please sign in as admin.'));
    return;
  }
  if (req.method !== 'GET' && req.method !== 'HEAD' && req.headers['x-requested-with'] !== 'bjb-admin') {
    next(new ApiError(403, 'FORBIDDEN', 'This request is not allowed.'));
    return;
  }
  next();
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'blue-jeans-baby' });
});

// Public storefront
app.get('/api/products', (req, res) => {
  const category = typeof req.query.category === 'string' ? req.query.category : undefined;
  const sort = typeof req.query.sort === 'string' ? req.query.sort : 'newest';
  const validCategory = category === 'BRAND_NEW' || category === 'SECOND_HAND' ? category : undefined;
  const validSort: ProductSort =
    sort === 'price-asc' || sort === 'price-desc' || sort === 'newest' ? sort : 'newest';

  res.json(
    listProducts({
      includeInactive: false,
      category: validCategory,
      newArrival: req.query.newArrival === 'true' ? true : undefined,
      search: typeof req.query.search === 'string' ? req.query.search.trim().slice(0, 80) : undefined,
      size: typeof req.query.size === 'string' ? req.query.size.trim().slice(0, 12) : undefined,
      sort: validSort,
      page: clampInt(req.query.page, 1, 1, 10000),
      pageSize: clampInt(req.query.pageSize, 24, 1, 48),
    }),
  );
});

app.get('/api/products/:slug', (req, res) => {
  const row = db
    .prepare(
      `SELECT id, name, slug, description, price_centavos, category, size_stock, is_new, is_active, created_at, updated_at
       FROM products WHERE slug = ? AND is_active = 1`,
    )
    .get(req.params.slug) as unknown as ProductRow | undefined;
  if (!row) throw new ApiError(404, 'NOT_FOUND', 'That product was not found.');
  res.json(mapProduct(row, getImagesForProducts([Number(row.id)])));
});

app.get('/api/settings', (_req, res) => {
  res.json(getSettings());
});

app.post('/api/orders', (req, res) => {
  const input = parseOrThrow<z.infer<typeof createOrderSchema>>(createOrderSchema, req.body);
  const product = getProductById(input.productId);
  if (!product || !product.isActive) {
    throw new ApiError(404, 'PRODUCT_NOT_FOUND', 'That product is no longer available.');
  }
  const available = product.sizeStock[input.size] ?? 0;
  if (available <= 0) {
    throw new ApiError(409, 'OUT_OF_STOCK', 'Sorry, that size is no longer available.');
  }

  const now = new Date().toISOString();
  const reference = makeOrderReference();
  const result = db
    .prepare(
      `INSERT INTO orders (
        reference, product_id, product_name, product_image, size, quantity,
        unit_price_centavos, total_centavos, customer_name, contact, delivery_method,
        address, notes, status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, 'PENDING', ?, ?)`,
    )
    .run(
      reference,
      product.id,
      product.name,
      product.images[0] ?? '',
      input.size,
      product.priceCentavos,
      product.priceCentavos,
      input.customerName,
      input.contact,
      input.deliveryMethod,
      input.address,
      input.notes,
      now,
      now,
    );

  const order = getOrderById(Number(result.lastInsertRowid));
  res.status(201).json(order);
});

// Admin auth
app.post('/api/admin/login', (req, res) => {
  const input = parseOrThrow<{ username: string; password: string }>(
    z.object({
      username: z.string().trim().min(1, 'Enter your username.').max(80),
      password: z.string().min(1, 'Enter your password.').max(200),
    }),
    req.body,
  );

  const limiterKey = req.ip || 'local';
  const limit = checkLoginRateLimit(limiterKey);
  if (!limit.allowed) {
    res.setHeader('Retry-After', String(limit.retryAfterSeconds));
    throw new ApiError(429, 'TOO_MANY_ATTEMPTS', 'Too many login attempts. Please try again in a few minutes.');
  }

  if (!verifyAdminCredentials(input.username, input.password)) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'The username or password is incorrect.');
  }

  clearLoginAttempts(limiterKey);
  const token = createSessionToken(input.username);
  res.cookie(getCookieName(), token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.COOKIE_SECURE === 'true',
    maxAge: getSessionTtlMs(),
    path: '/',
  });
  const session: AdminSession = { authenticated: true, username: input.username };
  res.json(session);
});

app.get('/api/admin/session', (req, res) => {
  const token = (req.cookies as Record<string, string | undefined> | undefined)?.[getCookieName()];
  const username = verifySessionToken(token);
  const session: AdminSession = { authenticated: Boolean(username), username: username ?? null };
  res.json(session);
});

app.post('/api/admin/logout', (_req, res) => {
  res.clearCookie(getCookieName(), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.COOKIE_SECURE === 'true',
    path: '/',
  });
  res.status(204).end();
});

app.use('/api/admin', requireAdmin);

app.get('/api/admin/overview', (_req, res) => {
  const activeRows = db
    .prepare('SELECT size_stock, is_new FROM products WHERE is_active = 1')
    .all() as unknown as Array<{ size_stock: string; is_new: number }>;
  let activeProducts = 0;
  let newArrivals = 0;
  let lowStock = 0;
  let soldOut = 0;
  for (const row of activeRows) {
    activeProducts += 1;
    if (row.is_new) newArrivals += 1;
    const total = Object.values(parseSizeStock(row.size_stock)).reduce((sum, stock) => sum + stock, 0);
    if (total === 0) soldOut += 1;
    else if (total <= 2) lowStock += 1;
  }
  const pendingRow = db
    .prepare("SELECT COUNT(*) AS count FROM orders WHERE status = 'PENDING'")
    .get() as { count: number };
  const overview: AdminOverview = {
    activeProducts,
    newArrivals,
    pendingRequests: Number(pendingRow.count),
    lowStock,
    soldOut,
  };
  res.json(overview);
});

// Admin products
app.get('/api/admin/products', (req, res) => {
  res.json(
    listProducts({
      includeInactive: true,
      search: typeof req.query.search === 'string' ? req.query.search.trim().slice(0, 80) : undefined,
      sort: 'newest',
      page: clampInt(req.query.page, 1, 1, 10000),
      pageSize: clampInt(req.query.pageSize, 100, 1, 100),
    }),
  );
});

app.post('/api/admin/products', requireAdmin, upload.array('images', 4), (req, res) => {
  const fields = parseProductFields(req.body, true);
  const files = asFiles(req.files);
  if (files.length === 0) {
    throw new ApiError(422, 'VALIDATION_ERROR', 'Add at least one product photo.');
  }
  if (files.length > 4) {
    throw new ApiError(422, 'VALIDATION_ERROR', 'Add up to 4 product photos.');
  }

  const now = new Date().toISOString();
  let savedUrls: string[] = [];
  try {
    const productId = withTransaction(() => {
      savedUrls = saveUploadedImages(files);
      const result = db
        .prepare(
          `INSERT INTO products (name, slug, description, price_centavos, category, size_stock, is_new, is_active, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          fields.name,
          makeUniqueSlug(fields.name),
          fields.description,
          fields.priceCentavos,
          fields.category,
          JSON.stringify(fields.sizeStock),
          fields.isNew ? 1 : 0,
          fields.isActive === undefined ? 1 : fields.isActive ? 1 : 0,
          now,
          now,
        );
      const id = Number(result.lastInsertRowid);
      const insertImage = db.prepare('INSERT INTO product_images (product_id, url, position) VALUES (?, ?, ?)');
      savedUrls.forEach((url, index) => insertImage.run(id, url, index));
      return id;
    });
    res.status(201).json(getProductById(productId));
  } catch (error) {
    removeUploadedUrls(savedUrls);
    throw error;
  }
});

app.patch('/api/admin/products/:id', requireAdmin, upload.array('images', 4), (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) throw new ApiError(404, 'NOT_FOUND', 'Product not found.');
  const existing = getProductById(id);
  if (!existing) throw new ApiError(404, 'NOT_FOUND', 'Product not found.');

  const fields = parseProductFields(req.body, false);
  const keptImages = parseExistingImages(fields.existingImages, existing.images);
  const files = asFiles(req.files);
  if (keptImages.length + files.length === 0) {
    throw new ApiError(422, 'VALIDATION_ERROR', 'Keep or add at least one product photo.');
  }
  if (keptImages.length + files.length > 4) {
    throw new ApiError(422, 'VALIDATION_ERROR', 'A product can have up to 4 photos.');
  }

  const now = new Date().toISOString();
  let savedUrls: string[] = [];
  try {
    withTransaction(() => {
      savedUrls = saveUploadedImages(files);
      const finalImages = [...keptImages, ...savedUrls];
      db.prepare(
        `UPDATE products
         SET name = ?, description = ?, price_centavos = ?, category = ?, size_stock = ?,
             is_new = ?, is_active = ?, updated_at = ?
         WHERE id = ?`,
      ).run(
        fields.name,
        fields.description,
        fields.priceCentavos,
        fields.category,
        JSON.stringify(fields.sizeStock),
        (fields.isNew === undefined ? existing.isNew : fields.isNew) ? 1 : 0,
        (fields.isActive === undefined ? existing.isActive : fields.isActive) ? 1 : 0,
        now,
        id,
      );
      db.prepare('DELETE FROM product_images WHERE product_id = ?').run(id);
      const insertImage = db.prepare('INSERT INTO product_images (product_id, url, position) VALUES (?, ?, ?)');
      finalImages.forEach((url, index) => insertImage.run(id, url, index));
    });
  } catch (error) {
    removeUploadedUrls(savedUrls);
    throw error;
  }

  removeUploadedUrls(existing.images.filter((url) => !keptImages.includes(url)));
  res.json(getProductById(id));
});

app.delete('/api/admin/products/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) throw new ApiError(404, 'NOT_FOUND', 'Product not found.');
  const existing = getProductById(id);
  if (!existing) throw new ApiError(404, 'NOT_FOUND', 'Product not found.');
  db.prepare('DELETE FROM products WHERE id = ?').run(id);
  removeUploadedUrls(existing.images);
  res.status(204).end();
});

// Admin orders
app.get('/api/admin/orders', (req, res) => {
  const status = typeof req.query.status === 'string' ? req.query.status : undefined;
  const validStatus = ['PENDING', 'APPROVED', 'COMPLETED', 'DECLINED'].includes(status ?? '')
    ? (status as OrderStatus)
    : undefined;
  res.json(
    listOrders({
      status: validStatus,
      page: clampInt(req.query.page, 1, 1, 10000),
      pageSize: clampInt(req.query.pageSize, 100, 1, 100),
    }),
  );
});

app.patch('/api/admin/orders/:id/status', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) throw new ApiError(404, 'NOT_FOUND', 'Request not found.');
  const input = parseOrThrow<{ status: 'APPROVED' | 'DECLINED' | 'COMPLETED' }>(
    z.object({ status: z.enum(['APPROVED', 'DECLINED', 'COMPLETED'], 'Choose a valid status.') }),
    req.body,
  );

  withTransaction(() => {
    const order = getOrderById(id);
    if (!order) throw new ApiError(404, 'NOT_FOUND', 'Request not found.');
    const now = new Date().toISOString();

    if (input.status === 'APPROVED') {
      if (order.status !== 'PENDING') {
        throw new ApiError(409, 'INVALID_TRANSITION', 'Only pending requests can be approved.');
      }
      if (order.productId === null) {
        throw new ApiError(409, 'OUT_OF_STOCK', 'This product was removed. Decline the request instead.');
      }
      const product = getProductById(order.productId);
      const stock = product?.sizeStock[order.size] ?? 0;
      if (!product || stock <= 0) {
        throw new ApiError(409, 'OUT_OF_STOCK', 'This size is out of stock. Decline the request instead.');
      }
      const nextStock = { ...product.sizeStock, [order.size]: stock - order.quantity };
      db.prepare('UPDATE products SET size_stock = ?, updated_at = ? WHERE id = ?').run(
        JSON.stringify(nextStock),
        now,
        product.id,
      );
      db.prepare("UPDATE orders SET status = 'APPROVED', updated_at = ? WHERE id = ?").run(now, id);
      return;
    }

    if (input.status === 'DECLINED') {
      if (order.status !== 'PENDING') {
        throw new ApiError(409, 'INVALID_TRANSITION', 'Only pending requests can be declined.');
      }
      db.prepare("UPDATE orders SET status = 'DECLINED', updated_at = ? WHERE id = ?").run(now, id);
      return;
    }

    if (order.status !== 'APPROVED') {
      throw new ApiError(409, 'INVALID_TRANSITION', 'Only approved requests can be marked as completed.');
    }
    db.prepare("UPDATE orders SET status = 'COMPLETED', updated_at = ? WHERE id = ?").run(now, id);
  });

  res.json(getOrderById(id));
});

// Admin settings
app.get('/api/admin/settings', (_req, res) => {
  res.json(getSettings());
});

app.post('/api/admin/landing-image', requireAdmin, upload.single('image'), (req, res) => {
  const file = req.file;
  if (!file) {
    throw new ApiError(422, 'VALIDATION_ERROR', 'Choose a photo to upload.');
  }
  const previous = getSettings().heroImage;
  const [url] = saveUploadedImages([file]);
  const upsert = db.prepare(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
  );
  upsert.run('heroImage', url);
  if (previous.startsWith('/uploads/') && previous !== url) {
    removeUploadedUrls([previous]);
  }
  res.json(getSettings());
});

app.patch('/api/admin/settings', (req, res) => {
  const input = parseOrThrow<z.infer<typeof settingsPatchSchema>>(settingsPatchSchema, req.body);
  const updates: Record<string, string> = {};

  for (const key of ['tagline', 'heroTagline', 'announcement', 'location', 'shipping', 'about'] as const) {
    if (input[key] !== undefined) updates[key] = input[key] as string;
  }
  for (const field of SOCIAL_FIELDS) {
    if (input[field] !== undefined) updates[field] = normalizeSocialUrl(input[field] as string, field);
  }

  const upsert = db.prepare(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
  );
  withTransaction(() => {
    for (const [key, value] of Object.entries(updates)) upsert.run(key, value);
  });
  res.json(getSettings());
});

app.use('/api', (_req, _res, next) => {
  next(new ApiError(404, 'NOT_FOUND', 'Endpoint not found.'));
});

app.use('/uploads', express.static(UPLOADS_DIR, { index: false, fallthrough: true, maxAge: '7d' }));

if (!IS_PROD) {
  const { createServer } = await import('vite');
  const vite = await createServer({
    server: { middlewareMode: true },
    appType: 'spa',
  });
  app.use(vite.middlewares);
} else {
  app.use(express.static(CLIENT_DIR, { index: false, fallthrough: true }));
  app.use((req, res, next) => {
    if (req.method === 'GET' && !path.extname(req.path)) {
      res.sendFile('index.html', { root: CLIENT_DIR }, (error) => {
        if (error && !res.headersSent) {
          console.error(`Could not send index.html from ${CLIENT_DIR}:`, error);
          res.status(500).send('The shop page could not be loaded.');
        }
      });
      return;
    }
    next();
  });
}

app.use((_req, _res, next) => {
  next(new ApiError(404, 'NOT_FOUND', 'Page not found.'));
});

// Error handler — every API error uses the same shape: { error: { code, message, details? } }
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (res.headersSent) return;

  if (err instanceof ApiError) {
    res.status(err.status).json({
      error: {
        code: err.code,
        message: err.message,
        ...(err.details !== undefined ? { details: err.details } : {}),
      },
    });
    return;
  }

  if (err instanceof z.ZodError) {
    res.status(422).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: err.issues[0]?.message ?? 'Please check the form.',
        details: { issues: err.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message })) },
      },
    });
    return;
  }

  if (err instanceof multer.MulterError) {
    const isTooLarge = err.code === 'LIMIT_FILE_SIZE';
    res.status(isTooLarge ? 413 : 422).json({
      error: {
        code: 'UPLOAD_ERROR',
        message: isTooLarge
          ? 'Each photo must be 6 MB or smaller.'
          : err.code === 'LIMIT_FILE_COUNT'
            ? 'Add up to 4 product photos.'
            : 'The photo upload could not be completed.',
      },
    });
    return;
  }

  if (err && typeof err === 'object' && (err as { type?: string }).type === 'entity.parse.failed') {
    res.status(400).json({ error: { code: 'INVALID_JSON', message: 'The request body is not valid JSON.' } });
    return;
  }

  console.error('Unexpected server error:', err);
  res.status(500).json({
    error: { code: 'INTERNAL_ERROR', message: 'Something went wrong on our side. Please try again.' },
  });
});

const server = app.listen(PORT, '127.0.0.1', () => {
  console.log(`Blue Jeans Baby store: http://127.0.0.1:${PORT}`);
  console.log(`Admin panel: http://127.0.0.1:${PORT}/admin`);
});

server.on('error', (error: NodeJS.ErrnoException) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`Port ${PORT} is already in use. Set PORT in .env to a free port.`);
  } else {
    console.error('Server error:', error);
  }
  process.exit(1);
});
