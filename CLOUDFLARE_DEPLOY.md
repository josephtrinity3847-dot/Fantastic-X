# Deploying FANTASTIC X on Cloudflare (Free Plan)

This project runs on **Cloudflare Pages** (static Vite frontend in `dist/`) + **Cloudflare Pages Functions / Workers** (`functions/` + `src/worker/`) + **Cloudflare D1** (free SQLite-at-edge database, including uploaded asset storage in `media_assets` with zero credit card or R2 subscription required).

## 1. Prerequisites
1. A free Cloudflare account.
2. Node.js 20+ and Wrangler CLI (`npm i -g wrangler` or `npx wrangler`).
3. Log in to Cloudflare:
   ```bash
   npx wrangler login
   ```

## 2. Create & Bind Your Free Cloudflare D1 Database
1. Create the D1 database:
   ```bash
   npx wrangler d1 create fantasticx-db
   ```
2. Copy the returned `database_id` into `wrangler.toml`:
   ```toml
   [[d1_databases]]
   binding = "DB"
   database_name = "fantasticx-db"
   database_id = "<YOUR_D1_DATABASE_ID>"
   migrations_dir = "migrations"
   ```
3. Apply the schema & 230-product seed migrations to your remote D1 database:
   ```bash
   npx wrangler d1 migrations apply fantasticx-db --remote
   ```
   *(Note: `0001_init.sql` creates all 17 tables and `0002_seed.sql` seeds all 10 categories, 230 unique products with GTA5-Mods images, 4 bundles, promo codes, and settings. The Worker also self-initializes automatically if run against an empty D1 database.)*

## 3. Configure Environment Secrets
Set secrets securely in Cloudflare Pages (Settings -> Environment Variables, or via Wrangler):
```bash
npx wrangler pages secret put SESSION_SECRET
npx wrangler pages secret put ADMIN_PASSCODE
npx wrangler pages secret put TEBEX_PUBLIC_TOKEN
npx wrangler pages secret put TEBEX_SECRET_KEY
npx wrangler pages secret put TEBEX_WEBHOOK_SECRET
```
Optional non-secret variable in Cloudflare Pages Dashboard:
- `APP_URL` = `https://<your-project>.pages.dev` (or your custom domain)

*(If `ADMIN_PASSCODE` is omitted, visit `/admin` after deployment to claim your first-run administrator password directly into D1.)*

## 4. Build & Deploy to Cloudflare Pages
```bash
npm install
npm run build
npx wrangler pages deploy dist
```
All `/api/*`, `/uploads/*`, `/robots.txt`, and `/sitemap.xml` routes are handled automatically by Cloudflare Pages Functions (`functions/`), while SPA routes serve `dist/index.html`.
