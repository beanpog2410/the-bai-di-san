// Lõi luật: nhận trạng thái + hành động, trả về trạng thái mới. Không gọi thời gian thực, không hoạt ảnh.
import { CFG, CARDS, BASIC, ZONES, ZONE_IDS, ENEMIES, EVENTS, QUESTS, ROUTES, PROPS, PROP_NAME, FOUND_IDS, cardDef, type Prop, type CardDef, type Rarity, type Fx } from './data';
import { rand, randInt, pick, weighted, shuffle } from './rng';
import type { Knowledge, GameState, Run, CardInst, StopState, Loc, Path, Combat, Enemy, Action, Result, Gate, Profile, Sign } from './types';

// ---------- tiện ích ----------
export const key = (l: Loc) => `${l.zone}:${l.stop}`;
export function tierIdx(stab: number): number {
  const t = CFG.tiers; for (let i = 0; i < t.length; i++) if (stab >= t[i].min) return i; return t.length - 1;
}
export function tierOf(stab: number) { return CFG.tiers[tierIdx(stab)]; }
const DUR = CFG.durability as Record<Rarity, number[]>;
export function value(c: CardInst): number { const d = CARDS[c.def]; if (!d || d.type === 'nhiemvu') return 0; const t = DUR[d.rarity]; return t[c.uses] ?? 0; }
export function fullValue(c: CardInst): number { const d = CARDS[c.def]; if (!d || d.type === 'nhiemvu') return 0; return DUR[d.rarity][0] ?? 0; }
export function maxUses(c: CardInst): number { const d = CARDS[c.def]; if (d.type === 'vat') return 1; return DUR[d.rarity].length; }
export function propsOf(c: CardInst): Prop[] { const d = CARDS[c.def]; const p: Prop[] = []; if (d.prop) p.push(d.prop); if (c.merged && !p.includes(c.merged)) p.push(c.merged); return p; }
function msg(r: Run, s: string) { r.msgs.push(s); if (r.msgs.length > 60) r.msgs.splice(0, r.msgs.length - 60); }
function newCard(s: GameState, def: string): CardInst { return { uid: ++s.uid, def, uses: 0 }; }
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));

export function newProfile(): Profile {
  return { materials: CFG.startMaterials, storage: [], collection: {}, story: [], runs: 0, escapes: 0, flares: 0, deaths: 0, quits: 0, knowledge: newKnowledge() };
}
export function newKnowledge(): Knowledge { return { creatures: {}, signs: {}, zones: [] }; }
/** Ghi nhớ của người chơi về một sinh vật. */
export function know(s: GameState, def: string) {
  const k = s.profile.knowledge || (s.profile.knowledge = newKnowledge());
  return k.creatures[def] || (k.creatures[def] = { seen: 0, fought: 0, weak: false, hp: false, pattern: false, sealed: false });
}
/** Bản lưu cũ chưa có phần kiến thức thì thêm vào. */
export function migrate(s: GameState): GameState {
  if (!s.profile.knowledge) s.profile.knowledge = newKnowledge();
  if (s.run?.combat?.enemy && s.run.combat.enemy.weakKnown === undefined) s.run.combat.enemy.weakKnown = false;
  return s;
}
export function newGame(seed = 12345): GameState {
  return { v: 1, rng: seed >>> 0, uid: 0, screen: 'home', profile: newProfile(), homeQuest: 'khao_sat', homeBring: null, run: null, result: null, summary: null, log: [] };
}

// ---------- đồ thị khu và điểm dừng ----------
export function isOpen(r: Run, zone: string) { return !r.closed.includes(zone); }
export function activeGates(r: Run): string[] {
  return ZONE_IDS.filter(z => ZONES[z].gate && r.gateOff !== z);
}
function gateStopIdx(zone: string) { return ZONES[zone].stops.findIndex(s => s.gateStop); }
function stopNeighbors(r: Run, l: Loc): Loc[] {
  const out: Loc[] = []; const z = ZONES[l.zone];
  if (isOpen(r, l.zone)) {
    if (l.stop < z.stops.length - 1) out.push({ zone: l.zone, stop: l.stop + 1 });
    if (l.stop > 0) out.push({ zone: l.zone, stop: l.stop - 1 });
  }
  for (const n of z.neighbors) if (isOpen(r, n)) out.push({ zone: n, stop: 0 });
  return out;
}
/** Khoảng cách (số lần đi) từ mỗi điểm dừng tới cổng còn hoạt động gần nhất. */
export function gateDistances(r: Run): Record<string, number> {
  const dist: Record<string, number> = {};
  // BFS ngược: xây đồ thị xuôi rồi BFS từ mọi nút tới cổng (đồ thị gần đối xứng nên BFS từ nguồn từng nút cho chắc)
  const all: Loc[] = []; for (const z of ZONE_IDS) ZONES[z].stops.forEach((_, i) => all.push({ zone: z, stop: i }));
  const targets = new Set(activeGates(r).filter(g => isOpen(r, g)).map(g => key({ zone: g, stop: gateStopIdx(g) })));
  for (const start of all) {
    const seen = new Set([key(start)]); let frontier = [start]; let d = 0; let found = -1;
    while (frontier.length && found < 0) {
      for (const f of frontier) if (targets.has(key(f))) { found = d; break; }
      if (found >= 0) break;
      const next: Loc[] = [];
      for (const f of frontier) for (const n of stopNeighbors(r, f)) { const k = key(n); if (!seen.has(k)) { seen.add(k); next.push(n); } }
      frontier = next; d++;
    }
    dist[key(start)] = found;
  }
  return dist;
}
export function gateDistance(r: Run, l: Loc = r.loc): number { return gateDistances(r)[key(l)]; }
function zoneDist(r: Run, from: string, to: string, extraClosed: string | null = null): number {
  const open = (z: string) => z === from || (isOpen(r, z) && z !== extraClosed);
  const seen = new Set([from]); let fr = [from]; let d = 0;
  while (fr.length) {
    if (fr.includes(to)) return d;
    const nx: string[] = [];
    for (const f of fr) for (const n of ZONES[f].neighbors) if (!seen.has(n) && open(n)) { seen.add(n); nx.push(n); }
    fr = nx; d++;
  }
  return -1;
}
function zonePath(r: Run, from: string, to: string): string[] {
  const prev: Record<string, string | null> = { [from]: null }; let fr = [from];
  while (fr.length) {
    const nx: string[] = [];
    for (const f of fr) for (const n of ZONES[f].neighbors) if (!(n in prev) && isOpen(r, n)) { prev[n] = f; nx.push(n); }
    fr = nx;
  }
  if (!(to in prev)) return [from];
  const path: string[] = []; let c: string | null = to; while (c) { path.unshift(c); c = prev[c]; } return path;
}
/** Khu sẽ đóng ở lần đóng kế tiếp (không phá đường tới cổng). */
export function nextClosures(r: Run, count = 2): string[] {
  const res: string[] = []; const fake = clone(r);
  for (let i = 0; i < count; i++) {
    const z = pickClosure(fake); if (!z) break; res.push(z); fake.closed.push(z);
  }
  return res;
}
function pickClosure(r: Run): string | null {
  const gates = activeGates(r);
  for (const z of r.closureOrder) {
    if (r.closed.includes(z)) continue;
    const ok = gates.every(g => zoneDist(r, r.loc.zone, g, z) >= 0) || (gates.length > 0 && gates.some(g => zoneDist(r, r.loc.zone, g, z) >= 0) && r.closuresDone >= 2);
    if (ok) return z;
  }
  return null;
}
export function pendingGateOff(r: Run): string | null {
  if (r.gateOff) return null;
  const gates = activeGates(r);
  if (gates.length < 2) return null;
  const holding = r.mode === 'gate' ? r.gate!.zone : null;
  const cand = gates.filter(g => g !== holding && gates.some(o => o !== g && zoneDist(r, r.loc.zone, o) >= 0));
  cand.sort((a, b) => zoneDist(r, r.loc.zone, b) - zoneDist(r, r.loc.zone, a) || a.localeCompare(b));
  return cand[0] ?? null;
}

