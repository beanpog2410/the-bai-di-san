import { step, stopHere, playables, fleeOptions } from './engine';
import { CARDS, EVENTS } from './data';
import type { Action, GameState } from './types';

/** Liệt kê các hành động có thể thử (chưa chắc hợp lệ). */
export function candidates(s: GameState): Action[] {
  const out: Action[] = [];
  if (s.screen === 'home') return [{ t: 'startRun' }];
  if (s.screen === 'summary') return [{ t: 'ack' }];
  if (s.screen === 'result') { const p = s.result!.pool; out.push({ t: 'keep', uids: [] }); for (const c of p) out.push({ t: 'keep', uids: [c.uid] }); return out; }
  const r = s.run!;
  if (r.mode === 'combat') {
    if (r.pending?.kind === 'flee') { for (const z of r.pending.options) { out.push({ t: 'flee', zone: z, pay: 'hp' }); for (const c of r.backpack) out.push({ t: 'flee', zone: z, pay: c.uid }); } out.push({ t: 'cancel' }); return out; }
    for (const p of playables(s)) if (p.ok) out.push({ t: 'play', id: p.id });
    out.push({ t: 'endTurn' });
    if (fleeOptions(r).length) out.push({ t: 'fleeStart' });
    return out;
  }
  if (r.mode === 'gate') {
    if (r.gate!.defending) { for (const p of playables(s)) if (p.ok) out.push({ t: 'play', id: p.id }); out.push({ t: 'endTurn' }); return out; }
    out.push({ t: 'gateDefend' }, { t: 'gateLoot' });
    for (const c of r.backpack) { out.push({ t: 'gateBurn', uids: [c.uid] }); if (CARDS[c.def].fx.flare) out.push({ t: 'use', uid: c.uid }); }
    if (r.backpack.length > 1) out.push({ t: 'gateBurn', uids: r.backpack.filter(c => CARDS[c.def].type !== 'nhiemvu').map(c => c.uid) });
    return out;
  }
  if (r.pending) {
    const p = r.pending;
    if (p.kind === 'teleport') for (const z of p.options) out.push({ t: 'teleport', zone: z });
    if (p.kind === 'trade') { p.options.forEach((_, i) => out.push({ t: 'tradePick', i })); out.push({ t: 'cancel' }); }
    if (p.kind === 'story') out.push({ t: 'ack' });
    return out;
  }
  const st = stopHere(r);
  out.push({ t: 'observe' }, { t: 'search' }, { t: 'engage' }, { t: 'hide' }, { t: 'readStory' }, { t: 'signal' }, { t: 'unequip' });
  r.paths.forEach((_, i) => out.push({ t: 'move', i }));
  for (const c of st.items) out.push({ t: 'pick', uid: c.uid });
  for (const c of r.backpack) out.push({ t: 'drop', uid: c.uid }, { t: 'equip', uid: c.uid }, { t: 'use', uid: c.uid }, { t: 'tradeOffer', uid: c.uid });
  const all = [...r.backpack, ...st.items];
  for (const a of all) for (const b of all) if (a.uid !== b.uid) out.push({ t: 'merge', main: a.uid, sub: b.uid });
  if (st.event && !st.event.done) EVENTS[st.event.id].choices.forEach((_, i) => { out.push({ t: 'event', i }); for (const c of r.backpack) out.push({ t: 'event', i, uid: c.uid }); });
  return out;
}
export function tryStep(s: GameState, a: Action): GameState | null { try { return step(s, a); } catch { return null; } }
export function legalActions(s: GameState): Action[] { return candidates(s).filter(a => tryStep(s, a) !== null); }
