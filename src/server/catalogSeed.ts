import { db } from './db.ts';
import { CAT_A_B } from './seed/catA_B.ts';
import { CAT_C_D } from './seed/catC_D.ts';
import { CAT_E_F } from './seed/catE_F.ts';
import { CAT_G_H } from './seed/catG_H.ts';
import { CAT_I_J } from './seed/catI_J.ts';
import { GTA5MODS_IMAGES } from './seed/gta5modsImages.ts';
import type { CategoryDef } from './seed/types.ts';

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const ALL_CATEGORIES: CategoryDef[] = [
  ...CAT_A_B,
  ...CAT_C_D,
  ...CAT_E_F,
  ...CAT_G_H,
  ...CAT_I_J,
];

export function seedCatalog(): void {
  const existingCount = (db.prepare('SELECT COUNT(*) as cnt FROM products').get() as { cnt: number }).cnt;
  if (existingCount >= 230) {
    // Upgrade legacy default /api/previews/ rows to verified GTA5-Mods previews without overwriting custom admin edits
    const legacyRows = db
      .prepare("SELECT id, sku, preview_image, gallery_json FROM products WHERE preview_image LIKE '/api/previews/%'")
      .all() as Array<{ id: string; sku: string; preview_image: string; gallery_json: string }>;

    if (legacyRows.length > 0) {
      const upd = db.prepare('UPDATE products SET preview_image = ?, gallery_json = ?, updated_at = ? WHERE id = ?');
      const now = new Date().toISOString();
      const migrateTx = db.transaction(() => {
        for (const row of legacyRows) {
          const matched = GTA5MODS_IMAGES[row.sku];
          if (!matched) continue;
          let gallery: string[] = [];
          try {
            gallery = JSON.parse(row.gallery_json) as string[];
          } catch {
            gallery = [];
          }
          const nextGallery = [
            matched,
            ...gallery.filter((g) => g !== row.preview_image && g !== matched),
          ];
          if (nextGallery.length < 2) {
            nextGallery.push(`/api/previews/${row.sku}.svg?view=detail`, `/api/previews/${row.sku}.svg?view=blueprint`);
          }
          upd.run(matched, JSON.stringify(nextGallery.slice(0, 4)), now, row.id);
        }
      });
      migrateTx();
    }
    return;
  }

  const now = new Date().toISOString();

  const insertCategory = db.prepare(`
    INSERT OR REPLACE INTO categories (id, code, slug, name, description, hero_image, sort_order)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  const insertProduct = db.prepare(`
    INSERT OR REPLACE INTO products (
      id, sku, slug, name, category_id, category_slug, category_name,
      short_description, full_description, price_usd, compare_at_price,
      frameworks_json, tags_json, specs_json, features_json, dependencies_json,
      version, delivery_type, escrow_status, game_build,
      install_instructions, documentation, preview_image, gallery_json,
      is_featured, is_best_seller, is_new_arrival, is_trending, is_service,
      popularity_score, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const tx = db.transaction(() => {
    let globalIdx = 0;

    for (const cat of ALL_CATEGORIES) {
      insertCategory.run(cat.id, cat.code, cat.slug, cat.name, cat.description, cat.heroImage, cat.sortOrder);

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

        insertProduct.run(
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
          item.compareAt,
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
        );
      });
    }

    const insertBundle = db.prepare(`
      INSERT OR REPLACE INTO bundles (id, slug, name, description, price_usd, compare_at_price, product_ids_json, image_url, tagline, is_featured)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    insertBundle.run(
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
    );

    insertBundle.run(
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
    );

    insertBundle.run(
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
    );

    insertBundle.run(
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
    );

    const insertDiscount = db.prepare(`
      INSERT OR IGNORE INTO discounts (id, code, percent_off, active, min_order_usd, max_uses, uses_count)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    insertDiscount.run('disc-launch10', 'FANTASTIC10', 10, 1, 20, 1000, 0);
    insertDiscount.run('disc-studio20', 'STUDIO20', 20, 1, 75, 250, 0);

    const insertSetting = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
    insertSetting.run('discord_invite_url', 'https://discord.gg/fantasticx');
    insertSetting.run('discord_support_url', 'https://discord.gg/fantasticx');
    insertSetting.run('tebex_store_url', 'https://fantasticx.tebex.io');
    insertSetting.run('site_announcement', '230+ FiveM resources & custom studio services — Instant digital delivery via Tebex');
  });

  tx();
}