// ---------- độ ổn định ----------
function changeStab(s: GameState, delta: number) {
  const r = s.run!; const before = r.stability; const beforeTier = tierIdx(before);
  r.stability = Math.max(0, Math.min(100, r.stability + delta));
  if (delta === 0) return;
  // mốc đóng khu
  while (r.closuresDone < CFG.closures.length && r.stability <= CFG.closures[r.closuresDone]) {
    const mark = CFG.closures[r.closuresDone];
    if (mark === CFG.gateOffAt) {
      const g = pendingGateOff(r);
      if (g) { r.gateOff = g; msg(r, `Cổng ${ZONES[g].gate === 'dong' ? 'Đông' : 'Tây'} (${ZONES[g].name}) đã ngừng hoạt động.`); }
    }
    const z = pickClosure(r);
    r.closuresDone++;
    if (z) { r.closed.push(z); msg(r, `${ZONES[z].name} đã đóng lại.`); }
    pruneUnreachable(r);
    recomputePathsIfStop(s);
  }
  const t = tierIdx(r.stability);
  if (t > beforeTier) msg(r, `Giấc mơ chuyển sang mức ${CFG.tiers[t].name}.`);
  if (t >= 2 && !r.hunter.active && !r.hunter.defeated) { r.hunter.active = true; r.hunter.distance = CFG.hunter.startDistance; msg(r, 'Kẻ săn đuổi đã thức dậy và bắt đầu lần theo dấu bạn.'); }
  if (r.stability === 0 && !r.collapsed) collapse(s);
}
/** Khu còn mở nhưng không còn đường tới cổng nào thì cũng đóng theo (luật: luôn còn đường tới cổng). */
function pruneUnreachable(r: Run) {
  const gates = activeGates(r).filter(g => isOpen(r, g));
  const ok = new Set<string>(gates); let fr = gates.slice();
  while (fr.length) { const nx: string[] = []; for (const f of fr) for (const n of ZONES[f].neighbors) if (!ok.has(n) && isOpen(r, n)) { ok.add(n); nx.push(n); } fr = nx; }
  for (const z of ZONE_IDS) if (isOpen(r, z) && !ok.has(z) && z !== r.loc.zone) { r.closed.push(z); msg(r, `${ZONES[z].name} bị cắt khỏi đường tới cổng và chìm vào sương.`); }
}
function collapse(s: GameState) {
  const r = s.run!; r.collapsed = true;
  const gates = activeGates(r).filter(g => isOpen(r, g));
  let best: string[] | null = null;
  for (const g of gates) { const p = zonePath(r, r.loc.zone, g); if (p[p.length - 1] === g && (!best || p.length < best.length)) best = p; }
  if (!best) best = [r.loc.zone];
  const keep = new Set(best);
  for (const z of ZONE_IDS) if (!keep.has(z) && !r.closed.includes(z)) r.closed.push(z);
  // cổng còn lại là cổng cuối
  const finalGate = best[best.length - 1];
  for (const g of activeGates(r)) if (g !== finalGate && ZONES[finalGate].gate) r.gateOff = g;
  msg(r, 'Giấc mơ sụp đổ. Chỉ còn đường tới cổng cuối, và sinh vật mạnh dần mỗi lượt.');
  recomputePathsIfStop(s);
}
function recomputePathsIfStop(s: GameState) { const r = s.run!; if (r.paths.length) computePaths(s); }

// ---------- thẻ ----------
function rollRarity(s: GameState, bonus: number): Rarity {
  const r = s.run!; const t = tierOf(r.stability);
  if (rand(s) < t.rare + bonus) return rand(s) < t.legendShare ? 'cuchiem' : 'hiem';
  return 'thuong';
}
function rollCardFromPool(s: GameState, pool: string[], bonus: number, forceRare = false): string {
  let want: Rarity = forceRare ? (rand(s) < Math.max(0.15, tierOf(s.run!.stability).legendShare) ? 'cuchiem' : 'hiem') : rollRarity(s, bonus);
  const order: Rarity[] = want === 'cuchiem' ? ['cuchiem', 'hiem', 'thuong'] : want === 'hiem' ? ['hiem', 'cuchiem', 'thuong'] : ['thuong'];
  for (const rr of order) {
    const c = pool.filter(id => { const d = CARDS[id]; return d.rarity === rr || (rr === 'thuong' && d.rarity === 'dacbiet'); });
    if (c.length) {
      // thẻ trống hiếm gặp hơn
      const w: Record<string, number> = {}; for (const id of c) w[id] = CARDS[id].rarity === 'dacbiet' ? 0.4 : 1;
      return weighted(s, w);
    }
  }
  return pick(s, pool);
}
function rollZoneCard(s: GameState, zone: string, extra = 0, forceRare = false) {
  const z = ZONES[zone]; return newCard(s, rollCardFromPool(s, z.pool, extra + (z.rareBonus ? CFG.nhaKinhRareBonus : 0), forceRare));
}
function rollAnyCard(s: GameState, rarity?: string, boost = 0): CardInst {
  const pool = FOUND_IDS.filter(id => CARDS[id].rarity !== 'dacbiet');
  if (rarity) return newCard(s, pick(s, pool.filter(id => CARDS[id].rarity === rarity)));
  return newCard(s, rollCardFromPool(s, pool, boost));
}
function wear(s: GameState, c: CardInst): boolean {
  const r = s.run!; c.uses++;
  const d = CARDS[c.def];
  if (c.uses >= maxUses(c)) {
    r.backpack = r.backpack.filter(x => x.uid !== c.uid);
    if (r.equip && r.equip.uid === c.uid) r.equip = null;
    if (d.type !== 'vat') msg(r, `${d.name} đã hỏng: phong ấn vỡ, ký ức trở về giấc mơ.`);
    return true;
  }
  return false;
}
function removeCard(r: Run, uid: number) { r.backpack = r.backpack.filter(c => c.uid !== uid); }
function findBp(r: Run, uid: number) { return r.backpack.find(c => c.uid === uid); }
export function hasSpace(r: Run) { return r.backpack.length < CFG.backpackSlots; }
function equipFx(r: Run) { return r.equip ? CARDS[r.equip.def].fx.equip || {} : {}; }

// ---------- tạo điểm dừng ----------
function signContent(s: GameState, zone: string, sign: Sign): string {
  const truth = ZONES[zone].truthful || rand(s) < CFG.signTruth;
  if (sign === 'lap_lanh') return truth ? 'treasure' : 'lure';
  if (sign === 'tieng_tho') return truth ? 'creature' : 'lost';
  return truth ? 'phenomenon' : 'shortcut';
}
function pickCreature(s: GameState, zone: string): string { return weighted(s, ZONES[zone].creatures as Record<string, number>); }
function genStop(s: GameState, l: Loc): StopState {
  const r = s.run!; const z = ZONES[l.zone]; const def = z.stops[l.stop]; const t = tierIdx(r.stability);
  const st: StopState = { generated: true, visited: false, items: [], guardedUid: null, creature: null, event: null, sign: null, content: 'normal', searched: 0, picks: 0, observed: false, searchFree: [], storyRead: false };
  const safe = !!def.safe && !(l.zone === 'quang_truong' && l.stop === 0 && r.actions > 0 && false);
  if (!safe && rand(s) < 0.12) { st.sign = pick(s, ['lap_lanh', 'tieng_tho', 'meo_mo'] as Sign[]); st.content = signContent(s, l.zone, st.sign); }
  const n = randInt(s, def.items[0], def.items[1]);
  for (let i = 0; i < n; i++) st.items.push(rollZoneCard(s, l.zone));
  if (st.content === 'treasure') st.items.push(rollZoneCard(s, l.zone, 0, true));
  if (st.content === 'lure') { st.items.push(newCard(s, pick(s, z.pool.filter(id => CARDS[id].rarity === 'thuong')))); st.creature = { def: pickHostile(s, l.zone), ambush: true, stacks: 0 }; }
  if (st.content === 'creature') st.creature = { def: pickCreature(s, l.zone), ambush: false, stacks: 0 };
  if (st.content === 'lost') st.event = { id: 'nguoi_lac', done: false };
  if (st.content === 'phenomenon') st.event = { id: pick(s, ['gieng', 'mua_ky_uc', 'cot_den']), done: false };
  if (st.content === 'shortcut') st.event = { id: 'vet_nut', done: false };
  if (!safe && !st.creature && (def.creature || z.guarded || rand(s) < CFG.creatureChance + 0.05 * t)) {
    const c = pickCreature(s, l.zone); const temper = ENEMIES[c].temper;
    st.creature = { def: c, ambush: (temper === 'hostile' || temper === 'curious') && rand(s) < 0.5, stacks: 0 };
  }
  if (!safe && !st.event && !def.gateStop && rand(s) < tierOf(r.stability).event) st.event = { id: pick(s, ['tre_lac', 'nguoi_ban', 'den_long', 'gieng', 'mua_ky_uc', 'cot_den']), done: false };
  if (def.questItem && r.quest === 'thu_hoi') st.items.push(newCard(s, def.questItem));
  if (st.creature && ENEMIES[st.creature.def].temper === 'guard' && st.items.length) {
    const q = st.items.find(c => CARDS[c.def].type === 'nhiemvu');
    const best = q || st.items.slice().sort((a, b) => value(b) - value(a))[0];
    st.guardedUid = best.uid; st.creature.ambush = false;
  }
  return st;
}
function pickHostile(s: GameState, zone: string): string {
  const w = { ...ZONES[zone].creatures } as Record<string, number>;
  for (const k of Object.keys(w)) if (!['hostile', 'curious'].includes(ENEMIES[k].temper)) delete w[k];
  return Object.keys(w).length ? weighted(s, w) : 'cho_re';
}
function ensureStop(s: GameState, l: Loc): StopState { const r = s.run!; const k = key(l); if (!r.stops[k]) r.stops[k] = genStop(s, l); return r.stops[k]; }
export function stopHere(r: Run): StopState { return r.stops[key(r.loc)]; }

