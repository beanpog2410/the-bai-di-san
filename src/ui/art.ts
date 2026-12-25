// Hình vẽ bằng code: cảnh điểm dừng nhiều lớp phong cách lụa, bóng dáng sinh vật và lữ khách.
import palettesJson from '../data/palettes.json';
import scenesJson from '../data/scenes.json';

type Piece = { k: string; l: number; x: number; w: number; h: number; v: number };
const PAL = palettesJson as Record<string, string[]>;
const SCENES = scenesJson as Record<string, { mist: number[]; pieces: Piece[] }>;
const BASE = [0, 112, 126, 140, 150];

function prng(seed: number) { let s = seed >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

function house(p: Piece, c: string, win: string, r: () => number) {
  const y = BASE[p.l] - p.h; let s = `<rect x="${p.x}" y="${y}" width="${p.w}" height="${p.h}" fill="${c}"/>`;
  if (p.v === 0) s += `<path d="M${p.x - 2} ${y}L${p.x + p.w / 2} ${y - p.w * 0.35}L${p.x + p.w + 2} ${y}Z" fill="${c}"/>`;
  if (p.v === 1) s += `<path d="M${p.x} ${y}a${p.w / 2} ${p.w / 3} 0 0 1 ${p.w} 0Z" fill="${c}"/>`;
  if (p.v === 2) s += `<rect x="${p.x + p.w * 0.6}" y="${y - 8}" width="4" height="8" fill="${c}"/>`;
  const cols = Math.max(1, Math.floor(p.w / 9)), rows = Math.max(1, Math.floor(p.h / 11));
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { const lit = r() < 0.18; if (r() < 0.55) s += `<rect x="${p.x + 3 + i * 9}" y="${y + 4 + j * 11}" width="4" height="6" fill="${lit ? win : 'rgba(0,0,0,.25)'}" ${lit ? 'class="lit"' : ''}/>`; }
  return s;
}
function tower(p: Piece, c: string) { const y = BASE[p.l] - p.h * 1.5; const w = p.w * 0.5; return `<rect x="${p.x}" y="${y}" width="${w}" height="${p.h * 1.5}" fill="${c}"/><path d="M${p.x + w / 2} ${y}v-12" stroke="${c}" stroke-width="1.5"/><circle cx="${p.x + w / 2}" cy="${y - 12}" r="2" fill="${c}"/>`; }
function tree(p: Piece, c: string, r: () => number) {
  const b = BASE[p.l], cx = p.x + p.w / 2; let s = `<path d="M${cx} ${b}v-${p.h * 0.5}" stroke="${c}" stroke-width="3"/>`;
  for (let i = 0; i < 4; i++) s += `<circle cx="${cx + (r() - 0.5) * p.w}" cy="${b - p.h * (0.55 + r() * 0.35)}" r="${p.w * (0.3 + r() * 0.2)}" fill="${c}"/>`;
  return s;
}
function roots(p: Piece, c: string, r: () => number) {
  const b = BASE[p.l]; let s = '';
  for (let i = 0; i < 4; i++) { const x0 = p.x + r() * p.w; s += `<path d="M${x0} ${b}C${x0 + 10} ${b - p.h} ${x0 + 25} ${b - p.h * 0.4} ${x0 + 30 + r() * 20} ${b - p.h * (0.8 + r())}" stroke="${c}" stroke-width="${1.2 + r() * 1.8}" fill="none"/>`; }
  return s;
}
function mushroom(p: Piece, c: string, teal: string) {
  const b = BASE[p.l], cx = p.x + p.w / 2;
  return `<path d="M${cx - 2} ${b}v-${p.h * 0.6}h4v${p.h * 0.6}" fill="${c}"/><path d="M${cx - p.w / 2} ${b - p.h * 0.6}a${p.w / 2} ${p.h * 0.4} 0 0 1 ${p.w} 0Z" fill="${teal}" class="glow"/>`;
}
function lamp(p: Piece, c: string, win: string) { const b = BASE[p.l], x = p.x; return `<path d="M${x} ${b}v-${p.h + 10}h8" stroke="${c}" stroke-width="1.6" fill="none"/><circle cx="${x + 8}" cy="${b - p.h - 7}" r="2.6" fill="${win}" class="lit"/>`; }
function prop(p: Piece, pal: string[]): string {
  const b = BASE[p.l], x = p.x, c = pal[5], ink = pal[6], win = pal[8], teal = pal[10], paper = pal[9];
  switch (p.k) {
    case 'bench': return `<path d="M${x} ${b - 8}h${p.w}M${x + 2} ${b}v-8M${x + p.w - 2} ${b}v-8M${x} ${b - 12}h${p.w}" stroke="${c}" stroke-width="2"/>`;
    case 'column': return `<rect x="${x}" y="${b - p.h - 8}" width="6" height="${p.h + 8}" fill="${c}"/><rect x="${x - 2}" y="${b - p.h - 10}" width="10" height="3" fill="${c}"/>`;
    case 'rail': return `<path d="M${x - 20} ${b}L${x + 10} ${b - 18}M${x + 10} ${b}L${x + 30} ${b - 18}" stroke="${ink}" stroke-width="2"/><path d="M${x - 10} ${b - 6}h30M${x - 2} ${b - 12}h26" stroke="${ink}" stroke-width="1.5"/>`;
    case 'wire': return `<path d="M${x - 30} ${b - 50}Q${x} ${b - 38} ${x + 40} ${b - 52}" stroke="${ink}" fill="none"/>`;
    case 'awning': return `<path d="M${x} ${b - 26}h${p.w + 10}l-4 8h-${p.w + 2}z" fill="${paper}" opacity=".8"/><path d="M${x + 2} ${b}v-18M${x + p.w + 6} ${b}v-18" stroke="${c}" stroke-width="1.5"/>`;
    case 'fern': return `<path d="M${x} ${b}q-4-14 -12-18M${x} ${b}q2-16 8-22M${x} ${b}q6-10 16-12" stroke="${c}" stroke-width="2" fill="none"/>`;
    // dấu ấn riêng của từng điểm dừng
    case 'fountain': return `<path d="M${x} ${b}h60v-8h-60z" fill="${c}"/><path d="M${x + 22} ${b - 8}h16v-16h-16z" fill="${c}"/><path d="M${x + 10} ${b - 30}q20-14 40 0" stroke="${teal}" stroke-width="1.5" fill="none" stroke-dasharray="2 3" class="glow"/>`;
    case 'statue': return `<rect x="${x + 22}" y="${b - 12}" width="16" height="12" fill="${c}"/><path d="M${x + 30} ${b - 12}v-26M${x + 30} ${b - 38}m-3 0a3 3 0 1 0 6 0a3 3 0 1 0-6 0" stroke="${c}" stroke-width="3" fill="${c}"/><path d="M${x + 14} ${b - 44}q16-14 32 0z" fill="${ink}"/><path d="M${x + 44} ${b}v-10h10v10" stroke="${c}" stroke-width="2" fill="none"/>`;
    case 'kiosk': return `<rect x="${x + 10}" y="${b - 34}" width="36" height="34" fill="${c}"/><path d="M${x + 6} ${b - 34}h44l-4-8h-36z" fill="${ink}"/><rect x="${x + 16}" y="${b - 28}" width="24" height="10" fill="${paper}" opacity=".8"/>`;
    case 'mushrooms': return [0, 14, 30, 44].map((d, i) => mushroom({ ...p, x: x + d, w: 10 + i * 3, h: 16 + i * 5 }, c, teal)).join('') + `<path d="M${x} ${b - 10}h56" stroke="${c}" stroke-width="2"/>`;
    case 'monitor': return `<rect x="${x + 12}" y="${b - 40}" width="34" height="24" rx="2" fill="${ink}"/><path d="M${x + 15} ${b - 28}h8l3-7 4 14 3-7h9" stroke="${teal}" stroke-width="1.5" fill="none" class="glow"/><path d="M${x + 29} ${b - 16}v16" stroke="${c}" stroke-width="2"/>`;
    case 'door': return `<rect x="${x + 14}" y="${b - 46}" width="30" height="46" fill="${ink}"/><path d="M${x + 14} ${b - 46}l12 4v42l-12 0z" fill="${c}"/><circle cx="${x + 34}" cy="${b - 22}" r="2" fill="${teal}" class="glow"/>`;
    case 'books': return `<rect x="${x}" y="${b - 14}" width="58" height="4" fill="${c}"/>` + [0, 6, 11, 18, 24, 31].map((d, i) => `<rect x="${x + 6 + d}" y="${b - 14 - 8 - (i % 3) * 3}" width="5" height="${8 + (i % 3) * 3}" fill="${i % 2 ? paper : c}"/>`).join('') + `<path d="M${x + 4} ${b}v-10M${x + 54} ${b}v-10" stroke="${c}" stroke-width="2"/>`;
    case 'openbook': return `<path d="M${x + 6} ${b - 18}q12-6 24 0q12-6 24 0v10q-12-6-24 0q-12-6-24 0z" fill="${paper}"/><path d="M${x + 30} ${b - 18}v10" stroke="${ink}"/><path d="M${x + 30} ${b - 22}q-4-10 4-16" stroke="${teal}" fill="none" class="glow"/>`;
    case 'dome': return `<path d="M${x} ${b - 10}a30 30 0 0 1 60 0z" fill="none" stroke="${teal}" stroke-width="1.5" class="glow"/><path d="M${x + 30} ${b - 40}v30M${x + 12} ${b - 30}l18 20M${x + 48} ${b - 30}l-18 20" stroke="${teal}" stroke-width=".8" opacity=".7"/>`;
    case 'stair': return Array.from({ length: 6 }, (_, i) => `<rect x="${x + 10 + Math.sin(i) * 14}" y="${b - 8 - i * 7}" width="22" height="4" fill="${c}"/>`).join('') + `<path d="M${x + 21} ${b}v-48" stroke="${c}" stroke-width="2"/>`;
    case 'telescope': return `<path d="M${x + 20} ${b}l10-18 10 18" stroke="${c}" stroke-width="2" fill="none"/><rect x="${x + 16}" y="${b - 30}" width="34" height="8" rx="3" fill="${c}" transform="rotate(-28 ${x + 30} ${b - 26})"/>`;
    case 'gate': return `<ellipse cx="${x + 30}" cy="${b - 32}" rx="20" ry="28" fill="none" stroke="${teal}" stroke-width="3" class="glow gatering"/><ellipse cx="${x + 30}" cy="${b - 32}" rx="13" ry="20" fill="${teal}" opacity=".18" class="glow"/>`;
    case 'turnstile': return `<rect x="${x + 10}" y="${b - 22}" width="14" height="22" fill="${c}"/><rect x="${x + 36}" y="${b - 22}" width="14" height="22" fill="${c}"/>` + roots({ ...p, x: x + 4, w: 50, h: 26 }, ink, prng(p.x));
    case 'board': return `<rect x="${x + 4}" y="${b - 50}" width="52" height="16" fill="${ink}"/><rect x="${x + 8}" y="${b - 46}" width="30" height="3" fill="${win}" class="lit"/><path d="M${x + 14} ${b}v-34M${x + 46} ${b}v-34" stroke="${c}" stroke-width="2"/><path d="M${x - 10} ${b - 2}h80" stroke="${teal}" opacity=".5"/>`;
    case 'lamps': return [0, 20, 40].map(d => lamp({ ...p, x: x + d, h: 30 }, c, win)).join('');
    case 'table': return `<path d="M${x + 6} ${b - 16}h48M${x + 10} ${b}v-16M${x + 50} ${b}v-16" stroke="${c}" stroke-width="2.4"/>` + [0, 1, 2, 3].map(i => `<path d="M${x + 12 + i * 10} ${b - 18}a4 3 0 0 0 8 0z" fill="${paper}"/>`).join('');
    case 'laundry': return `<path d="M${x} ${b - 44}Q${x + 30} ${b - 34} ${x + 60} ${b - 44}" stroke="${ink}" fill="none"/>` + [8, 22, 38].map((d, i) => `<rect x="${x + d}" y="${b - 42 + i}" width="10" height="${12 + i * 2}" fill="${i === 1 ? win : paper}" opacity=".85" class="sway"/>`).join('');
    case 'stalls': case 'stall': return [0, 30].map(d => `<path d="M${x + d} ${b - 28}h26l-3 7h-20z" fill="${p.k === 'stall' && d ? teal : paper}" opacity=".8"/><path d="M${x + d + 3} ${b}v-21M${x + d + 23} ${b}v-21" stroke="${c}" stroke-width="1.5"/>`).join('') + `<path d="M${x + 4} ${b - 12}q10 -10 20 0" stroke="${paper}" fill="none" class="sway"/>`;
    case 'leaves': return Array.from({ length: 7 }, (_, i) => `<ellipse cx="${x + 6 + i * 8}" cy="${b - 24 - (i % 3) * 6}" rx="3" ry="1.6" fill="${c}" class="float"/>`).join('');
    case 'pots': return [0, 18, 36].map((d, i) => `<path d="M${x + d} ${b}h12l2-10h-16z" fill="${c}"/><path d="M${x + d + 6} ${b - 10}q-4-${8 + i * 3} 2-${14 + i * 3}" stroke="${teal}" fill="none"/>`).join('');
    case 'cabinet': return `<rect x="${x + 12}" y="${b - 44}" width="30" height="44" fill="${c}"/><path d="M${x + 12} ${b - 30}h30M${x + 12} ${b - 16}h30" stroke="${ink}"/><rect x="${x + 22}" y="${b - 28}" width="12" height="6" fill="${paper}" transform="translate(4 0)"/>` + roots({ ...p, x: x + 6, w: 40, h: 40 }, ink, prng(p.x + 3));
  }
  return '';
}

const sceneCache = new Map<string, string>();
/** Cảnh điểm dừng: 5 lớp, sương giữa lớp, xử lý lụa bằng bộ lọc SVG. */
export function sceneSVG(zone: string, stop: number, tier: number, opts: { gateActive?: boolean } = {}): string {
  const ck = `${zone}:${stop}:${tier}:${opts.gateActive}`; const hit = sceneCache.get(ck); if (hit) return hit;
  const pal = PAL[zone]; const sc = SCENES[`${zone}:${stop}`];
  const layers: string[] = ['', '', '', '', ''];
  for (const p of sc.pieces) {
    const r = prng(p.x * 31 + p.w * 7 + p.v + p.l * 1000);
    const c = p.l === 1 ? pal[2] : p.l === 2 ? pal[3] : p.l === 3 ? pal[4] : pal[6];
    let s = '';
    if (p.k === 'house') s = house(p, c, pal[8], r);
    else if (p.k === 'tower') s = tower(p, c);
    else if (p.k === 'tree') s = tree(p, c, r);
    else if (p.k === 'roots') s = roots(p, tier >= 2 ? pal[11] : c, r);
    else if (p.k === 'mushroom') s = mushroom(p, pal[5], pal[10]);
    else if (p.k === 'lamp') s = lamp(p, pal[5], pal[8]);
    else if (p.k === 'gate' && opts.gateActive === false) s = prop(p, pal).replace(/class="glow gatering"/, 'stroke-dasharray="3 4" opacity=".4"');
    else s = prop(p, pal);
    layers[p.l] += s;
  }
  // vật trôi lơ lửng khi giấc mơ mất ổn định
  let floaters = '';
  if (tier >= 1) { const r = prng(zone.length * 99 + stop); const n = tier * 5; for (let i = 0; i < n; i++) floaters += `<rect x="${r() * 400}" y="${30 + r() * 90}" width="${2 + r() * 4}" height="${2 + r() * 4}" fill="${r() < 0.5 ? pal[8] : pal[10]}" opacity=".6" class="float" style="animation-delay:${(r() * 6).toFixed(1)}s" transform="rotate(${r() * 90} 0 0)"/>`; }
  const mist = (y: number, o: number, id: string) => `<rect x="-10" y="${y}" width="420" height="40" fill="url(#mist-${id})" opacity="${o}"/>`;
  const id = `${zone}-${stop}`;
  const svg = `<svg class="scenesvg" viewBox="0 0 400 150" preserveAspectRatio="xMidYMax slice" role="img" aria-label="Cảnh điểm dừng">
  <defs>
    <linearGradient id="sky-${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${pal[1]}"/><stop offset="1" stop-color="${pal[0]}"/></linearGradient>
    <linearGradient id="mist-${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${pal[0]}" stop-opacity="0"/><stop offset=".6" stop-color="${pal[0]}" stop-opacity=".9"/><stop offset="1" stop-color="${pal[0]}" stop-opacity="0"/></linearGradient>
    <filter id="ink-${id}" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".045" numOctaves="2" seed="${stop + 3}"/><feDisplacementMap in="SourceGraphic" scale="2.6"/></filter>
    <filter id="far-${id}"><feGaussianBlur stdDeviation=".7"/></filter>
    <filter id="grain-${id}" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="1.4 .18" numOctaves="1" seed="2"/><feColorMatrix values="0 0 0 0 .2  0 0 0 0 .18  0 0 0 0 .12  0 0 0 .22 0"/></filter>
  </defs>
  <rect width="400" height="150" fill="url(#sky-${id})"/>
  <circle cx="${300 + stop * 20}" cy="34" r="16" fill="${pal[8]}" opacity=".55" filter="url(#far-${id})"/>
  <g class="ly ly1" filter="url(#far-${id})">${layers[1]}</g>${mist(84, sc.mist[0], id)}
  <g class="ly ly2" filter="url(#ink-${id})">${layers[2]}</g>${mist(100, sc.mist[1], id)}
  <g class="ly ly3" filter="url(#ink-${id})">${layers[3]}</g>${mist(118, sc.mist[2], id)}
  <g class="ly ly4">${layers[4]}<rect x="0" y="146" width="400" height="4" fill="${pal[6]}"/></g>
  <g class="ly floaters">${floaters}</g>
  <rect width="400" height="150" filter="url(#grain-${id})"/>
</svg>`;
  sceneCache.set(ck, svg);
  return svg;
}

/** Bóng dáng tạm của sinh vật, chờ họa sĩ. */
export function creatureSVG(def: string, hidden = false): string {
  const teal = '#3cb4a4', red = '#c9483d', ink = '#1c242c', pale = '#e8efe9';
  let g = '';
  switch (def) {
    case 'cho_re': g = `<path d="M20 70q10-30 40-28t36 14l10-10 4 12-8 6q2 14-6 22" fill="${ink}"/><path d="M30 78l-6 20M42 80l-2 20M76 80l4 20M88 76l8 20M24 72q-14 4-16-8" stroke="${ink}" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M34 52q-6-16 4-20M54 46q2-14 10-16M70 50q8-12 16-8" stroke="#3a4a3a" stroke-width="2" fill="none"/><circle cx="96" cy="58" r="2.6" fill="${teal}" class="glow"/>`; break;
    case 'buom': g = [[30, 40], [60, 28], [86, 46], [46, 66], [74, 70], [58, 50], [96, 74]].map(([x, y], i) => `<g class="flutter" style="animation-delay:${i * 0.17}s" transform-origin="${x} ${y}"><path d="M${x} ${y}l-12-8 2 12zM${x} ${y}l12-8-2 12z" fill="${pale}" stroke="${ink}" stroke-width="1.2"/><circle cx="${x}" cy="${y}" r="1.4" fill="${ink}"/></g>`).join(''); break;
    case 'nguoi_gac': g = `<path d="M44 22h32l4 18-6 6v40l10 24H36l10-24V46l-6-6z" fill="${ink}"/><rect x="52" y="28" width="16" height="6" fill="#000"/><path d="M30 44h60" stroke="${ink}" stroke-width="10" stroke-linecap="round"/><path d="M96 10v100" stroke="${ink}" stroke-width="3"/><path d="M92 14l4-8 4 8z" fill="${ink}"/><rect x="54" y="30" width="3" height="2" fill="${teal}" class="glow"/><rect x="63" y="30" width="3" height="2" fill="${teal}" class="glow"/>`; break;
    case 'tre_suong': g = `<g opacity=".75"><circle cx="60" cy="48" r="10" fill="${pale}"/><path d="M50 60h20l6 34H44z" fill="${pale}"/><path d="M40 96q20-8 40 0M34 104q26-10 52 0" stroke="${pale}" stroke-width="3" fill="none" opacity=".6"/></g><circle cx="56" cy="47" r="1.4" fill="${ink}"/><circle cx="64" cy="47" r="1.4" fill="${ink}"/>`; break;
    case 'ke_san': g = `<path d="M56 10q10 0 12 14l6 26 14 40-6 2-10-26 2 50h-6l-4-40-4 40h-6l2-50-10 26-6-2 14-40 6-26q2-14 12-14z" fill="${ink}"/><circle cx="58" cy="22" r="1.8" fill="${red}"/><circle cx="66" cy="22" r="1.8" fill="${red}"/><path d="M44 50l-14 22M76 50l14 22" stroke="${ink}" stroke-width="3"/>`; break;
  }
  return `<svg class="creature ${hidden ? 'hidden' : ''}" viewBox="0 0 120 120" role="img" aria-label="Sinh vật"><ellipse cx="60" cy="112" rx="40" ry="5" fill="rgba(0,0,0,.35)"/>${g}</svg>`;
}
/** Lữ khách: áo choàng đỏ, đèn lồng vàng nhạt. */
export function travellerSVG(): string {
  return `<svg class="traveller" viewBox="0 0 60 90" aria-hidden="true"><ellipse cx="30" cy="86" rx="16" ry="3" fill="rgba(0,0,0,.35)"/><circle cx="30" cy="16" r="7" fill="#2a2024"/><path d="M30 22l14 10 6 52H10l6-52z" fill="#c9483d"/><path d="M44 40l8 10" stroke="#2a2024" stroke-width="2"/><circle cx="53" cy="54" r="4" fill="#f3e8bd" class="lit"/></svg>`;
}
export function paletteOf(zone: string) { return PAL[zone]; }
