import type { D1DatabaseLike } from './types.ts';

function esc(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function pickPalette(catCode: string, h: number): { accent: string; accentSoft: string; bg2: string } {
  const accents: Record<string, string[]> = {
    A: ['#8B5CF6', '#7C3AED', '#A78BFA', '#6366F1'],
    B: ['#A78BFA', '#7C3AED', '#C084FC', '#818CF8'],
    C: ['#7C3AED', '#6D28D9', '#8B5CF6', '#9333EA'],
    D: ['#C084FC', '#8B5CF6', '#A78BFA', '#7C3AED'],
    E: ['#8B5CF6', '#7C3AED', '#6366F1', '#A78BFA'],
    F: ['#7C3AED', '#818CF8', '#8B5CF6', '#6D28D9'],
    G: ['#A78BFA', '#9333EA', '#7C3AED', '#8B5CF6'],
    H: ['#8B5CF6', '#7C3AED', '#C084FC', '#6366F1'],
    I: ['#6366F1', '#7C3AED', '#8B5CF6', '#A78BFA'],
    J: ['#9333EA', '#7C3AED', '#8B5CF6', '#A78BFA'],
  };
  const list = accents[catCode] || accents.A;
  const accent = list[h % list.length];
  return {
    accent,
    accentSoft: `${accent}33`,
    bg2: '#13141F',
  };
}

function renderVehicleMotif(name: string, accent: string, h: number, view: string): string {
  const lower = name.toLowerCase();
  const wheelOffset = 220 + (h % 25);
  const wheelFront = 560 - (h % 20);
  const roofY = lower.includes('suv') || lower.includes('truck') || lower.includes('ambulance') || lower.includes('fire') ? 215 : 242;
  const isBike = lower.includes('motorbike');
  const isPolice = lower.includes('police') || lower.includes('emergency');
  const isTrack = lower.includes('racing') || lower.includes('drift') || lower.includes('supercar') || lower.includes('lamborghini') || lower.includes('ferrari');

  if (isBike) {
    return `
      <g transform="translate(0, ${view === 'detail' ? -10 : 0})">
        <ellipse cx="400" cy="395" rx="210" ry="18" fill="${accent}" opacity="0.16"/>
        <circle cx="275" cy="340" r="56" fill="none" stroke="#E4E4EE" stroke-width="6"/>
        <circle cx="275" cy="340" r="34" fill="none" stroke="${accent}" stroke-width="2" stroke-dasharray="8 6"/>
        <circle cx="525" cy="340" r="56" fill="none" stroke="#E4E4EE" stroke-width="6"/>
        <circle cx="525" cy="340" r="34" fill="none" stroke="${accent}" stroke-width="2" stroke-dasharray="8 6"/>
        <path d="M275 340 L355 268 L455 262 L525 340 M355 268 L315 240 L265 252 M435 264 L475 215 L505 218" fill="none" stroke="#F4F4F8" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M350 264 Q405 232 455 262 L415 315 L340 315 Z" fill="${accent}" opacity="0.28" stroke="${accent}" stroke-width="2"/>
      </g>`;
  }

  const bodyPath = lower.includes('truck') || lower.includes('fire') || lower.includes('ambulance')
    ? `M165 345 L165 220 L465 220 L495 258 L615 264 L635 345 Z`
    : lower.includes('suv')
    ? `M168 345 L182 248 L245 212 L445 212 L520 256 L625 268 L636 345 Z`
    : `M150 345 L178 286 L282 ${roofY} L455 ${roofY} L542 280 L646 296 L654 345 Z`;

  const wing = isTrack
    ? `<path d="M168 284 L152 248 L188 250 L190 282" fill="none" stroke="${accent}" stroke-width="3"/>`
    : '';
  const lightbar = isPolice
    ? `<rect x="332" y="${roofY - 12}" width="64" height="10" rx="3" fill="${accent}"/><rect x="332" y="${roofY - 12}" width="30" height="10" rx="3" fill="#60A5FA" opacity="0.85"/>`
    : '';

  return `
    <g>
      <ellipse cx="400" cy="382" rx="270" ry="22" fill="${accent}" opacity="0.16"/>
      ${wing}
      ${lightbar}
      <path d="${bodyPath}" fill="#171925" stroke="#E4E4EE" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M290 ${roofY + 12} L442 ${roofY + 12} L508 278 L252 278 Z" fill="${accent}" opacity="0.18" stroke="${accent}" stroke-width="1.5"/>
      <line x1="215" y1="312" x2="585" y2="312" stroke="${accent}" stroke-width="1.5" opacity="0.65"/>
      <circle cx="${wheelOffset}" cy="348" r="42" fill="#0B0C12" stroke="#F4F4F8" stroke-width="4"/>
      <circle cx="${wheelOffset}" cy="348" r="22" fill="none" stroke="${accent}" stroke-width="2"/>
      <circle cx="${wheelFront}" cy="348" r="42" fill="#0B0C12" stroke="#F4F4F8" stroke-width="4"/>
      <circle cx="${wheelFront}" cy="348" r="22" fill="none" stroke="${accent}" stroke-width="2"/>
      ${view === 'blueprint' ? `<line x1="120" y1="348" x2="680" y2="348" stroke="${accent}" stroke-width="1" stroke-dasharray="6 6" opacity="0.5"/>` : ''}
    </g>`;
}

function renderMloMotif(accent: string, h: number, view: string): string {
  const splitX = 280 + (h % 90);
  const splitY = 230 + (h % 55);
  return `
    <g>
      <rect x="160" y="135" width="480" height="260" rx="4" fill="#12141E" stroke="#E4E4EE" stroke-width="2"/>
      <line x1="${splitX}" y1="135" x2="${splitX}" y2="395" stroke="#94A3B8" stroke-width="1.5" stroke-dasharray="${view === 'blueprint' ? '0' : '6 4'}"/>
      <line x1="160" y1="${splitY}" x2="640" y2="${splitY}" stroke="#94A3B8" stroke-width="1.5"/>
      <rect x="${splitX + 24}" y="155" width="120" height="58" fill="${accent}" opacity="0.16" stroke="${accent}" stroke-width="1.5"/>
      <rect x="184" y="${splitY + 24}" width="84" height="82" fill="#1E2030" stroke="#64748B" stroke-width="1.2"/>
      <circle cx="565" cy="${splitY + 65}" r="34" fill="none" stroke="${accent}" stroke-width="2"/>
      <path d="M${splitX - 18} 395 A22 22 0 0 1 ${splitX + 4} 373" fill="none" stroke="${accent}" stroke-width="2"/>
      <text x="180" y="160" fill="#A1A1AA" font-family="monospace" font-size="11">PORTAL ZONE A · OCCLUDED</text>
      <text x="${splitX + 28}" y="188" fill="#F4F4F8" font-family="monospace" font-size="11">MAIN CHAMBER</text>
    </g>`;
}

function renderScriptUiMotif(catCode: string, accent: string, h: number): string {
  const bars = [0, 1, 2, 3, 4].map((i) => {
    const w = 75 + ((h + i * 37) % 130);
    return `<rect x="200" y="${215 + i * 30}" width="${w}" height="10" rx="2" fill="${i === 0 ? accent : '#3F3F52'}"/>`;
  }).join('');

  if (catCode === 'E') {
    const pct = 55 + (h % 35);
    return `
      <g>
        <rect x="150" y="135" width="500" height="260" rx="10" fill="#12141E" stroke="rgba(255,255,255,0.16)" stroke-width="1.5"/>
        <circle cx="285" cy="265" r="76" fill="none" stroke="#252736" stroke-width="12"/>
        <circle cx="285" cy="265" r="76" fill="none" stroke="${accent}" stroke-width="12" stroke-dasharray="${pct * 4.7} 480" stroke-linecap="round" transform="rotate(-135 285 265)"/>
        <text x="285" y="272" text-anchor="middle" fill="#F4F4F8" font-family="monospace" font-size="28" font-weight="600">${110 + (h % 95)}</text>
        <text x="285" y="294" text-anchor="middle" fill="#A1A1AA" font-family="monospace" font-size="11">MPH · GEAR ${2 + (h % 5)}</text>
        <rect x="410" y="178" width="205" height="170" rx="6" fill="#191B28" stroke="rgba(255,255,255,0.08)"/>
        <rect x="428" y="202" width="168" height="8" rx="2" fill="${accent}"/>
        <rect x="428" y="226" width="132" height="8" rx="2" fill="#4B5563"/>
        <rect x="428" y="250" width="150" height="8" rx="2" fill="#4B5563"/>
        <rect x="428" y="292" width="76" height="32" rx="4" fill="${accent}" opacity="0.25" stroke="${accent}"/>
        <rect x="520" y="292" width="76" height="32" rx="4" fill="#232536"/>
      </g>`;
  }

  return `
    <g>
      <rect x="155" y="135" width="490" height="260" rx="8" fill="#12141E" stroke="rgba(255,255,255,0.15)" stroke-width="1.5"/>
      <rect x="155" y="135" width="490" height="36" rx="8" fill="#181A27"/>
      <circle cx="180" cy="153" r="5" fill="${accent}"/>
      <circle cx="198" cy="153" r="5" fill="#4B5563"/>
      <circle cx="216" cy="153" r="5" fill="#4B5563"/>
      ${bars}
      <g transform="translate(455, 195)">
        <rect x="0" y="0" width="52" height="52" rx="4" fill="#1B1D2C" stroke="${accent}" stroke-width="1.5"/>
        <rect x="62" y="0" width="52" height="52" rx="4" fill="#1B1D2C" stroke="#2D3045"/>
        <rect x="124" y="0" width="52" height="52" rx="4" fill="#1B1D2C" stroke="#2D3045"/>
        <rect x="0" y="62" width="52" height="52" rx="4" fill="#1B1D2C" stroke="#2D3045"/>
        <rect x="62" y="62" width="52" height="52" rx="4" fill="${accent}" opacity="0.22" stroke="${accent}"/>
        <rect x="124" y="62" width="52" height="52" rx="4" fill="#1B1D2C" stroke="#2D3045"/>
        <rect x="0" y="124" width="176" height="42" rx="4" fill="#171925" stroke="#2D3045"/>
      </g>
    </g>`;
}

function renderClothingMotif(name: string, accent: string, h: number): string {
  const lower = name.toLowerCase();
  const isCap = lower.includes('cap');
  const isShoe = lower.includes('shoe');
  if (isCap) {
    return `
      <g>
        <path d="M275 290 Q285 180 405 180 Q515 180 520 290 Z" fill="#181A26" stroke="#E4E4EE" stroke-width="2.5"/>
        <path d="M275 290 Q415 276 580 315 Q490 335 320 312 Z" fill="${accent}" opacity="0.32" stroke="${accent}" stroke-width="2"/>
        <circle cx="402" cy="178" r="6" fill="${accent}"/>
      </g>`;
  }
  if (isShoe) {
    return `
      <g>
        <path d="M225 320 L255 210 L335 235 L430 272 L565 288 Q585 322 555 340 L225 340 Z" fill="#181A26" stroke="#F4F4F8" stroke-width="2.5"/>
        <path d="M225 322 L565 322 L558 345 L222 345 Z" fill="${accent}" opacity="0.4" stroke="${accent}" stroke-width="1.5"/>
        <line x1="345" y1="242" x2="395" y2="262" stroke="${accent}" stroke-width="2.5"/>
      </g>`;
  }
  const shift = (h % 16) - 8;
  return `
    <g>
      <path d="M295 165 L355 150 L400 ${178 + shift} L445 150 L505 165 L560 245 L515 270 L488 225 L488 375 L312 375 L312 225 L285 270 L240 245 Z" fill="#161824" stroke="#E4E4EE" stroke-width="2.5" stroke-linejoin="round"/>
      <line x1="400" y1="178" x2="400" y2="375" stroke="${accent}" stroke-width="2" stroke-dasharray="5 5"/>
      <rect x="336" y="232" width="44" height="24" rx="2" fill="${accent}" opacity="0.25" stroke="${accent}"/>
      <rect x="420" y="232" width="44" height="24" rx="2" fill="${accent}" opacity="0.25" stroke="${accent}"/>
    </g>`;
}

function renderAudioOrWeaponMotif(name: string, accent: string, h: number): string {
  const lower = name.toLowerCase();
  if (lower.includes('sound') || lower.includes('siren') || lower.includes('footstep') || lower.includes('radio')) {
    const bars = Array.from({ length: 28 }, (_, i) => {
      const amp = 22 + (((h >> (i % 8)) + i * 29) % 120);
      const x = 165 + i * 17;
      const y = 265 - amp / 2;
      return `<rect x="${x}" y="${y}" width="8" height="${amp}" rx="3" fill="${i % 3 === 0 ? accent : '#CBD5E1'}" opacity="${i % 3 === 0 ? 0.9 : 0.45}"/>`;
    }).join('');
    return `<g>${bars}</g>`;
  }
  return `
    <g>
      <path d="M185 245 L515 245 L540 265 L505 278 L420 278 L395 340 L355 340 L372 278 L285 278 L265 365 L215 365 L235 278 L185 272 Z" fill="#171925" stroke="#E4E4EE" stroke-width="2.5" stroke-linejoin="round"/>
      <rect x="310" y="218" width="95" height="24" rx="2" fill="${accent}" opacity="0.3" stroke="${accent}" stroke-width="1.5"/>
      <rect x="520" y="250" width="90" height="18" rx="2" fill="#232536" stroke="${accent}" stroke-width="1.5"/>
    </g>`;
}

function renderMapOrServerMotif(catCode: string, accent: string, h: number): string {
  if (catCode === 'H') {
    const cx = 360 + (h % 80);
    return `
      <g>
        <path d="M175 330 C210 190, 340 165, 410 230 C475 290, 560 175, 625 235 C655 265, 610 365, 515 355 C425 345, 320 385, 175 330 Z" fill="none" stroke="${accent}" stroke-width="4"/>
        <path d="M195 315 C225 210, 335 190, 395 242 C460 295, 550 205, 602 246" fill="none" stroke="#E4E4EE" stroke-width="1.5" stroke-dasharray="6 6"/>
        <circle cx="${cx}" cy="240" r="8" fill="${accent}"/>
        <circle cx="${cx}" cy="240" r="18" fill="none" stroke="${accent}" stroke-width="1.5" opacity="0.5"/>
      </g>`;
  }
  return `
    <g>
      <rect x="200" y="160" width="120" height="72" rx="6" fill="#171925" stroke="${accent}" stroke-width="2"/>
      <rect x="480" y="160" width="120" height="72" rx="6" fill="#171925" stroke="#E4E4EE" stroke-width="1.5"/>
      <rect x="340" y="295" width="120" height="72" rx="6" fill="#171925" stroke="${accent}" stroke-width="2"/>
      <path d="M320 196 L480 196 M260 232 L365 295 M540 232 L435 295" stroke="${accent}" stroke-width="2" stroke-dasharray="5 4"/>
      <text x="260" y="201" text-anchor="middle" fill="#F4F4F8" font-family="monospace" font-size="12">CORE NODE</text>
      <text x="540" y="201" text-anchor="middle" fill="#F4F4F8" font-family="monospace" font-size="12">DB / SYNC</text>
      <text x="400" y="336" text-anchor="middle" fill="#F4F4F8" font-family="monospace" font-size="12">FX STUDIO</text>
    </g>`;
}

export async function renderProductSvg(db: D1DatabaseLike, skuInput: string, viewInput: string): Promise<string> {
  const sku = skuInput.toUpperCase().replace(/[^A-Z0-9-]/g, '');
  const view = viewInput === 'detail' || viewInput === 'blueprint' ? viewInput : 'hero';

  const row = await db
    .prepare(
      'SELECT p.sku, p.name, c.code as category_code, p.category_name, p.price_usd, p.frameworks_json, p.specs_json FROM products p JOIN categories c ON p.category_id = c.id WHERE p.sku = ?'
    )
    .bind(sku)
    .first<{
      sku: string;
      name: string;
      category_code: string;
      category_name: string;
      price_usd: number;
      frameworks_json: string;
      specs_json: string;
    }>();

  const title = row ? row.name : 'FANTASTIC X Resource';
  const catCode = row ? row.category_code : 'C';
  const catName = row ? row.category_name : 'FiveM Digital Asset';
  const price = row ? `$${row.price_usd}` : '$25';
  const frameworks: string[] = row ? JSON.parse(row.frameworks_json) : ['Standalone'];
  const specs: Array<{ label: string; value: string }> = row ? JSON.parse(row.specs_json) : [];
  const h = hashSeed(`${sku}-${title}-${view}`);
  const { accent, accentSoft, bg2 } = pickPalette(catCode, h);

  let motif = '';
  if (catCode === 'A') {
    motif = renderVehicleMotif(title, accent, h, view);
  } else if (catCode === 'B') {
    motif = renderMloMotif(accent, h, view);
  } else if (catCode === 'C' || catCode === 'E' || catCode === 'F') {
    motif = renderScriptUiMotif(catCode, accent, h);
  } else if (catCode === 'D') {
    motif = renderClothingMotif(title, accent, h);
  } else if (catCode === 'G') {
    motif = renderAudioOrWeaponMotif(title, accent, h);
  } else {
    motif = renderMapOrServerMotif(catCode, accent, h);
  }

  const viewLabel = view === 'hero' ? 'STUDIO SHOWCASE' : view === 'detail' ? 'ARCHITECTURE PREVIEW' : 'TECHNICAL SPEC SHEET';
  const specStrip = specs
    .slice(0, 3)
    .map((s, idx) => `<text x="${56 + idx * 245}" y="544" fill="#D4D4DF" font-family="monospace" font-size="12">${esc(s.label)}: ${esc(s.value)}</text>`)
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" width="800" height="600">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#09090D"/>
      <stop offset="55%" stop-color="${bg2}"/>
      <stop offset="100%" stop-color="#0C0D14"/>
    </linearGradient>
    <radialGradient id="glow" cx="50%" cy="46%" r="52%">
      <stop offset="0%" stop-color="${accentSoft}"/>
      <stop offset="100%" stop-color="transparent"/>
    </radialGradient>
    <pattern id="grid" width="32" height="32" patternUnits="userSpaceOnUse">
      <path d="M 32 0 L 0 0 0 32" fill="none" stroke="rgba(255,255,255,0.035)" stroke-width="1"/>
    </pattern>
  </defs>
  <rect width="800" height="600" fill="url(#bg)"/>
  <rect width="800" height="600" fill="url(#grid)"/>
  <rect width="800" height="600" fill="url(#glow)"/>
  <rect x="24" y="24" width="752" height="552" rx="12" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="1.2"/>
  <text x="52" y="66" fill="${accent}" font-family="monospace" font-size="12" letter-spacing="1.5">${esc(sku)} · ${esc(catName.toUpperCase())}</text>
  <text x="748" y="66" text-anchor="end" fill="#A1A1AA" font-family="monospace" font-size="12">${esc(viewLabel)}</text>
  <line x1="52" y1="84" x2="748" y2="84" stroke="rgba(255,255,255,0.07)"/>
  ${motif}
  <line x1="52" y1="452" x2="748" y2="452" stroke="rgba(255,255,255,0.08)"/>
  <text x="52" y="492" fill="#F4F4F8" font-family="system-ui, -apple-system, sans-serif" font-size="24" font-weight="600">${esc(title)}</text>
  <text x="748" y="492" text-anchor="end" fill="#F4F4F8" font-family="monospace" font-size="22" font-weight="600">${esc(price)} USD</text>
  <text x="52" y="516" fill="#9CA3AF" font-family="monospace" font-size="12">COMPATIBILITY: ${esc(frameworks.join(' / '))}</text>
  ${specStrip}
</svg>`;
}
