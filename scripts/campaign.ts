// Nhiều chuyến liên tiếp trên cùng hồ sơ: kiểm tra nhà, kho, sửa, tháo, mang theo.
import { newGame, step, value, fullValue } from '../src/core/engine';
import { smartAction } from '../src/core/bot';
import type { GameState } from '../src/core/types';
const G = Number(process.argv[2] || 200), RUNS = Number(process.argv[3] || 6);
let errors = 0, stuck = 0, repairs = 0, dismantles = 0, brings = 0, collected = 0; const fails: string[] = [];
for (let g = 0; g < G; g++) {
  let s: GameState = newGame(g * 31 + 5); const br = { rng: g + 1, greed: g % 3 };
  try {
    for (let k = 0; k < RUNS; k++) {
      const p = s.profile;
      for (const c of p.storage.slice()) { const cost = fullValue(c) - value(c); if (c.uses > 0 && s.profile.materials >= cost) { s = step(s, { t: 'repair', uid: c.uid }); repairs++; } }
      if (s.profile.storage.length > 4) { const w = s.profile.storage.slice().sort((a, b) => value(a) - value(b))[0]; s = step(s, { t: 'dismantle', uid: w.uid }); dismantles++; }
      if (s.profile.storage.length) { const b = s.profile.storage.slice().sort((a, b) => value(b) - value(a))[0]; s = step(s, { t: 'setBring', uid: b.uid }); brings++; }
      s = step(s, { t: 'setQuest', q: k % 2 ? 'thu_hoi' : 'khao_sat' });
      s = step(s, { t: 'startRun' });
      let n = 0;
      while (s.screen !== 'home') { s.log = []; s = step(s, smartAction(s, br)); if (++n > 3000) { stuck++; throw new Error('kẹt'); } }
    }
    collected += Object.keys(s.profile.collection).length;
  } catch (e) { errors++; if (fails.length < 5) fails.push(`game ${g}: ${(e as Error).message}`); }
}
console.log(JSON.stringify({ games: G, runsEach: RUNS, errors, stuck, repairs, dismantles, brings, avgCollection: +(collected / (G - errors)).toFixed(1) }));
if (fails.length) console.log(fails.join('\n'));