// ---------- lối đi ----------
function routeOk(r: Run, rt: typeof ROUTES[number]): boolean {
  if (rt.from.zone !== r.loc.zone || rt.from.stop !== r.loc.stop) return false;
  if (!isOpen(r, rt.to.zone)) return false;
  const c = rt.cond;
  if (c.maxStability !== undefined && r.stability > c.maxStability) return false;
  if (c.hasCard && !r.backpack.some(x => x.def === c.hasCard) && r.equip?.def !== c.hasCard) return false;
  if (c.quest && r.quest !== c.quest) return false;
  if (c.notCarrying && r.backpack.some(x => x.def === c.notCarrying)) return false;
  return true;
}
function computePaths(s: GameState) {
  const r = s.run!; const here = r.loc; const z = ZONES[here.zone];
  type Cand = { to: Loc; kind: Path['kind']; label: string; route?: string; quest?: boolean };
  const cands: Cand[] = [];
  const zl = (zz: string) => ZONES[zz].name;
  if (r.collapsed) {
    const dist = gateDistances(r);
    const cur = dist[key(here)];
    for (const n of stopNeighbors(r, here)) if (dist[key(n)] >= 0 && dist[key(n)] < cur) cands.push({ to: n, kind: n.zone === here.zone ? 'deeper' : 'zone', label: n.zone === here.zone ? `Sâu hơn: ${z.stops[n.stop].name}` : `Sang ${zl(n.zone)}` });
  } else {
    if (isOpen(r, here.zone) && here.stop < z.stops.length - 1) cands.push({ to: { zone: here.zone, stop: here.stop + 1 }, kind: 'deeper', label: `Sâu hơn: ${z.stops[here.stop + 1].name}` });
    const neigh = shuffle(s, z.neighbors.filter(n => isOpen(r, n)));
    for (const n of neigh) cands.push({ to: { zone: n, stop: 0 }, kind: 'zone', label: `Sang ${zl(n)}` });
    for (const rt of ROUTES) if (routeOk(r, rt)) cands.unshift({ to: rt.to, kind: 'route', label: `${rt.label} → ${zl(rt.to.zone)}`, route: rt.id, quest: rt.quest });
    if (cands.length < 3 && isOpen(r, here.zone) && here.stop > 0) cands.push({ to: { zone: here.zone, stop: here.stop - 1 }, kind: 'back', label: `Quay lại: ${z.stops[here.stop - 1].name}` });
  }
  if (!cands.length) for (const n of stopNeighbors(r, here)) cands.push({ to: n, kind: 'zone', label: `Sang ${zl(n.zone)}` });
  // chọn 3: ưu tiên tuyến ẩn, lối sâu hơn, lối la bàn
  const dist = gateDistances(r); const cur = dist[key(here)];
  const isCompass = (c: Cand) => dist[key(c.to)] >= 0 && (cur < 0 || dist[key(c.to)] < cur);
  const chosen: Cand[] = [];
  const add = (c?: Cand) => { if (c && !chosen.includes(c) && chosen.length < 3) chosen.push(c); };
  add(cands.find(c => c.kind === 'route'));
  add(cands.find(c => c.kind === 'deeper'));
  add(cands.find(isCompass));
  for (const c of cands) add(c);
  let compassGiven = false;
  r.paths = chosen.map(c => {
    const st = ensureStop(s, c.to);
    const comp = !compassGiven && isCompass(c); if (comp) compassGiven = true;
    const questSign = !!c.quest || (r.quest === 'thu_hoi' && c.to.zone === 'nha_kinh' && st.items.some(i => CARDS[i.def].type === 'nhiemvu'));
    return { to: c.to, label: c.label, kind: c.kind, route: c.route, compass: comp, rareHint: st.items.some(i => ['hiem', 'cuchiem'].includes(CARDS[i.def].rarity)), questSign };
  });
}
export function pathSign(r: Run, p: Path): Sign | null { const st = r.stops[key(p.to)]; return st && !st.visited ? st.sign : null; }

// ---------- di chuyển ----------
function enterStop(s: GameState, to: Loc, opts: { flee?: boolean; teleport?: boolean } = {}) {
  const r = s.run!; const from = r.loc; const sameZone = from.zone === to.zone;
  // bướm đang ở điểm cũ, chưa đánh: nó bám theo
  const old = r.stops[key(from)];
  if (old && old.creature && ENEMIES[old.creature.def].temper === 'curious' && !old.creature.ambush && !r.follower && !opts.flee) {
    r.follower = { stacks: old.creature.stacks, countdown: 2 }; old.creature = null; msg(r, 'Bầy bướm báo tử lặng lẽ bay theo bạn.');
  }
  let cost: number;
  if (sameZone) {
    r.lingerCount++;
    cost = CFG.cost.linger[Math.min(r.lingerCount - 1, CFG.cost.linger.length - 1)] * (ZONES[to.zone].lingerMult || 1);
    const cap = equipFx(r).lingerCap; if (cap) cost = Math.min(cost, cap);
  } else {
    r.lingerCount = 0; cost = CFG.cost.move;
    if (r.equip && CARDS[r.equip.def].slot === 'giay') wear(s, r.equip);
  }
  r.loc = { ...to }; r.moves++;
  if (!r.visitedZones.includes(to.zone)) r.visitedZones.push(to.zone);
  const st = ensureStop(s, to); const firstVisit = !st.visited; st.visited = true;
  const kn = s.profile.knowledge;
  if (kn) {
    if (!kn.zones.includes(to.zone)) kn.zones.push(to.zone);
    if (firstVisit && st.sign) { const m = kn.signs[st.sign] || (kn.signs[st.sign] = {}); m[st.content] = (m[st.content] || 0) + 1; }
    if (st.creature && !st.creature.ambush) know(s, st.creature.def).seen++;
  }
  r.paths = [];
  msg(r, `Bạn tới ${ZONES[to.zone].name} · ${ZONES[to.zone].stops[to.stop].name}.`);
  changeStab(s, -cost);
  computePaths(s);
  // kẻ săn đuổi
  if (r.hunter.active && !r.hunter.defeated) {
    r.hunter.distance--;
    if (r.hunter.distance <= 0) { startCombat(s, 'ke_san', { hunter: true, enemyFirst: false }); return; }
  }
  if (r.follower) {
    r.follower.countdown--; r.follower.stacks++;
    if (r.follower.countdown <= 0) { const stacks = r.follower.stacks; r.follower = null; msg(r, 'Bầy bướm đã đủ mạnh và lao vào bạn.'); startCombat(s, 'buom', { stacks }); return; }
  }
  if (st.creature && !st.creature.ambush && ENEMIES[st.creature.def].temper === 'hostile') { const c = st.creature; startCombat(s, c.def, { stacks: c.stacks }); return; }
  if (firstVisit && st.creature && st.creature.ambush) msg(r, 'Có dấu vết phục kích ở đây.');
}
/** Hành động ở lại điểm dừng: kích hoạt phục kích nếu chưa quan sát. Trả true nếu đã vào trận. */
function stayTrigger(s: GameState): boolean {
  const r = s.run!; const st = stopHere(r);
  if (st.creature && st.creature.ambush) {
    const c = st.creature; msg(r, `${ENEMIES[c.def].name} phục kích! Nó đánh trước.`);
    startCombat(s, c.def, { enemyFirst: true, stacks: c.stacks }); return true;
  }
  return false;
}

