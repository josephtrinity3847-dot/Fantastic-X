import fs from 'node:fs';
import path from 'node:path';
import { ALL_CATEGORIES } from '../src/worker/catalogSeed.ts';
import { GTA5MODS_IMAGES } from '../src/worker/seed/gta5modsImages.ts';

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function sqlVal(v: string | number | null | undefined): string {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'number') return String(v);
  return `'${String(v).replace(/'/g, "''")}'`;
}

const now = new Date().toISOString();
const lines: string[] = [
  '-- FANTASTIC X — Cloudflare D1 Full Catalog Seed (10 Categories, 230 Unique Products, 4 Bundles, Discounts, Settings)',
];

for (const cat of ALL_CATEGORIES) {
  lines.push(
    `INSERT OR REPLACE INTO categories (id, code, slug, name, description, hero_image, sort_order) VALUES (${[
      sqlVal(cat.id),
      sqlVal(cat.code),
      sqlVal(cat.slug),
      sqlVal(cat.name),
      sqlVal(cat.description),
      sqlVal(cat.heroImage),
      sqlVal(cat.sortOrder),
    ].join(', ')});`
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

    lines.push(
      `INSERT OR REPLACE INTO products (id, sku, slug, name, category_id, category_slug, category_name, short_description, full_description, price_usd, compare_at_price, frameworks_json, tags_json, specs_json, features_json, dependencies_json, version, delivery_type, escrow_status, game_build, install_instructions, documentation, preview_image, gallery_json, is_featured, is_best_seller, is_new_arrival, is_trending, is_service, popularity_score, created_at, updated_at) VALUES (${[
        sqlVal(id),
        sqlVal(sku),
        sqlVal(slug),
        sqlVal(item.name),
        sqlVal(cat.id),
        sqlVal(cat.slug),
        sqlVal(cat.name),
        sqlVal(item.angle),
        sqlVal(fullDescription),
        sqlVal(item.price),
        sqlVal(item.compareAt ?? null),
        sqlVal(JSON.stringify(item.frameworks)),
        sqlVal(JSON.stringify(item.tags)),
        sqlVal(JSON.stringify(item.specs)),
        sqlVal(JSON.stringify(item.features)),
        sqlVal(JSON.stringify(item.deps)),
        sqlVal(version),
        sqlVal(cat.deliveryType),
        sqlVal(cat.escrowStatus),
        sqlVal(gameBuild),
        sqlVal(installInstructions),
        sqlVal(documentation),
        sqlVal(previewImage),
        sqlVal(JSON.stringify(galleryImages)),
        sqlVal(item.featured ? 1 : 0),
        sqlVal(item.bestSeller ? 1 : 0),
        sqlVal(item.newArrival ? 1 : 0),
        sqlVal(item.trending ? 1 : 0),
        sqlVal(cat.isService ? 1 : 0),
        sqlVal(popularityScore),
        sqlVal(createdDate),
        sqlVal(now),
      ].join(', ')});`
    );
  });
}

lines.push(
  `INSERT OR REPLACE INTO bundles (id, slug, name, description, price_usd, compare_at_price, product_ids_json, image_url, tagline, is_featured) VALUES ('bundle-launch', 'full-server-launch-bundle', 'Full Server Launch Bundle', 'Complete launch architecture combining Complete Roleplay Server Base, Premium FiveM Script Bundle, Ultimate UI Collection, and Realistic Environment Graphics.', 125, 190, '["fx-i21","fx-c23","fx-e23","fx-h19"]', '/src/assets/images/hero_fantasticx_studio_1795811489050.jpg', 'Complete Launch Architecture', 1);`,
  `INSERT OR REPLACE INTO bundles (id, slug, name, description, price_usd, compare_at_price, product_ids_json, image_url, tagline, is_featured) VALUES ('bundle-leo', 'law-enforcement-and-dispatch-suite', 'Law Enforcement & Dispatch Suite', 'Coordinated police gameplay pack uniting Custom Police Station MLO, Custom Police Vehicle Pack, Police Uniform Collection, Advanced MDT System, and Custom Dispatch System.', 130, 175, '["fx-b03","fx-a10","fx-d04","fx-c22","fx-c21"]', '/src/assets/images/showcase_vehicles_1795811489344.jpg', 'Precinct, Fleet, EUP & MDT', 1);`,
  `INSERT OR REPLACE INTO bundles (id, slug, name, description, price_usd, compare_at_price, product_ids_json, image_url, tagline, is_featured) VALUES ('bundle-underground', 'urban-mlo-and-underground-pack', 'Urban MLO & Underground Syndicate Pack', 'High-stakes criminal roleplay suite combining Premium Underground Bunker, Underground Drug Lab, Luxury Nightclub, Bank Heist System, and Advanced Gang System.', 120, 155, '["fx-b02","fx-b10","fx-b05","fx-c10","fx-c07"]', '/src/assets/images/showcase_mlo_interior_1795811489387.jpg', 'Interiors & Heist Gameplay', 1);`,
  `INSERT OR REPLACE INTO bundles (id, slug, name, description, price_usd, compare_at_price, product_ids_json, image_url, tagline, is_featured) VALUES ('bundle-streetwear', 'signature-streetwear-and-hud-kit', 'Signature Streetwear & HUD Experience', 'Elevate player style and interface polish with Male & Female Streetwear Collections, Premium NUI Bundle, and JDM Drift Car Pack.', 95, 115, '["fx-d01","fx-d02","fx-e22","fx-a03"]', '/src/assets/images/showcase_clothing_eup_1795811489504.jpg', 'Wardrobe, HUD & Tuner Fleet', 1);`
);

lines.push(
  `INSERT OR IGNORE INTO discounts (id, code, percent_off, active, min_order_usd, max_uses, uses_count) VALUES ('disc-launch10', 'FANTASTIC10', 10, 1, 20, 1000, 0);`,
  `INSERT OR IGNORE INTO discounts (id, code, percent_off, active, min_order_usd, max_uses, uses_count) VALUES ('disc-studio20', 'STUDIO20', 20, 1, 75, 250, 0);`
);

lines.push(
  `INSERT OR IGNORE INTO settings (key, value) VALUES ('discord_invite_url', 'https://discord.gg/fantasticx');`,
  `INSERT OR IGNORE INTO settings (key, value) VALUES ('discord_support_url', 'https://discord.gg/fantasticx');`,
  `INSERT OR IGNORE INTO settings (key, value) VALUES ('tebex_store_url', 'https://fantasticx.tebex.io');`,
  `INSERT OR IGNORE INTO settings (key, value) VALUES ('site_announcement', '230+ FiveM resources & custom studio services — Instant digital delivery via Tebex');`
);

const outPath = path.resolve(process.cwd(), 'migrations', '0002_seed.sql');
fs.writeFileSync(outPath, `${lines.join('\n')}\n`, 'utf8');
console.log(`Generated ${outPath} with ${lines.length} SQL statements.`);
