// Bot chơi thử: một bot "thận trọng có tham" và một bot ngẫu nhiên để dò lỗi.
import { step, stopHere, playables, value, gateDistance, sealThreshold, intentAt, enemyAttackValue, hasSpace, mergeCheck, tierIdx } from './engine';
import { candidates, tryStep } from './legal';
import { CARDS, EVENTS, ENEMIES, ZONES } from './data';
import { rand, pick } from './rng';
import type { Action, GameState } from './types';

export interface BotRng { rng: number; greed?: number }

export function smartAction(s: GameState, br: BotRng): Action {
  const a = smartPick(s, br);
  if (a && tryStep(s, a)) return a;
  const legal = candidates(s).filter(x => x.t !== 'giveUp' && tryStep(s, x));
  return pick(br, legal);
}

function smartPick(s: GameState, br: BotRng): Action | null {
  if (s.screen === 'home') return { t: 'startRun' };
  if (s.screen === 'summary') return { t: 'ack' };
  if (s.screen === 'result') {
    const best = s.result!.pool.slice().sort((a, b) => value(b) - value(a)).slice(0, s.result!.maxKeep).map(c => c.uid);
    return { t: 'keep', uids: best };
  }
  const r = s.run!;
  if (r.mode === 'combat') return combatPick(s, br);
  if (r.mode === 'gate') {
    const g = r.gate!;
    if (g.defending) return combatPick(s, br);
    const burnable = r.backpack.filter(c => CARDS[c.def].type !== 'nhiemvu' && value(c) >= 3).sort((a, b) => value(a) - value(b));
    if (g.burnReduced < 2 && burnable.length && r.hp > g.wave + 2 && rand(br) < 0.6) {
      let sum = 0; const uids: number[] = [];
      for (const c of burnable) { if (sum >= 5 * (2 - g.burnReduced)) break; uids.push(c.uid); sum += value(c); }
      return { t: 'gateBurn', uids };
    }
    if (hasSpace(r) && r.hp > g.wave + 8 && rand(br) < 0.3) return { t: 'gateLoot' };
    return { t: 'gateDefend' };
  }
  if (r.pending) {
    const p = r.pending;
    if (p.kind === 'teleport') return { t: 'teleport', zone: pick(br, p.options) };
    if (p.kind === 'trade') return { t: 'tradePick', i: 0 };
    return { t: 'ack' };
  }
  const st = stopHere(r); const z = ZONES[r.loc.zone]; const sd = z.stops[r.loc.stop];
  const dist = gateDistance(r);
  const loot = r.backpack.reduce((a, c) => a + value(c), 0);
  const g = br.greed ?? 0;
  const leaving = r.hp <= 9 - g * 3 || r.stability <= 32 - g * 14 || loot >= 30 + g * 25 || r.moves >= 12 + g * 8 || r.collapsed;
  // hồi máu ngoài trận
  if (r.hp <= 12) { const h = r.backpack.find(c => CARDS[c.def].outside && CARDS[c.def].fx.heal); if (h) return { t: 'use', uid: h.uid }; }
  if (r.hp <= 5 && dist > 3) { const f = r.backpack.find(c => CARDS[c.def].fx.flare); if (f) return { t: 'use', uid: f.uid }; }
  if (st.creature && st.creature.ambush && !st.observed) return { t: 'observe' };
  if (sd.gateStop && leaving) return { t: 'signal' };
  if (sd.story && !st.storyRead) return { t: 'readStory' };
  const eq = r.backpack.find(c => CARDS[c.def].type === 'trang'); if (eq && !r.equip) return { t: 'equip', uid: eq.uid };
  if (z.hide && !r.hideUsed && r.hp < 18) return { t: 'hide' };
  if (st.event && !st.event.done) {
    const ev = EVENTS[st.event.id];
    const i = ev.choices.length > 1 && rand(br) < 0.6 ? 0 : ev.choices.length - 1;
    const needCard = ev.choices[i].ops.find(o => o.op === 'loseCard');
    let uid: number | undefined;
    if (needCard) { const c = r.backpack.find(c => (needCard.filter === 'vat' ? CARDS[c.def].type === 'vat' && !CARDS[c.def].fx.blank : ['hiem', 'cuchiem'].includes(CARDS[c.def].rarity) && CARDS[c.def].type !== 'nhiemvu')); uid = c?.uid; }
    return { t: 'event', i: uid === undefined && needCard ? ev.choices.length - 1 : i, uid };
  }
  if (st.creature && !st.creature.ambush && !leaving) {
    const temper = ENEMIES[st.creature.def].temper;
    if (r.hp >= 13 && (temper !== 'guard' || r.hp >= 16) && rand(br) < 0.5) return { t: 'engage' };
  }
  // nhặt
  const ground = st.items.filter(c => !(st.guardedUid === c.uid && st.creature && r.hp < 14));
  if (hasSpace(r) && ground.length) {
    const best = ground.slice().sort((a, b) => value(b) - value(a) + (CARDS[b.def].type === 'nhiemvu' ? 100 : 0) - (CARDS[a.def].type === 'nhiemvu' ? 100 : 0))[0];
    const free = best.free || st.searchFree.some(g => g.includes(best.uid)) || st.picks === 0;
    if (free || (r.stability > 45 && value(best) >= 7) || CARDS[best.def].type === 'nhiemvu') return { t: 'pick', uid: best.uid };
  }
  // ghép
  if (r.stability > 50 && rand(br) < 0.3) {
    const all = [...r.backpack, ...st.items];
    for (const m of r.backpack) for (const sub of all) if (m.uid !== sub.uid && mergeCheck(r, m.uid, sub.uid).ok && value(sub) <= 4) return { t: 'merge', main: m.uid, sub: sub.uid };
  }
  if (!leaving && st.searched < 1 && r.stability > 55 && hasSpace(r) && rand(br) < 0.5) return { t: 'search' };
  if (!hasSpace(r)) { const worst = r.backpack.filter(c => CARDS[c.def].type !== 'nhiemvu' && !CARDS[c.def].fx.blank).sort((a, b) => value(a) - value(b))[0]; if (worst && ground.some(g => value(g) > value(worst) + 2)) return { t: 'drop', uid: worst.uid }; }
  // đi tiếp
  if (!r.paths.length) return null;
  if (leaving) { const i = r.paths.findIndex(p => p.compass); if (i >= 0) return { t: 'move', i }; }
  if (r.quest === 'thu_hoi' && !r.backpack.some(c => c.def === 'ho_so')) { const i = r.paths.findIndex(p => p.questSign); if (i >= 0 && r.hp > 12) return { t: 'move', i }; }
  const unvisited = r.paths.map((p, i) => ({ p, i })).filter(x => !r.stops[`${x.p.to.zone}:${x.p.to.stop}`]?.visited);
  if (unvisited.length) return { t: 'move', i: pick(br, unvisited).i };
  return { t: 'move', i: Math.floor(rand(br) * r.paths.length) };
}