// ---------- chiến đấu ----------
function newCombat(kind: 'fight' | 'gate'): Combat {
  return { kind, enemy: null, turn: 1, beats: CFG.beatsPerTurn, vatUsed: false, block: 0, reduce: 0, evade: false, stun: false, noStab: false, dmgTurn: 0, focus: 0, doubleNext: false, ink: 0, activeAn: [], anOpened: false, firstDonUsed: false, tookDamage: false, firstHitAbsorbed: false, rest: {}, freeBasicUsed: false, firstAidUsed: false, foreseeUntil: 0, waveReduce: 0, hunter: false, fromStop: null, lastRested: null };
}
function startCombat(s: GameState, def: string, o: { enemyFirst?: boolean; hunter?: boolean; stacks?: number } = {}) {
  const r = s.run!; const e = ENEMIES[def]; const t = tierIdx(r.stability);
  const c = newCombat('fight');
  const weak: Prop = e.weak === 'random' ? r.hunter.weak : e.weak;
  const muts: string[] = [];
  const nm = t === 2 ? 1 : t === 3 ? 2 : 0;
  const pool = shuffle(s, ['hoi', 'doi_yeu', 'danh_truoc']);
  for (let i = 0; i < nm; i++) muts.push(pool[i]);
  let w = weak;
  if (muts.includes('doi_yeu')) w = pick(s, PROPS.filter(p => p !== weak));
  const st = stopHere(r);
  const holding = def === 'ke_san' ? rollAnyCard(s, 'hiem').def : rollZoneCard(s, r.loc.zone, CFG.dropRareBonus).def;
  c.enemy = { def, name: e.name, hp: e.hp, maxHp: e.hp, weak: w, idx: 0, crack: false, interrupted: false, mutations: muts, turnsAlive: 0, holding, stacks: o.stacks || 0, weaker: t === 0 ? CFG.yenWeaker : 0, weakKnown: def === 'ke_san' ? !!r.hunter.weakKnown : false };
  { const kk = know(s, def); kk.seen++; kk.fought++; }
  c.hunter = !!o.hunter; c.fromStop = { ...r.loc };
  r.combat = c; r.mode = 'combat'; r.fights++; r.pending = null;
  msg(r, `Trận đấu: ${e.name}${muts.length ? ' (biến dị: ' + muts.map(mutName).join(', ') + ')' : ''}.`);
  if (o.enemyFirst || muts.includes('danh_truoc')) { enemyAct(s, true); advanceIntent(c); if (r.hp <= 0) return die(s); }
  void st;
}
export function mutName(m: string) { return m === 'hoi' ? 'hồi 2 máu mỗi lượt' : m === 'doi_yeu' ? 'đổi điểm yếu' : 'đánh trước'; }
export function intentAt(c: Combat, offset = 0) {
  const e = c.enemy!; const pat = ENEMIES[e.def].pattern; return pat[(e.idx + offset) % pat.length];
}
export function enemyHidden(c: Combat) { return !!c.enemy && intentAt(c).k === 'hide'; }
function advanceIntent(c: Combat) { if (c.enemy) c.enemy.idx++; }
export function sealThreshold(e: Enemy) { return Math.floor(e.maxHp / (e.crack ? 2 : 3)); }
export function enemyAttackValue(r: Run, c: Combat, offset = 0): number {
  const e = c.enemy!; const it = intentAt(c, offset);
  let v = 0;
  if (it.k === 'atk') v = it.v!;
  else if (it.k === 'heavy') v = e.interrupted && offset === 0 ? it.broken! : it.v!;
  else return 0;
  v += e.stacks; if (r.collapsed) v += c.turn + offset; v -= e.weaker;
  return Math.max(1, v);
}
function hurtPlayer(s: GameState, raw: number, c: Combat, label: string) {
  const r = s.run!; let d = Math.max(0, raw - c.reduce);
  if (c.evade && d > 0) { msg(r, 'Bạn tránh được hoàn toàn.'); return; }
  if (d > 0 && equipFx(r).firstHitZero && !c.firstHitAbsorbed) { c.firstHitAbsorbed = true; msg(r, 'Áo choàng bóng nuốt trọn đòn đầu tiên.'); return; }
  const blocked = Math.min(c.block, d); c.block -= blocked; d -= blocked;
  r.hp -= d; if (d > 0) c.tookDamage = true;
  msg(r, `${label} gây ${d} sát thương${blocked ? ` (chặn ${blocked})` : ''}.`);
}
function enemyAct(s: GameState, preTurn = false) {
  const r = s.run!; const c = r.combat!; const e = c.enemy!; const it = intentAt(c);
  if (!preTurn && c.stun) { msg(r, `${e.name} mất hành động lượt này.`); if (it.k === 'heavy') e.interrupted = false; return; }
  if (it.k === 'atk' || it.k === 'heavy') { hurtPlayer(s, enemyAttackValue(r, c), c, e.name); if (it.k === 'heavy') e.interrupted = false; }
  else if (it.k === 'windup') {
    if (!preTurn && c.dmgTurn >= CFG.interruptDamage) { e.interrupted = true; msg(r, `Bạn ngắt được đòn lấy đà của ${e.name}.`); }
    else msg(r, `${e.name} đang lấy đà.`);
  } else if (it.k === 'hide') msg(r, `${e.name} ẩn mình.`);
}
function startTurn(c: Combat) {
  c.beats = CFG.beatsPerTurn; c.vatUsed = false; c.block = 0; c.reduce = 0; c.evade = false; c.stun = false; c.noStab = false; c.dmgTurn = 0; c.firstDonUsed = false; c.freeBasicUsed = false;
}
function passives(c: Combat) {
  const p: Required<NonNullable<Fx['passive']>> = { endHeal: 0, firstBonus: 0, blockBonus: 0, weakBonus: 0, freeBasic: false, allWeak: false, endDmg: 0 };
  for (const id of c.activeAn) { const q = CARDS[id].fx.passive || {}; p.endHeal += q.endHeal || 0; p.firstBonus += q.firstBonus || 0; p.blockBonus += q.blockBonus || 0; p.weakBonus += q.weakBonus || 0; p.endDmg += q.endDmg || 0; p.freeBasic ||= !!q.freeBasic; p.allWeak ||= !!q.allWeak; }
  return p;
}
function heal(r: Run, n: number) { const b = r.hp; r.hp = Math.min(r.maxHp, r.hp + n); return r.hp - b; }

