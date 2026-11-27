import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { Request, Response } from 'express';
import { db } from './db.ts';
import {
  clearSessionCookie,
  hashPassword,
  optionalAuth,
  requireAdmin,
  requireAuth,
  setSessionCookie,
  signSessionToken,
  verifyPassword,
  verifyPlainSecret,
} from './auth.ts';
import type { AuthedRequest } from './auth.ts';
import { renderProductSvg } from './previewSvg.ts';

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function mapProductRow(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    sku: String(row.sku),
    slug: String(row.slug),
    name: String(row.name),
    categoryId: String(row.category_id),
    categorySlug: String(row.category_slug),
    categoryName: String(row.category_name),
    shortDescription: String(row.short_description),
    fullDescription: String(row.full_description),
    priceUsd: Number(row.price_usd),
    compareAtPrice: row.compare_at_price !== null && row.compare_at_price !== undefined ? Number(row.compare_at_price) : null,
    frameworks: safeJsonParse<string[]>(String(row.frameworks_json), []),
    tags: safeJsonParse<string[]>(String(row.tags_json), []),
    specs: safeJsonParse<Array<{ label: string; value: string }>>(String(row.specs_json), []),
    features: safeJsonParse<string[]>(String(row.features_json), []),
    dependencies: safeJsonParse<string[]>(String(row.dependencies_json), []),
    version: String(row.version),
    deliveryType: String(row.delivery_type),
    escrowStatus: String(row.escrow_status),
    gameBuild: String(row.game_build),
    installInstructions: String(row.install_instructions),
    documentation: String(row.documentation),
    previewImage: String(row.preview_image),
    galleryImages: safeJsonParse<string[]>(String(row.gallery_json), []),
    isFeatured: Boolean(row.is_featured),
    isBestSeller: Boolean(row.is_best_seller),
    isNewArrival: Boolean(row.is_new_arrival),
    isTrending: Boolean(row.is_trending),
    isService: Boolean(row.is_service),
    popularityScore: Number(row.popularity_score),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function getSetting(key: string, fallback = ''): string {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key) as { value: string } | undefined;
  return row ? row.value : fallback;
}

