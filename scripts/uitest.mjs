// Chạy giao diện trong jsdom: bot chọn hành động, test tìm đúng nút trên màn hình rồi bấm.
import { JSDOM } from 'jsdom';
import fs from 'fs';
const js = fs.readFileSync(new URL('../docs/v1/app.js', import.meta.url), 'utf8');
const runs = Number(process.argv[2] || 20);
const botMod = await import(new URL('../.sim/bot.mjs', import.meta.url));
let missing = {}, clicks = 0, errors = 0, screens = new Set();
for (let k = 0; k < runs; k++) {
  const dom = new JSDOM(`<!doctype html><div id="app"></div>`, { runScripts: 'outside-only', url: 'https://x.test/', pretendToBeVisual: true });
  const w = dom.window; w.confirm = () => true; w.URL.createObjectURL = () => '';
  w.eval(js);
  const br = { rng: 99 + k, greed: k % 3 };
  for (let n = 0; n < 1500; n++) {
    const S = w.__game.state;
    if (S.screen === 'home' && S.profile.runs >= 2) break;
    const doc = w.document;
    // bỏ qua màn tiêu đề và mẹo
    const cont = doc.querySelector('[data-u="continue"]'); if (cont) { cont.click(); continue; }
    const tip = doc.querySelector('[data-u="tip"]'); if (tip) { tip.click(); continue; }
    screens.add(S.screen + ':' + (S.run?.mode || '') + ':' + (S.run?.pending?.kind || ''));
    const a = botMod.smartAction(S, br);
    const want = JSON.stringify(a);
    let btn = [...doc.querySelectorAll('[data-a]')].find(b => b.getAttribute('data-a') === want && !b.disabled);
    if (!btn && a.t === 'keep') { for (const u of a.uids) doc.querySelector(`[data-u="keep"][data-v='${u}']`)?.click(); btn = doc.querySelector('[data-a*="\\"keep\\""]'); }
    if (!btn && a.t === 'merge') { doc.querySelector('[data-u="merge"]')?.click(); doc.querySelector(`[data-u="mMain"][data-v='${a.main}']`)?.click(); doc.querySelector(`[data-u="mSub"][data-v='${a.sub}']`)?.click(); btn = [...doc.querySelectorAll('[data-a]')].find(b => b.getAttribute('data-a') === want); }
    if (!btn && a.t === 'gateBurn') { doc.querySelector('[data-u="burnMode"]')?.click(); for (const u of a.uids) doc.querySelector(`[data-u="burn"][data-v='${u}']`)?.click(); btn = [...doc.querySelectorAll('[data-a]')].find(b => b.getAttribute('data-a') === want); }
    if (!btn && a.t === 'event' && a.uid !== undefined) { doc.querySelector(`[data-u="eventSel"][data-v='${a.i}']`)?.click(); btn = [...doc.querySelectorAll('[data-a]')].find(b => b.getAttribute('data-a') === want); }
    if (!btn) { const key = a.t; missing[key] = (missing[key] || 0) + 1; if (process.env.V) console.log('missing', want, S.run?.stops?.[S.run.loc.zone+':'+S.run.loc.stop]?.event); w.__game.act(a); continue; }
    btn.click(); clicks++;
    const t = doc.querySelector('.toast'); if (t) { errors++; if (errors < 6) console.log('toast:', t.textContent, want); }
  }
}
console.log(JSON.stringify({ runs, clicks, missing, errors, screens: [...screens].sort() }, null, 1));