/** Thông tin thẻ có thể đánh, dùng cho cả UI và kiểm tra hợp lệ. */
export interface Playable { id: string; name: string; cost: number; ok: boolean; why?: string; def: CardDef; inst?: CardInst }
export function playables(s: GameState): Playable[] {
  const r = s.run!; const c = r.mode === 'combat' ? r.combat! : r.gate?.combat;
  if (!c) return [];
  const out: Playable[] = [];
  for (const b of Object.values(BASIC)) {
    const cost = b.type === 'vat' ? 0 : 1; let ok = true; let why: string | undefined;
    if (b.id === 'socuu') { if (c.firstAidUsed) { ok = false; why = 'Đã dùng trận này'; } else if (c.vatUsed) { ok = false; why = 'Đã dùng 1 lá Vật lượt này'; } }
    else if ((c.rest[b.id] ?? 0) >= c.turn) { ok = false; why = 'Đang nghỉ'; }
    else if (c.beats < cost) { ok = false; why = 'Hết nhịp'; }
    out.push({ id: 'b:' + b.id, name: b.name, cost, ok, why, def: effBasic(r, b) });
  }
  for (const inst of r.backpack) {
    const d = CARDS[inst.def]; let ok = true; let why: string | undefined; let cost = 0;
    if (d.type === 'trang' || d.type === 'nhiemvu') continue;
    if (d.type === 'don' || d.type === 'the') cost = 1; else if (d.type === 'an') cost = 2;
    if (d.type === 'an' && c.anOpened) { ok = false; why = 'Mỗi trận chỉ mở 1 ấn'; }
    if (d.type === 'vat') {
      if (c.vatUsed) { ok = false; why = 'Đã dùng 1 lá Vật lượt này'; }
      else if (d.onlyOutside) { ok = false; why = 'Chỉ dùng ngoài trận'; }
      else if (d.fx.blank) {
        if (c.kind === 'gate' || !c.enemy) { ok = false; why = 'Không có gì để phong ấn'; }
        else if (!ENEMIES[c.enemy.def].seal) { ok = false; why = 'Không phong ấn được'; }
        else if (c.enemy.hp > sealThreshold(c.enemy)) { ok = false; why = `Cần máu địch ≤ ${sealThreshold(c.enemy)}`; }
      }
    }
    if (ok && c.beats < cost) { ok = false; why = 'Không đủ nhịp'; }
    out.push({ id: 'c:' + inst.uid, name: d.name, cost, ok, why, def: d, inst });
  }
  return out;
}
function effBasic(r: Run, b: CardDef): CardDef {
  const ef = equipFx(r);
  if (b.id === 'chem' && ef.chemProp) return { ...b, prop: ef.chemProp, text: b.text + ` (${PROP_NAME[ef.chemProp]})` };
  if (b.id === 'phan' && ef.phanDmg) return { ...b, prop: ef.phanProp || null, fx: { ...b.fx, dmg: ef.phanDmg }, text: `Chặn 3, gây ${ef.phanDmg} sát thương (${PROP_NAME[ef.phanProp || 're']})` };
  if (b.id === 'do' && ef.doHeal) return { ...b, text: b.text + `, hồi ${ef.doHeal} máu` };
  return b;
}
function playCard(s: GameState, id: string) {
  const r = s.run!; const c = r.mode === 'combat' ? r.combat! : r.gate!.combat!;
  const p = playables(s).find(x => x.id === id);
  if (!p) throw new Error('Không có lá này');
  if (!p.ok) throw new Error(p.why || 'Không dùng được');
  const d = p.def; const inst = p.inst; const fx: Fx = { ...d.fx };
  const props: Prop[] = inst ? propsOf(inst) : d.prop ? [d.prop] : [];
  if (inst?.merged) { const mb = (CFG.mergeBonus as any)[inst.merged]; if (mb.reduce) fx.reduce = (fx.reduce || 0) + mb.reduce; if (mb.heal) fx.heal = (fx.heal || 0) + mb.heal; if (mb.dmg) fx.dmg = (fx.dmg || 0) + mb.dmg; if (mb.noStab) fx.noStab = true; }
  c.beats -= p.cost;
  const pas = passives(c);
  msg(r, `Bạn dùng ${d.name}.`);
  if (d.type === 'an') { c.activeAn.push(d.id); c.anOpened = true; }
  if (d.type === 'vat') { c.vatUsed = true; if (d.id === 'socuu') c.firstAidUsed = true; }
  if (fx.flare) { if (inst) removeCard(r, inst.uid); return endRun(s, 'flare'); }
  if (fx.blank) {
    const e = c.enemy!; const sealId = ENEMIES[e.def].seal!;
    removeCard(r, inst!.uid);
    const card = newCard(s, sealId); r.backpack.push(card);
    msg(r, `Phong ấn thành công: ${CARDS[sealId].name}.`);
    changeStab(s, CFG.cost.seal);
    return finishFight(s, 'seal');
  }
  if (fx.block) { const b = fx.block + (d.type === 'the' ? pas.blockBonus : 0); c.block += b; }
  if (fx.reduce) c.reduce += fx.reduce;
  if (fx.focus) c.focus += fx.focus;
  if (fx.doubleNext) c.doubleNext = true;
  if (fx.ink) c.ink += fx.ink;
  if (fx.stun) c.stun = true;
  if (fx.evade) c.evade = true;
  if (fx.noStab) c.noStab = true;
  if (fx.beats) c.beats += fx.beats;
  if (fx.foresee) c.foreseeUntil = c.turn + fx.foresee;
  if (fx.stab) changeStab(s, fx.stab);
  if (fx.unrest) { const resting = Object.keys(c.rest).filter(k => c.rest[k] >= c.turn); const k = c.lastRested && resting.includes(c.lastRested) ? c.lastRested : resting[0]; if (k) { delete c.rest[k]; msg(r, `${BASIC[k].name} hết nghỉ.`); } }
  if (d.id === 'do' && equipFx(r).doHeal) heal(r, equipFx(r).doHeal!);
  if (fx.dmg) dealDamage(s, c, d, fx, props);
  if (fx.selfDmg) { r.hp -= fx.selfDmg; c.tookDamage = true; }
  if (fx.heal) heal(r, fx.heal);
  // thẻ cơ bản nghỉ
  if (d.basic && d.id !== 'socuu') {
    if (pas.freeBasic && !c.freeBasicUsed) { c.freeBasicUsed = true; }
    else { c.rest[d.id] = c.turn + 1; c.lastRested = d.id; }
  }
  if (inst) wear(s, inst);
  if (r.hp <= 0) return die(s);
  if (c.enemy && c.enemy.hp <= 0) return finishFight(s, 'kill');
}
function dealDamage(s: GameState, c: Combat, d: CardDef, fx: Fx, propsIn: Prop[]) {
  const r = s.run!; const pas = passives(c); const props = propsIn.slice();
  let dmg = fx.dmg!;
  const isDon = d.type === 'don';
  if (isDon) {
    dmg += c.focus; c.focus = 0;
    if (!c.firstDonUsed) { dmg += pas.firstBonus; c.firstDonUsed = true; }
    if (c.ink) { dmg += c.ink; c.ink = 0; if (!props.includes('bong')) props.push('bong'); }
  }
  if (fx.bonusUndamaged && !c.tookDamage) dmg += fx.bonusUndamaged;
  let hits = fx.hits || 1;
  if (isDon && c.doubleNext) { hits *= 2; c.doubleNext = false; }
  if (!c.enemy) { // giữ cổng: đánh lui đợt tấn công
    const tot = dmg * hits; const red = Math.floor(tot / 2); c.waveReduce += red; c.dmgTurn += tot; msg(r, `Đánh lui đợt tấn công, giảm ${red}.`); return;
  }
  const e = c.enemy;
  const weakHit = props.includes(e.weak) || (isDon && pas.allWeak);
  if (weakHit) dmg += pas.weakBonus;
  const hidden = enemyHidden(c) && !fx.ignoreHidden;
  if (hidden && fx.bonusHidden) dmg += fx.bonusHidden;
  let total = 0;
  for (let i = 0; i < hits; i++) { const x = hidden ? Math.floor(dmg / 2) : dmg; e.hp -= x; total += x; }
  c.dmgTurn += total;
  msg(r, `Gây ${total} sát thương${hidden ? ' (địch ẩn mình, nửa sát thương)' : ''}${weakHit ? ', trúng điểm yếu' : ''}.`);
  if (weakHit) { e.weakKnown = true; if (e.def === 'ke_san') r.hunter.weakKnown = true; else if (!e.mutations.includes('doi_yeu')) know(s, e.def).weak = true; }
  if (weakHit && !e.crack) { e.crack = true; msg(r, `${e.name} xuất hiện vết rạn: ngưỡng phong ấn lên ${sealThreshold(e)}.`); }
}
function endTurn(s: GameState) {
  const r = s.run!;
  if (r.mode === 'gate') return gateResolve(s, 'defend');
  const c = r.combat!; const e = c.enemy!; const pas = passives(c);
  enemyAct(s);
  if (r.hp <= 0) return die(s);
  if (pas.endHeal) heal(r, pas.endHeal);
  if (pas.endDmg) { e.hp -= pas.endDmg; msg(r, `Ấn gây ${pas.endDmg} sát thương.`); if (e.hp <= 0) return finishFight(s, 'kill'); }
  if (e.mutations.includes('hoi')) e.hp = Math.min(e.maxHp, e.hp + 2);
  if (!c.noStab) changeStab(s, -CFG.cost.combatTurn);
  e.turnsAlive++;
  if (ENEMIES[e.def].temper === 'shy' && e.turnsAlive >= 3) { msg(r, `${e.name} bỏ trốn vào sương.`); return finishFight(s, 'fled'); }
  advanceIntent(c); c.turn++; startTurn(c);
}
function finishFight(s: GameState, how: 'kill' | 'seal' | 'fled') {
  const r = s.run!; const c = r.combat!; const e = c.enemy!;
  const st = stopHere(r);
  { const kk = know(s, e.def); kk.pattern = true; if (how !== 'fled') kk.hp = true; if (how === 'seal') kk.sealed = true; }
  if (how === 'kill') {
    msg(r, `Bạn hạ gục ${e.name}.`);
    if (e.holding) { const card = newCard(s, e.holding); card.free = true; st.items.push(card); msg(r, `Nó để lại ${CARDS[e.holding].name}.`); }
  }
  if (c.hunter) { if (how === 'kill') { r.hunter.defeated = true; r.hunter.active = false; } }
  else if (st.creature && st.creature.def === e.def) {
    st.creature = null;
    if (st.guardedUid) { const g = st.items.find(i => i.uid === st.guardedUid); if (g) g.free = true; st.guardedUid = null; }
  }
  // trang bị mòn sau mỗi trận
  if (r.equip && ['vukhi', 'giap'].includes(CARDS[r.equip.def].slot || '')) wear(s, r.equip);
  r.combat = null; r.mode = 'stop';
  computePaths(s);
}
function die(s: GameState) { const r = s.run!; msg(r, 'Bạn gục xuống. Giấc mơ nuốt lấy mọi thứ bạn mang theo.'); endRun(s, 'dead'); }

// ---------- giữ cổng ----------
function gateWave(r: Run, g: Gate) { const w = CFG.gate.waves; return w[Math.min(g.waveIdx, w.length - 1)] + CFG.gate.tierBonus[tierIdx(r.stability)] + g.nextBonus; }
function gateResolve(s: GameState, how: 'defend' | 'loot' | 'burn') {
  const r = s.run!; const g = r.gate!;
  let wave = g.wave;
  if (how === 'defend') {
    const c = g.combat!;
    if (c.stun || c.evade) { wave = 0; msg(r, 'Đợt tấn công tan biến trước khi chạm tới bạn.'); }
    else { wave = Math.max(0, wave - c.waveReduce); hurtPlayer(s, wave, c, 'Đợt tấn công'); }
    if (r.hp > 0) { const pas = passives(c); if (pas.endHeal) heal(r, pas.endHeal); }
  } else { r.hp -= wave; msg(r, `Đợt tấn công gây ${wave} sát thương.`); }
  if (r.hp <= 0) return die(s);
  changeStab(s, -CFG.cost.combatTurn);
  g.nextBonus = how === 'loot' ? CFG.gate.lootBonus : 0;
  g.turnsLeft -= 1;
  g.waveIdx++; g.defending = false;
  if (g.combat) { g.combat.turn++; startTurn(g.combat); g.combat.waveReduce = 0; }
  if (g.turnsLeft <= 0) { msg(r, 'Cổng warp mở ra.'); return endRun(s, 'escape'); }
  g.wave = gateWave(r, g);
}