function combatPick(s: GameState, br: BotRng): Action {
  const r = s.run!; const c = r.mode === 'combat' ? r.combat! : r.gate!.combat!;
  const ps = playables(s).filter(p => p.ok);
  const e = c.enemy;
  if (e) {
    const seal = ps.find(p => p.def.fx.blank);
    if (seal) return { t: 'play', id: seal.id };
    if (r.hp <= 4 && r.mode === 'combat' && !r.pending) {
      const f = ps.find(p => p.def.fx.flare); if (f) return { t: 'play', id: f.id };
      if (r.hp > 4 || r.backpack.length) return { t: 'fleeStart' };
    }
  }
  if (r.pending?.kind === 'flee') { const z = r.pending.options[0]; const card = r.backpack.slice().sort((a, b) => value(a) - value(b))[0]; return r.hp > 4 ? { t: 'flee', zone: z, pay: 'hp' } : card ? { t: 'flee', zone: z, pay: card.uid } : { t: 'cancel' }; }
  const incoming = e ? enemyAttackValue(r, c) : r.gate!.wave;
  const heal = ps.find(p => p.def.type === 'vat' && p.def.fx.heal && r.hp <= r.maxHp - 3);
  if (heal && r.hp < 12) return { t: 'play', id: heal.id };
  if (c.beats <= 0) return { t: 'endTurn' };
  const windup = e && intentAt(c).k === 'windup';
  const needBlock = incoming - c.block - c.reduce > 0 && !c.evade && !c.stun;
  const attacks = ps.filter(p => (p.def.fx.dmg || 0) > 0 && p.cost <= c.beats && p.def.type !== 'an');
  const blocks = ps.filter(p => ((p.def.fx.block || 0) > 0 || p.def.fx.reduce || p.def.fx.evade || p.def.fx.stun) && p.cost <= c.beats);
  const focus = ps.find(p => p.def.fx.focus);
  const an = ps.find(p => p.def.type === 'an' && c.beats >= 2 && c.turn === 1 && !needBlock);
  if (an && rand(br) < 0.7) return { t: 'play', id: an.id };
  const prefBasic = (arr: typeof ps) => arr.sort((a, b) => (a.inst ? 1 : 0) - (b.inst ? 1 : 0) || (b.def.fx.dmg || b.def.fx.block || 0) - (a.def.fx.dmg || a.def.fx.block || 0));
  if (e && e.hp <= sealThreshold(e) + 6 && r.backpack.some(x => CARDS[x.def].fx.blank) && ENEMIES[e.def].seal) {
    if (e.hp > sealThreshold(e) && attacks.length) return { t: 'play', id: prefBasic(attacks)[0].id };
  }
  if (windup && attacks.length) { if (focus && c.beats >= 2 && c.focus === 0) return { t: 'play', id: focus.id }; return { t: 'play', id: prefBasic(attacks)[0].id }; }
  if (needBlock && blocks.length && (rand(br) < 0.8)) return { t: 'play', id: prefBasic(blocks)[0].id };
  if (focus && c.beats >= 2 && c.focus === 0 && attacks.length) return { t: 'play', id: focus.id };
  if (attacks.length) return { t: 'play', id: prefBasic(attacks)[0].id };
  if (blocks.length) return { t: 'play', id: prefBasic(blocks)[0].id };
  return { t: 'endTurn' };
}

export function randomAction(s: GameState, br: BotRng): Action | null {
  const legal = candidates(s).filter(x => tryStep(s, x));
  if (!legal.length) return null;
  const weights = legal.map(a => a.t === 'move' ? 6 : a.t === 'endTurn' ? 3 : a.t === 'play' ? 3 : a.t === 'giveUp' ? 0.01 : a.t === 'drop' || a.t === 'equip' || a.t === 'unequip' ? 0.3 : 1);
  let x = rand(br) * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < legal.length; i++) { x -= weights[i]; if (x < 0) return legal[i]; }
  return legal[legal.length - 1];
}
export { tierIdx };
