import { createClient, type Client, type InStatement, type InValue, type ResultSet } from '@libsql/client';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const IS_PROD = process.env.NODE_ENV === 'production';

function localDatabaseUrl(): string {
  const dataDir = path.join(process.cwd(), 'data');
  fs.mkdirSync(dataDir, { recursive: true });
  const filePath = process.env.DATABASE_PATH || path.join(dataDir, 'blue-jeans-baby.sqlite');
  return pathToFileURL(path.resolve(filePath)).href;
}

/** Required database variables that are not set. Never throws. */
export function missingDbEnv(): string[] {
  const missing: string[] = [];
  if (!IS_PROD) return missing;
  if (!process.env.TURSO_DATABASE_URL?.trim()) missing.push('TURSO_DATABASE_URL');
  if (!process.env.TURSO_AUTH_TOKEN?.trim()) missing.push('TURSO_AUTH_TOKEN');
  return missing;
}

let client: Client | null = null;
let ready: Promise<void> | null = null;
let startupError: string | null = null;

export function getDbStartupError(): string | null {
  return startupError;
}

function startClient(): Client {
  const missing = missingDbEnv();
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }
  const url = process.env.TURSO_DATABASE_URL?.trim() || localDatabaseUrl();
  return createClient({
    url,
    authToken: process.env.TURSO_AUTH_TOKEN?.trim() || undefined,
  });
}

async function ensureDb(): Promise<Client> {
  if (!client) client = startClient();
  if (!ready) {
    const active = client;
    ready = initDb(active).catch((error: unknown) => {
      startupError = error instanceof Error ? error.message : String(error);
      ready = null;
      throw error;
    });
  }
  await ready;
  return client;
}

export type SqlArg = InValue;

export async function all<T>(sql: string, args: SqlArg[] = []): Promise<T[]> {
  const db = await ensureDb();
  const result = await db.execute({ sql, args });
  return result.rows as unknown as T[];
}

export async function get<T>(sql: string, args: SqlArg[] = []): Promise<T | undefined> {
  const db = await ensureDb();
  const result = await db.execute({ sql, args });
  return result.rows[0] as unknown as T | undefined;
}

export async function run(
  sql: string,
  args: SqlArg[] = [],
): Promise<{ lastInsertRowid: number; rowsAffected: number }> {
  const db = await ensureDb();
  const result = await db.execute({ sql, args });
  return {
    lastInsertRowid: Number(result.lastInsertRowid ?? 0),
    rowsAffected: result.rowsAffected,
  };
}

export async function batch(statements: InStatement[]): Promise<ResultSet[]> {
  const db = await ensureDb();
  return db.batch(statements);
}

const SCHEMA_SQL = `
  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    description TEXT NOT NULL,
    price_centavos INTEGER NOT NULL CHECK (price_centavos >= 0),
    category TEXT NOT NULL CHECK (category IN ('BRAND_NEW', 'SECOND_HAND')),
    size_stock TEXT NOT NULL,
    is_new INTEGER NOT NULL DEFAULT 0,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_products_active_created
    ON products (is_active, created_at DESC);

  CREATE TABLE IF NOT EXISTS product_images (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER NOT NULL REFERENCES products (id) ON DELETE CASCADE,
    url TEXT NOT NULL,
    position INTEGER NOT NULL DEFAULT 0
  );

  CREATE INDEX IF NOT EXISTS idx_product_images_product
    ON product_images (product_id, position);

  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    reference TEXT NOT NULL UNIQUE,
    product_id INTEGER REFERENCES products (id) ON DELETE SET NULL,
    product_name TEXT NOT NULL,
    product_image TEXT NOT NULL,
    size TEXT NOT NULL,
    quantity INTEGER NOT NULL DEFAULT 1,
    unit_price_centavos INTEGER NOT NULL,
    total_centavos INTEGER NOT NULL,
    customer_name TEXT NOT NULL,
    contact TEXT NOT NULL,
    delivery_method TEXT NOT NULL CHECK (delivery_method IN ('PICKUP', 'LALAMOVE', 'JNT')),
    address TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'COMPLETED', 'DECLINED')),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_orders_status_created
    ON orders (status, created_at DESC);
`;

export const defaultSettings: Record<string, string> = {
  tagline: 'Your go-to shop for denim shorts & skirts ♡',
  heroTagline: 'Denim shorts, picked for you.',
  heroImage: '/images/hero.webp',
  announcement: 'New denim drops every week · Pasay pickup · Lalamove & J&T nationwide',
  location: 'Pasay City, Metro Manila',
  shipping: 'Via Lalamove & J&T shipment',
  about: 'Brand-new and pre-loved denim shorts, handpicked with love in Pasay.',
  facebookUrl: '',
  instagramUrl: '',
  tiktokUrl: '',
  threadsUrl: '',
};

type SeedProduct = {
  name: string;
  slug: string;
  description: string;
  priceCentavos: number;
  category: 'BRAND_NEW' | 'SECOND_HAND';
  sizeStock: Record<string, number>;
  isNew: boolean;
  image: string;
};

