import { CAT_A_B } from './seed/catA_B.ts';
import { CAT_C_D } from './seed/catC_D.ts';
import { CAT_E_F } from './seed/catE_F.ts';
import { CAT_G_H } from './seed/catG_H.ts';
import { CAT_I_J } from './seed/catI_J.ts';
import { GTA5MODS_IMAGES } from './seed/gta5modsImages.ts';
import type { CategoryDef } from './seed/types.ts';
import type { D1DatabaseLike, D1PreparedStatementLike } from './types.ts';

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export const ALL_CATEGORIES: CategoryDef[] = [
  ...CAT_A_B,
  ...CAT_C_D,
  ...CAT_E_F,
  ...CAT_G_H,
  ...CAT_I_J,
];

let initializedInIsolate = false;

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS categories (id TEXT PRIMARY KEY, code TEXT NOT NULL, slug TEXT UNIQUE NOT NULL, name TEXT NOT NULL, description TEXT NOT NULL, hero_image TEXT NOT NULL, sort_order INTEGER NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS products (id TEXT PRIMARY KEY, sku TEXT UNIQUE NOT NULL, slug TEXT UNIQUE NOT NULL, name TEXT NOT NULL, category_id TEXT NOT NULL, category_slug TEXT NOT NULL, category_name TEXT NOT NULL, short_description TEXT NOT NULL, full_description TEXT NOT NULL, price_usd INTEGER NOT NULL, compare_at_price INTEGER, frameworks_json TEXT NOT NULL, tags_json TEXT NOT NULL, specs_json TEXT NOT NULL, features_json TEXT NOT NULL, dependencies_json TEXT NOT NULL, version TEXT NOT NULL, delivery_type TEXT NOT NULL, escrow_status TEXT NOT NULL, game_build TEXT NOT NULL, install_instructions TEXT NOT NULL, documentation TEXT NOT NULL, preview_image TEXT NOT NULL, gallery_json TEXT NOT NULL, is_featured INTEGER NOT NULL DEFAULT 0, is_best_seller INTEGER NOT NULL DEFAULT 0, is_new_arrival INTEGER NOT NULL DEFAULT 0, is_trending INTEGER NOT NULL DEFAULT 0, is_service INTEGER NOT NULL DEFAULT 0, popularity_score INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, FOREIGN KEY (category_id) REFERENCES categories(id))`,
  `CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_slug)`,
  `CREATE INDEX IF NOT EXISTS idx_products_price ON products(price_usd)`,
  `CREATE TABLE IF NOT EXISTS bundles (id TEXT PRIMARY KEY, slug TEXT UNIQUE NOT NULL, name TEXT NOT NULL, description TEXT NOT NULL, price_usd INTEGER NOT NULL, compare_at_price INTEGER, product_ids_json TEXT NOT NULL, image_url TEXT NOT NULL, tagline TEXT NOT NULL, is_featured INTEGER NOT NULL DEFAULT 1)`,
  `CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT NOT NULL, password_hash TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'customer', discord_handle TEXT NOT NULL DEFAULT '', fivem_cfx_id TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS password_resets (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, token_hash TEXT NOT NULL, expires_at TEXT NOT NULL, used INTEGER NOT NULL DEFAULT 0, FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE)`,
  `CREATE TABLE IF NOT EXISTS admin_credentials (id TEXT PRIMARY KEY, password_hash TEXT NOT NULL, claimed_by_email TEXT NOT NULL, updated_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS orders (id TEXT PRIMARY KEY, order_number TEXT UNIQUE NOT NULL, user_id TEXT, customer_email TEXT NOT NULL, customer_name TEXT NOT NULL, items_json TEXT NOT NULL, subtotal_usd INTEGER NOT NULL, discount_usd INTEGER NOT NULL DEFAULT 0, total_usd INTEGER NOT NULL, discount_code TEXT, payment_provider TEXT NOT NULL DEFAULT 'tebex', payment_status TEXT NOT NULL DEFAULT 'pending', tebex_basket_ident TEXT, tebex_transaction_id TEXT, fulfillment_status TEXT NOT NULL DEFAULT 'pending', created_at TEXT NOT NULL, paid_at TEXT, FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL)`,
  `CREATE TABLE IF NOT EXISTS download_entitlements (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, order_id TEXT NOT NULL, product_id TEXT NOT NULL, license_key TEXT NOT NULL, download_count INTEGER NOT NULL DEFAULT 0, max_downloads INTEGER NOT NULL DEFAULT 10, unlocked_at TEXT NOT NULL, FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE, FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE, FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE)`,
  `CREATE TABLE IF NOT EXISTS wishlists (user_id TEXT NOT NULL, product_id TEXT NOT NULL, created_at TEXT NOT NULL, PRIMARY KEY (user_id, product_id), FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE, FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE)`,
  `CREATE TABLE IF NOT EXISTS service_requests (id TEXT PRIMARY KEY, user_id TEXT, product_id TEXT, customer_name TEXT NOT NULL, customer_email TEXT NOT NULL, discord_handle TEXT NOT NULL, server_framework TEXT NOT NULL, project_summary TEXT NOT NULL, requirements TEXT NOT NULL, budget_range TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'submitted', created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS support_tickets (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, subject TEXT NOT NULL, category TEXT NOT NULL, order_number TEXT NOT NULL DEFAULT '', message TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'open', admin_reply TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL, updated_at TEXT NOT NULL, FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE)`,
  `CREATE TABLE IF NOT EXISTS discounts (id TEXT PRIMARY KEY, code TEXT UNIQUE NOT NULL, percent_off INTEGER NOT NULL, active INTEGER NOT NULL DEFAULT 1, min_order_usd INTEGER NOT NULL DEFAULT 0, max_uses INTEGER NOT NULL DEFAULT 500, uses_count INTEGER NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS internal_secrets (key TEXT PRIMARY KEY, value TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS newsletter_subscribers (id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS contact_messages (id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL, subject TEXT NOT NULL, message TEXT NOT NULL, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS media_assets (id TEXT PRIMARY KEY, content_type TEXT NOT NULL, data_base64 TEXT NOT NULL, created_at TEXT NOT NULL)`,
];

async function runBatches(db: D1DatabaseLike, stmts: D1PreparedStatementLike[], chunkSize = 40): Promise<void> {
  for (let i = 0; i < stmts.length; i += chunkSize) {
    await db.batch(stmts.slice(i, i + chunkSize));
  }
}

export async function ensureD1Ready(db: D1DatabaseLike): Promise<void> {
  if (initializedInIsolate) return;

  // Fast path check when D1 migrations (0001_init.sql + 0002_seed.sql) are already applied
  try {
    const row = await db.prepare('SELECT COUNT(*) as cnt FROM products').first<{ cnt: number }>();
    if (row && Number(row.cnt) >= 230) {
      // Also ensure auxiliary free-plan tables exist
      await db.batch([
        db.prepare(SCHEMA_STATEMENTS[15]),
        db.prepare(SCHEMA_STATEMENTS[18]),
      ]);
      initializedInIsolate = true;
      return;
    }
  } catch {
    // Table does not exist yet — create schema below
  }

  await db.batch(SCHEMA_STATEMENTS.map((sql) => db.prepare(sql)));

  const existing = await db.prepare('SELECT COUNT(*) as cnt FROM products').first<{ cnt: number }>();
  if (existing && Number(existing.cnt) >= 230) {
    initializedInIsolate = true;
    return;
  }

  const now = new Date().toISOString();
  const stmts: D1PreparedStatementLike[] = [];

  for (const cat of ALL_CATEGORIES) {
    stmts.push(
      db
        .prepare(
          `INSERT OR REPLACE INTO categories (id, code, slug, name, description, hero_image, sort_order)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(cat.id, cat.code, cat.slug, cat.name, cat.description, cat.heroImage, cat.sortOrder)
    );
  }

  let globalIdx = 0;
  for (const cat of ALL_CATEGORIES) {
    cat.items.forEach((item, idx) => {
      globalIdx += 1;
      const sku = `FX-${cat.code}${String(idx + 1).padStart(2, '0')}`;
      const id = sku.toLowerCase();
      const slug = slugify(item.name);
      const version = cat.isService ? 'Service Tier' : `${1 + (idx % 2)}.${(idx * 3) % 9}.${globalIdx % 5}`;
      const gameBuild = cat.code === 'I' || cat.code === 'J' ? 'Latest Recommended Build' : '2699 / 2802 / 3095+';

      const fullDescription = [
        `${item.name} is built by FANTASTIC X for FiveM communities looking for clean ${cat.name.toLowerCase()} execution.`,
        item.angle,
        item.detail,
        cat.isService
          ? 'Fulfilled through a structured milestone workflow with clear requirements review and staging sign-off before deployment.'
          : 'Includes structured configuration files, dependency guidance, and clear installation instructions.',
      ].join(' ');

      const installInstructions = cat.isService
        ? `1. Complete checkout or submit the Custom Project Request form with your server framework and requirements.\n2. Receive an onboarding ticket linked to your order number.\n3. Share scoped staging access or technical brief details.\n4. Review the completed deliverable on staging prior to final deployment.`
        : `1. Download your archive from Customer Downloads (or Keymaster for Tebex Escrow assets).\n2. Extract the resource folder into your server's resources/[fantasticx]/ directory.\n3. Ensure required dependencies (${item.deps.join(', ')}) start before this resource.\n4. Add "ensure ${slug.replace(/-/g, '_')}" to server.cfg and restart.`;

      const documentation = [
        `Resource Name: ${slug.replace(/-/g, '_')}`,
        `SKU: ${sku} | Category: ${cat.name}`,
        `Frameworks: ${item.frameworks.join(', ')}`,
        `Dependencies: ${item.deps.join(', ')}`,
        `Delivery: ${cat.deliveryType} (${cat.escrowStatus})`,
        `Configuration: Primary parameters are exposed in shared/config.lua or the included README.md.`,
      ].join('\n');

      const previewImage = GTA5MODS_IMAGES[sku] || `/api/previews/${sku}.svg?view=hero`;
      const galleryImages = [
        previewImage,
        `/api/previews/${sku}.svg?view=detail`,
        `/api/previews/${sku}.svg?view=blueprint`,
      ];

      const popularityScore =
        (item.bestSeller ? 920 : 400) +
        (item.featured ? 180 : 0) +
        (item.trending ? 140 : 0) +
        ((23 - idx) * 11);

      const createdDate = new Date(Date.now() - (230 - globalIdx) * 3600 * 1000 * 6).toISOString();

      stmts.push(
        db
          .prepare(
            `INSERT OR REPLACE INTO products (
              id, sku, slug, name, category_id, category_slug, category_name,
              short_description, full_description, price_usd, compare_at_price,
              frameworks_json, tags_json, specs_json, features_json, dependencies_json,
              version, delivery_type, escrow_status, game_build,
              install_instructions, documentation, preview_image, gallery_json,
              is_featured, is_best_seller, is_new_arrival, is_trending, is_service,
              popularity_score, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .bind(
            id,
            sku,
            slug,
            item.name,
            cat.id,
            cat.slug,
            cat.name,
            item.angle,
            fullDescription,
            item.price,
            item.compareAt ?? null,
            JSON.stringify(item.frameworks),
            JSON.stringify(item.tags),
            JSON.stringify(item.specs),
            JSON.stringify(item.features),
            JSON.stringify(item.deps),
            version,
            cat.deliveryType,
            cat.escrowStatus,
            gameBuild,
            installInstructions,
            documentation,
            previewImage,
            JSON.stringify(galleryImages),
            item.featured ? 1 : 0,
            item.bestSeller ? 1 : 0,
            item.newArrival ? 1 : 0,
            item.trending ? 1 : 0,
            cat.isService ? 1 : 0,
            popularityScore,
            createdDate,
            now
          )
      );
    });
  }

  const bundleSql = `INSERT OR REPLACE INTO bundles (id, slug, name, description, price_usd, compare_at_price, product_ids_json, image_url, tagline, is_featured) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;
  stmts.push(
    db.prepare(bundleSql).bind(
      'bundle-launch',
      'full-server-launch-bundle',
      'Full Server Launch Bundle',
      'Complete launch architecture combining Complete Roleplay Server Base, Premium FiveM Script Bundle, Ultimate UI Collection, and Realistic Environment Graphics.',
      125,
      190,
      JSON.stringify(['fx-i21', 'fx-c23', 'fx-e23', 'fx-h19']),
      '/src/assets/images/hero_fantasticx_studio_1795811489050.jpg',
      'Complete Launch Architecture',
      1
    ),
    db.prepare(bundleSql).bind(
      'bundle-leo',
      'law-enforcement-and-dispatch-suite',
      'Law Enforcement & Dispatch Suite',
      'Coordinated police gameplay pack uniting Custom Police Station MLO, Custom Police Vehicle Pack, Police Uniform Collection, Advanced MDT System, and Custom Dispatch System.',
      130,
      175,
      JSON.stringify(['fx-b03', 'fx-a10', 'fx-d04', 'fx-c22', 'fx-c21']),
      '/src/assets/images/showcase_vehicles_1795811489344.jpg',
      'Precinct, Fleet, EUP & MDT',
      1
    ),
    db.prepare(bundleSql).bind(
      'bundle-underground',
      'urban-mlo-and-underground-pack',
      'Urban MLO & Underground Syndicate Pack',
      'High-stakes criminal roleplay suite combining Premium Underground Bunker, Underground Drug Lab, Luxury Nightclub, Bank Heist System, and Advanced Gang System.',
      120,
      155,
      JSON.stringify(['fx-b02', 'fx-b10', 'fx-b05', 'fx-c10', 'fx-c07']),
      '/src/assets/images/showcase_mlo_interior_1795811489387.jpg',
      'Interiors & Heist Gameplay',
      1
    ),
    db.prepare(bundleSql).bind(
      'bundle-streetwear',
      'signature-streetwear-and-hud-kit',
      'Signature Streetwear & HUD Experience',
      'Elevate player style and interface polish with Male & Female Streetwear Collections, Premium NUI Bundle, and JDM Drift Car Pack.',
      95,
      115,
      JSON.stringify(['fx-d01', 'fx-d02', 'fx-e22', 'fx-a03']),
      '/src/assets/images/showcase_clothing_eup_1795811489504.jpg',
      'Wardrobe, HUD & Tuner Fleet',
      1
    )
  );

  const discSql = `INSERT OR IGNORE INTO discounts (id, code, percent_off, active, min_order_usd, max_uses, uses_count) VALUES (?, ?, ?, ?, ?, ?, ?)`;
  stmts.push(
    db.prepare(discSql).bind('disc-launch10', 'FANTASTIC10', 10, 1, 20, 1000, 0),
    db.prepare(discSql).bind('disc-studio20', 'STUDIO20', 20, 1, 75, 250, 0)
  );

  const setSql = 'INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)';
  stmts.push(
    db.prepare(setSql).bind('discord_invite_url', 'https://discord.gg/fantasticx'),
    db.prepare(setSql).bind('discord_support_url', 'https://discord.gg/fantasticx'),
    db.prepare(setSql).bind('tebex_store_url', 'https://fantasticx.tebex.io'),
    db
      .prepare(setSql)
      .bind('site_announcement', '230+ FiveM resources & custom studio services — Instant digital delivery via Tebex')
  );

  await runBatches(db, stmts, 40);
  initializedInIsolate = true;
}
