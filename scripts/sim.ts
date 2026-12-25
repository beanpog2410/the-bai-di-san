import { newGame, step, gateDistance } from '../src/core/engine';
import { smartAction, randomAction } from '../src/core/bot';
import type { GameState } from '../src/core/types';

function runOne(seed: number, mode: 'smart' | 'random') {
  let s: GameState = newGame(seed);
  s = step(s, { t: 'setQuest', q: seed % 2 ? 'thu_hoi' : 'khao_sat' });
  s = step(s, { t: 'startRun', seed });
  const br = { rng: (seed * 7919) >>> 0, greed: GREED };
  let n = 0;
  while (s.screen === 'run' || s.screen === 'result') {
    s.log = [];
    const a = mode === 'smart' ? smartAction(s, br) : randomAction(s, br);
    if (!a) return { stuck: true, seed, why: 'không còn hành động hợp lệ', state: s };
    s = step(s, a);
    const r = s.run;
    if (s.screen === 'run' && r && r.mode === 'stop' && !r.pending) {
      if (!r.paths.length) return { stuck: true, seed, why: 'không có lối đi', state: s };
      if (gateDistance(r) < 0) return { stuck: true, seed, why: 'mất đường tới cổng', state: s };
    }
    if (r && r.hp > r.maxHp) return { stuck: true, seed, why: 'máu vượt tối đa', state: s };
    if (r && r.backpack.length > 6) return { stuck: true, seed, why: 'balo quá 6 ô', state: s };
    if (++n > 3000) return { stuck: true, seed, why: 'quá 3000 hành động', state: s };
  }
  return { stuck: false, seed, res: s.summary!.result, quest: s.summary!.result.questDone };
}
const GREED = Number(process.argv[4] || 0);
const N = Number(process.argv[2] || 2000); const mode = (process.argv[3] || 'smart') as 'smart' | 'random';
const stats: Record<string, number> = { escape: 0, flare: 0, dead: 0, quit: 0 };
let stuck = 0, errors = 0, actions = 0, moves = 0, fights = 0, quest = 0, kept = 0; const t0 = Date.now();
const fail: string[] = [];
for (let i = 1; i <= N; i++) {
  try {
    const o = runOne(i * 1013 + 7, mode);
    if (o.stuck) { stuck++; if (fail.length < 5) fail.push(`seed ${o.seed}: ${o.why} (mode ${o.state!.run?.mode}, ${o.state!.run?.loc.zone}:${o.state!.run?.loc.stop})`); continue; }
    stats[o.res!.kind]++; actions += o.res!.actions; moves += o.res!.moves; fights += o.res!.fights; if (o.quest) quest++;
  } catch (e) { errors++; if (fail.length < 5) fail.push(`seed ${i * 1013 + 7}: lỗi ${(e as Error).stack?.split('\n').slice(0, 3).join(' | ')}`); }
}
const done = N - stuck - errors;
console.log(JSON.stringify({ mode, greed: GREED, runs: N, stuck, errors, escapeRate: +(stats.escape / done * 100).toFixed(1), flareRate: +(stats.flare / done * 100).toFixed(1), deathRate: +(stats.dead / done * 100).toFixed(1), quitRate: +(stats.quit / done * 100).toFixed(1), questRate: +(quest / done * 100).toFixed(1), avgActions: +(actions / done).toFixed(1), avgMoves: +(moves / done).toFixed(1), avgFights: +(fights / done).toFixed(2), seconds: (Date.now() - t0) / 1000 }, null, 1));
if (fail.length) console.log(fail.join('\n'));