export function createApiRouter() {
  const router = express.Router();

  // ---------------- SVG PRODUCT PREVIEWS ----------------
  router.get('/previews/:skuFile', (req: Request, res: Response) => {
    const rawParam = String(req.params.skuFile || '');
    const sku = rawParam.replace(/\.svg$/i, '');
    const view = typeof req.query.view === 'string' ? req.query.view : 'hero';
    const svg = renderProductSvg(sku, view);
    res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(svg);
  });

  // ---------------- PUBLIC SETTINGS ----------------
  router.get('/settings/public', (_req: Request, res: Response) => {
    const tebexConfigured = Boolean(
      process.env.TEBEX_PUBLIC_TOKEN &&
        process.env.TEBEX_PUBLIC_TOKEN.trim().length > 0 &&
        process.env.TEBEX_SECRET_KEY &&
        process.env.TEBEX_SECRET_KEY.trim().length > 0
    );
    res.json({
      discordInviteUrl: getSetting('discord_invite_url', 'https://discord.gg/fantasticx'),
      discordSupportUrl: getSetting('discord_support_url', 'https://discord.gg/fantasticx'),
      tebexStoreUrl: getSetting('tebex_store_url', 'https://fantasticx.tebex.io'),
      tebexConfigured,
      siteAnnouncement: getSetting('site_announcement', ''),
    });
  });

  // ---------------- CATALOG & PRODUCTS ----------------
  router.get('/catalog/categories', (_req: Request, res: Response) => {
    const rows = db
      .prepare(
        `SELECT c.*, COUNT(p.id) as product_count
         FROM categories c
         LEFT JOIN products p ON p.category_id = c.id
         GROUP BY c.id
         ORDER BY c.sort_order ASC`
      )
      .all() as Array<Record<string, unknown>>;

    res.json({
      categories: rows.map((r) => ({
        id: String(r.id),
        code: String(r.code),
        slug: String(r.slug),
        name: String(r.name),
        description: String(r.description),
        heroImage: String(r.hero_image),
        sortOrder: Number(r.sort_order),
        productCount: Number(r.product_count),
      })),
    });
  });

  router.get('/catalog', (req: Request, res: Response) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const framework = typeof req.query.framework === 'string' ? req.query.framework.trim() : '';
    const tag = typeof req.query.tag === 'string' ? req.query.tag.trim() : '';
    const minPrice = req.query.minPrice ? Number(req.query.minPrice) : 0;
    const maxPrice = req.query.maxPrice ? Number(req.query.maxPrice) : 99999;
    const featured = req.query.featured === 'true';
    const bestSeller = req.query.bestSeller === 'true';
    const newArrival = req.query.newArrival === 'true';
    const trending = req.query.trending === 'true';
    const serviceOnly = req.query.serviceOnly === 'true';
    const sort = typeof req.query.sort === 'string' ? req.query.sort : 'popular';
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(250, Math.max(1, Number(req.query.limit || 24)));
    const offset = (page - 1) * limit;

    const where: string[] = ['price_usd >= ? AND price_usd <= ?'];
    const params: Array<string | number> = [
      Number.isFinite(minPrice) ? minPrice : 0,
      Number.isFinite(maxPrice) ? maxPrice : 99999,
    ];

    if (category && category !== 'all') {
      where.push('category_slug = ?');
      params.push(category);
    }
    if (framework && framework !== 'all') {
      where.push('frameworks_json LIKE ?');
      params.push(`%"${framework}"%`);
    }
    if (tag) {
      where.push('LOWER(tags_json) LIKE ?');
      params.push(`%${tag.toLowerCase()}%`);
    }
    if (featured) where.push('is_featured = 1');
    if (bestSeller) where.push('is_best_seller = 1');
    if (newArrival) where.push('is_new_arrival = 1');
    if (trending) where.push('is_trending = 1');
    if (serviceOnly) where.push('is_service = 1');
    if (q) {
      where.push(
        '(LOWER(name) LIKE ? OR LOWER(short_description) LIKE ? OR LOWER(tags_json) LIKE ? OR LOWER(sku) LIKE ? OR LOWER(category_name) LIKE ?)'
      );
      const like = `%${q.toLowerCase()}%`;
      params.push(like, like, like, like, like);
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    let orderSql = 'ORDER BY popularity_score DESC, sku ASC';
    if (sort === 'price_asc') orderSql = 'ORDER BY price_usd ASC, popularity_score DESC';
    else if (sort === 'price_desc') orderSql = 'ORDER BY price_usd DESC, popularity_score DESC';
    else if (sort === 'newest') orderSql = 'ORDER BY created_at DESC, sku DESC';
    else if (sort === 'name_asc') orderSql = 'ORDER BY name ASC';

    const countRow = db.prepare(`SELECT COUNT(*) as total FROM products ${whereSql}`).get(...params) as { total: number };
    const rows = db
      .prepare(`SELECT * FROM products ${whereSql} ${orderSql} LIMIT ? OFFSET ?`)
      .all(...params, limit, offset) as Array<Record<string, unknown>>;

    res.json({
      total: countRow.total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(countRow.total / limit)),
      products: rows.map(mapProductRow),
    });
  });

  router.get('/products/:slugOrId', (req: Request, res: Response) => {
    const key = String(req.params.slugOrId || '').trim();
    const row = db
      .prepare('SELECT * FROM products WHERE slug = ? OR id = ? OR LOWER(sku) = LOWER(?) LIMIT 1')
      .get(key, key, key) as Record<string, unknown> | undefined;

    if (!row) {
      res.status(404).json({ error: 'Product not found' });
      return;
    }

    const product = mapProductRow(row);
    const relatedRows = db
      .prepare(
        'SELECT * FROM products WHERE category_id = ? AND id != ? ORDER BY popularity_score DESC LIMIT 4'
      )
      .all(product.categoryId, product.id) as Array<Record<string, unknown>>;

    res.json({
      product,
      related: relatedRows.map(mapProductRow),
    });
  });

  router.get('/bundles', (_req: Request, res: Response) => {
    const rows = db.prepare('SELECT * FROM bundles ORDER BY is_featured DESC, name ASC').all() as Array<
      Record<string, unknown>
    >;
    const bundles = rows.map((b) => {
      const productIds = safeJsonParse<string[]>(String(b.product_ids_json), []);
      const products =
        productIds.length > 0
          ? (db
              .prepare(
                `SELECT * FROM products WHERE id IN (${productIds.map(() => '?').join(',')})`
              )
              .all(...productIds) as Array<Record<string, unknown>>).map(mapProductRow)
          : [];
      return {
        id: String(b.id),
        slug: String(b.slug),
        name: String(b.name),
        description: String(b.description),
        priceUsd: Number(b.price_usd),
        compareAtPrice: b.compare_at_price !== null ? Number(b.compare_at_price) : null,
        productIds,
        products,
        imageUrl: String(b.image_url),
        tagline: String(b.tagline),
        isFeatured: Boolean(b.is_featured),
      };
    });
    res.json({ bundles });
  });

  // ---------------- NEWSLETTER, CONTACT & SERVICE REQUESTS ----------------
  router.post('/newsletter', (req: Request, res: Response) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Please provide a valid email address.' });
      return;
    }
    db.prepare('INSERT OR IGNORE INTO newsletter_subscribers (id, email, created_at) VALUES (?, ?, ?)').run(
      crypto.randomUUID(),
      email,
      new Date().toISOString()
    );
    res.json({ ok: true, message: 'Subscribed to FANTASTIC X release updates.' });
  });

  router.post('/contact', (req: Request, res: Response) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 120) : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().slice(0, 160) : '';
    const subject = typeof req.body?.subject === 'string' ? req.body.subject.trim().slice(0, 200) : '';
    const message = typeof req.body?.message === 'string' ? req.body.message.trim().slice(0, 3000) : '';
    if (!name || !email || !subject || !message) {
      res.status(400).json({ error: 'All contact fields are required.' });
      return;
    }
    db.prepare(
      'INSERT INTO contact_messages (id, name, email, subject, message, created_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(crypto.randomUUID(), name, email, subject, message, new Date().toISOString());
    res.json({ ok: true, message: 'Inquiry received. Our studio team will respond via email.' });
  });

  router.post('/services/request', optionalAuth, (req: AuthedRequest, res: Response) => {
    const customerName = typeof req.body?.customerName === 'string' ? req.body.customerName.trim().slice(0, 120) : '';
    const customerEmail = typeof req.body?.customerEmail === 'string' ? req.body.customerEmail.trim().slice(0, 160) : '';
    const discordHandle = typeof req.body?.discordHandle === 'string' ? req.body.discordHandle.trim().slice(0, 100) : '';
    const serverFramework = typeof req.body?.serverFramework === 'string' ? req.body.serverFramework.trim().slice(0, 60) : 'QBCore';
    const projectSummary = typeof req.body?.projectSummary === 'string' ? req.body.projectSummary.trim().slice(0, 240) : '';
    const requirements = typeof req.body?.requirements === 'string' ? req.body.requirements.trim().slice(0, 4000) : '';
    const budgetRange = typeof req.body?.budgetRange === 'string' ? req.body.budgetRange.trim().slice(0, 80) : '$50';
    const productId = typeof req.body?.productId === 'string' ? req.body.productId.trim() : null;

    if (!customerName || !customerEmail || !projectSummary || !requirements) {
      res.status(400).json({ error: 'Name, email, project summary, and requirements are required.' });
      return;
    }

    const id = crypto.randomUUID();
    db.prepare(
      `INSERT INTO service_requests
       (id, user_id, product_id, customer_name, customer_email, discord_handle, server_framework, project_summary, requirements, budget_range, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'submitted', ?)`
    ).run(
      id,
      req.user?.id || null,
      productId,
      customerName,
      customerEmail,
      discordHandle,
      serverFramework,
      projectSummary,
      requirements,
      budgetRange,
      new Date().toISOString()
    );

    res.status(201).json({
      ok: true,
      requestId: id,
      message: 'Custom development request logged. Review updates in your dashboard or Discord.',
    });
  });

  // ---------------- CUSTOMER AUTH ----------------
  router.post('/auth/register', (req: Request, res: Response) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 100) : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const discordHandle = typeof req.body?.discordHandle === 'string' ? req.body.discordHandle.trim().slice(0, 80) : '';

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Valid email address is required.' });
      return;
    }
    if (!name || name.length < 2) {
      res.status(400).json({ error: 'Full name or handle must be at least 2 characters.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters.' });
      return;
    }

    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const id = crypto.randomUUID();
    const createdAt = new Date().toISOString();
    const passwordHash = hashPassword(password);

    db.prepare(
      `INSERT INTO users (id, email, name, password_hash, role, discord_handle, fivem_cfx_id, created_at)
       VALUES (?, ?, ?, ?, 'customer', ?, '', ?)`
    ).run(id, email, name, passwordHash, discordHandle, createdAt);

    const token = signSessionToken({ sub: id, email, role: 'customer' });
    setSessionCookie(res, 'fx_session', token);

    res.status(201).json({
      token,
      user: {
        id,
        email,
        name,
        role: 'customer',
        discordHandle,
        fivemCfxId: '',
        createdAt,
      },
    });
  });

  router.post('/auth/login', (req: Request, res: Response) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email) as
      | {
          id: string;
          email: string;
          name: string;
          password_hash: string;
          role: 'customer' | 'admin';
          discord_handle: string;
          fivem_cfx_id: string;
          created_at: string;
        }
      | undefined;

    if (!user || !verifyPassword(password, user.password_hash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const token = signSessionToken({ sub: user.id, email: user.email, role: user.role });
    setSessionCookie(res, 'fx_session', token);

    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        discordHandle: user.discord_handle,
        fivemCfxId: user.fivem_cfx_id,
        createdAt: user.created_at,
      },
    });
  });

  router.post('/auth/logout', (_req: Request, res: Response) => {
    clearSessionCookie(res, 'fx_session');
    clearSessionCookie(res, 'fx_admin_session');
    res.json({ ok: true });
  });

  router.get('/auth/me', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = db.prepare('SELECT id, email, name, role, discord_handle, fivem_cfx_id, created_at FROM users WHERE id = ?').get(req.user!.id) as
      | {
          id: string;
          email: string;
          name: string;
          role: 'customer' | 'admin';
          discord_handle: string;
          fivem_cfx_id: string;
          created_at: string;
        }
      | undefined;

    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    res.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        discordHandle: user.discord_handle,
        fivemCfxId: user.fivem_cfx_id,
        createdAt: user.created_at,
      },
    });
  });

  router.patch('/auth/profile', requireAuth, (req: AuthedRequest, res: Response) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 100) : '';
    const discordHandle = typeof req.body?.discordHandle === 'string' ? req.body.discordHandle.trim().slice(0, 80) : '';
    const fivemCfxId = typeof req.body?.fivemCfxId === 'string' ? req.body.fivemCfxId.trim().slice(0, 80) : '';
    if (!name) {
      res.status(400).json({ error: 'Name is required.' });
      return;
    }
    db.prepare('UPDATE users SET name = ?, discord_handle = ?, fivem_cfx_id = ? WHERE id = ?').run(
      name,
      discordHandle,
      fivemCfxId,
      req.user!.id
    );
    res.json({ ok: true });
  });

  router.post('/auth/password-reset/request', (req: Request, res: Response) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    if (!email) {
      res.status(400).json({ error: 'Email is required.' });
      return;
    }
    const user = db.prepare('SELECT id FROM users WHERE email = ?').get(email) as { id: string } | undefined;
    if (user) {
      const resetCode = crypto.randomBytes(4).toString('hex').toUpperCase();
      const tokenHash = hashPassword(resetCode);
      const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
      db.prepare('INSERT INTO password_resets (id, user_id, token_hash, expires_at, used) VALUES (?, ?, ?, ?, 0)').run(
        crypto.randomUUID(),
        user.id,
        tokenHash,
        expiresAt
      );
      // Note: In production, email the resetCode via SMTP/Resend. Do not leak tokens in unauthenticated responses.
    }
    res.json({
      ok: true,
      message: 'If an account matches that email, a password reset instruction has been queued via your configured mail provider.',
    });
  });

  router.post('/auth/password-reset/confirm', (req: Request, res: Response) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const resetCode = typeof req.body?.resetCode === 'string' ? req.body.resetCode.trim().toUpperCase() : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    if (!email || !resetCode || newPassword.length < 8) {
      res.status(400).json({ error: 'Valid email, reset code, and 8+ char password are required.' });
      return;
    }
    const user = db.prepare('SELECT id FROM users WHERE email = ?').get(email) as { id: string } | undefined;
    if (!user) {
      res.status(400).json({ error: 'Invalid reset request.' });
      return;
    }
    const resets = db
      .prepare('SELECT * FROM password_resets WHERE user_id = ? AND used = 0 ORDER BY expires_at DESC LIMIT 3')
      .all(user.id) as Array<{ id: string; token_hash: string; expires_at: string }>;
    const matched = resets.find(
      (r) => new Date(r.expires_at).getTime() > Date.now() && verifyPassword(resetCode, r.token_hash)
    );
    if (!matched) {
      res.status(400).json({ error: 'Reset code is invalid or expired.' });
      return;
    }
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(newPassword), user.id);
    db.prepare('UPDATE password_resets SET used = 1 WHERE id = ?').run(matched.id);
    res.json({ ok: true, message: 'Password updated successfully.' });
  });

  // ---------------- CUSTOMER PORTAL (SCOPED BY USER ID) ----------------
  router.get('/customer/wishlist', requireAuth, (req: AuthedRequest, res: Response) => {
    const rows = db
      .prepare(
        `SELECT p.* FROM wishlists w
         JOIN products p ON p.id = w.product_id
         WHERE w.user_id = ?
         ORDER BY w.created_at DESC`
      )
      .all(req.user!.id) as Array<Record<string, unknown>>;
    res.json({ products: rows.map(mapProductRow) });
  });

  router.post('/customer/wishlist/:productId', requireAuth, (req: AuthedRequest, res: Response) => {
    const productId = String(req.params.productId || '');
    const exists = db.prepare('SELECT id FROM products WHERE id = ?').get(productId);
    if (!exists) {
      res.status(404).json({ error: 'Product not found' });
      return;
    }
    db.prepare('INSERT OR IGNORE INTO wishlists (user_id, product_id, created_at) VALUES (?, ?, ?)').run(
      req.user!.id,
      productId,
      new Date().toISOString()
    );
    res.json({ ok: true });
  });

  router.delete('/customer/wishlist/:productId', requireAuth, (req: AuthedRequest, res: Response) => {
    db.prepare('DELETE FROM wishlists WHERE user_id = ? AND product_id = ?').run(
      req.user!.id,
      String(req.params.productId || '')
    );
    res.json({ ok: true });
  });

  router.get('/customer/orders', requireAuth, (req: AuthedRequest, res: Response) => {
    const rows = db
      .prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC')
      .all(req.user!.id) as Array<Record<string, unknown>>;

    res.json({
      orders: rows.map((r) => ({
        id: String(r.id),
        orderNumber: String(r.order_number),
        userId: r.user_id ? String(r.user_id) : null,
        customerEmail: String(r.customer_email),
        customerName: String(r.customer_name),
        items: safeJsonParse(String(r.items_json), []),
        subtotalUsd: Number(r.subtotal_usd),
        discountUsd: Number(r.discount_usd),
        totalUsd: Number(r.total_usd),
        discountCode: r.discount_code ? String(r.discount_code) : null,
        paymentProvider: String(r.payment_provider),
        paymentStatus: String(r.payment_status),
        tebexBasketIdent: r.tebex_basket_ident ? String(r.tebex_basket_ident) : null,
        tebexTransactionId: r.tebex_transaction_id ? String(r.tebex_transaction_id) : null,
        fulfillmentStatus: String(r.fulfillment_status),
        createdAt: String(r.created_at),
        paidAt: r.paid_at ? String(r.paid_at) : null,
      })),
    });
  });

  router.get('/customer/downloads', requireAuth, (req: AuthedRequest, res: Response) => {
    const rows = db
      .prepare(
        `SELECT d.*, o.order_number, o.payment_status, p.name as product_name, p.slug as product_slug, p.sku, p.version, p.preview_image
         FROM download_entitlements d
         JOIN orders o ON o.id = d.order_id
         JOIN products p ON p.id = d.product_id
         WHERE d.user_id = ? AND o.payment_status = 'paid'
         ORDER BY d.unlocked_at DESC`
      )
      .all(req.user!.id) as Array<Record<string, unknown>>;

    res.json({
      downloads: rows.map((r) => ({
        id: String(r.id),
        orderId: String(r.order_id),
        orderNumber: String(r.order_number),
        productId: String(r.product_id),
        productName: String(r.product_name),
        productSlug: String(r.product_slug),
        sku: String(r.sku),
        version: String(r.version),
        previewImage: String(r.preview_image),
        licenseKey: String(r.license_key),
        downloadCount: Number(r.download_count),
        maxDownloads: Number(r.max_downloads),
        unlockedAt: String(r.unlocked_at),
      })),
    });
  });

  router.post('/customer/downloads/:entitlementId/download', requireAuth, (req: AuthedRequest, res: Response) => {
    const entId = String(req.params.entitlementId || '');
    const row = db
      .prepare(
        `SELECT d.*, o.payment_status, o.order_number, p.name as product_name, p.sku, p.version, p.install_instructions, p.documentation
         FROM download_entitlements d
         JOIN orders o ON o.id = d.order_id
         JOIN products p ON p.id = d.product_id
         WHERE d.id = ? AND d.user_id = ?`
      )
      .get(entId, req.user!.id) as Record<string, unknown> | undefined;

    if (!row || row.payment_status !== 'paid') {
      res.status(403).json({ error: 'Paid entitlement not verified for this account.' });
      return;
    }
    if (Number(row.download_count) >= Number(row.max_downloads)) {
      res.status(429).json({ error: 'Maximum download quota reached. Contact Discord support for reset.' });
      return;
    }

    db.prepare('UPDATE download_entitlements SET download_count = download_count + 1 WHERE id = ?').run(entId);

    res.json({
      manifest: {
        orderNumber: String(row.order_number),
        sku: String(row.sku),
        productName: String(row.product_name),
        version: String(row.version),
        licenseKey: String(row.license_key),
        installInstructions: String(row.install_instructions),
        documentation: String(row.documentation),
        note: 'For CFX Asset Escrow resources, your entitlement is also synchronized to your Cfx.re Keymaster portal via Tebex.',
      },
    });
  });

  router.get('/customer/tickets', requireAuth, (req: AuthedRequest, res: Response) => {
    const rows = db
      .prepare('SELECT * FROM support_tickets WHERE user_id = ? ORDER BY updated_at DESC')
      .all(req.user!.id) as Array<Record<string, unknown>>;

    res.json({
      tickets: rows.map((r) => ({
        id: String(r.id),
        userId: String(r.user_id),
        subject: String(r.subject),
        category: String(r.category),
        orderNumber: String(r.order_number),
        message: String(r.message),
        status: String(r.status),
        adminReply: String(r.admin_reply),
        createdAt: String(r.created_at),
        updatedAt: String(r.updated_at),
      })),
    });
  });

  router.post('/customer/tickets', requireAuth, (req: AuthedRequest, res: Response) => {
    const subject = typeof req.body?.subject === 'string' ? req.body.subject.trim().slice(0, 180) : '';
    const category = typeof req.body?.category === 'string' ? req.body.category.trim().slice(0, 80) : 'Order Support';
    const orderNumber = typeof req.body?.orderNumber === 'string' ? req.body.orderNumber.trim().slice(0, 60) : '';
    const message = typeof req.body?.message === 'string' ? req.body.message.trim().slice(0, 3000) : '';

    if (!subject || !message) {
      res.status(400).json({ error: 'Subject and message are required.' });
      return;
    }

    const now = new Date().toISOString();
    const id = crypto.randomUUID();
    db.prepare(
      `INSERT INTO support_tickets (id, user_id, subject, category, order_number, message, status, admin_reply, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 'open', '', ?, ?)`
    ).run(id, req.user!.id, subject, category, orderNumber, message, now, now);

    res.status(201).json({ ok: true, ticketId: id });
  });

  router.get('/customer/service-requests', requireAuth, (req: AuthedRequest, res: Response) => {
    const rows = db
      .prepare(
        `SELECT sr.*, p.name as product_name
         FROM service_requests sr
         LEFT JOIN products p ON p.id = sr.product_id
         WHERE sr.user_id = ?
         ORDER BY sr.created_at DESC`
      )
      .all(req.user!.id) as Array<Record<string, unknown>>;
    res.json({
      requests: rows.map((r) => ({
        id: String(r.id),
        userId: r.user_id ? String(r.user_id) : null,
        productId: r.product_id ? String(r.product_id) : null,
        productName: r.product_name ? String(r.product_name) : undefined,
        customerName: String(r.customer_name),
        customerEmail: String(r.customer_email),
        discordHandle: String(r.discord_handle),
        serverFramework: String(r.server_framework),
        projectSummary: String(r.project_summary),
        requirements: String(r.requirements),
        budgetRange: String(r.budget_range),
        status: String(r.status),
        createdAt: String(r.created_at),
      })),
    });
  });

  // ---------------- DISCOUNTS & TEBEX CHECKOUT ----------------
  router.post('/discounts/validate', (req: Request, res: Response) => {
    const code = typeof req.body?.code === 'string' ? req.body.code.trim().toUpperCase() : '';
    const subtotalUsd = Number(req.body?.subtotalUsd || 0);
    if (!code) {
      res.status(400).json({ error: 'Enter a discount code.' });
      return;
    }
    const disc = db.prepare('SELECT * FROM discounts WHERE UPPER(code) = ? AND active = 1').get(code) as
      | { code: string; percent_off: number; min_order_usd: number; max_uses: number; uses_count: number }
      | undefined;
    if (!disc || disc.uses_count >= disc.max_uses) {
      res.status(404).json({ error: 'Discount code is invalid or expired.' });
      return;
    }
    if (subtotalUsd < disc.min_order_usd) {
      res.status(400).json({ error: `Minimum order of $${disc.min_order_usd} required for ${disc.code}.` });
      return;
    }
    const discountUsd = Math.round((subtotalUsd * disc.percent_off) / 100);
    res.json({ code: disc.code, percentOff: disc.percent_off, discountUsd });
  });

  router.post('/checkout/create', optionalAuth, async (req: AuthedRequest, res: Response) => {
    const itemsInput = Array.isArray(req.body?.items) ? req.body.items : [];
    const customerEmail = typeof req.body?.customerEmail === 'string' ? req.body.customerEmail.trim().toLowerCase() : '';
    const customerName = typeof req.body?.customerName === 'string' ? req.body.customerName.trim().slice(0, 120) : '';
    const discountCodeInput = typeof req.body?.discountCode === 'string' ? req.body.discountCode.trim().toUpperCase() : '';

    if (!customerEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail) || !customerName) {
      res.status(400).json({ error: 'Valid customer name and email are required.' });
      return;
    }
    if (itemsInput.length === 0) {
      res.status(400).json({ error: 'Your shopping cart is empty.' });
      return;
    }

    // Recompute authoritative prices from SQLite — never trust client-submitted prices
    const verifiedItems: Array<{
      productId: string;
      sku: string;
      slug: string;
      name: string;
      categoryName: string;
      priceUsd: number;
      previewImage: string;
      isService: boolean;
      quantity: number;
    }> = [];

    for (const rawItem of itemsInput) {
      const pid = String(rawItem?.productId || '');
      const qty = Math.max(1, Math.min(10, Number(rawItem?.quantity || 1)));
      const pRow = db.prepare('SELECT * FROM products WHERE id = ?').get(pid) as Record<string, unknown> | undefined;
      if (!pRow) {
        res.status(400).json({ error: `Invalid product in cart: ${pid}` });
        return;
      }
      verifiedItems.push({
        productId: String(pRow.id),
        sku: String(pRow.sku),
        slug: String(pRow.slug),
        name: String(pRow.name),
        categoryName: String(pRow.category_name),
        priceUsd: Number(pRow.price_usd),
        previewImage: String(pRow.preview_image),
        isService: Boolean(pRow.is_service),
        quantity: qty,
      });
    }

    const subtotalUsd = verifiedItems.reduce((sum, item) => sum + item.priceUsd * item.quantity, 0);
    let discountUsd = 0;
    let appliedCode: string | null = null;

    if (discountCodeInput) {
      const disc = db.prepare('SELECT * FROM discounts WHERE UPPER(code) = ? AND active = 1').get(discountCodeInput) as
        | { code: string; percent_off: number; min_order_usd: number; max_uses: number; uses_count: number }
        | undefined;
      if (disc && disc.uses_count < disc.max_uses && subtotalUsd >= disc.min_order_usd) {
        discountUsd = Math.round((subtotalUsd * disc.percent_off) / 100);
        appliedCode = disc.code;
      }
    }

    const totalUsd = Math.max(1, subtotalUsd - discountUsd);
    const orderId = crypto.randomUUID();
    const orderNumber = `FX-${Date.now().toString().slice(-6)}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const createdAt = new Date().toISOString();

    const tebexPublicToken = process.env.TEBEX_PUBLIC_TOKEN?.trim() || '';
    const tebexSecretKey = process.env.TEBEX_SECRET_KEY?.trim() || '';

    let tebexBasketIdent: string | null = null;
    let tebexCheckoutUrl: string | null = null;
    let paymentStatus: 'pending' | 'awaiting_webhook' = 'pending';

    if (tebexPublicToken && tebexSecretKey) {
      try {
        const appUrl = process.env.APP_URL?.trim() || `${req.protocol}://${req.get('host')}`;
        const basketResp = await fetch(`https://headless.tebex.io/api/accounts/${encodeURIComponent(tebexPublicToken)}/baskets`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Basic ${Buffer.from(`${tebexPublicToken}:${tebexSecretKey}`).toString('base64')}`,
          },
          body: JSON.stringify({
            complete_url: `${appUrl}/orders?order=${encodeURIComponent(orderNumber)}`,
            cancel_url: `${appUrl}/checkout`,
            custom: { order_number: orderNumber, order_id: orderId },
          }),
        });
        if (basketResp.ok) {
          const basketData = (await basketResp.json()) as { data?: { ident?: string; links?: { checkout?: string } } };
          tebexBasketIdent = basketData.data?.ident || null;
          tebexCheckoutUrl = basketData.data?.links?.checkout || null;
          paymentStatus = 'awaiting_webhook';
        }
      } catch {
        // Leave pending if Tebex upstream fails
      }
    }

    db.prepare(
      `INSERT INTO orders
       (id, order_number, user_id, customer_email, customer_name, items_json, subtotal_usd, discount_usd, total_usd, discount_code, payment_provider, payment_status, tebex_basket_ident, fulfillment_status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'tebex', ?, ?, 'pending', ?)`
    ).run(
      orderId,
      orderNumber,
      req.user?.id || null,
      customerEmail,
      customerName,
      JSON.stringify(verifiedItems),
      subtotalUsd,
      discountUsd,
      totalUsd,
      appliedCode,
      paymentStatus,
      tebexBasketIdent,
      createdAt
    );

    res.status(201).json({
      orderNumber,
      orderId,
      subtotalUsd,
      discountUsd,
      totalUsd,
      paymentStatus,
      tebexConfigured: Boolean(tebexPublicToken && tebexSecretKey),
      tebexCheckoutUrl,
      tebexStoreUrl: getSetting('tebex_store_url', 'https://fantasticx.tebex.io'),
      message:
        tebexCheckoutUrl
          ? 'Redirecting to verified Tebex checkout.'
          : 'Order created in pending state. Downloads remain locked until Tebex payment webhook confirmation or admin payment verification.',
    });
  });

  // Server-Side Tebex Webhook Verification (HMAC-SHA256)
  router.post('/webhooks/tebex', (req: Request, res: Response) => {
    const webhookSecret = process.env.TEBEX_WEBHOOK_SECRET?.trim();
    if (!webhookSecret) {
      res.status(503).json({ error: 'TEBEX_WEBHOOK_SECRET not configured on server.' });
      return;
    }

    const signature = String(req.headers['x-signature'] || '');
    const capturedRaw = (req as Request & { rawBody?: string }).rawBody;
    const rawBody = capturedRaw !== undefined ? capturedRaw : typeof req.body === 'string' ? req.body : JSON.stringify(req.body || {});
    const bodyHash = crypto.createHash('sha256').update(rawBody).digest('hex');
    const expectedSig = crypto.createHmac('sha256', webhookSecret).update(bodyHash).digest('hex');

    const a = Buffer.from(signature, 'utf8');
    const b = Buffer.from(expectedSig, 'utf8');
    if (!signature || a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      res.status(401).json({ error: 'Invalid webhook signature.' });
      return;
    }

    const payload = typeof req.body === 'string' ? safeJsonParse<Record<string, unknown>>(req.body, {}) : (req.body as Record<string, unknown>);
    if (payload?.type === 'validation.webhook') {
      res.json({ id: payload.id });
      return;
    }

    const subject = (payload?.subject || {}) as Record<string, unknown>;
    const custom = (subject?.custom || {}) as Record<string, unknown>;
    const orderNumber = typeof custom.order_number === 'string' ? custom.order_number : '';
    const transactionId = typeof subject.transaction_id === 'string' ? subject.transaction_id : '';

    if (payload?.type === 'payment.completed' && orderNumber) {
      fulfillPaidOrder(orderNumber, transactionId || `TBX-${Date.now()}`);
    }

    res.json({ ok: true });
  });

  // ---------------- ADMIN AUTH & DASHBOARD ----------------
  router.get('/admin/bootstrap-status', (_req: Request, res: Response) => {
    const envPasscodeSet = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0);
    const claimedRow = db.prepare('SELECT id, claimed_by_email FROM admin_credentials WHERE id = ?').get('primary') as
      | { id: string; claimed_by_email: string }
      | undefined;

    res.json({
      envConfigured: envPasscodeSet,
      claimed: Boolean(claimedRow),
      needsSetup: !envPasscodeSet && !claimedRow,
    });
  });

  router.post('/admin/claim', (req: Request, res: Response) => {
    const envPasscode = process.env.ADMIN_PASSCODE?.trim();
    if (envPasscode) {
      res.status(409).json({ error: 'Admin passcode is configured via server environment secrets.' });
      return;
    }
    const existing = db.prepare('SELECT id FROM admin_credentials WHERE id = ?').get('primary');
    if (existing) {
      res.status(409).json({ error: 'Admin access has already been claimed. Sign in with your admin password.' });
      return;
    }

    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : 'admin@fantasticx.dev';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (password.length < 8) {
      res.status(400).json({ error: 'Admin password must be at least 8 characters.' });
      return;
    }

    db.prepare('INSERT INTO admin_credentials (id, password_hash, claimed_by_email, updated_at) VALUES (?, ?, ?, ?)').run(
      'primary',
      hashPassword(password),
      email,
      new Date().toISOString()
    );

    const token = signSessionToken({ sub: 'admin-primary', email, role: 'admin' });
    setSessionCookie(res, 'fx_admin_session', token);
    res.status(201).json({ ok: true, token, email });
  });

  router.post('/admin/login', (req: Request, res: Response) => {
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!password) {
      res.status(400).json({ error: 'Admin password is required.' });
      return;
    }

    const envPasscode = process.env.ADMIN_PASSCODE?.trim();
    if (envPasscode) {
      if (!verifyPlainSecret(password, envPasscode)) {
        res.status(401).json({ error: 'Invalid admin credentials.' });
        return;
      }
      const token = signSessionToken({ sub: 'admin-env', email: 'owner@fantasticx.dev', role: 'admin' });
      setSessionCookie(res, 'fx_admin_session', token);
      res.json({ ok: true, token, email: 'owner@fantasticx.dev' });
      return;
    }

    const claimed = db.prepare('SELECT password_hash, claimed_by_email FROM admin_credentials WHERE id = ?').get('primary') as
      | { password_hash: string; claimed_by_email: string }
      | undefined;

    if (!claimed || !verifyPassword(password, claimed.password_hash)) {
      res.status(401).json({ error: 'Invalid admin credentials.' });
      return;
    }

    const token = signSessionToken({ sub: 'admin-primary', email: claimed.claimed_by_email, role: 'admin' });
    setSessionCookie(res, 'fx_admin_session', token);
    res.json({ ok: true, token, email: claimed.claimed_by_email });
  });

  router.get('/admin/session', requireAdmin, (req: AuthedRequest, res: Response) => {
    res.json({ authenticated: true, admin: req.user });
  });

  router.get('/admin/analytics', requireAdmin, (_req: AuthedRequest, res: Response) => {
    const productCount = (db.prepare('SELECT COUNT(*) as cnt FROM products').get() as { cnt: number }).cnt;
    const customerCount = (db.prepare('SELECT COUNT(*) as cnt FROM users').get() as { cnt: number }).cnt;
    const orderStats = db
      .prepare(
        `SELECT
           COUNT(*) as total_orders,
           SUM(CASE WHEN payment_status = 'paid' THEN 1 ELSE 0 END) as paid_orders,
           SUM(CASE WHEN payment_status = 'paid' THEN total_usd ELSE 0 END) as total_revenue
         FROM orders`
      )
      .get() as { total_orders: number; paid_orders: number | null; total_revenue: number | null };

    const openTickets = (db.prepare("SELECT COUNT(*) as cnt FROM support_tickets WHERE status != 'resolved'").get() as { cnt: number }).cnt;
    const serviceRequests = (db.prepare("SELECT COUNT(*) as cnt FROM service_requests WHERE status != 'completed'").get() as { cnt: number }).cnt;

    const categoryBreakdown = db
      .prepare(
        `SELECT category_name as name, COUNT(*) as count, ROUND(AVG(price_usd), 2) as avg_price
         FROM products GROUP BY category_id ORDER BY count DESC`
      )
      .all();

    res.json({
      totalProducts: productCount,
      totalCustomers: customerCount,
      totalOrders: orderStats.total_orders || 0,
      paidOrders: orderStats.paid_orders || 0,
      totalRevenueUsd: orderStats.total_revenue || 0,
      openTickets,
      activeServiceRequests: serviceRequests,
      categoryBreakdown,
    });
  });

  router.post('/admin/products/upload-image', requireAdmin, (req: AuthedRequest, res: Response) => {
    const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '';
    const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp|svg\+xml);base64,([A-Za-z0-9+/=]+)$/);
    if (!match) {
      res.status(400).json({ error: 'Only PNG, JPG, WebP, or SVG base64 image uploads are supported.' });
      return;
    }
    const ext = match[1] === 'jpeg' ? 'jpg' : match[1] === 'svg+xml' ? 'svg' : match[1];
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length > 4 * 1024 * 1024) {
      res.status(413).json({ error: 'Image size exceeds 4MB limit.' });
      return;
    }

    const uploadsDir = path.resolve(process.cwd(), 'public', 'uploads');
    if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
    const fileName = `fx-asset-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${ext}`;
    const resolvedPath = path.resolve(uploadsDir, fileName);
    if (!resolvedPath.startsWith(uploadsDir + path.sep)) {
      res.status(400).json({ error: 'Invalid upload destination.' });
      return;
    }

    fs.writeFileSync(resolvedPath, buffer);
    res.json({ url: `/uploads/${fileName}` });
  });

  router.post('/admin/gta5mods/search', requireAdmin, async (req: AuthedRequest, res: Response) => {
    const query = typeof req.body?.query === 'string' ? req.body.query.trim().slice(0, 80) : '';
    if (!query) {
      res.status(400).json({ error: 'Search query is required.' });
      return;
    }
    try {
      const targetUrl = `https://www.gta5-mods.com/search/${encodeURIComponent(query)}`;
      const resp = await fetch(targetUrl, {
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; FantasticXAdmin/1.0)' },
      });
      if (!resp.ok) {
        res.status(502).json({ error: 'GTA5-Mods search returned an upstream error.' });
        return;
      }
      const html = await resp.text();
      const seen = new Set<string>();
      const results: Array<{ title: string; imageUrl: string; modSlug: string; modUrl: string }> = [];
      const imgRegex = /https:\/\/img\.gta5-mods\.com\/q75-w500-h333-cfill\/images\/([a-zA-Z0-9_-]+)\/([a-zA-Z0-9_.-]+\.(?:jpg|jpeg|png|webp))/g;
      for (const match of html.matchAll(imgRegex)) {
        const imageUrl = match[0];
        const modSlug = match[1];
        if (seen.has(modSlug)) continue;
        seen.add(modSlug);
        const linkMatch = html.match(new RegExp(`href="(/(?:vehicles|maps|scripts|player|weapons|misc|tools|paintjobs)/${modSlug}[^"]*)"`));
        const modUrl = linkMatch ? `https://www.gta5-mods.com${linkMatch[1]}` : `https://www.gta5-mods.com/search/${encodeURIComponent(modSlug)}`;
        const title = modSlug
          .replace(/-[0-9a-f]{8}-[0-9a-f]{4}.*$/i, '')
          .replace(/-/g, ' ')
          .replace(/\b\w/g, (c) => c.toUpperCase());
        results.push({ title, imageUrl, modSlug, modUrl });
        if (results.length >= 12) break;
      }
      res.json({ results });
    } catch {
      res.status(502).json({ error: 'Could not reach GTA5-Mods.' });
    }
  });

  router.post('/admin/gta5mods/inspect', requireAdmin, async (req: AuthedRequest, res: Response) => {
    const rawUrl = typeof req.body?.modUrl === 'string' ? req.body.modUrl.trim() : '';
    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      res.status(400).json({ error: 'Enter a valid https://www.gta5-mods.com/... URL.' });
      return;
    }
    if (
      parsed.protocol !== 'https:' ||
      (parsed.hostname !== 'www.gta5-mods.com' && parsed.hostname !== 'gta5-mods.com')
    ) {
      res.status(400).json({ error: 'Only official gta5-mods.com HTTPS URLs are allowed.' });
      return;
    }

    try {
      const resp = await fetch(parsed.toString(), {
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; FantasticXAdmin/1.0)' },
      });
      if (!resp.ok) {
        res.status(502).json({ error: 'Could not load that GTA5-Mods page.' });
        return;
      }
      const html = await resp.text();
      const pathParts = parsed.pathname.split('/').filter(Boolean);
      const slug = pathParts[1] || '';
      const escapedSlug = slug.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const pattern = slug
        ? new RegExp(`https://img\\.gta5-mods\\.com/q(?:95|85-w800|75-w500-h333-cfill)/images/${escapedSlug}/[a-zA-Z0-9_.-]+\\.(?:jpg|jpeg|png|webp)`, 'g')
        : /https:\/\/img\.gta5-mods\.com\/q(?:95|85-w800|75-w500-h333-cfill)\/images\/[a-zA-Z0-9_-]+\/[a-zA-Z0-9_.-]+\.(?:jpg|jpeg|png|webp)/g;

      const imgs = [...new Set([...html.matchAll(pattern)].map((m) => m[0]))];
      // Prefer q85-w800 / q95 gallery images and avoid duplicate resolutions of same filename
      const byFile = new Map<string, string>();
      for (const u of imgs) {
        const fileKey = u.split('/').pop() || u;
        const existing = byFile.get(fileKey);
        if (!existing || u.includes('/q95/') || (u.includes('/q85-w800/') && !existing.includes('/q95/'))) {
          byFile.set(fileKey, u);
        }
      }
      const galleryImages = [...byFile.values()].slice(0, 6);
      if (galleryImages.length === 0) {
        res.status(404).json({ error: 'No mod gallery images were detected on that page.' });
        return;
      }
      res.json({
        previewImage: galleryImages[0],
        galleryImages,
      });
    } catch {
      res.status(502).json({ error: 'Network error fetching GTA5-Mods page.' });
    }
  });

  router.post('/admin/products', requireAdmin, (req: AuthedRequest, res: Response) => {
    const b = req.body || {};
    const name = typeof b.name === 'string' ? b.name.trim().slice(0, 140) : '';
    const categoryId = typeof b.categoryId === 'string' ? b.categoryId.trim() : '';
    const priceUsd = Number(b.priceUsd);
    if (!name || !categoryId || !Number.isFinite(priceUsd) || priceUsd < 1) {
      res.status(400).json({ error: 'Product name, valid category, and USD price are required.' });
      return;
    }

    const catRow = db.prepare('SELECT * FROM categories WHERE id = ?').get(categoryId) as
      | { id: string; code: string; slug: string; name: string }
      | undefined;
    if (!catRow) {
      res.status(400).json({ error: 'Selected category does not exist.' });
      return;
    }

    const countInCat = (db.prepare('SELECT COUNT(*) as cnt FROM products WHERE category_id = ?').get(categoryId) as { cnt: number }).cnt;
    const sku = typeof b.sku === 'string' && b.sku.trim() ? b.sku.trim().toUpperCase() : `FX-${catRow.code}${String(countInCat + 1).padStart(2, '0')}`;
    const id = `${sku.toLowerCase()}-${crypto.randomBytes(2).toString('hex')}`;
    const baseSlug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    const slugExists = db.prepare('SELECT id FROM products WHERE slug = ?').get(baseSlug);
    const slug = slugExists ? `${baseSlug}-${crypto.randomBytes(2).toString('hex')}` : baseSlug;
    const now = new Date().toISOString();

    const previewImage =
      typeof b.previewImage === 'string' && b.previewImage.trim()
        ? b.previewImage.trim()
        : `/api/previews/${sku}.svg?view=hero`;

    const galleryImages = Array.isArray(b.galleryImages) && b.galleryImages.length > 0
      ? b.galleryImages.map(String)
      : [previewImage, `/api/previews/${sku}.svg?view=detail`, `/api/previews/${sku}.svg?view=blueprint`];

    db.prepare(
      `INSERT INTO products (
        id, sku, slug, name, category_id, category_slug, category_name,
        short_description, full_description, price_usd, compare_at_price,
        frameworks_json, tags_json, specs_json, features_json, dependencies_json,
        version, delivery_type, escrow_status, game_build,
        install_instructions, documentation, preview_image, gallery_json,
        is_featured, is_best_seller, is_new_arrival, is_trending, is_service,
        popularity_score, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      sku,
      slug,
      name,
      catRow.id,
      catRow.slug,
      catRow.name,
      String(b.shortDescription || `${name} custom FiveM resource.`),
      String(b.fullDescription || b.shortDescription || `${name} built for FiveM servers.`),
      Math.round(priceUsd),
      b.compareAtPrice ? Math.round(Number(b.compareAtPrice)) : null,
      JSON.stringify(Array.isArray(b.frameworks) ? b.frameworks : ['Standalone']),
      JSON.stringify(Array.isArray(b.tags) ? b.tags : [catRow.name]),
      JSON.stringify(Array.isArray(b.specs) ? b.specs : [{ label: 'Category', value: catRow.name }]),
      JSON.stringify(Array.isArray(b.features) ? b.features : ['Verified clean package']),
      JSON.stringify(Array.isArray(b.dependencies) ? b.dependencies : ['None']),
      String(b.version || '1.0.0'),
      String(b.deliveryType || 'Instant Digital Archive'),
      String(b.escrowStatus || 'CFX Asset Escrow'),
      String(b.gameBuild || '2802+'),
      String(b.installInstructions || 'Extract to resources and ensure in server.cfg.'),
      String(b.documentation || 'See included README.md.'),
      previewImage,
      JSON.stringify(galleryImages),
      b.isFeatured ? 1 : 0,
      b.isBestSeller ? 1 : 0,
      b.isNewArrival ? 1 : 0,
      b.isTrending ? 1 : 0,
      b.isService ? 1 : 0,
      500,
      now,
      now
    );

    const created = db.prepare('SELECT * FROM products WHERE id = ?').get(id) as Record<string, unknown>;
    res.status(201).json({ product: mapProductRow(created) });
  });

  router.patch('/admin/products/:id', requireAdmin, (req: AuthedRequest, res: Response) => {
    const id = String(req.params.id || '');
    const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(id) as Record<string, unknown> | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Product not found' });
      return;
    }

    const b = req.body || {};
    const categoryId = typeof b.categoryId === 'string' ? b.categoryId : String(existing.category_id);
    const catRow = db.prepare('SELECT id, slug, name FROM categories WHERE id = ?').get(categoryId) as
      | { id: string; slug: string; name: string }
      | undefined;

    const previewImage =
      typeof b.previewImage === 'string' && b.previewImage.trim()
        ? b.previewImage.trim()
        : String(existing.preview_image);

    const galleryJson = Array.isArray(b.galleryImages)
      ? JSON.stringify(b.galleryImages.map(String))
      : String(existing.gallery_json);

    db.prepare(
      `UPDATE products SET
        name = ?, category_id = ?, category_slug = ?, category_name = ?,
        short_description = ?, full_description = ?, price_usd = ?, compare_at_price = ?,
        frameworks_json = ?, tags_json = ?, specs_json = ?, features_json = ?, dependencies_json = ?,
        version = ?, delivery_type = ?, escrow_status = ?, game_build = ?,
        install_instructions = ?, documentation = ?, preview_image = ?, gallery_json = ?,
        is_featured = ?, is_best_seller = ?, is_new_arrival = ?, is_trending = ?, is_service = ?,
        updated_at = ?
       WHERE id = ?`
    ).run(
      typeof b.name === 'string' ? b.name.trim() : String(existing.name),
      catRow ? catRow.id : String(existing.category_id),
      catRow ? catRow.slug : String(existing.category_slug),
      catRow ? catRow.name : String(existing.category_name),
      typeof b.shortDescription === 'string' ? b.shortDescription : String(existing.short_description),
      typeof b.fullDescription === 'string' ? b.fullDescription : String(existing.full_description),
      b.priceUsd !== undefined ? Math.max(1, Math.round(Number(b.priceUsd))) : Number(existing.price_usd),
      b.compareAtPrice === null || b.compareAtPrice === '' ? null : b.compareAtPrice !== undefined ? Math.round(Number(b.compareAtPrice)) : existing.compare_at_price,
      Array.isArray(b.frameworks) ? JSON.stringify(b.frameworks) : String(existing.frameworks_json),
      Array.isArray(b.tags) ? JSON.stringify(b.tags) : String(existing.tags_json),
      Array.isArray(b.specs) ? JSON.stringify(b.specs) : String(existing.specs_json),
      Array.isArray(b.features) ? JSON.stringify(b.features) : String(existing.features_json),
      Array.isArray(b.dependencies) ? JSON.stringify(b.dependencies) : String(existing.dependencies_json),
      typeof b.version === 'string' ? b.version : String(existing.version),
      typeof b.deliveryType === 'string' ? b.deliveryType : String(existing.delivery_type),
      typeof b.escrowStatus === 'string' ? b.escrowStatus : String(existing.escrow_status),
      typeof b.gameBuild === 'string' ? b.gameBuild : String(existing.game_build),
      typeof b.installInstructions === 'string' ? b.installInstructions : String(existing.install_instructions),
      typeof b.documentation === 'string' ? b.documentation : String(existing.documentation),
      previewImage,
      galleryJson,
      b.isFeatured !== undefined ? (b.isFeatured ? 1 : 0) : Number(existing.is_featured),
      b.isBestSeller !== undefined ? (b.isBestSeller ? 1 : 0) : Number(existing.is_best_seller),
      b.isNewArrival !== undefined ? (b.isNewArrival ? 1 : 0) : Number(existing.is_new_arrival),
      b.isTrending !== undefined ? (b.isTrending ? 1 : 0) : Number(existing.is_trending),
      b.isService !== undefined ? (b.isService ? 1 : 0) : Number(existing.is_service),
      new Date().toISOString(),
      id
    );

    const updated = db.prepare('SELECT * FROM products WHERE id = ?').get(id) as Record<string, unknown>;
    res.json({ product: mapProductRow(updated) });
  });

  router.delete('/admin/products/:id', requireAdmin, (req: AuthedRequest, res: Response) => {
    const id = String(req.params.id || '');
    const result = db.prepare('DELETE FROM products WHERE id = ?').run(id);
    if (result.changes === 0) {
      res.status(404).json({ error: 'Product not found' });
      return;
    }
    res.json({ ok: true });
  });

  router.get('/admin/orders', requireAdmin, (_req: AuthedRequest, res: Response) => {
    const rows = db.prepare('SELECT * FROM orders ORDER BY created_at DESC LIMIT 200').all() as Array<Record<string, unknown>>;
    res.json({
      orders: rows.map((r) => ({
        id: String(r.id),
        orderNumber: String(r.order_number),
        userId: r.user_id ? String(r.user_id) : null,
        customerEmail: String(r.customer_email),
        customerName: String(r.customer_name),
        items: safeJsonParse(String(r.items_json), []),
        subtotalUsd: Number(r.subtotal_usd),
        discountUsd: Number(r.discount_usd),
        totalUsd: Number(r.total_usd),
        discountCode: r.discount_code ? String(r.discount_code) : null,
        paymentProvider: String(r.payment_provider),
        paymentStatus: String(r.payment_status),
        tebexBasketIdent: r.tebex_basket_ident ? String(r.tebex_basket_ident) : null,
        tebexTransactionId: r.tebex_transaction_id ? String(r.tebex_transaction_id) : null,
        fulfillmentStatus: String(r.fulfillment_status),
        createdAt: String(r.created_at),
        paidAt: r.paid_at ? String(r.paid_at) : null,
      })),
    });
  });

  router.patch('/admin/orders/:id', requireAdmin, (req: AuthedRequest, res: Response) => {
    const id = String(req.params.id || '');
    const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(id) as Record<string, unknown> | undefined;
    if (!order) {
      res.status(404).json({ error: 'Order not found' });
      return;
    }
    const paymentStatus = typeof req.body?.paymentStatus === 'string' ? req.body.paymentStatus : String(order.payment_status);
    const fulfillmentStatus = typeof req.body?.fulfillmentStatus === 'string' ? req.body.fulfillmentStatus : String(order.fulfillment_status);
    const tebexTransactionId = typeof req.body?.tebexTransactionId === 'string' ? req.body.tebexTransactionId.trim() : '';

    if (paymentStatus === 'paid' && order.payment_status !== 'paid') {
      fulfillPaidOrder(String(order.order_number), tebexTransactionId || `ADMIN-VERIFIED-${Date.now()}`);
    } else {
      db.prepare('UPDATE orders SET payment_status = ?, fulfillment_status = ? WHERE id = ?').run(
        paymentStatus,
        fulfillmentStatus,
        id
      );
    }
    res.json({ ok: true });
  });

  router.get('/admin/customers', requireAdmin, (_req: AuthedRequest, res: Response) => {
    const rows = db
      .prepare(
        `SELECT u.id, u.email, u.name, u.role, u.discord_handle, u.fivem_cfx_id, u.created_at,
                COUNT(o.id) as order_count,
                COALESCE(SUM(CASE WHEN o.payment_status = 'paid' THEN o.total_usd ELSE 0 END), 0) as total_spent
         FROM users u
         LEFT JOIN orders o ON o.user_id = u.id
         GROUP BY u.id
         ORDER BY u.created_at DESC`
      )
      .all() as Array<Record<string, unknown>>;

    res.json({
      customers: rows.map((r) => ({
        id: String(r.id),
        email: String(r.email),
        name: String(r.name),
        discordHandle: String(r.discord_handle),
        fivemCfxId: String(r.fivem_cfx_id),
        orderCount: Number(r.order_count),
        totalSpentUsd: Number(r.total_spent),
        createdAt: String(r.created_at),
      })),
    });
  });

  router.get('/admin/tickets', requireAdmin, (_req: AuthedRequest, res: Response) => {
    const rows = db
      .prepare(
        `SELECT t.*, u.email as customer_email, u.name as customer_name
         FROM support_tickets t
         LEFT JOIN users u ON u.id = t.user_id
         ORDER BY t.updated_at DESC`
      )
      .all() as Array<Record<string, unknown>>;

    res.json({
      tickets: rows.map((r) => ({
        id: String(r.id),
        userId: String(r.user_id),
        customerEmail: String(r.customer_email || ''),
        customerName: String(r.customer_name || ''),
        subject: String(r.subject),
        category: String(r.category),
        orderNumber: String(r.order_number),
        message: String(r.message),
        status: String(r.status),
        adminReply: String(r.admin_reply),
        createdAt: String(r.created_at),
        updatedAt: String(r.updated_at),
      })),
    });
  });

  router.patch('/admin/tickets/:id', requireAdmin, (req: AuthedRequest, res: Response) => {
    const status = typeof req.body?.status === 'string' ? req.body.status : 'in_progress';
    const adminReply = typeof req.body?.adminReply === 'string' ? req.body.adminReply.trim().slice(0, 3000) : '';
    db.prepare('UPDATE support_tickets SET status = ?, admin_reply = ?, updated_at = ? WHERE id = ?').run(
      status,
      adminReply,
      new Date().toISOString(),
      String(req.params.id || '')
    );
    res.json({ ok: true });
  });

  router.get('/admin/service-requests', requireAdmin, (_req: AuthedRequest, res: Response) => {
    const rows = db
      .prepare(
        `SELECT sr.*, p.name as product_name
         FROM service_requests sr
         LEFT JOIN products p ON p.id = sr.product_id
         ORDER BY sr.created_at DESC`
      )
      .all() as Array<Record<string, unknown>>;
    res.json({
      requests: rows.map((r) => ({
        id: String(r.id),
        customerName: String(r.customer_name),
        customerEmail: String(r.customer_email),
        discordHandle: String(r.discord_handle),
        serverFramework: String(r.server_framework),
        projectSummary: String(r.project_summary),
        requirements: String(r.requirements),
        budgetRange: String(r.budget_range),
        productName: r.product_name ? String(r.product_name) : null,
        status: String(r.status),
        createdAt: String(r.created_at),
      })),
    });
  });

  router.patch('/admin/service-requests/:id', requireAdmin, (req: AuthedRequest, res: Response) => {
    const status = typeof req.body?.status === 'string' ? req.body.status : 'reviewing';
    db.prepare('UPDATE service_requests SET status = ? WHERE id = ?').run(status, String(req.params.id || ''));
    res.json({ ok: true });
  });

  router.get('/admin/discounts', requireAdmin, (_req: AuthedRequest, res: Response) => {
    const rows = db.prepare('SELECT * FROM discounts ORDER BY code ASC').all() as Array<Record<string, unknown>>;
    res.json({
      discounts: rows.map((r) => ({
        id: String(r.id),
        code: String(r.code),
        percentOff: Number(r.percent_off),
        active: Boolean(r.active),
        minOrderUsd: Number(r.min_order_usd),
        maxUses: Number(r.max_uses),
        usesCount: Number(r.uses_count),
      })),
    });
  });

  router.post('/admin/discounts', requireAdmin, (req: AuthedRequest, res: Response) => {
    const code = typeof req.body?.code === 'string' ? req.body.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '') : '';
    const percentOff = Math.min(90, Math.max(1, Number(req.body?.percentOff || 10)));
    const minOrderUsd = Math.max(0, Number(req.body?.minOrderUsd || 0));
    const maxUses = Math.max(1, Number(req.body?.maxUses || 500));
    if (!code) {
      res.status(400).json({ error: 'Valid code required.' });
      return;
    }
    const id = crypto.randomUUID();
    db.prepare('INSERT INTO discounts (id, code, percent_off, active, min_order_usd, max_uses, uses_count) VALUES (?, ?, ?, 1, ?, ?, 0)').run(
      id,
      code,
      percentOff,
      minOrderUsd,
      maxUses
    );
    res.status(201).json({ ok: true, id });
  });

  router.delete('/admin/discounts/:id', requireAdmin, (req: AuthedRequest, res: Response) => {
    db.prepare('DELETE FROM discounts WHERE id = ?').run(String(req.params.id || ''));
    res.json({ ok: true });
  });

  router.post('/admin/bundles', requireAdmin, (req: AuthedRequest, res: Response) => {
    const b = req.body || {};
    const name = typeof b.name === 'string' ? b.name.trim() : '';
    const priceUsd = Number(b.priceUsd);
    if (!name || !Number.isFinite(priceUsd)) {
      res.status(400).json({ error: 'Bundle name and price required.' });
      return;
    }
    const id = `bundle-${crypto.randomBytes(3).toString('hex')}`;
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    db.prepare(
      `INSERT INTO bundles (id, slug, name, description, price_usd, compare_at_price, product_ids_json, image_url, tagline, is_featured)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
    ).run(
      id,
      slug,
      name,
      String(b.description || ''),
      Math.round(priceUsd),
      b.compareAtPrice ? Math.round(Number(b.compareAtPrice)) : null,
      JSON.stringify(Array.isArray(b.productIds) ? b.productIds : []),
      String(b.imageUrl || '/src/assets/images/hero_fantasticx_studio_1795811489050.jpg'),
      String(b.tagline || 'Curated Studio Bundle')
    );
    res.status(201).json({ ok: true, id });
  });

  router.delete('/admin/bundles/:id', requireAdmin, (req: AuthedRequest, res: Response) => {
    db.prepare('DELETE FROM bundles WHERE id = ?').run(String(req.params.id || ''));
    res.json({ ok: true });
  });

  router.patch('/admin/settings', requireAdmin, (req: AuthedRequest, res: Response) => {
    const b = req.body || {};
    const upsert = db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)');
    if (typeof b.discordInviteUrl === 'string' && isSafeHttpUrl(b.discordInviteUrl)) {
      upsert.run('discord_invite_url', b.discordInviteUrl.trim());
    }
    if (typeof b.discordSupportUrl === 'string' && isSafeHttpUrl(b.discordSupportUrl)) {
      upsert.run('discord_support_url', b.discordSupportUrl.trim());
    }
    if (typeof b.tebexStoreUrl === 'string' && isSafeHttpUrl(b.tebexStoreUrl)) {
      upsert.run('tebex_store_url', b.tebexStoreUrl.trim());
    }
    if (typeof b.siteAnnouncement === 'string') {
      upsert.run('site_announcement', b.siteAnnouncement.trim().slice(0, 220));
    }
    res.json({ ok: true });
  });

  router.get('/admin/export/products', requireAdmin, (req: AuthedRequest, res: Response) => {
    const rows = db.prepare('SELECT * FROM products ORDER BY sku ASC').all() as Array<Record<string, unknown>>;
    const products = rows.map(mapProductRow);
    if (req.query.format === 'csv') {
      const escapeCsv = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
      const header = ['sku', 'name', 'categoryName', 'priceUsd', 'compareAtPrice', 'frameworks', 'version', 'deliveryType', 'escrowStatus'];
      const lines = [
        header.join(','),
        ...products.map((p) =>
          [
            p.sku,
            p.name,
            p.categoryName,
            p.priceUsd,
            p.compareAtPrice ?? '',
            p.frameworks.join('|'),
            p.version,
            p.deliveryType,
            p.escrowStatus,
          ]
            .map(escapeCsv)
            .join(',')
        ),
      ];
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="fantasticx-products.csv"');
      res.send(lines.join('\n'));
      return;
    }
    res.setHeader('Content-Disposition', 'attachment; filename="fantasticx-products.json"');
    res.json({ exportedAt: new Date().toISOString(), count: products.length, products });
  });

  return router;
}