// ---------- kết thúc chuyến ----------
function endRun(s: GameState, kind: Result['kind']) {
  const r = s.run!;
  const pool = kind === 'escape' || kind === 'flare' ? [...r.backpack.filter(c => CARDS[c.def].type !== 'nhiemvu'), ...(r.equip ? [r.equip] : [])] : [];
  let questDone = false;
  if (kind === 'escape') {
    if (r.quest === 'thu_hoi') questDone = r.backpack.some(c => c.def === 'ho_so');
    if (r.quest === 'khao_sat') questDone = r.visitedZones.filter(z => z !== 'quang_truong').length >= (QUESTS.khao_sat.target || 3);
  }
  const storyNew = r.storyFound.slice();
  const gate = kind === 'escape' ? ZONES[r.gate!.zone].gate! : null;
  if (gate) storyNew.push(gate === 'dong' ? 'f2' : 'f3');
  s.result = { kind, gate, pool, maxKeep: kind === 'escape' ? 2 : kind === 'flare' ? 1 : 0, questDone, questName: QUESTS[r.quest].title, reward: questDone ? QUESTS[r.quest].reward : 0, storyNew, actions: r.actions, moves: r.moves, fights: r.fights, stability: r.stability, hp: Math.max(0, r.hp) };
  r.mode = 'stop'; r.combat = null;
  s.screen = 'result';
}
function keepCards(s: GameState, uids: number[]) {
  const res = s.result!; const p = s.profile;
  if (uids.length > res.maxKeep) throw new Error(`Chỉ mang về tối đa ${res.maxKeep} lá`);
  const kept = res.pool.filter(c => uids.includes(c.uid));
  if (kept.length !== uids.length) throw new Error('Lá không hợp lệ');
  const newCollect: string[] = []; const intactNew: string[] = [];
  for (const c of kept) {
    const cc = { ...c }; delete cc.free; p.storage.push(cc);
    const ex = p.collection[c.def];
    if (!ex) { p.collection[c.def] = { intact: c.uses === 0 }; newCollect.push(c.def); if (c.uses === 0) intactNew.push(c.def); }
    else if (!ex.intact && c.uses === 0) { ex.intact = true; intactNew.push(c.def); }
  }
  p.materials += res.reward;
  for (const f of res.storyNew) if (!p.story.includes(f)) p.story.push(f);
  p.runs++;
  if (res.kind === 'escape') p.escapes++; else if (res.kind === 'flare') p.flares++; else if (res.kind === 'dead') p.deaths++; else p.quits++;
  s.summary = { kept, newCollect, intactNew, result: res };
  s.run = null; s.screen = 'summary';
}

// ---------- bắt đầu chuyến ----------
function startRun(s: GameState, seed?: number) {
  const p = s.profile;
  const rs = seed ?? Math.floor(rand(s) * 2 ** 31);
  const r: Run = {
    seed: rs, hp: CFG.startHp, maxHp: CFG.startHp, stability: CFG.startStability, loc: { zone: 'quang_truong', stop: 0 },
    backpack: [], equip: null, stops: {}, paths: [], mode: 'stop', combat: null, gate: null, lingerCount: 0, closed: [], closureOrder: [], closuresDone: 0,
    gateOff: null, collapsed: false, hunter: { active: false, distance: 0, defeated: false, weak: 're' }, follower: null, quest: s.homeQuest,
    visitedZones: ['quang_truong'], hideUsed: false, tradeUsed: false, revealClosures: false, routesUsed: [], pending: null, actions: 0, moves: 0, fights: 0, msgs: [], storyFound: [],
  };
  s.rng = rs >>> 0; // từ đây mọi ngẫu nhiên của chuyến đi theo seed của chuyến
  s.run = r;
  r.closureOrder = shuffle(s, ZONE_IDS.filter(z => !ZONES[z].gate));
  r.hunter.weak = pick(s, PROPS);
  r.backpack.push(newCard(s, 'the_trong'));
  if (s.homeBring !== null) {
    const c = p.storage.find(x => x.uid === s.homeBring);
    if (c) { p.storage = p.storage.filter(x => x.uid !== c.uid); if (CARDS[c.def].type === 'trang') r.equip = c; else r.backpack.push(c); }
    s.homeBring = null;
  }
  const st = ensureStop(s, r.loc); st.visited = true;
  msg(r, 'Bạn bước qua cổng warp, vào giấc mơ về một thành phố bị lãng quên.');
  computePaths(s);
  s.screen = 'run'; s.result = null; s.summary = null;
}

// ---------- reducer ----------
export function step(prev: GameState, a: Action): GameState {
  const s = clone(prev);
  apply(s, a);
  s.log.push(a); if (s.log.length > 400) s.log.splice(0, s.log.length - 400);
  return s;
}
function need(cond: unknown, m: string): asserts cond { if (!cond) throw new Error(m); }

function apply(s: GameState, a: Action) {
  const p = s.profile;
  if (s.screen === 'home') {
    switch (a.t) {
      case 'setQuest': need(QUESTS[a.q], 'Nhiệm vụ lạ'); s.homeQuest = a.q; return;
      case 'setBring': need(a.uid === null || p.storage.some(c => c.uid === a.uid), 'Không có lá này trong kho'); s.homeBring = a.uid; return;
      case 'repair': {
        const c = p.storage.find(x => x.uid === a.uid); need(c, 'Không có lá này'); need(c.uses > 0, 'Lá còn nguyên');
        const cost = fullValue(c) - value(c); need(p.materials >= cost, `Cần ${cost} nguyên liệu`); p.materials -= cost; c.uses = 0; return;
      }
      case 'dismantle': {
        const c = p.storage.find(x => x.uid === a.uid); need(c, 'Không có lá này');
        p.materials += value(c); p.storage = p.storage.filter(x => x.uid !== a.uid); if (s.homeBring === a.uid) s.homeBring = null; return;
      }
      case 'startRun': return startRun(s, a.seed);
    }
    throw new Error('Không làm được ở nhà: ' + a.t);
  }
  if (s.screen === 'result') { need(a.t === 'keep', 'Hãy chọn lá mang về'); return keepCards(s, a.uids); }
  if (s.screen === 'summary') { need(a.t === 'ack', 'Bấm tiếp tục'); s.summary = null; s.screen = 'home'; return; }
  const r = s.run!; need(r, 'Không có chuyến đi');
  r.actions++;
  if (a.t === 'giveUp') { msg(r, 'Bạn buông tay.'); return endRun(s, 'quit'); }
  if (r.mode === 'combat') return applyCombat(s, a);
  if (r.mode === 'gate') return applyGate(s, a);
  return applyStop(s, a);
}

function applyCombat(s: GameState, a: Action) {
  const r = s.run!; const c = r.combat!;
  if (r.pending?.kind === 'flee') {
    if (a.t === 'cancel') { r.pending = null; return; }
    need(a.t === 'flee', 'Hãy chọn nơi chạy tới');
    need(r.pending.options.includes(a.zone), 'Không chạy tới đó được');
    if (a.pay === 'hp') { need(r.hp > CFG.flee.hp, 'Không đủ máu để chạy'); r.hp -= CFG.flee.hp; }
    else { const cd = findBp(r, a.pay); need(cd, 'Không có lá này'); removeCard(r, cd.uid); msg(r, `Bạn đánh rơi ${CARDS[cd.def].name}.`); }
    const st = stopHere(r);
    if (c.hunter) r.hunter.distance = CFG.hunter.resetDistance;
    else if (st.creature) st.creature.ambush = false;
    r.pending = null; r.combat = null; r.mode = 'stop';
    msg(r, 'Bạn bỏ chạy.');
    return enterStop(s, { zone: a.zone, stop: 0 }, { flee: true });
  }
  switch (a.t) {
    case 'play': return playCard(s, a.id);
    case 'endTurn': return endTurn(s);
    case 'fleeStart': {
      const opts = fleeOptions(r); need(opts.length, 'Không có khu nào để chạy tới');
      need(r.hp > CFG.flee.hp || r.backpack.length > 0, 'Không đủ máu hoặc thẻ để bỏ chạy');
      r.pending = { kind: 'flee', options: opts }; return;
    }
  }
  throw new Error('Không làm được trong trận: ' + a.t);
}
export function fleeOptions(r: Run): string[] { return ZONES[r.loc.zone].neighbors.filter(n => isOpen(r, n)); }

function applyGate(s: GameState, a: Action) {
  const r = s.run!; const g = r.gate!;
  if (g.defending) {
    if (a.t === 'play') return playCard(s, a.id);
    if (a.t === 'endTurn') return gateResolve(s, 'defend');
    throw new Error('Đang thủ: đánh thẻ rồi kết thúc lượt');
  }
  switch (a.t) {
    case 'gateDefend': g.defending = true; return;
    case 'gateLoot': {
      need(hasSpace(r), 'Balo đầy');
      const card = rollAnyCard(s, undefined, 0.1); r.backpack.push(card); msg(r, `Bạn lục được ${CARDS[card.def].name}.`);
      return gateResolve(s, 'loot');
    }
    case 'gateBurn': {
      need(a.uids.length > 0, 'Chọn ít nhất 1 lá');
      need(g.burnReduced < CFG.gate.burnMax, 'Đã giảm tối đa');
      let sum = 0;
      for (const uid of a.uids) {
        const cd = findBp(r, uid) || (r.equip?.uid === uid ? r.equip : undefined); need(cd, 'Không có lá này');
        need(CARDS[cd.def].type !== 'nhiemvu', 'Không đốt vật phẩm nhiệm vụ');
        sum += value(cd); removeCard(r, uid); if (r.equip?.uid === uid) r.equip = null;
      }
      g.burnTotal += sum;
      const red = Math.min(CFG.gate.burnMax, Math.floor(g.burnTotal / CFG.gate.burnPerTurn)) - g.burnReduced;
      g.burnReduced += red; g.turnsLeft -= red;
      msg(r, `Đốt ${sum} giá trị: cổng nhanh hơn ${red} lượt.`);
      return gateResolve(s, 'burn');
    }
    case 'use': { // pháo hiệu trong lúc giữ cổng
      const cd = findBp(r, a.uid); need(cd && CARDS[cd.def].fx.flare, 'Chỉ pháo hiệu dùng được lúc này');
      removeCard(r, cd.uid); return endRun(s, 'flare');
    }
  }
  throw new Error('Không làm được khi giữ cổng: ' + a.t);
}