const seedProducts: SeedProduct[] = [
  {
    name: 'Mia High-Waist Denim Shorts',
    slug: 'mia-high-waist-denim-shorts',
    description:
      'A sunny-day staple. Light-wash high-waist denim shorts with a frayed raw hem and a comfy relaxed leg. Brand new and ready for its first adventure.',
    priceCentavos: 24900,
    category: 'BRAND_NEW',
    sizeStock: { S: 3, M: 4, L: 2 },
    isNew: true,
    image: '/images/products/mia-high-waist.webp',
  },
  {
    name: 'Sol Ripped Mom Shorts',
    slug: 'sol-ripped-mom-shorts',
    description:
      'Your favourite lived-in pair. Medium-wash mom-fit shorts with edgy rips and a flattering high waist. Pre-loved, checked, and in great condition.',
    priceCentavos: 17900,
    category: 'SECOND_HAND',
    sizeStock: { M: 1 },
    isNew: true,
    image: '/images/products/sol-ripped-mom.webp',
  },
  {
    name: 'Sunday Light Wash Shorts',
    slug: 'sunday-light-wash-shorts',
    description:
      'Easy, breezy, and made for slow weekends. Pale-wash relaxed shorts with rolled cuffs and a soft, roomy fit. Brand new.',
    priceCentavos: 27900,
    category: 'BRAND_NEW',
    sizeStock: { S: 2, M: 3, L: 2 },
    isNew: true,
    image: '/images/products/sunday-light-wash.webp',
  },
  {
    name: 'Vintage Y2K Micro Shorts',
    slug: 'vintage-y2k-micro-shorts',
    description:
      'A little Y2K moment. Dark indigo low-rise micro shorts with subtle fading. Pre-loved, checked, and in great condition.',
    priceCentavos: 19900,
    category: 'SECOND_HAND',
    sizeStock: { S: 1 },
    isNew: false,
    image: '/images/products/vintage-y2k-micro.webp',
  },
  {
    name: 'Coco Wide-Leg Denim Shorts',
    slug: 'coco-wide-leg-denim-shorts',
    description:
      'A little extra room, a lot more cute. Mid-blue high-waist shorts with a wide leg and a clean hem. Brand new.',
    priceCentavos: 29900,
    category: 'BRAND_NEW',
    sizeStock: { M: 2, L: 3, XL: 1 },
    isNew: false,
    image: '/images/products/coco-wide-leg.webp',
  },
  {
    name: 'Reese Distressed Shorts',
    slug: 'reese-distressed-shorts',
    description:
      'Cool-girl acid wash. Grey-blue distressed shorts with a frayed hem and a relaxed fit. Pre-loved, checked, and in great condition.',
    priceCentavos: 18900,
    category: 'SECOND_HAND',
    sizeStock: { L: 1 },
    isNew: false,
    image: '/images/products/reese-distressed.webp',
  },
];

async function initDb(db: Client): Promise<void> {
  await db.execute('PRAGMA foreign_keys = ON');
  await db.executeMultiple(SCHEMA_SQL);

  const settingStatements: InStatement[] = Object.entries(defaultSettings).map(([key, value]) => ({
    sql: 'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    args: [key, value],
  }));
  await db.batch(settingStatements);

  // Shop photos were moved from .jpg to .webp; fix saved URLs that still point to .jpg.
  await db.batch([
    {
      sql: "UPDATE product_images SET url = replace(url, '.jpg', '.webp') WHERE url LIKE '/images/%.jpg'",
      args: [],
    },
    {
      sql: "UPDATE orders SET product_image = replace(product_image, '.jpg', '.webp') WHERE product_image LIKE '/images/%.jpg'",
      args: [],
    },
  ]);

  const countResult = await db.execute('SELECT COUNT(*) AS count FROM products');
  const count = Number(countResult.rows[0]?.count ?? 0);
  if (count > 0) return;

  const statements: InStatement[] = [];
  const now = Date.now();
  seedProducts.forEach((product, index) => {
    const createdAt = new Date(now - index * 36 * 60 * 60 * 1000).toISOString();
    statements.push({
      sql: `INSERT INTO products (name, slug, description, price_centavos, category, size_stock, is_new, is_active, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
      args: [
        product.name,
        product.slug,
        product.description,
        product.priceCentavos,
        product.category,
        JSON.stringify(product.sizeStock),
        product.isNew ? 1 : 0,
        createdAt,
        createdAt,
      ],
    });
    statements.push({
      sql: `INSERT INTO product_images (product_id, url, position)
            VALUES ((SELECT id FROM products WHERE slug = ?), ?, 0)`,
      args: [product.slug, product.image],
    });
  });
  await db.batch(statements);
}

// Start the database in the background. A failure is recorded, not thrown,
// so the server still starts and /api/health can report the cause.
try {
  await ensureDb();
} catch (error) {
  startupError = error instanceof Error ? error.message : String(error);
}
