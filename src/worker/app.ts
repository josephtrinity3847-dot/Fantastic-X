import {
  authenticateAdmin,
  authenticateCustomer,
  buildClearCookie,
  buildSessionCookie,
  hashPassword,
  hmacSha256Hex,
  randomHex,
  sha256Hex,
  signSessionToken,
  timingSafeEqualBytes,
  verifyPassword,
  verifyPlainSecret,
} from './auth.ts';
import { ensureD1Ready } from './catalogSeed.ts';
import { renderProductSvg } from './previewSvg.ts';
import type { D1DatabaseLike, SqlValue, WorkerEnv } from './types.ts';

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function jsonResponse(data: unknown, status = 200, headers?: Record<string, string>, setCookies?: string[]): Response {
  const h = new Headers({ 'Content-Type': 'application/json; charset=utf-8', ...(headers || {}) });
  if (setCookies) {
    for (const c of setCookies) h.append('Set-Cookie', c);
  }
  return new Response(JSON.stringify(data), { status, headers: h });
}

async function readJsonBody(request: Request): Promise<Record<string, unknown>> {
  try {
    const text = await request.text();
    if (!text) return {};
    const parsed = JSON.parse(text);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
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

async function getSetting(db: D1DatabaseLike, key: string, fallback = ''): Promise<string> {
  const row = await db.prepare('SELECT value FROM settings WHERE key = ?').bind(key).first<{ value: string }>();
  return row ? row.value : fallback;
}

function base64ToUint8Array(base64: string): Uint8Array {
  const bin = atob(base64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

async function fulfillPaidOrder(db: D1DatabaseLike, orderNumber: string, transactionId: string): Promise<void> {
  const order = await db
    .prepare('SELECT * FROM orders WHERE order_number = ?')
    .bind(orderNumber)
    .first<Record<string, unknown>>();
  if (!order) return;

  const items = safeJsonParse<Array<{ productId: string; isService: boolean }>>(String(order.items_json), []);
  const hasService = items.some((i) => i.isService);
  const fulfillmentStatus = hasService ? 'manual_review' : 'delivered';
  const now = new Date().toISOString();

  const stmts = [
    db
      .prepare(
        `UPDATE orders SET payment_status = 'paid', tebex_transaction_id = ?, fulfillment_status = ?, paid_at = ? WHERE id = ?`
      )
      .bind(transactionId, fulfillmentStatus, now, String(order.id)),
  ];

  if (order.discount_code) {
    stmts.push(
      db.prepare('UPDATE discounts SET uses_count = uses_count + 1 WHERE code = ?').bind(String(order.discount_code))
    );
  }

  if (order.user_id) {
    for (const item of items) {
      if (!item.isService) {
        const licenseKey = `FX-${randomHex(4).toUpperCase()}-${randomHex(4).toUpperCase()}`;
        stmts.push(
          db
            .prepare(
              `INSERT OR IGNORE INTO download_entitlements (id, user_id, order_id, product_id, license_key, download_count, max_downloads, unlocked_at)
               VALUES (?, ?, ?, ?, ?, 0, 10, ?)`
            )
            .bind(crypto.randomUUID(), String(order.user_id), String(order.id), item.productId, licenseKey, now)
        );
      }
    }
  }

  await db.batch(stmts);
}

function getBaseOrigin(request: Request, env: WorkerEnv): string {
  if (env.APP_URL && env.APP_URL.trim().length > 0) {
    return env.APP_URL.trim().replace(/\/+$/, '');
  }
  const u = new URL(request.url);
  return `${u.protocol}//${u.host}`;
}

export async function handleWorkerRequest(request: Request, env: WorkerEnv): Promise<Response> {
  const db = env.DB;
  await ensureD1Ready(db);

  const url = new URL(request.url);
  const pathname = url.pathname;
  const method = request.method.toUpperCase();

  // ---------------- SEO ROUTES ----------------
  if (method === 'GET' && pathname === '/robots.txt') {
    const base = getBaseOrigin(request, env);
    return new Response(
      `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/admin\nSitemap: ${base}/sitemap.xml\n`,
      { status: 200, headers: { 'Content-Type': 'text/plain; charset=utf-8' } }
    );
  }

  if (method === 'GET' && pathname === '/sitemap.xml') {
    const base = getBaseOrigin(request, env);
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
    const cats = (await db.prepare('SELECT slug FROM categories').all<{ slug: string }>()).results;
    const products = (await db.prepare('SELECT slug, updated_at FROM products').all<{ slug: string; updated_at: string }>()).results;

    const urls = [
      ...staticRoutes.map((p) => `<url><loc>${base}${p}</loc><changefreq>weekly</changefreq></url>`),
      ...cats.map((c) => `<url><loc>${base}/marketplace/category/${c.slug}</loc><changefreq>weekly</changefreq></url>`),
      ...products.map((p) => `<url><loc>${base}/product/${p.slug}</loc><lastmod>${p.updated_at.slice(0, 10)}</lastmod></url>`),
    ];

    return new Response(
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>`,
      { status: 200, headers: { 'Content-Type': 'application/xml; charset=utf-8' } }
    );
  }

  // ---------------- UPLOADED MEDIA SERVING (R2 OR FREE-PLAN D1) ----------------
  if (method === 'GET' && pathname.startsWith('/uploads/')) {
    const key = decodeURIComponent(pathname.slice('/uploads/'.length)).replace(/[^a-zA-Z0-9._-]/g, '');
    if (!key) return new Response('Not found', { status: 404 });

    if (env.MEDIA_BUCKET) {
      const obj = await env.MEDIA_BUCKET.get(key);
      if (obj) {
        const bytes = await obj.arrayBuffer();
        return new Response(bytes, {
          status: 200,
          headers: {
            'Content-Type': obj.httpMetadata?.contentType || 'image/png',
            'Cache-Control': 'public, max-age=31536000, immutable',
          },
        });
      }
    }

    const row = await db
      .prepare('SELECT content_type, data_base64 FROM media_assets WHERE id = ?')
      .bind(key)
      .first<{ content_type: string; data_base64: string }>();

    if (!row) return new Response('Asset not found', { status: 404 });
    const bodyBytes = base64ToUint8Array(row.data_base64);
    const ab = bodyBytes.buffer.slice(bodyBytes.byteOffset, bodyBytes.byteOffset + bodyBytes.byteLength) as ArrayBuffer;
    return new Response(ab, {
      status: 200,
      headers: {
        'Content-Type': row.content_type,
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    });
  }

  // Only /api/* routes below
  if (!pathname.startsWith('/api/')) {
    return jsonResponse({ error: 'Route not found' }, 404);
  }
  const apiPath = pathname.slice(4); // starts with '/'

  // ---------------- SVG PRODUCT PREVIEWS ----------------
  if (method === 'GET' && apiPath.startsWith('/previews/')) {
    const rawParam = decodeURIComponent(apiPath.slice('/previews/'.length));
    const sku = rawParam.replace(/\.svg$/i, '');
    const view = url.searchParams.get('view') || 'hero';
    const svg = await renderProductSvg(db, sku, view);
    return new Response(svg, {
      status: 200,
      headers: {
        'Content-Type': 'image/svg+xml; charset=utf-8',
        'Cache-Control': 'public, max-age=3600',
      },
    });
  }

  // ---------------- PUBLIC SETTINGS ----------------
  if (method === 'GET' && apiPath === '/settings/public') {
    const tebexConfigured = Boolean(
      env.TEBEX_PUBLIC_TOKEN &&
        env.TEBEX_PUBLIC_TOKEN.trim().length > 0 &&
        env.TEBEX_SECRET_KEY &&
        env.TEBEX_SECRET_KEY.trim().length > 0
    );
    return jsonResponse({
      discordInviteUrl: await getSetting(db, 'discord_invite_url', 'https://discord.gg/fantasticx'),
      discordSupportUrl: await getSetting(db, 'discord_support_url', 'https://discord.gg/fantasticx'),
      tebexStoreUrl: await getSetting(db, 'tebex_store_url', 'https://fantasticx.tebex.io'),
      tebexConfigured,
      siteAnnouncement: await getSetting(db, 'site_announcement', ''),
    });
  }

  // ---------------- CATALOG & PRODUCTS ----------------
  if (method === 'GET' && apiPath === '/catalog/categories') {
    const rows = (
      await db
        .prepare(
          `SELECT c.*, COUNT(p.id) as product_count
           FROM categories c
           LEFT JOIN products p ON p.category_id = c.id
           GROUP BY c.id
           ORDER BY c.sort_order ASC`
        )
        .all<Record<string, unknown>>()
    ).results;

    return jsonResponse({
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
  }

  if (method === 'GET' && apiPath === '/catalog') {
    const q = (url.searchParams.get('q') || '').trim();
    const category = (url.searchParams.get('category') || '').trim();
    const framework = (url.searchParams.get('framework') || '').trim();
    const tag = (url.searchParams.get('tag') || '').trim();
    const minPriceRaw = url.searchParams.get('minPrice');
    const maxPriceRaw = url.searchParams.get('maxPrice');
    const minPrice = minPriceRaw ? Number(minPriceRaw) : 0;
    const maxPrice = maxPriceRaw ? Number(maxPriceRaw) : 99999;
    const featured = url.searchParams.get('featured') === 'true';
    const bestSeller = url.searchParams.get('bestSeller') === 'true';
    const newArrival = url.searchParams.get('newArrival') === 'true';
    const trending = url.searchParams.get('trending') === 'true';
    const serviceOnly = url.searchParams.get('serviceOnly') === 'true';
    const sort = url.searchParams.get('sort') || 'popular';
    const page = Math.max(1, Number(url.searchParams.get('page') || 1));
    const limit = Math.min(250, Math.max(1, Number(url.searchParams.get('limit') || 24)));
    const offset = (page - 1) * limit;

    const where: string[] = ['price_usd >= ? AND price_usd <= ?'];
    const params: SqlValue[] = [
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

    const countRow = await db
      .prepare(`SELECT COUNT(*) as total FROM products ${whereSql}`)
      .bind(...params)
      .first<{ total: number }>();

    const rows = (
      await db
        .prepare(`SELECT * FROM products ${whereSql} ${orderSql} LIMIT ? OFFSET ?`)
        .bind(...params, limit, offset)
        .all<Record<string, unknown>>()
    ).results;

    const total = Number(countRow?.total || 0);
    return jsonResponse({
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      products: rows.map(mapProductRow),
    });
  }

  if (method === 'GET' && apiPath.startsWith('/products/')) {
    const key = decodeURIComponent(apiPath.slice('/products/'.length)).trim();
    const row = await db
      .prepare('SELECT * FROM products WHERE slug = ? OR id = ? OR LOWER(sku) = LOWER(?) LIMIT 1')
      .bind(key, key, key)
      .first<Record<string, unknown>>();

    if (!row) return jsonResponse({ error: 'Product not found' }, 404);

    const product = mapProductRow(row);
    const relatedRows = (
      await db
        .prepare('SELECT * FROM products WHERE category_id = ? AND id != ? ORDER BY popularity_score DESC LIMIT 4')
        .bind(product.categoryId, product.id)
        .all<Record<string, unknown>>()
    ).results;

    return jsonResponse({
      product,
      related: relatedRows.map(mapProductRow),
    });
  }

  if (method === 'GET' && apiPath === '/bundles') {
    const rows = (await db.prepare('SELECT * FROM bundles ORDER BY is_featured DESC, name ASC').all<Record<string, unknown>>())
      .results;

    const bundles = await Promise.all(
      rows.map(async (b) => {
        const productIds = safeJsonParse<string[]>(String(b.product_ids_json), []);
        const products =
          productIds.length > 0
            ? (
                await db
                  .prepare(`SELECT * FROM products WHERE id IN (${productIds.map(() => '?').join(',')})`)
                  .bind(...productIds)
                  .all<Record<string, unknown>>()
              ).results.map(mapProductRow)
            : [];
        return {
          id: String(b.id),
          slug: String(b.slug),
          name: String(b.name),
          description: String(b.description),
          priceUsd: Number(b.price_usd),
          compareAtPrice: b.compare_at_price !== null && b.compare_at_price !== undefined ? Number(b.compare_at_price) : null,
          productIds,
          products,
          imageUrl: String(b.image_url),
          tagline: String(b.tagline),
          isFeatured: Boolean(b.is_featured),
        };
      })
    );

    return jsonResponse({ bundles });
  }

  // ---------------- NEWSLETTER, CONTACT & SERVICE REQUESTS ----------------
  if (method === 'POST' && apiPath === '/newsletter') {
    const body = await readJsonBody(request);
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return jsonResponse({ error: 'Please provide a valid email address.' }, 400);
    }
    await db
      .prepare('INSERT OR IGNORE INTO newsletter_subscribers (id, email, created_at) VALUES (?, ?, ?)')
      .bind(crypto.randomUUID(), email, new Date().toISOString())
      .run();
    return jsonResponse({ ok: true, message: 'Subscribed to FANTASTIC X release updates.' });
  }

  if (method === 'POST' && apiPath === '/contact') {
    const body = await readJsonBody(request);
    const name = typeof body.name === 'string' ? body.name.trim().slice(0, 120) : '';
    const email = typeof body.email === 'string' ? body.email.trim().slice(0, 160) : '';
    const subject = typeof body.subject === 'string' ? body.subject.trim().slice(0, 200) : '';
    const message = typeof body.message === 'string' ? body.message.trim().slice(0, 3000) : '';
    if (!name || !email || !subject || !message) {
      return jsonResponse({ error: 'All contact fields are required.' }, 400);
    }
    await db
      .prepare('INSERT INTO contact_messages (id, name, email, subject, message, created_at) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(crypto.randomUUID(), name, email, subject, message, new Date().toISOString())
      .run();
    return jsonResponse({ ok: true, message: 'Inquiry received. Our studio team will respond via email.' });
  }

  if (method === 'POST' && apiPath === '/services/request') {
    const user = await authenticateCustomer(request, env, db);
    const body = await readJsonBody(request);
    const customerName = typeof body.customerName === 'string' ? body.customerName.trim().slice(0, 120) : '';
    const customerEmail = typeof body.customerEmail === 'string' ? body.customerEmail.trim().slice(0, 160) : '';
    const discordHandle = typeof body.discordHandle === 'string' ? body.discordHandle.trim().slice(0, 100) : '';
    const serverFramework = typeof body.serverFramework === 'string' ? body.serverFramework.trim().slice(0, 60) : 'QBCore';
    const projectSummary = typeof body.projectSummary === 'string' ? body.projectSummary.trim().slice(0, 240) : '';
    const requirements = typeof body.requirements === 'string' ? body.requirements.trim().slice(0, 4000) : '';
    const budgetRange = typeof body.budgetRange === 'string' ? body.budgetRange.trim().slice(0, 80) : '$50';
    const productId = typeof body.productId === 'string' && body.productId.trim() ? body.productId.trim() : null;

    if (!customerName || !customerEmail || !projectSummary || !requirements) {
      return jsonResponse({ error: 'Name, email, project summary, and requirements are required.' }, 400);
    }

    const id = crypto.randomUUID();
    await db
      .prepare(
        `INSERT INTO service_requests
         (id, user_id, product_id, customer_name, customer_email, discord_handle, server_framework, project_summary, requirements, budget_range, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'submitted', ?)`
      )
      .bind(
        id,
        user?.id || null,
        productId,
        customerName,
        customerEmail,
        discordHandle,
        serverFramework,
        projectSummary,
        requirements,
        budgetRange,
        new Date().toISOString()
      )
      .run();

    return jsonResponse(
      {
        ok: true,
        requestId: id,
        message: 'Custom development request logged. Review updates in your dashboard or Discord.',
      },
      201
    );
  }

  // ---------------- CUSTOMER AUTH ----------------
  if (method === 'POST' && apiPath === '/auth/register') {
    const body = await readJsonBody(request);
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const name = typeof body.name === 'string' ? body.name.trim().slice(0, 100) : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const discordHandle = typeof body.discordHandle === 'string' ? body.discordHandle.trim().slice(0, 80) : '';

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return jsonResponse({ error: 'Valid email address is required.' }, 400);
    }
    if (!name || name.length < 2) {
      return jsonResponse({ error: 'Full name or handle must be at least 2 characters.' }, 400);
    }
    if (password.length < 8) {
      return jsonResponse({ error: 'Password must be at least 8 characters.' }, 400);
    }

    const existing = await db.prepare('SELECT id FROM users WHERE email = ?').bind(email).first();
    if (existing) {
      return jsonResponse({ error: 'An account with this email already exists.' }, 409);
    }

    const id = crypto.randomUUID();
    const createdAt = new Date().toISOString();
    const passwordHash = await hashPassword(password);

    await db
      .prepare(
        `INSERT INTO users (id, email, name, password_hash, role, discord_handle, fivem_cfx_id, created_at)
         VALUES (?, ?, ?, ?, 'customer', ?, '', ?)`
      )
      .bind(id, email, name, passwordHash, discordHandle, createdAt)
      .run();

    const token = await signSessionToken(env, { sub: id, email, role: 'customer' });
    const cookie = buildSessionCookie(request, env, 'fx_session', token);

    return jsonResponse(
      {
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
      },
      201,
      undefined,
      [cookie]
    );
  }

  if (method === 'POST' && apiPath === '/auth/login') {
    const body = await readJsonBody(request);
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    if (!email || !password) {
      return jsonResponse({ error: 'Email and password are required.' }, 400);
    }

    const user = await db
      .prepare('SELECT * FROM users WHERE email = ?')
      .bind(email)
      .first<{
        id: string;
        email: string;
        name: string;
        password_hash: string;
        role: 'customer' | 'admin';
        discord_handle: string;
        fivem_cfx_id: string;
        created_at: string;
      }>();

    if (!user || !(await verifyPassword(password, user.password_hash))) {
      return jsonResponse({ error: 'Invalid email or password.' }, 401);
    }

    const token = await signSessionToken(env, { sub: user.id, email: user.email, role: user.role });
    const cookie = buildSessionCookie(request, env, 'fx_session', token);

    return jsonResponse(
      {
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
      },
      200,
      undefined,
      [cookie]
    );
  }

  if (method === 'POST' && apiPath === '/auth/logout') {
    return jsonResponse({ ok: true }, 200, undefined, [
      buildClearCookie(request, env, 'fx_session'),
      buildClearCookie(request, env, 'fx_admin_session'),
    ]);
  }

  if (method === 'GET' && apiPath === '/auth/me') {
    const authed = await authenticateCustomer(request, env, db);
    if (!authed) return jsonResponse({ error: 'Authentication required' }, 401);

    const user = await db
      .prepare('SELECT id, email, name, role, discord_handle, fivem_cfx_id, created_at FROM users WHERE id = ?')
      .bind(authed.id)
      .first<{
        id: string;
        email: string;
        name: string;
        role: 'customer' | 'admin';
        discord_handle: string;
        fivem_cfx_id: string;
        created_at: string;
      }>();

    if (!user) return jsonResponse({ error: 'User not found' }, 404);
    return jsonResponse({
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
  }

  if (method === 'PATCH' && apiPath === '/auth/profile') {
    const authed = await authenticateCustomer(request, env, db);
    if (!authed) return jsonResponse({ error: 'Authentication required' }, 401);
    const body = await readJsonBody(request);
    const name = typeof body.name === 'string' ? body.name.trim().slice(0, 100) : '';
    const discordHandle = typeof body.discordHandle === 'string' ? body.discordHandle.trim().slice(0, 80) : '';
    const fivemCfxId = typeof body.fivemCfxId === 'string' ? body.fivemCfxId.trim().slice(0, 80) : '';
    if (!name) return jsonResponse({ error: 'Name is required.' }, 400);

    await db
      .prepare('UPDATE users SET name = ?, discord_handle = ?, fivem_cfx_id = ? WHERE id = ?')
      .bind(name, discordHandle, fivemCfxId, authed.id)
      .run();
    return jsonResponse({ ok: true });
  }

  if (method === 'POST' && apiPath === '/auth/password-reset/request') {
    const body = await readJsonBody(request);
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    if (!email) return jsonResponse({ error: 'Email is required.' }, 400);
    const user = await db.prepare('SELECT id FROM users WHERE email = ?').bind(email).first<{ id: string }>();
    if (user) {
      const resetCode = randomHex(4).toUpperCase();
      const tokenHash = await hashPassword(resetCode);
      const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
      await db
        .prepare('INSERT INTO password_resets (id, user_id, token_hash, expires_at, used) VALUES (?, ?, ?, ?, 0)')
        .bind(crypto.randomUUID(), user.id, tokenHash, expiresAt)
        .run();
    }
    return jsonResponse({
      ok: true,
      message: 'If an account matches that email, a password reset instruction has been queued via your configured mail provider.',
    });
  }

  if (method === 'POST' && apiPath === '/auth/password-reset/confirm') {
    const body = await readJsonBody(request);
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const resetCode = typeof body.resetCode === 'string' ? body.resetCode.trim().toUpperCase() : '';
    const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';
    if (!email || !resetCode || newPassword.length < 8) {
      return jsonResponse({ error: 'Valid email, reset code, and 8+ char password are required.' }, 400);
    }
    const user = await db.prepare('SELECT id FROM users WHERE email = ?').bind(email).first<{ id: string }>();
    if (!user) return jsonResponse({ error: 'Invalid reset request.' }, 400);

    const resets = (
      await db
        .prepare('SELECT * FROM password_resets WHERE user_id = ? AND used = 0 ORDER BY expires_at DESC LIMIT 3')
        .bind(user.id)
        .all<{ id: string; token_hash: string; expires_at: string }>()
    ).results;

    let matchedId: string | null = null;
    for (const r of resets) {
      if (new Date(r.expires_at).getTime() > Date.now() && (await verifyPassword(resetCode, r.token_hash))) {
        matchedId = r.id;
        break;
      }
    }
    if (!matchedId) return jsonResponse({ error: 'Reset code is invalid or expired.' }, 400);

    await db.batch([
      db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').bind(await hashPassword(newPassword), user.id),
      db.prepare('UPDATE password_resets SET used = 1 WHERE id = ?').bind(matchedId),
    ]);
    return jsonResponse({ ok: true, message: 'Password updated successfully.' });
  }

  // ---------------- CUSTOMER PORTAL (SCOPED BY USER ID) ----------------
  if (apiPath === '/customer/wishlist' && method === 'GET') {
    const authed = await authenticateCustomer(request, env, db);
    if (!authed) return jsonResponse({ error: 'Authentication required' }, 401);
    const rows = (
      await db
        .prepare(
          `SELECT p.* FROM wishlists w
           JOIN products p ON p.id = w.product_id
           WHERE w.user_id = ?
           ORDER BY w.created_at DESC`
        )
        .bind(authed.id)
        .all<Record<string, unknown>>()
    ).results;
    return jsonResponse({ products: rows.map(mapProductRow) });
  }

  if (apiPath.startsWith('/customer/wishlist/') && (method === 'POST' || method === 'DELETE')) {
    const authed = await authenticateCustomer(request, env, db);
    if (!authed) return jsonResponse({ error: 'Authentication required' }, 401);
    const productId = decodeURIComponent(apiPath.slice('/customer/wishlist/'.length));
    if (method === 'POST') {
      const exists = await db.prepare('SELECT id FROM products WHERE id = ?').bind(productId).first();
      if (!exists) return jsonResponse({ error: 'Product not found' }, 404);
      await db
        .prepare('INSERT OR IGNORE INTO wishlists (user_id, product_id, created_at) VALUES (?, ?, ?)')
        .bind(authed.id, productId, new Date().toISOString())
        .run();
      return jsonResponse({ ok: true });
    }
    await db.prepare('DELETE FROM wishlists WHERE user_id = ? AND product_id = ?').bind(authed.id, productId).run();
    return jsonResponse({ ok: true });
  }

  if (method === 'GET' && apiPath === '/customer/orders') {
    const authed = await authenticateCustomer(request, env, db);
    if (!authed) return jsonResponse({ error: 'Authentication required' }, 401);
    const rows = (
      await db.prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC').bind(authed.id).all<Record<string, unknown>>()
    ).results;
    return jsonResponse({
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
  }

  if (method === 'GET' && apiPath === '/customer/downloads') {
    const authed = await authenticateCustomer(request, env, db);
    if (!authed) return jsonResponse({ error: 'Authentication required' }, 401);
    const rows = (
      await db
        .prepare(
          `SELECT d.*, o.order_number, o.payment_status, p.name as product_name, p.slug as product_slug, p.sku, p.version, p.preview_image
           FROM download_entitlements d
           JOIN orders o ON o.id = d.order_id
           JOIN products p ON p.id = d.product_id
           WHERE d.user_id = ? AND o.payment_status = 'paid'
           ORDER BY d.unlocked_at DESC`
        )
        .bind(authed.id)
        .all<Record<string, unknown>>()
    ).results;

    return jsonResponse({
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
  }

  const downloadMatch = apiPath.match(/^\/customer\/downloads\/([^/]+)\/download$/);
  if (method === 'POST' && downloadMatch) {
    const authed = await authenticateCustomer(request, env, db);
    if (!authed) return jsonResponse({ error: 'Authentication required' }, 401);
    const entId = decodeURIComponent(downloadMatch[1]);
    const row = await db
      .prepare(
        `SELECT d.*, o.payment_status, o.order_number, p.name as product_name, p.sku, p.version, p.install_instructions, p.documentation
         FROM download_entitlements d
         JOIN orders o ON o.id = d.order_id
         JOIN products p ON p.id = d.product_id
         WHERE d.id = ? AND d.user_id = ?`
      )
      .bind(entId, authed.id)
      .first<Record<string, unknown>>();

    if (!row || row.payment_status !== 'paid') {
      return jsonResponse({ error: 'Paid entitlement not verified for this account.' }, 403);
    }
    if (Number(row.download_count) >= Number(row.max_downloads)) {
      return jsonResponse({ error: 'Maximum download quota reached. Contact Discord support for reset.' }, 429);
    }

    await db.prepare('UPDATE download_entitlements SET download_count = download_count + 1 WHERE id = ?').bind(entId).run();

    return jsonResponse({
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
  }

  if (apiPath === '/customer/tickets' && method === 'GET') {
    const authed = await authenticateCustomer(request, env, db);
    if (!authed) return jsonResponse({ error: 'Authentication required' }, 401);
    const rows = (
      await db
        .prepare('SELECT * FROM support_tickets WHERE user_id = ? ORDER BY updated_at DESC')
        .bind(authed.id)
        .all<Record<string, unknown>>()
    ).results;
    return jsonResponse({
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
  }

  if (apiPath === '/customer/tickets' && method === 'POST') {
    const authed = await authenticateCustomer(request, env, db);
    if (!authed) return jsonResponse({ error: 'Authentication required' }, 401);
    const body = await readJsonBody(request);
    const subject = typeof body.subject === 'string' ? body.subject.trim().slice(0, 180) : '';
    const category = typeof body.category === 'string' ? body.category.trim().slice(0, 80) : 'Order Support';
    const orderNumber = typeof body.orderNumber === 'string' ? body.orderNumber.trim().slice(0, 60) : '';
    const message = typeof body.message === 'string' ? body.message.trim().slice(0, 3000) : '';
    if (!subject || !message) return jsonResponse({ error: 'Subject and message are required.' }, 400);

    const now = new Date().toISOString();
    const id = crypto.randomUUID();
    await db
      .prepare(
        `INSERT INTO support_tickets (id, user_id, subject, category, order_number, message, status, admin_reply, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, 'open', '', ?, ?)`
      )
      .bind(id, authed.id, subject, category, orderNumber, message, now, now)
      .run();

    return jsonResponse({ ok: true, ticketId: id }, 201);
  }

  if (method === 'GET' && apiPath === '/customer/service-requests') {
    const authed = await authenticateCustomer(request, env, db);
    if (!authed) return jsonResponse({ error: 'Authentication required' }, 401);
    const rows = (
      await db
        .prepare(
          `SELECT sr.*, p.name as product_name
           FROM service_requests sr
           LEFT JOIN products p ON p.id = sr.product_id
           WHERE sr.user_id = ?
           ORDER BY sr.created_at DESC`
        )
        .bind(authed.id)
        .all<Record<string, unknown>>()
    ).results;
    return jsonResponse({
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
  }

  // ---------------- DISCOUNTS & TEBEX CHECKOUT ----------------
  if (method === 'POST' && apiPath === '/discounts/validate') {
    const body = await readJsonBody(request);
    const code = typeof body.code === 'string' ? body.code.trim().toUpperCase() : '';
    const subtotalUsd = Number(body.subtotalUsd || 0);
    if (!code) return jsonResponse({ error: 'Enter a discount code.' }, 400);

    const disc = await db
      .prepare('SELECT * FROM discounts WHERE UPPER(code) = ? AND active = 1')
      .bind(code)
      .first<{ code: string; percent_off: number; min_order_usd: number; max_uses: number; uses_count: number }>();

    if (!disc || disc.uses_count >= disc.max_uses) {
      return jsonResponse({ error: 'Discount code is invalid or expired.' }, 404);
    }
    if (subtotalUsd < disc.min_order_usd) {
      return jsonResponse({ error: `Minimum order of $${disc.min_order_usd} required for ${disc.code}.` }, 400);
    }
    const discountUsd = Math.round((subtotalUsd * disc.percent_off) / 100);
    return jsonResponse({ code: disc.code, percentOff: disc.percent_off, discountUsd });
  }

  if (method === 'POST' && apiPath === '/checkout/create') {
    const authed = await authenticateCustomer(request, env, db);
    const body = await readJsonBody(request);
    const itemsInput = Array.isArray(body.items) ? body.items : [];
    const customerEmail = typeof body.customerEmail === 'string' ? body.customerEmail.trim().toLowerCase() : '';
    const customerName = typeof body.customerName === 'string' ? body.customerName.trim().slice(0, 120) : '';
    const discountCodeInput = typeof body.discountCode === 'string' ? body.discountCode.trim().toUpperCase() : '';

    if (!customerEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail) || !customerName) {
      return jsonResponse({ error: 'Valid customer name and email are required.' }, 400);
    }
    if (itemsInput.length === 0) {
      return jsonResponse({ error: 'Your shopping cart is empty.' }, 400);
    }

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
      const itemObj = rawItem && typeof rawItem === 'object' ? (rawItem as Record<string, unknown>) : {};
      const pid = String(itemObj.productId || '');
      const qty = Math.max(1, Math.min(10, Number(itemObj.quantity || 1)));
      const pRow = await db.prepare('SELECT * FROM products WHERE id = ?').bind(pid).first<Record<string, unknown>>();
      if (!pRow) return jsonResponse({ error: `Invalid product in cart: ${pid}` }, 400);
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
      const disc = await db
        .prepare('SELECT * FROM discounts WHERE UPPER(code) = ? AND active = 1')
        .bind(discountCodeInput)
        .first<{ code: string; percent_off: number; min_order_usd: number; max_uses: number; uses_count: number }>();
      if (disc && disc.uses_count < disc.max_uses && subtotalUsd >= disc.min_order_usd) {
        discountUsd = Math.round((subtotalUsd * disc.percent_off) / 100);
        appliedCode = disc.code;
      }
    }

    const totalUsd = Math.max(1, subtotalUsd - discountUsd);
    const orderId = crypto.randomUUID();
    const orderNumber = `FX-${Date.now().toString().slice(-6)}-${randomHex(2).toUpperCase()}`;
    const createdAt = new Date().toISOString();

    const tebexPublicToken = env.TEBEX_PUBLIC_TOKEN?.trim() || '';
    const tebexSecretKey = env.TEBEX_SECRET_KEY?.trim() || '';

    let tebexBasketIdent: string | null = null;
    let tebexCheckoutUrl: string | null = null;
    let paymentStatus: 'pending' | 'awaiting_webhook' = 'pending';

    if (tebexPublicToken && tebexSecretKey) {
      try {
        const appUrl = getBaseOrigin(request, env);
        const basicAuth = btoa(`${tebexPublicToken}:${tebexSecretKey}`);
        const basketResp = await fetch(
          `https://headless.tebex.io/api/accounts/${encodeURIComponent(tebexPublicToken)}/baskets`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Basic ${basicAuth}`,
            },
            body: JSON.stringify({
              complete_url: `${appUrl}/orders?order=${encodeURIComponent(orderNumber)}`,
              cancel_url: `${appUrl}/checkout`,
              custom: { order_number: orderNumber, order_id: orderId },
            }),
          }
        );
        if (basketResp.ok) {
          const basketData = (await basketResp.json()) as { data?: { ident?: string; links?: { checkout?: string } } };
          tebexBasketIdent = basketData.data?.ident || null;
          tebexCheckoutUrl = basketData.data?.links?.checkout || null;
          paymentStatus = 'awaiting_webhook';
        }
      } catch {
        // Leave pending if upstream Tebex call fails
      }
    }

    await db
      .prepare(
        `INSERT INTO orders
         (id, order_number, user_id, customer_email, customer_name, items_json, subtotal_usd, discount_usd, total_usd, discount_code, payment_provider, payment_status, tebex_basket_ident, fulfillment_status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'tebex', ?, ?, 'pending', ?)`
      )
      .bind(
        orderId,
        orderNumber,
        authed?.id || null,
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
      )
      .run();

    return jsonResponse(
      {
        orderNumber,
        orderId,
        subtotalUsd,
        discountUsd,
        totalUsd,
        paymentStatus,
        tebexConfigured: Boolean(tebexPublicToken && tebexSecretKey),
        tebexCheckoutUrl,
        tebexStoreUrl: await getSetting(db, 'tebex_store_url', 'https://fantasticx.tebex.io'),
        message: tebexCheckoutUrl
          ? 'Redirecting to verified Tebex checkout.'
          : 'Order created in pending state. Downloads remain locked until Tebex payment webhook confirmation or admin payment verification.',
      },
      201
    );
  }

  if (method === 'POST' && apiPath === '/webhooks/tebex') {
    const webhookSecret = env.TEBEX_WEBHOOK_SECRET?.trim();
    if (!webhookSecret) {
      return jsonResponse({ error: 'TEBEX_WEBHOOK_SECRET not configured on server.' }, 503);
    }

    const signature = request.headers.get('x-signature') || '';
    const rawBody = await request.text();
    const bodyHash = await sha256Hex(rawBody);
    const expectedSig = await hmacSha256Hex(webhookSecret, bodyHash);

    const encoder = new TextEncoder();
    if (!signature || !timingSafeEqualBytes(encoder.encode(signature), encoder.encode(expectedSig))) {
      return jsonResponse({ error: 'Invalid webhook signature.' }, 401);
    }

    const payload = safeJsonParse<Record<string, unknown>>(rawBody, {});
    if (payload.type === 'validation.webhook') {
      return jsonResponse({ id: payload.id });
    }

    const subject = (payload.subject || {}) as Record<string, unknown>;
    const custom = (subject.custom || {}) as Record<string, unknown>;
    const orderNumber = typeof custom.order_number === 'string' ? custom.order_number : '';
    const transactionId = typeof subject.transaction_id === 'string' ? subject.transaction_id : '';

    if (payload.type === 'payment.completed' && orderNumber) {
      await fulfillPaidOrder(db, orderNumber, transactionId || `TBX-${Date.now()}`);
    }
    return jsonResponse({ ok: true });
  }

  // ---------------- ADMIN AUTH & BOOTSTRAP ----------------
  if (method === 'GET' && apiPath === '/admin/bootstrap-status') {
    const envPasscodeSet = Boolean(env.ADMIN_PASSCODE && env.ADMIN_PASSCODE.trim().length > 0);
    const claimedRow = await db
      .prepare('SELECT id, claimed_by_email FROM admin_credentials WHERE id = ?')
      .bind('primary')
      .first<{ id: string; claimed_by_email: string }>();

    return jsonResponse({
      envConfigured: envPasscodeSet,
      claimed: Boolean(claimedRow),
      needsSetup: !envPasscodeSet && !claimedRow,
    });
  }

  if (method === 'POST' && apiPath === '/admin/claim') {
    const envPasscode = env.ADMIN_PASSCODE?.trim();
    if (envPasscode) {
      return jsonResponse({ error: 'Admin passcode is configured via server environment secrets.' }, 409);
    }
    const existing = await db.prepare('SELECT id FROM admin_credentials WHERE id = ?').bind('primary').first();
    if (existing) {
      return jsonResponse({ error: 'Admin access has already been claimed. Sign in with your admin password.' }, 409);
    }

    const body = await readJsonBody(request);
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : 'admin@fantasticx.dev';
    const password = typeof body.password === 'string' ? body.password : '';
    if (password.length < 8) {
      return jsonResponse({ error: 'Admin password must be at least 8 characters.' }, 400);
    }

    await db
      .prepare('INSERT INTO admin_credentials (id, password_hash, claimed_by_email, updated_at) VALUES (?, ?, ?, ?)')
      .bind('primary', await hashPassword(password), email, new Date().toISOString())
      .run();

    const token = await signSessionToken(env, { sub: 'admin-primary', email, role: 'admin' });
    const cookie = buildSessionCookie(request, env, 'fx_admin_session', token);
    return jsonResponse({ ok: true, token, email }, 201, undefined, [cookie]);
  }

  if (method === 'POST' && apiPath === '/admin/login') {
    const body = await readJsonBody(request);
    const password = typeof body.password === 'string' ? body.password : '';
    if (!password) return jsonResponse({ error: 'Admin password is required.' }, 400);

    const envPasscode = env.ADMIN_PASSCODE?.trim();
    if (envPasscode) {
      if (!verifyPlainSecret(password, envPasscode)) {
        return jsonResponse({ error: 'Invalid admin credentials.' }, 401);
      }
      const token = await signSessionToken(env, { sub: 'admin-env', email: 'owner@fantasticx.dev', role: 'admin' });
      const cookie = buildSessionCookie(request, env, 'fx_admin_session', token);
      return jsonResponse({ ok: true, token, email: 'owner@fantasticx.dev' }, 200, undefined, [cookie]);
    }

    const claimed = await db
      .prepare('SELECT password_hash, claimed_by_email FROM admin_credentials WHERE id = ?')
      .bind('primary')
      .first<{ password_hash: string; claimed_by_email: string }>();

    if (!claimed || !(await verifyPassword(password, claimed.password_hash))) {
      return jsonResponse({ error: 'Invalid admin credentials.' }, 401);
    }

    const token = await signSessionToken(env, { sub: 'admin-primary', email: claimed.claimed_by_email, role: 'admin' });
    const cookie = buildSessionCookie(request, env, 'fx_admin_session', token);
    return jsonResponse({ ok: true, token, email: claimed.claimed_by_email }, 200, undefined, [cookie]);
  }

  // ---------------- ADMIN PROTECTED ROUTES ----------------
  if (apiPath.startsWith('/admin/')) {
    const admin = await authenticateAdmin(request, env);
    if (!admin) return jsonResponse({ error: 'Admin authorization required' }, 401);

    if (method === 'GET' && apiPath === '/admin/session') {
      return jsonResponse({ authenticated: true, admin });
    }

    if (method === 'GET' && apiPath === '/admin/analytics') {
      const productCountRow = await db.prepare('SELECT COUNT(*) as cnt FROM products').first<{ cnt: number }>();
      const customerCountRow = await db.prepare('SELECT COUNT(*) as cnt FROM users').first<{ cnt: number }>();
      const orderStats = await db
        .prepare(
          `SELECT
             COUNT(*) as total_orders,
             SUM(CASE WHEN payment_status = 'paid' THEN 1 ELSE 0 END) as paid_orders,
             SUM(CASE WHEN payment_status = 'paid' THEN total_usd ELSE 0 END) as total_revenue
           FROM orders`
        )
        .first<{ total_orders: number; paid_orders: number | null; total_revenue: number | null }>();

      const openTickets = await db
        .prepare("SELECT COUNT(*) as cnt FROM support_tickets WHERE status != 'resolved'")
        .first<{ cnt: number }>();
      const serviceRequests = await db
        .prepare("SELECT COUNT(*) as cnt FROM service_requests WHERE status != 'completed'")
        .first<{ cnt: number }>();

      const categoryBreakdown = (
        await db
          .prepare(
            `SELECT category_name as name, COUNT(*) as count, ROUND(AVG(price_usd), 2) as avg_price
             FROM products GROUP BY category_id ORDER BY count DESC`
          )
          .all()
      ).results;

      return jsonResponse({
        totalProducts: Number(productCountRow?.cnt || 0),
        totalCustomers: Number(customerCountRow?.cnt || 0),
        totalOrders: Number(orderStats?.total_orders || 0),
        paidOrders: Number(orderStats?.paid_orders || 0),
        totalRevenueUsd: Number(orderStats?.total_revenue || 0),
        openTickets: Number(openTickets?.cnt || 0),
        activeServiceRequests: Number(serviceRequests?.cnt || 0),
        categoryBreakdown,
      });
    }

    if (method === 'POST' && apiPath === '/admin/products/upload-image') {
      const body = await readJsonBody(request);
      const dataUrl = typeof body.dataUrl === 'string' ? body.dataUrl : '';
      const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp|svg\+xml);base64,([A-Za-z0-9+/=]+)$/);
      if (!match) {
        return jsonResponse({ error: 'Only PNG, JPG, WebP, or SVG base64 image uploads are supported.' }, 400);
      }
      const ext = match[1] === 'jpeg' ? 'jpg' : match[1] === 'svg+xml' ? 'svg' : match[1];
      const contentType = match[1] === 'svg+xml' ? 'image/svg+xml' : `image/${ext === 'jpg' ? 'jpeg' : ext}`;
      const base64Data = match[2];
      // Check decoded size (max ~2MB for D1 free plan efficiency, 4MB with R2)
      const approxBytes = Math.floor((base64Data.length * 3) / 4);
      if (approxBytes > 3.5 * 1024 * 1024) {
        return jsonResponse({ error: 'Image size exceeds 3.5MB limit.' }, 413);
      }

      const fileName = `fx-asset-${Date.now()}-${randomHex(4)}.${ext}`;
      if (env.MEDIA_BUCKET) {
        const bytes = base64ToUint8Array(base64Data);
        await env.MEDIA_BUCKET.put(fileName, bytes, { httpMetadata: { contentType } });
      } else {
        await db
          .prepare('INSERT INTO media_assets (id, content_type, data_base64, created_at) VALUES (?, ?, ?, ?)')
          .bind(fileName, contentType, base64Data, new Date().toISOString())
          .run();
      }
      return jsonResponse({ url: `/uploads/${fileName}` });
    }

    if (method === 'POST' && apiPath === '/admin/gta5mods/search') {
      const body = await readJsonBody(request);
      const query = typeof body.query === 'string' ? body.query.trim().slice(0, 80) : '';
      if (!query) return jsonResponse({ error: 'Search query is required.' }, 400);
      try {
        const targetUrl = `https://www.gta5-mods.com/search/${encodeURIComponent(query)}`;
        const resp = await fetch(targetUrl, {
          headers: { 'User-Agent': 'Mozilla/5.0 (compatible; FantasticXAdmin/1.0)' },
        });
        if (!resp.ok) return jsonResponse({ error: 'GTA5-Mods search returned an upstream error.' }, 502);
        const html = await resp.text();
        const seen = new Set<string>();
        const results: Array<{ title: string; imageUrl: string; modSlug: string; modUrl: string }> = [];
        const imgRegex =
          /https:\/\/img\.gta5-mods\.com\/q75-w500-h333-cfill\/images\/([a-zA-Z0-9_-]+)\/([a-zA-Z0-9_.-]+\.(?:jpg|jpeg|png|webp))/g;
        for (const match of html.matchAll(imgRegex)) {
          const imageUrl = match[0];
          const modSlug = match[1];
          if (seen.has(modSlug)) continue;
          seen.add(modSlug);
          const linkMatch = html.match(
            new RegExp(`href="(/(?:vehicles|maps|scripts|player|weapons|misc|tools|paintjobs)/${modSlug}[^"]*)"`)
          );
          const modUrl = linkMatch
            ? `https://www.gta5-mods.com${linkMatch[1]}`
            : `https://www.gta5-mods.com/search/${encodeURIComponent(modSlug)}`;
          const title = modSlug
            .replace(/-[0-9a-f]{8}-[0-9a-f]{4}.*$/i, '')
            .replace(/-/g, ' ')
            .replace(/\b\w/g, (c) => c.toUpperCase());
          results.push({ title, imageUrl, modSlug, modUrl });
          if (results.length >= 12) break;
        }
        return jsonResponse({ results });
      } catch {
        return jsonResponse({ error: 'Could not reach GTA5-Mods.' }, 502);
      }
    }

    if (method === 'POST' && apiPath === '/admin/gta5mods/inspect') {
      const body = await readJsonBody(request);
      const rawUrl = typeof body.modUrl === 'string' ? body.modUrl.trim() : '';
      let parsed: URL;
      try {
        parsed = new URL(rawUrl);
      } catch {
        return jsonResponse({ error: 'Enter a valid https://www.gta5-mods.com/... URL.' }, 400);
      }
      if (
        parsed.protocol !== 'https:' ||
        (parsed.hostname !== 'www.gta5-mods.com' && parsed.hostname !== 'gta5-mods.com')
      ) {
        return jsonResponse({ error: 'Only official gta5-mods.com HTTPS URLs are allowed.' }, 400);
      }
      try {
        const resp = await fetch(parsed.toString(), {
          headers: { 'User-Agent': 'Mozilla/5.0 (compatible; FantasticXAdmin/1.0)' },
        });
        if (!resp.ok) return jsonResponse({ error: 'Could not load that GTA5-Mods page.' }, 502);
        const html = await resp.text();
        const pathParts = parsed.pathname.split('/').filter(Boolean);
        const slug = pathParts[1] || '';
        const escapedSlug = slug.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const pattern = slug
          ? new RegExp(
              `https://img\\.gta5-mods\\.com/q(?:95|85-w800|75-w500-h333-cfill)/images/${escapedSlug}/[a-zA-Z0-9_.-]+\\.(?:jpg|jpeg|png|webp)`,
              'g'
            )
          : /https:\/\/img\.gta5-mods\.com\/q(?:95|85-w800|75-w500-h333-cfill)\/images\/[a-zA-Z0-9_-]+\/[a-zA-Z0-9_.-]+\.(?:jpg|jpeg|png|webp)/g;

        const imgs = [...new Set([...html.matchAll(pattern)].map((m) => m[0]))];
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
          return jsonResponse({ error: 'No mod gallery images were detected on that page.' }, 404);
        }
        return jsonResponse({ previewImage: galleryImages[0], galleryImages });
      } catch {
        return jsonResponse({ error: 'Network error fetching GTA5-Mods page.' }, 502);
      }
    }

    if (method === 'POST' && apiPath === '/admin/products') {
      const b = await readJsonBody(request);
      const name = typeof b.name === 'string' ? b.name.trim().slice(0, 140) : '';
      const categoryId = typeof b.categoryId === 'string' ? b.categoryId.trim() : '';
      const priceUsd = Number(b.priceUsd);
      if (!name || !categoryId || !Number.isFinite(priceUsd) || priceUsd < 1) {
        return jsonResponse({ error: 'Product name, valid category, and USD price are required.' }, 400);
      }

      const catRow = await db
        .prepare('SELECT * FROM categories WHERE id = ?')
        .bind(categoryId)
        .first<{ id: string; code: string; slug: string; name: string }>();
      if (!catRow) return jsonResponse({ error: 'Selected category does not exist.' }, 400);

      const cntRow = await db
        .prepare('SELECT COUNT(*) as cnt FROM products WHERE category_id = ?')
        .bind(categoryId)
        .first<{ cnt: number }>();
      const countInCat = Number(cntRow?.cnt || 0);
      const sku =
        typeof b.sku === 'string' && b.sku.trim()
          ? b.sku.trim().toUpperCase()
          : `FX-${catRow.code}${String(countInCat + 1).padStart(2, '0')}`;
      const id = `${sku.toLowerCase()}-${randomHex(2)}`;
      const baseSlug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
      const slugExists = await db.prepare('SELECT id FROM products WHERE slug = ?').bind(baseSlug).first();
      const slug = slugExists ? `${baseSlug}-${randomHex(2)}` : baseSlug;
      const now = new Date().toISOString();

      const previewImage =
        typeof b.previewImage === 'string' && b.previewImage.trim()
          ? b.previewImage.trim()
          : `/api/previews/${sku}.svg?view=hero`;

      const galleryImages =
        Array.isArray(b.galleryImages) && b.galleryImages.length > 0
          ? b.galleryImages.map(String)
          : [previewImage, `/api/previews/${sku}.svg?view=detail`, `/api/previews/${sku}.svg?view=blueprint`];

      await db
        .prepare(
          `INSERT INTO products (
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
        )
        .run();

      const created = await db.prepare('SELECT * FROM products WHERE id = ?').bind(id).first<Record<string, unknown>>();
      return jsonResponse({ product: created ? mapProductRow(created) : null }, 201);
    }

    if (apiPath.startsWith('/admin/products/') && method === 'PATCH') {
      const id = decodeURIComponent(apiPath.slice('/admin/products/'.length));
      const existing = await db.prepare('SELECT * FROM products WHERE id = ?').bind(id).first<Record<string, unknown>>();
      if (!existing) return jsonResponse({ error: 'Product not found' }, 404);

      const b = await readJsonBody(request);
      const categoryId = typeof b.categoryId === 'string' ? b.categoryId : String(existing.category_id);
      const catRow = await db
        .prepare('SELECT id, slug, name FROM categories WHERE id = ?')
        .bind(categoryId)
        .first<{ id: string; slug: string; name: string }>();

      const previewImage =
        typeof b.previewImage === 'string' && b.previewImage.trim()
          ? b.previewImage.trim()
          : String(existing.preview_image);

      const galleryJson = Array.isArray(b.galleryImages)
        ? JSON.stringify(b.galleryImages.map(String))
        : String(existing.gallery_json);

      const existingCompare =
        existing.compare_at_price !== null && existing.compare_at_price !== undefined
          ? Number(existing.compare_at_price)
          : null;
      const compareAtPrice =
        b.compareAtPrice === null || b.compareAtPrice === ''
          ? null
          : b.compareAtPrice !== undefined
          ? Math.round(Number(b.compareAtPrice))
          : existingCompare;

      await db
        .prepare(
          `UPDATE products SET
            name = ?, category_id = ?, category_slug = ?, category_name = ?,
            short_description = ?, full_description = ?, price_usd = ?, compare_at_price = ?,
            frameworks_json = ?, tags_json = ?, specs_json = ?, features_json = ?, dependencies_json = ?,
            version = ?, delivery_type = ?, escrow_status = ?, game_build = ?,
            install_instructions = ?, documentation = ?, preview_image = ?, gallery_json = ?,
            is_featured = ?, is_best_seller = ?, is_new_arrival = ?, is_trending = ?, is_service = ?,
            updated_at = ?
           WHERE id = ?`
        )
        .bind(
          typeof b.name === 'string' ? b.name.trim() : String(existing.name),
          catRow ? catRow.id : String(existing.category_id),
          catRow ? catRow.slug : String(existing.category_slug),
          catRow ? catRow.name : String(existing.category_name),
          typeof b.shortDescription === 'string' ? b.shortDescription : String(existing.short_description),
          typeof b.fullDescription === 'string' ? b.fullDescription : String(existing.full_description),
          b.priceUsd !== undefined ? Math.max(1, Math.round(Number(b.priceUsd))) : Number(existing.price_usd),
          compareAtPrice,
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
        )
        .run();

      const updated = await db.prepare('SELECT * FROM products WHERE id = ?').bind(id).first<Record<string, unknown>>();
      return jsonResponse({ product: updated ? mapProductRow(updated) : null });
    }

    if (apiPath.startsWith('/admin/products/') && method === 'DELETE') {
      const id = decodeURIComponent(apiPath.slice('/admin/products/'.length));
      const res = await db.prepare('DELETE FROM products WHERE id = ?').bind(id).run();
      if (res.meta?.changes === 0) return jsonResponse({ error: 'Product not found' }, 404);
      return jsonResponse({ ok: true });
    }

    if (method === 'GET' && apiPath === '/admin/orders') {
      const rows = (await db.prepare('SELECT * FROM orders ORDER BY created_at DESC LIMIT 200').all<Record<string, unknown>>())
        .results;
      return jsonResponse({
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
    }

    if (apiPath.startsWith('/admin/orders/') && method === 'PATCH') {
      const id = decodeURIComponent(apiPath.slice('/admin/orders/'.length));
      const order = await db.prepare('SELECT * FROM orders WHERE id = ?').bind(id).first<Record<string, unknown>>();
      if (!order) return jsonResponse({ error: 'Order not found' }, 404);

      const b = await readJsonBody(request);
      const paymentStatus = typeof b.paymentStatus === 'string' ? b.paymentStatus : String(order.payment_status);
      const fulfillmentStatus = typeof b.fulfillmentStatus === 'string' ? b.fulfillmentStatus : String(order.fulfillment_status);
      const tebexTransactionId = typeof b.tebexTransactionId === 'string' ? b.tebexTransactionId.trim() : '';

      if (paymentStatus === 'paid' && order.payment_status !== 'paid') {
        await fulfillPaidOrder(db, String(order.order_number), tebexTransactionId || `ADMIN-VERIFIED-${Date.now()}`);
      } else {
        await db
          .prepare('UPDATE orders SET payment_status = ?, fulfillment_status = ? WHERE id = ?')
          .bind(paymentStatus, fulfillmentStatus, id)
          .run();
      }
      return jsonResponse({ ok: true });
    }

    if (method === 'GET' && apiPath === '/admin/customers') {
      const rows = (
        await db
          .prepare(
            `SELECT u.id, u.email, u.name, u.role, u.discord_handle, u.fivem_cfx_id, u.created_at,
                    COUNT(o.id) as order_count,
                    COALESCE(SUM(CASE WHEN o.payment_status = 'paid' THEN o.total_usd ELSE 0 END), 0) as total_spent
             FROM users u
             LEFT JOIN orders o ON o.user_id = u.id
             GROUP BY u.id
             ORDER BY u.created_at DESC`
          )
          .all<Record<string, unknown>>()
      ).results;

      return jsonResponse({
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
    }

    if (method === 'GET' && apiPath === '/admin/tickets') {
      const rows = (
        await db
          .prepare(
            `SELECT t.*, u.email as customer_email, u.name as customer_name
             FROM support_tickets t
             LEFT JOIN users u ON u.id = t.user_id
             ORDER BY t.updated_at DESC`
          )
          .all<Record<string, unknown>>()
      ).results;

      return jsonResponse({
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
    }

    if (apiPath.startsWith('/admin/tickets/') && method === 'PATCH') {
      const id = decodeURIComponent(apiPath.slice('/admin/tickets/'.length));
      const b = await readJsonBody(request);
      const status = typeof b.status === 'string' ? b.status : 'in_progress';
      const adminReply = typeof b.adminReply === 'string' ? b.adminReply.trim().slice(0, 3000) : '';
      await db
        .prepare('UPDATE support_tickets SET status = ?, admin_reply = ?, updated_at = ? WHERE id = ?')
        .bind(status, adminReply, new Date().toISOString(), id)
        .run();
      return jsonResponse({ ok: true });
    }

    if (method === 'GET' && apiPath === '/admin/service-requests') {
      const rows = (
        await db
          .prepare(
            `SELECT sr.*, p.name as product_name
             FROM service_requests sr
             LEFT JOIN products p ON p.id = sr.product_id
             ORDER BY sr.created_at DESC`
          )
          .all<Record<string, unknown>>()
      ).results;

      return jsonResponse({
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
    }

    if (apiPath.startsWith('/admin/service-requests/') && method === 'PATCH') {
      const id = decodeURIComponent(apiPath.slice('/admin/service-requests/'.length));
      const b = await readJsonBody(request);
      const status = typeof b.status === 'string' ? b.status : 'reviewing';
      await db.prepare('UPDATE service_requests SET status = ? WHERE id = ?').bind(status, id).run();
      return jsonResponse({ ok: true });
    }

    if (method === 'GET' && apiPath === '/admin/discounts') {
      const rows = (await db.prepare('SELECT * FROM discounts ORDER BY code ASC').all<Record<string, unknown>>()).results;
      return jsonResponse({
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
    }

    if (method === 'POST' && apiPath === '/admin/discounts') {
      const b = await readJsonBody(request);
      const code = typeof b.code === 'string' ? b.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '') : '';
      const percentOff = Math.min(90, Math.max(1, Number(b.percentOff || 10)));
      const minOrderUsd = Math.max(0, Number(b.minOrderUsd || 0));
      const maxUses = Math.max(1, Number(b.maxUses || 500));
      if (!code) return jsonResponse({ error: 'Valid code required.' }, 400);
      const id = crypto.randomUUID();
      await db
        .prepare('INSERT INTO discounts (id, code, percent_off, active, min_order_usd, max_uses, uses_count) VALUES (?, ?, ?, 1, ?, ?, 0)')
        .bind(id, code, percentOff, minOrderUsd, maxUses)
        .run();
      return jsonResponse({ ok: true, id }, 201);
    }

    if (apiPath.startsWith('/admin/discounts/') && method === 'DELETE') {
      const id = decodeURIComponent(apiPath.slice('/admin/discounts/'.length));
      await db.prepare('DELETE FROM discounts WHERE id = ?').bind(id).run();
      return jsonResponse({ ok: true });
    }

    if (method === 'POST' && apiPath === '/admin/bundles') {
      const b = await readJsonBody(request);
      const name = typeof b.name === 'string' ? b.name.trim() : '';
      const priceUsd = Number(b.priceUsd);
      if (!name || !Number.isFinite(priceUsd)) return jsonResponse({ error: 'Bundle name and price required.' }, 400);
      const id = `bundle-${randomHex(3)}`;
      const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
      await db
        .prepare(
          `INSERT INTO bundles (id, slug, name, description, price_usd, compare_at_price, product_ids_json, image_url, tagline, is_featured)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
        )
        .bind(
          id,
          slug,
          name,
          String(b.description || ''),
          Math.round(priceUsd),
          b.compareAtPrice ? Math.round(Number(b.compareAtPrice)) : null,
          JSON.stringify(Array.isArray(b.productIds) ? b.productIds : []),
          String(b.imageUrl || '/src/assets/images/hero_fantasticx_studio_1795811489050.jpg'),
          String(b.tagline || 'Curated Studio Bundle')
        )
        .run();
      return jsonResponse({ ok: true, id }, 201);
    }

    if (apiPath.startsWith('/admin/bundles/') && method === 'DELETE') {
      const id = decodeURIComponent(apiPath.slice('/admin/bundles/'.length));
      await db.prepare('DELETE FROM bundles WHERE id = ?').bind(id).run();
      return jsonResponse({ ok: true });
    }

    if (method === 'PATCH' && apiPath === '/admin/settings') {
      const b = await readJsonBody(request);
      const stmts = [];
      const sql = 'INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)';
      if (typeof b.discordInviteUrl === 'string' && isSafeHttpUrl(b.discordInviteUrl)) {
        stmts.push(db.prepare(sql).bind('discord_invite_url', b.discordInviteUrl.trim()));
      }
      if (typeof b.discordSupportUrl === 'string' && isSafeHttpUrl(b.discordSupportUrl)) {
        stmts.push(db.prepare(sql).bind('discord_support_url', b.discordSupportUrl.trim()));
      }
      if (typeof b.tebexStoreUrl === 'string' && isSafeHttpUrl(b.tebexStoreUrl)) {
        stmts.push(db.prepare(sql).bind('tebex_store_url', b.tebexStoreUrl.trim()));
      }
      if (typeof b.siteAnnouncement === 'string') {
        stmts.push(db.prepare(sql).bind('site_announcement', b.siteAnnouncement.trim().slice(0, 220)));
      }
      if (stmts.length > 0) await db.batch(stmts);
      return jsonResponse({ ok: true });
    }

    if (method === 'GET' && apiPath === '/admin/export/products') {
      const rows = (await db.prepare('SELECT * FROM products ORDER BY sku ASC').all<Record<string, unknown>>()).results;
      const products = rows.map(mapProductRow);
      if (url.searchParams.get('format') === 'csv') {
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
        return new Response(lines.join('\n'), {
          status: 200,
          headers: {
            'Content-Type': 'text/csv; charset=utf-8',
            'Content-Disposition': 'attachment; filename="fantasticx-products.csv"',
          },
        });
      }
      return jsonResponse(
        { exportedAt: new Date().toISOString(), count: products.length, products },
        200,
        { 'Content-Disposition': 'attachment; filename="fantasticx-products.json"' }
      );
    }
  }

  return jsonResponse({ error: 'API route not found' }, 404);
}