function applyStop(s: GameState, a: Action) {
  const r = s.run!; const st = stopHere(r); const z = ZONES[r.loc.zone]; const sd = z.stops[r.loc.stop];
  if (r.pending) {
    const pd = r.pending;
    if (a.t === 'cancel' && pd.kind !== 'teleport') { r.pending = null; return; }
    if (pd.kind === 'teleport') {
      need(a.t === 'teleport' && pd.options.includes(a.zone), 'Chọn khu để dịch chuyển');
      r.pending = null; msg(r, 'Lõi warp kéo bạn đi.'); return enterStop(s, { zone: a.zone, stop: 0 }, { teleport: true });
    }
    if (pd.kind === 'trade') {
      need(a.t === 'tradePick' && a.i >= 0 && a.i < pd.options.length, 'Chọn lá muốn đổi');
      const give = findBp(r, pd.give)!; removeCard(r, give.uid);
      const got = newCard(s, pd.options[a.i]); r.backpack.push(got); r.tradeUsed = true; r.pending = null;
      msg(r, `Bạn đổi ${CARDS[give.def].name} lấy ${CARDS[got.def].name}.`); return;
    }
    if (pd.kind === 'story') { need(a.t === 'cancel' || a.t === 'ack', 'Đọc xong'); r.pending = null; return; }
    throw new Error('Đang chờ lựa chọn');
  }
  switch (a.t) {
    case 'observe': {
      need(!st.observed, 'Đã quan sát'); st.observed = true; changeStab(s, -CFG.cost.observe);
      if (st.creature && st.creature.ambush) {
        st.creature.ambush = false; know(s, st.creature.def).seen++; msg(r, `Quan sát: ${ENEMIES[st.creature.def].name} đang nấp ở đây.`);
        if (ENEMIES[st.creature.def].temper === 'hostile') { const c = st.creature; startCombat(s, c.def, { stacks: c.stacks }); }
      } else msg(r, 'Quan sát: không có mối nguy nào ẩn giấu.');
      return;
    }
    case 'search': {
      need(st.searched < 2, 'Mỗi điểm dừng tìm được tối đa 2 lần');
      if (stayTrigger(s)) return;
      const second = st.searched === 1;
      changeStab(s, -CFG.cost.search[st.searched]); st.searched++;
      const found = [rollZoneCard(s, r.loc.zone), rollZoneCard(s, r.loc.zone)];
      st.items.push(...found); st.searchFree.push(found.map(c => c.uid));
      msg(r, `Tìm thấy ${found.map(c => CARDS[c.def].name).join(' và ')}. Được nhặt miễn phí 1 lá trong đó.`);
      if (second && !st.creature && rand(s) < CFG.searchWakeChance) {
        const c = pickCreature(s, r.loc.zone); msg(r, `Tiếng động đánh thức ${ENEMIES[c].name}!`); startCombat(s, c, {});
      }
      return;
    }
    case 'pick': {
      const card = st.items.find(c => c.uid === a.uid); need(card, 'Không có lá này');
      need(hasSpace(r), 'Balo đầy: bỏ hoặc ghép một lá trước');
      const guarded = st.guardedUid === card.uid && st.creature;
      if (!guarded && stayTrigger(s)) return;
      const grp = st.searchFree.findIndex(g => g.includes(card.uid));
      if (card.free) { delete card.free; }
      else if (grp >= 0) { st.searchFree.splice(grp, 1); }
      else { if (st.picks >= 1) changeStab(s, -CFG.cost.extraPick); st.picks++; }
      st.items = st.items.filter(c => c.uid !== card.uid); st.searchFree = st.searchFree.map(g => g.filter(u => u !== card.uid));
      r.backpack.push(card); msg(r, `Bạn nhặt ${CARDS[card.def].name}.`);
      if (guarded) { st.guardedUid = null; const c = st.creature!; msg(r, `${ENEMIES[c.def].name} thức dậy vì bạn lấy thứ nó canh!`); startCombat(s, c.def, { stacks: c.stacks }); }
      return;
    }
    case 'drop': {
      const card = findBp(r, a.uid); need(card, 'Không có lá này'); removeCard(r, card.uid); card.free = true; st.items.push(card); msg(r, `Bạn bỏ ${CARDS[card.def].name} lại đây.`); return;
    }
    case 'merge': {
      const chk = mergeCheck(r, a.main, a.sub); need(chk.ok, chk.why || 'Không ghép được');
      const involvesGuard = st.creature && st.guardedUid !== null && [a.main, a.sub].includes(st.guardedUid);
      if (!involvesGuard && stayTrigger(s)) return;
      const main = chk.main!, sub = chk.sub!;
      const mainGround = !findBp(r, main.uid);
      st.items = st.items.filter(c => c.uid !== main.uid && c.uid !== sub.uid); removeCard(r, sub.uid);
      if (mainGround) { removeCard(r, main.uid); r.backpack.push(main); }
      main.merged = CARDS[sub.def].prop!; delete main.free;
      changeStab(s, -CFG.cost.merge);
      msg(r, `Ghép ${CARDS[main.def].name} + ${CARDS[sub.def].name}: thêm tính chất ${PROP_NAME[main.merged]}.`);
      if (involvesGuard) { st.guardedUid = null; const c = st.creature!; startCombat(s, c.def, { stacks: c.stacks }); }
      return;
    }
    case 'equip': {
      const card = findBp(r, a.uid); need(card && CARDS[card.def].type === 'trang', 'Không phải trang bị');
      removeCard(r, card.uid); if (r.equip) r.backpack.push(r.equip); r.equip = card; msg(r, `Bạn đeo ${CARDS[card.def].name}.`); computePaths(s); return;
    }
    case 'unequip': { need(r.equip, 'Chưa đeo gì'); need(hasSpace(r), 'Balo đầy'); r.backpack.push(r.equip); r.equip = null; computePaths(s); return; }
    case 'use': {
      const card = findBp(r, a.uid); need(card, 'Không có lá này'); const d = CARDS[card.def]; need(d.type === 'vat' && d.outside, 'Lá này chỉ dùng trong trận');
      if (d.fx.flare) { removeCard(r, card.uid); msg(r, 'Pháo hiệu đỏ rực bầu trời.'); return endRun(s, 'flare'); }
      if (d.fx.teleport) { const opts = ZONE_IDS.filter(zz => isOpen(r, zz) && zz !== r.loc.zone); need(opts.length, 'Không còn khu nào mở'); removeCard(r, card.uid); r.pending = { kind: 'teleport', options: opts }; return; }
      if (d.fx.heal) heal(r, d.fx.heal); if (d.fx.stab) changeStab(s, d.fx.stab);
      removeCard(r, card.uid); msg(r, `Bạn dùng ${d.name}.`); return;
    }
    case 'move': {
      const pth = r.paths[a.i]; need(pth, 'Không có lối này'); need(isOpen(r, pth.to.zone) || pth.to.zone === r.loc.zone && false, 'Khu đã đóng');
      if (pth.route && !r.routesUsed.includes(pth.route)) r.routesUsed.push(pth.route);
      return enterStop(s, pth.to);
    }
    case 'engage': { need(st.creature && !st.creature.ambush, 'Không có sinh vật lộ diện'); const c = st.creature; return startCombat(s, c.def, { stacks: c.stacks }); }
    case 'event': {
      need(st.event && !st.event.done, 'Không có sự kiện'); const ev = EVENTS[st.event.id]; const ch = ev.choices[a.i]; need(ch, 'Lựa chọn lạ');
      const why = eventChoiceBlock(r, ch, a.uid); need(!why, why || '');
      if (ch.ops.length && stayTrigger(s)) return;
      st.event.done = true;
      for (const op of ch.ops) runOp(s, op, a.uid);
      if (!ch.ops.length) msg(r, 'Bạn để nó lại phía sau.');
      return;
    }
    case 'hide': {
      need(z.hide && !r.hideUsed, 'Không ẩn nấp được'); if (stayTrigger(s)) return;
      r.hideUsed = true; heal(r, 2); changeStab(s, 5); msg(r, 'Bạn ẩn nấp trong một căn hộ quen thuộc, nghe tiếng mưa trên mái.'); return;
    }
    case 'tradeOffer': {
      need(sd.trade && !r.tradeUsed, 'Không đổi được ở đây'); const card = findBp(r, a.uid); need(card, 'Không có lá này');
      const d = CARDS[card.def]; need(['thuong', 'hiem', 'cuchiem'].includes(d.rarity), 'Lá này không đổi được');
      if (stayTrigger(s)) return;
      const opts = shuffle(s, FOUND_IDS.filter(id => CARDS[id].rarity === d.rarity && id !== d.id)).slice(0, 2);
      r.pending = { kind: 'trade', give: card.uid, options: opts }; return;
    }
    case 'readStory': {
      need(sd.story && !st.storyRead, 'Không có gì để đọc'); st.storyRead = true;
      if (!r.storyFound.includes(sd.story)) r.storyFound.push(sd.story);
      if (!s.profile.story.includes(sd.story)) s.profile.story.push(sd.story); // phần truyện đã mở giữ cả khi gục
      r.pending = { kind: 'story', id: sd.story }; return;
    }
    case 'signal': {
      need(sd.gateStop && z.gate && r.gateOff !== r.loc.zone, 'Cổng ở đây không hoạt động'); if (stayTrigger(s)) return;
      const g: Gate = { zone: r.loc.zone, gate: z.gate, turnsLeft: CFG.gate.turns, wave: 0, waveIdx: 0, nextBonus: 0, burnTotal: 0, burnReduced: 0, defending: false, combat: newCombat('gate') };
      r.gate = g; r.mode = 'gate'; g.wave = gateWave(r, g); msg(r, 'Bạn phát tín hiệu. Cổng cần 3 lượt để mở.'); return;
    }
  }
  throw new Error('Không làm được lúc này: ' + a.t);
}
export function eventChoiceBlock(r: Run, ch: { req?: { hpMin?: number; space?: boolean }; ops: { op: string; filter?: string }[] }, uid?: number): string | null {
  if (ch.req?.hpMin && r.hp < ch.req.hpMin) return 'Không đủ máu';
  if (ch.req?.space && !hasSpace(r)) return 'Balo đầy';
  for (const op of ch.ops) {
    if (op.op === 'loseCard') {
      const c = uid !== undefined ? findBp(r, uid) : undefined;
      if (!c || !cardFilter(c, op.filter!)) return op.filter === 'hiem' ? 'Cần chọn 1 lá hiếm' : 'Cần chọn 1 lá Vật';
    }
    if (op.op === 'gainCard' && !hasSpace(r) && !ch.ops.some(o => o.op === 'loseCard')) return 'Balo đầy';
    if (op.op === 'teleportGate' && !activeGates(r).some(g => isOpen(r, g))) return 'Không còn cổng';
  }
  return null;
}
export function cardFilter(c: CardInst, f: string) { const d = CARDS[c.def]; if (f === 'hiem') return d.rarity === 'hiem' || d.rarity === 'cuchiem'; if (f === 'vat') return d.type === 'vat'; return true; }
function runOp(s: GameState, op: { op: string; v?: number; filter?: string; rarity?: string; boost?: number }, uid?: number) {
  const r = s.run!;
  switch (op.op) {
    case 'hp': if (op.v! > 0) heal(r, op.v!); else r.hp += op.v!; break;
    case 'stab': changeStab(s, op.v!); break;
    case 'loseCard': { const c = findBp(r, uid!)!; removeCard(r, c.uid); msg(r, `Bạn trao đi ${CARDS[c.def].name}.`); break; }
    case 'gainCard': { if (!hasSpace(r)) break; const c = rollAnyCard(s, op.rarity, op.boost || 0); r.backpack.push(c); msg(r, `Bạn nhận ${CARDS[c.def].name}.`); break; }
    case 'wearLowest': { const c = r.backpack.filter(x => CARDS[x.def].type !== 'nhiemvu' && CARDS[x.def].type !== 'vat' && value(x) > 0).sort((a, b) => value(a) - value(b))[0]; if (c) { msg(r, `${CARDS[c.def].name} mòn đi một lần.`); wear(s, c); } break; }
    case 'revealClosures': r.revealClosures = true; msg(r, 'Mặt nước cho bạn thấy những khu sắp đóng.'); break;
    case 'teleportGate': {
      const gates = activeGates(r).filter(g => isOpen(r, g)).sort((a, b) => zoneDist(r, r.loc.zone, a) - zoneDist(r, r.loc.zone, b));
      msg(r, 'Đứa trẻ dẫn bạn qua một lối tắt.'); enterStop(s, { zone: gates[0], stop: 0 }, { teleport: true }); break;
    }
    case 'teleportCloser': {
      const dist = gateDistances(r); const cur = dist[key(r.loc)];
      const opts = ZONE_IDS.filter(zz => isOpen(r, zz) && zz !== r.loc.zone && dist[key({ zone: zz, stop: 0 })] >= 0 && dist[key({ zone: zz, stop: 0 })] < cur);
      if (!opts.length) { msg(r, 'Vết nứt khép lại trước khi bạn kịp bước vào.'); break; }
      enterStop(s, { zone: pick(s, opts), stop: 0 }, { teleport: true }); break;
    }
  }
  if (r.hp <= 0 && s.screen === 'run') die(s);
}
export function mergeCheck(r: Run, mainUid: number, subUid: number): { ok: boolean; why?: string; main?: CardInst; sub?: CardInst } {
  const st = stopHere(r);
  const find = (u: number) => findBp(r, u) || st.items.find(c => c.uid === u);
  const main = find(mainUid), sub = find(subUid);
  if (!main || !sub || main.uid === sub.uid) return { ok: false, why: 'Chọn hai lá khác nhau' };
  if (!findBp(r, main.uid) && !findBp(r, sub.uid)) return { ok: false, why: 'Ít nhất một lá phải ở trong balo' };
  const md = CARDS[main.def], sdd = CARDS[sub.def];
  if (md.type !== 'don' && md.type !== 'the') return { ok: false, why: 'Lá chính phải là Đòn hoặc Thế' };
  if (main.merged) return { ok: false, why: 'Mỗi lá chỉ được ghép một lần' };
  if (sub.merged) return { ok: false, why: 'Lá phụ đã được ghép' };
  if (!sdd.prop) return { ok: false, why: 'Lá phụ phải có tính chất' };
  if (propsOf(main).includes(sdd.prop)) return { ok: false, why: 'Lá chính đã có tính chất này' };
  if (!findBp(r, main.uid) && !hasSpace(r) && !findBp(r, sub.uid)) return { ok: false, why: 'Balo đầy' };
  return { ok: true, main, sub };
}
export function mergePreview(main: CardInst, sub: CardInst): string {
  const d = CARDS[main.def]; const p = CARDS[sub.def].prop!; const b = (CFG.mergeBonus as any)[p];
  const add = b.reduce ? `giảm ${b.reduce} sát thương của đòn địch sắp đánh` : b.heal ? `hồi ${b.heal} máu` : b.dmg ? `gây thêm ${b.dmg} sát thương` : 'lượt dùng không làm giảm độ ổn định';
  return `${d.text}; ${add}. Thêm tính chất ${PROP_NAME[p]}.`;
}
export { gateWave };