function fulfillPaidOrder(orderNumber: string, transactionId: string): void {
  const order = db.prepare('SELECT * FROM orders WHERE order_number = ?').get(orderNumber) as Record<string, unknown> | undefined;
  if (!order) return;

  const items = safeJsonParse<Array<{ productId: string; isService: boolean }>>(String(order.items_json), []);
  const hasService = items.some((i) => i.isService);
  const fulfillmentStatus = hasService ? 'manual_review' : 'delivered';
  const now = new Date().toISOString();

  db.prepare(
    `UPDATE orders SET payment_status = 'paid', tebex_transaction_id = ?, fulfillment_status = ?, paid_at = ? WHERE id = ?`
  ).run(transactionId, fulfillmentStatus, now, String(order.id));

  if (order.discount_code) {
    db.prepare('UPDATE discounts SET uses_count = uses_count + 1 WHERE code = ?').run(String(order.discount_code));
  }

  if (order.user_id) {
    const insertEnt = db.prepare(
      `INSERT OR IGNORE INTO download_entitlements (id, user_id, order_id, product_id, license_key, download_count, max_downloads, unlocked_at)
       VALUES (?, ?, ?, ?, ?, 0, 10, ?)`
    );
    for (const item of items) {
      if (!item.isService) {
        const licenseKey = `FX-${crypto.randomBytes(4).toString('hex').toUpperCase()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
        insertEnt.run(crypto.randomUUID(), String(order.user_id), String(order.id), item.productId, licenseKey, now);
      }
    }
  }
}

export function registerSeoRoutes(app: express.Express): void {
  app.get('/robots.txt', (req: Request, res: Response) => {
    const base = process.env.APP_URL?.trim() || `${req.protocol}://${req.get('host')}`;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.send(`User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/admin\nSitemap: ${base}/sitemap.xml\n`);
  });

  app.get('/sitemap.xml', (req: Request, res: Response) => {
    const base = process.env.APP_URL?.trim() || `${req.protocol}://${req.get('host')}`;
    const staticRoutes = [
      '/',
      '/marketplace',
      '/categories',
      '/services',
      '/bundles',
      '/best-sellers',
      '/new-arrivals',
      '/about',
      '/contact',
      '/discord',
      '/faq',
      '/terms',
      '/privacy',
      '/refund-policy',
    ];
    const cats = db.prepare('SELECT slug FROM categories').all() as Array<{ slug: string }>;
    const products = db.prepare('SELECT slug, updated_at FROM products').all() as Array<{ slug: string; updated_at: string }>;

    const urls = [
      ...staticRoutes.map((p) => `<url><loc>${base}${p}</loc><changefreq>weekly</changefreq></url>`),
      ...cats.map((c) => `<url><loc>${base}/marketplace/category/${c.slug}</loc><changefreq>weekly</changefreq></url>`),
      ...products.map((p) => `<url><loc>${base}/product/${p.slug}</loc><lastmod>${p.updated_at.slice(0, 10)}</lastmod></url>`),
    ];

    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>`);
  });
}
