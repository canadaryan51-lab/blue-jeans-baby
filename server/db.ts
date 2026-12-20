import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

const dataDir = path.join(process.cwd(), 'data');
fs.mkdirSync(dataDir, { recursive: true });
fs.mkdirSync(path.join(process.cwd(), 'uploads'), { recursive: true });

const db = new DatabaseSync(process.env.DATABASE_PATH || path.join(dataDir, 'blue-jeans-baby.sqlite'));

db.exec(`
  PRAGMA foreign_keys = ON;
  PRAGMA journal_mode = WAL;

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
`);

const defaultSettings: Record<string, string> = {
  tagline: 'Your go-to shop for denim shorts & skirts ♡',
  heroTagline: 'Denim shorts, picked for you.',
  heroImage: '/images/hero.jpg',
  announcement: 'New denim drops every week · Pasay pickup · Lalamove & J&T nationwide',
  location: 'Pasay City, Metro Manila',
  shipping: 'Via Lalamove & J&T shipment',
  about: 'Brand-new and pre-loved denim shorts, handpicked with love in Pasay.',
  facebookUrl: '',
  instagramUrl: '',
  tiktokUrl: '',
  threadsUrl: '',
};

const upsertSetting = db.prepare(
  'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
);
for (const [key, value] of Object.entries(defaultSettings)) {
  upsertSetting.run(key, value);
}

const productCount = db.prepare('SELECT COUNT(*) AS count FROM products').get() as { count: number };

if (productCount.count === 0) {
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
      image: '/images/products/mia-high-waist.jpg',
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
      image: '/images/products/sol-ripped-mom.jpg',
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
      image: '/images/products/sunday-light-wash.jpg',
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
      image: '/images/products/vintage-y2k-micro.jpg',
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
      image: '/images/products/coco-wide-leg.jpg',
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
      image: '/images/products/reese-distressed.jpg',
    },
  ];

  const insertProduct = db.prepare(`
    INSERT INTO products (name, slug, description, price_centavos, category, size_stock, is_new, is_active, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
  `);
  const insertImage = db.prepare(
    'INSERT INTO product_images (product_id, url, position) VALUES (?, ?, ?)',
  );

  const now = Date.now();
  seedProducts.forEach((product, index) => {
    const createdAt = new Date(now - index * 36 * 60 * 60 * 1000).toISOString();
    const result = insertProduct.run(
      product.name,
      product.slug,
      product.description,
      product.priceCentavos,
      product.category,
      JSON.stringify(product.sizeStock),
      product.isNew ? 1 : 0,
      createdAt,
      createdAt,
    );
    insertImage.run(Number(result.lastInsertRowid), product.image, 0);
  });
}

export { db, defaultSettings };