/** Độ ổn định bị trừ nếu đi tới điểm dừng này (để hiện trên nút lối đi). */
export function moveCost(r: Run, to: Loc): number {
  if (to.zone !== r.loc.zone) return CFG.cost.move;
  const n = r.lingerCount + 1;
  let cost = CFG.cost.linger[Math.min(n - 1, CFG.cost.linger.length - 1)] * (ZONES[to.zone].lingerMult || 1);
  const cap = equipFx(r).lingerCap; if (cap) cost = Math.min(cost, cap);
  return cost;
}
/** Cảnh báo trước 10 điểm cho các mốc đóng khu, tắt cổng và sụp đổ. */
export function warnings(r: Run): string[] {
  const w: string[] = [];
  if (r.collapsed) { w.push('Giấc mơ đã sụp đổ: chỉ còn đường tới cổng cuối.'); return w; }
  const i = r.closuresDone;
  if (i < CFG.closures.length && r.stability <= CFG.closures[i] + CFG.warnAhead) {
    const mark = CFG.closures[i];
    const z = nextClosures(r, 1)[0];
    if (z) w.push(`Ở mốc ${mark}, ${ZONES[z].name} sẽ đóng.`);
    if (mark === CFG.gateOffAt) { const g = pendingGateOff(r); if (g) w.push(`Ở mốc ${mark}, ${ZONES[g].gate === 'dong' ? 'Cổng Đông' : 'Cổng Tây'} sẽ ngừng hoạt động.`); }
  }
  if (r.stability <= CFG.warnAhead) w.push('Ở mốc 0, giấc mơ sụp đổ và chỉ còn đường tới cổng cuối.');
  return w;
}
