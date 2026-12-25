// Giao diện: chỉ đọc trạng thái và gửi hành động cho lõi luật. Ít chữ, nhiều hình; chi tiết nằm trong ô xem kỹ (chạm giữ hoặc ⓘ).
import './style.css';
import { step, newGame, migrate, tierIdx, value, maxUses, propsOf, stopHere, playables, intentAt, enemyHidden, sealThreshold, enemyAttackValue, mutName, gateDistance, hasSpace, mergeCheck, mergePreview, moveCost, warnings, nextClosures, pathSign, isOpen, activeGates, eventChoiceBlock, cardFilter, fullValue, fleeOptions, key } from '../core/engine';
import { CARDS, BASIC, ZONES, ZONE_IDS, ENEMIES, EVENTS, QUESTS, STORY, CFG, PROP_NAME, TYPE_NAME, RARITY_NAME, SLOT_NAME, COLLECTIBLE_IDS, type CardDef, type Fx } from '../core/data';
import type { Action, CardInst, GameState, Run, Path } from '../core/types';
import { icon } from './icons';
import { sceneSVG, creatureSVG, travellerSVG } from './art';
import { sfx } from './sfx';

const XEM = new URLSearchParams(location.search).get('xem');
const SAVE = XEM ? 'the-bai-di-san/xem' : 'the-bai-di-san/save-v1';
const TIPS = 'the-bai-di-san/tips-v2';
const CALM = 'the-bai-di-san/calm';

let S: GameState = load();
// ?xem=cong | ?xem=sup: dựng nhanh một tình huống để xem (bản lưu riêng, không đè chuyến thật)
if (XEM && (!S.run || new URLSearchParams(location.search).has('moi'))) {
  S = step(newGame(7), { t: 'startRun', seed: 2024 });
  const r = S.run!;
  if (XEM === 'cong') { r.loc = { zone: 'dai_quan_sat', stop: 2 }; r.stops['dai_quan_sat:2'] = r.stops['dai_quan_sat:2'] || r.stops['quang_truong:0']; r.backpack.push({ uid: 900, def: 'nanh_thu', uses: 1 }, { uid: 901, def: 'cua_sat', uses: 0 }, { uid: 902, def: 'keo', uses: 0 }); S = step(S, { t: 'signal' }); }
  if (XEM === 'sup') { r.stability = 12; r.closuresDone = 3; r.closed = ['cho_cu', 'nha_kinh', 'thu_vien']; r.gateOff = 'ga_tau'; r.hunter = { active: true, distance: 2, defeated: false, weak: 'bong' }; r.backpack.push({ uid: 900, def: 'nanh_thu', uses: 2 }, { uid: 901, def: 'tim_rung', uses: 0 }, { uid: 902, def: 'vong_re', uses: 1 }); }
  save();
}
const ui = {
  title: S.screen === 'run' && !XEM, tab: 'prep' as 'prep' | 'kho' | 'bst' | 'sotay' | 'truyen', map: false, log: false, journal: false,
  merge: null as null | { main?: number; sub?: number }, burn: [] as number[], burnMode: false, keep: [] as number[],
  eventSel: null as null | number, toast: '' as string, confirmQuit: false,
  detail: null as null | { def: string; uses: number; merged?: string; basic?: boolean },
  fx: [] as string[], floats: [] as { at: 'enemy' | 'player' | 'gate'; t: string; cls: string }[], newUid: 0,
};
const seenTips: string[] = JSON.parse(localStorage.getItem(TIPS) || '[]');
if (localStorage.getItem(CALM) === '1') document.body.classList.add('calm');

function load(): GameState {
  try { const raw = localStorage.getItem(SAVE); if (raw) { const s = JSON.parse(raw); if (s && s.v === 1) return migrate(s); } } catch { /* bỏ qua bản lưu hỏng */ }
  return newGame((Math.random() * 2 ** 31) >>> 0);
}
function save() { localStorage.setItem(SAVE, JSON.stringify(S)); }
function act(a: Action) {
  const prev = S;
  try { S = step(S, a); save(); ui.toast = ''; feedback(prev, S, a); }
  catch (e) { ui.toast = (e as Error).message; }
  render();
}
const esc = (t: string) => t.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const A = (a: Action) => `data-a='${JSON.stringify(a).replace(/'/g, '&#39;')}'`;
const U = (k: string, v: unknown = '') => `data-u="${k}" data-v='${JSON.stringify(v).replace(/'/g, '&#39;')}'`;
const RAR_SYM: Record<string, string> = { thuong: '●', hiem: '◆◆', cuchiem: '★★★', dacbiet: '' };
const PROP_CLS: Record<string, string> = { re: 'p-re', sang: 'p-sang', bong: 'p-bong', suong: 'p-suong' };
const propIcon = (p: string, size = 16) => `<span class="prop ${PROP_CLS[p]}" title="${PROP_NAME[p as keyof typeof PROP_NAME]}">${icon(p, size)}</span>`;
/** Mức trừ ổn định hiển thị bằng giọt: 1 nhẹ, 2 vừa, 3 nặng. */
function drain(n: number) { if (n <= 0) return ''; const k = n <= 2 ? 1 : n <= 5 ? 2 : 3; return `<span class="drain" title="Làm giấc mơ mất ổn định">${'<i></i>'.repeat(k)}</span>`; }
function pips(n: number, max: number, cls = '') { return `<span class="pips ${cls}">${Array.from({ length: max }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`; }

// ---------- phản hồi: âm thanh, chuyển động, số bay ----------
function feedback(prev: GameState, next: GameState, a: Action) {
  ui.fx = []; ui.floats = [];
  const pr = prev.run, nr = next.run;
  if (a.t === 'play') sfx.flip();
  if (pr && nr) {
    const pe = (pr.combat || pr.gate?.combat)?.enemy, ne = (nr.combat || nr.gate?.combat)?.enemy;
    if (pe && ne && ne.def === pe.def && ne.hp < pe.hp) { ui.fx.push('ehit'); ui.floats.push({ at: 'enemy', t: `−${pe.hp - ne.hp}`, cls: 'dmg' }); sfx.hit(); }
    if (pe && ne && !pe.crack && ne.crack) { ui.fx.push('crack'); sfx.crack(); }
    if (nr.hp < pr.hp) { ui.fx.push('hurt'); ui.floats.push({ at: nr.mode === 'gate' ? 'gate' : 'player', t: `−${pr.hp - nr.hp}`, cls: 'hurt' }); sfx.hurt(); }
    else if (a.t === 'endTurn' && (pr.combat || pr.gate)) sfx.block();
    if (nr.hp > pr.hp) ui.floats.push({ at: 'player', t: `+${nr.hp - pr.hp}`, cls: 'heal' });
    if (key(nr.loc) !== key(pr.loc)) { ui.fx.push('arrive'); sfx.step(); }
    if (a.t === 'pick' || a.t === 'gateLoot' || a.t === 'tradePick') { ui.newUid = nr.backpack[nr.backpack.length - 1]?.uid || 0; sfx.pick(); }
    if (a.t === 'merge') { ui.fx.push('merge'); sfx.merge(); }
    if (a.t === 'gateBurn') { ui.fx.push('burn'); sfx.burn(); }
    if (nr.closed.length > pr.closed.length) sfx.close();
    const newMsgs = nr.msgs.slice(Math.max(0, nr.msgs.length - (nr.msgs.length - pr.msgs.length)));
    if (newMsgs.some(m => m.includes('đã hỏng'))) sfx.broken();
    if (newMsgs.some(m => m.includes('Phong ấn thành công'))) sfx.seal();
    if (newMsgs.some(m => m.includes('phục kích') || m.includes('Kẻ săn đuổi') || m.includes('lao vào'))) sfx.danger();
    if (nr.mode === 'combat' && pr.mode !== 'combat') ui.fx.push('fightstart');
  }
  if (next.screen === 'result' && next.result?.kind === 'escape') sfx.gate();
  if (next.screen === 'result' && next.result?.kind === 'flare') sfx.burn();
  ambient();
}
function ambient() {
  const r = S.run; if (!r || S.screen !== 'run') { sfx.ambient(0); return; }
  sfx.ambient(Math.min(1, (100 - r.stability) / 110 + r.closed.length * 0.08));
}

// ---------- thẻ ----------
function fxChips(d: CardDef, inst: CardInst | null): string {
  const f: Fx = d.fx; const c: string[] = [];
  const chip = (ic: string, n: string | number = '', tip = '') => `<span class="chip" title="${esc(tip)}">${icon(ic, 14)}${n !== '' ? `<b>${n}</b>` : ''}</span>`;
  if (f.dmg) c.push(chip(f.hits ? 'twice' : 'dmg', f.hits ? `${f.dmg}×${f.hits}` : f.dmg, 'Sát thương'));
  if (f.bonusHidden) c.push(chip('hide', `+${f.bonusHidden}`, 'Thêm khi địch ẩn mình'));
  if (f.ignoreHidden) c.push(chip('eye', '', 'Bỏ qua ẩn mình'));
  if (f.bonusUndamaged) c.push(chip('heart', `+${f.bonusUndamaged}`, 'Thêm nếu chưa mất máu trận này'));
  if (f.block) c.push(chip('block', f.block, 'Chặn'));
  if (f.reduce) c.push(chip('reduce', f.reduce, 'Giảm đòn địch sắp đánh'));
  if (f.heal) c.push(chip('heal', f.heal, 'Hồi máu'));
  if (f.stab) c.push(chip('stab', '', 'Giấc mơ ổn định hơn'));
  if (f.focus) c.push(chip('focus', `+${f.focus}`, 'Đòn kế tiếp mạnh hơn'));
  if (f.stun) c.push(chip('stun', '', 'Địch mất lượt'));
  if (f.noStab) c.push(chip('nostab', '', 'Lượt này không giảm ổn định'));
  if (f.unrest) c.push(chip('refresh', '', 'Một thẻ cơ bản hết nghỉ'));
  if (f.foresee) c.push(chip('eye', '', 'Thấy trước hai lượt của địch'));
  if (f.doubleNext) c.push(chip('twice', '', 'Đòn kế tiếp đánh hai lần'));
  if (f.beats) c.push(chip('orb', `+${f.beats}`, 'Thêm nhịp'));
  if (f.evade) c.push(chip('evade', '', 'Tránh hoàn toàn đòn sắp tới'));
  if (f.ink) c.push(chip('drop', '', 'Đòn kế tiếp mang Bóng, mạnh hơn'));
  if (f.teleport) c.push(chip('portal', '', 'Dịch chuyển tới khu còn mở'));
  if (f.flare) c.push(chip('flare', '', 'Rời thành phố ngay'));
  if (f.blank) c.push(chip('seal', '', 'Phong ấn sinh vật đã yếu'));
  if (f.selfDmg) c.push(`<span class="chip warn" title="Tự mất máu">${icon('heart', 14)}<b>−${f.selfDmg}</b></span>`);
  const p = f.passive;
  if (p) {
    if (p.endHeal) c.push(chip('heal', p.endHeal, 'Hồi máu mỗi lượt'));
    if (p.firstBonus) c.push(chip('first', `+${p.firstBonus}`, 'Đòn đầu mỗi lượt mạnh hơn'));
    if (p.blockBonus) c.push(chip('block', `+${p.blockBonus}`, 'Mỗi lá Thế chặn thêm'));
    if (p.weakBonus) c.push(chip('crack', `+${p.weakBonus}`, 'Trúng điểm yếu mạnh hơn'));
    if (p.freeBasic) c.push(chip('refresh', '', 'Một thẻ cơ bản không cần nghỉ'));
    if (p.allWeak) c.push(chip('crack', '', 'Mọi Đòn đều trúng điểm yếu'));
    if (p.endDmg) c.push(chip('dmg', p.endDmg, 'Gây sát thương mỗi lượt'));
    c.push(`<span class="chip" title="Tác dụng đến hết trận">${icon('perturn', 14)}</span>`);
  }
  const e = f.equip;
  if (e) {
    if (e.chemProp) c.push(`<span class="chip" title="Chém mang tính chất này">${icon('dmg', 14)}${propIcon(e.chemProp, 13)}</span>`);
    if (e.phanDmg) c.push(`<span class="chip" title="Phản đòn mạnh hơn, mang tính chất Rễ">${icon('the', 14)}<b>${e.phanDmg}</b>${propIcon('re', 13)}</span>`);
    if (e.doHeal) c.push(chip('heal', e.doHeal, 'Đỡ còn hồi máu'));
    if (e.firstHitZero) c.push(chip('evade', '', 'Đòn đầu tiên trúng bạn mỗi trận vô hại'));
    if (e.lingerCap) c.push(chip('stab', '', 'Nán lại một khu ít mất ổn định hơn'));
    if (e.seeRare) c.push(chip('rare', '', 'Thấy lối dẫn tới thẻ hiếm'));
  }
  if (inst?.merged) { const b = (CFG.mergeBonus as any)[inst.merged]; c.push(`<span class="chip merged" title="Từ ghép">${b.reduce ? icon('reduce', 14) + `<b>${b.reduce}</b>` : b.heal ? icon('heal', 14) + `<b>${b.heal}</b>` : b.dmg ? icon('dmg', 14) + `<b>+${b.dmg}</b>` : icon('nostab', 14)}</span>`); }
  return c.join('');
}
function cardHTML(d: CardDef, inst: CardInst | null, opts: { acts?: string; off?: boolean; sel?: boolean; why?: string; note?: string; glow?: boolean; burnGlow?: number } = {}): string {
  const basic = !!d.basic;
  const wear = inst && !basic && d.type !== 'vat' && d.type !== 'nhiemvu' ? Math.min(3, inst.uses) : 0;
  const props = inst ? propsOf(inst) : d.prop ? [d.prop] : [];
  const cls = ['card', `r-${d.rarity}`, `t-${d.type}`, basic ? 'basic' : '', d.sealed ? 'sealedc' : '', wear ? `w${wear}` : '', opts.off ? 'off' : '', opts.sel ? 'pick' : '', opts.glow ? 'ready' : '', inst && inst.uid === ui.newUid ? 'newcard' : ''].join(' ');
  const typeTip = d.type === 'trang' && d.slot ? `${TYPE_NAME[d.type]} · ${SLOT_NAME[d.slot]}` : TYPE_NAME[d.type];
  const cost = d.type === 'an' ? 2 : d.type === 'don' || d.type === 'the' ? 1 : 0;
  const det = { def: d.id, uses: inst?.uses || 0, merged: inst?.merged, basic };
  return `<div class="${cls}" data-detail='${JSON.stringify(det)}' ${opts.burnGlow ? `style="--burn:${opts.burnGlow}"` : ''}>
    <div class="top"><span class="ty" title="${typeTip}">${icon(d.type, 16)}${cost ? `<span class="cost" title="${cost} nhịp">${'<i></i>'.repeat(cost)}</span>` : ''}</span><span class="rar" title="${RARITY_NAME[d.rarity]}">${basic ? '' : RAR_SYM[d.rarity]}</span><button class="info" ${U('detail', det)} title="Xem kỹ" aria-label="Xem kỹ">ⓘ</button></div>
    <div class="nm">${esc(d.name.replace(' (phong ấn)', ''))}</div>
    <div class="chips">${fxChips(d, inst)}</div>
    <div class="tags">${props.map(p => propIcon(p)).join('')}${d.sealed ? `<span class="tag" title="Thẻ phong ấn">${icon('seal', 13)}</span>` : ''}</div>
    ${opts.note ? `<div class="note">${opts.note}</div>` : ''}
    ${opts.why ? `<div class="note why">${esc(opts.why)}</div>` : ''}
    ${opts.acts ? `<div class="acts">${opts.acts}</div>` : ''}
  </div>`;
}
const instHTML = (c: CardInst, o: Parameters<typeof cardHTML>[2] = {}) => cardHTML(CARDS[c.def], c, o);
function memLine(def: string): string {
  const m = CARDS[def]?.mem || ''; const c = S.profile.collection[def];
  if (c?.intact) return m;
  const words = m.split(' '); return words.slice(0, 3).join(' ') + ' …';
}
function detailModal(): string {
  const d0 = ui.detail!; const d = d0.basic ? BASIC[d0.def] : CARDS[d0.def];
  const inst: CardInst | null = d0.basic ? null : { uid: -1, def: d0.def, uses: d0.uses, merged: d0.merged as any };
  let h = `<div class="detail"><div class="cards">${cardHTML(d, inst)}</div><div class="grow"><h2>${esc(d.name)}</h2><p>${esc(d.text)}${inst?.merged ? ` · ${esc(mergeBonusText(inst.merged))}` : ''}</p>`;
  if (!d.basic && inst && d.type !== 'nhiemvu') h += `<p class="muted">${RARITY_NAME[d.rarity]} · giá trị ${value(inst)} · ${d.type === 'vat' ? 'dùng 1 lần' : `đã dùng ${inst.uses}/${maxUses(inst)}`}</p>`;
  if (d.mem) h += `<p class="mem">“${esc(memLine(d.id))}”</p>${S.profile.collection[d.id]?.intact ? '' : '<p class="muted small">Mang bản nguyên vẹn về nhà để đọc trọn ký ức.</p>'}`;
  return modal(h + `</div></div>`, 'detail');
}
function mergeBonusText(p: string) { const b = (CFG.mergeBonus as any)[p]; return b.reduce ? `giảm ${b.reduce} đòn địch` : b.heal ? `hồi ${b.heal} máu` : b.dmg ? `gây thêm ${b.dmg}` : 'không giảm ổn định'; }

// ---------- mẹo: mỗi lúc một luật ----------
function tipFor(): [string, string] | null {
  if (S.screen !== 'run' || !S.run) return null;
  const r = S.run; const list: [string, string][] = [];
  if (r.mode === 'stop') {
    const st = stopHere(r);
    list.push(['nhat', 'Mỗi điểm dừng nhặt miễn phí 1 lá. Giọt đỏ là giấc mơ mất ổn định.']);
    list.push(['loi', 'Chọn 1 trong 3 lối. Kim la bàn chỉ về phía cổng.']);
    if (st.creature?.ambush) list.push(['phuckich', 'Có dấu vết phục kích. Quan sát trước để được đánh trước.']);
    if (!hasSpace(r)) list.push(['day', 'Balo đầy. Bỏ hoặc ghép một lá trước.']);
    if (tierIdx(r.stability) >= 1) list.push(['onDinh', 'Cảnh càng lệch, càng đỏ: giấc mơ sắp sụp, thẻ quý hơn nhưng nguy hiểm hơn.']);
    if (r.paths.some(p => pathSign(r, p))) list.push(['dauhieu', 'Có dấu hiệu lạ trên một lối. Nghĩa của nó bạn sẽ tự học dần.']);
    if (ZONES[r.loc.zone].stops[r.loc.stop].gateStop) list.push(['cong', 'Đây là cổng. Gọi cổng rồi giữ vị trí để rút về.']);
  }
  if (r.mode === 'combat') {
    list.push(['nhip', 'Mỗi lượt 2 nhịp. Thẻ cơ bản vừa đánh phải nghỉ một lượt.']);
    list.push(['yeu', 'Chưa biết điểm yếu? Thử các tính chất khác nhau. Đánh trúng sẽ tạo vết rạn.']);
    if (r.combat?.enemy && intentAt(r.combat).k === 'windup') list.push(['ngat', 'Địch đang lấy đà. Đánh đầy thanh ngắt để chặn đòn mạnh.']);
  }
  if (r.mode === 'gate') list.push(['giu', 'Giữ cổng: Thủ, Lục thêm, hoặc Đốt thẻ để cổng mở nhanh hơn.']);
  return list.find(t => !seenTips.includes(t[0])) || null;
}

// ---------- HUD: chỉ những gì cần trong một cái liếc ----------
function hud(r: Run): string {
  const t = tierIdx(r.stability);
  const dist = gateDistance(r);
  const q = QUESTS[r.quest];
  const qProg = r.quest === 'khao_sat' ? pips(r.visitedZones.filter(z => z !== 'quang_truong').length, q.target || 3, 'q') : `<span class="${r.backpack.some(c => c.def === 'ho_so') ? 'got' : 'dim'}">${icon('nhiemvu', 16)}</span>`;
  return `<div class="hud">
    <div class="hp ${r.hp <= 6 ? 'low' : ''}" title="Máu">${icon('heart', 18)} ${Math.max(0, r.hp)}</div>
    <div class="stab t${t}" title="Độ ổn định của giấc mơ: ${CFG.tiers[t].name}">${icon('stab', 18)}<div class="bar"><i style="width:${r.stability}%"></i>${[60, 45, 30].map(m => `<span class="mark" style="left:${m}%"></span>`).join('')}</div></div>
    <div class="hudinfo">
      <span class="gateinfo" title="Khoảng cách tới cổng còn mở">${icon('gate', 18)}${dist < 0 ? '?' : dist === 0 ? '<b>ở đây</b>' : dist <= 6 ? pips(dist, dist, 'g') : `<b>${dist}</b>`}</span>
      ${r.hunter.active && !r.hunter.defeated ? `<span class="hunter" title="Kẻ săn đuổi đang tới gần">${icon('hunter', 18)}${pips(Math.max(0, r.hunter.distance), CFG.hunter.startDistance, 'h')}</span>` : ''}
      ${r.follower ? `<span class="hunter" title="Bầy bướm bám theo">${icon('hunter', 16)}</span>` : ''}
      <span title="Nhiệm vụ: ${esc(q.title)}">${icon('quest', 16)}${qProg}</span>
    </div>
    <div class="hudbtns">
      <button class="ib" ${U('map')} title="Bản đồ">${icon('map')}</button>
      <button class="ib" ${U('journal')} title="Sổ tay">${icon('book')}</button>
      <button class="ib" ${U('mute')} title="Âm thanh">${icon(sfx.isMuted() ? 'mute' : 'sound')}</button>
      <button class="ib" ${U('saveExit')} title="Lưu và thoát">${icon('save')}</button>
      <button class="ib danger" ${U('quit')} title="Bỏ cuộc">${icon('quit')}</button>
    </div>
  </div>`;
}

// ---------- điểm dừng ----------
function sceneBox(r: Run, extra = ''): string {
  const t = tierIdx(r.stability); const st = stopHere(r); const z = ZONES[r.loc.zone]; const sd = z.stops[r.loc.stop];
  const gateActive = sd.gateStop ? r.gateOff !== r.loc.zone && isOpen(r, r.loc.zone) : undefined;
  let creature = '';
  if (r.mode === 'stop' && st.creature) creature = st.creature.ambush ? `<div class="trace" title="Dấu vết phục kích">${icon('crack', 40)}</div>` : `<div class="scenecreature">${creatureSVG(st.creature.def)}</div>`;
  return `<div class="scene t${t} ${ui.fx.includes('arrive') ? 'arrive' : ''}" title="${esc(sd.desc)}">${sceneSVG(r.loc.zone, r.loc.stop, t, { gateActive })}<div class="scenetrav">${travellerSVG()}</div>${creature}
    <div class="scenename"><b>${esc(sd.name)}</b> · ${esc(z.name)}</div>${extra}</div>`;
}
function stopView(r: Run): string {
  const st = stopHere(r); const z = ZONES[r.loc.zone]; const sd = z.stops[r.loc.stop];
  const free = st.picks === 0; const full = !hasSpace(r);
  const ws = warnings(r);
  const fores = z.foresee || r.revealClosures ? nextClosures(r, 2) : [];
  let left = sceneBox(r);
  left += ws.map(w => `<div class="warn">${icon('crack', 16)} ${esc(w)}</div>`).join('');
  if (fores.length) left += `<div class="info">${icon('eye', 16)} Sắp đóng: ${fores.map(f => ZONES[f].name).join(', ')}</div>`;
  if (st.creature) {
    const e = ENEMIES[st.creature.def];
    if (st.creature.ambush) left += `<div class="thing ambush">${icon('crack', 18)} <b>Dấu vết phục kích</b></div>`;
    else left += `<div class="thing creature"><b>${e.name}</b> <span class="muted small">${esc(e.temperText)}</span>${e.temper === 'guard' && st.guardedUid ? ` <span class="muted small">· đang canh một lá</span>` : ''}<button class="danger small" ${A({ t: 'engage' })}>${icon('fight', 16)} Đánh</button></div>`;
  }
  if (st.event && !st.event.done) {
    const ev = EVENTS[st.event.id];
    left += `<div class="thing event"><b>${ev.title}</b> <span class="small">${esc(ev.text)}</span><div class="row" style="margin-top:6px">`;
    ev.choices.forEach((ch, i) => {
      const needCard = ch.ops.find(o => o.op === 'loseCard');
      if (needCard) { const any = r.backpack.some(c => cardFilter(c, needCard.filter!)); left += `<button class="small ${ui.eventSel === i ? 'sel' : ''}" ${any ? U('eventSel', i) : 'disabled'}>${esc(ch.label)}</button>`; }
      else { const why = eventChoiceBlock(r, ch); left += `<button class="small" ${why ? `disabled title="${esc(why)}"` : A({ t: 'event', i })}>${esc(ch.label)}</button>`; }
    });
    left += `</div>${ui.eventSel !== null ? `<div class="small muted">Chọn lá trong balo.</div>` : ''}</div>`;
  }
  left += `<div class="cards ground">`;
  for (const c of st.items) {
    const guarded = st.guardedUid === c.uid && !!st.creature;
    const sfree = st.searchFree.some(g => g.includes(c.uid));
    const isFree = c.free || sfree || free;
    let acts = `<button class="small ${guarded ? 'danger' : 'primary'}" ${full ? 'disabled title="Balo đầy"' : A({ t: 'pick', uid: c.uid })} title="Nhặt">${icon('hand', 15)}${guarded ? icon('fight', 14) : isFree ? '' : drain(CFG.cost.extraPick)}</button>`;
    if (ui.merge) acts += mergeButtons(c);
    left += instHTML(c, { acts, sel: ui.merge?.main === c.uid || ui.merge?.sub === c.uid, note: guarded ? `${icon('hunter', 13)} bị canh` : sfree ? `${icon('search', 13)}` : '' });
  }
  left += `</div>`;
  const sCost = CFG.cost.search[st.searched] ?? 0;
  left += `<div class="actions">
    <button ${st.observed ? 'disabled' : A({ t: 'observe' })} title="Quan sát">${icon('observe')} Quan sát ${drain(CFG.cost.observe)}</button>
    <button ${st.searched >= 2 ? 'disabled' : A({ t: 'search' })} title="${st.searched === 1 ? 'Lần hai có thể đánh thức sinh vật' : 'Lộ thêm 2 lá'}">${icon('search')} Tìm ${drain(sCost)}${st.searched === 1 ? `<span class="risk">${icon('hunter', 14)}</span>` : ''}</button>
    <button ${U('merge')} class="${ui.merge ? 'sel' : ''}" title="Ghép thẻ">${icon('merge')} ${ui.merge ? 'Huỷ' : 'Ghép'} ${ui.merge ? '' : drain(CFG.cost.merge)}</button>
    ${z.hide ? `<button ${r.hideUsed ? 'disabled' : A({ t: 'hide' })} title="Ẩn nấp: hồi máu, giấc mơ dịu lại">${icon('hidehouse')} Ẩn nấp</button>` : ''}
    ${sd.story ? `<button ${st.storyRead ? 'disabled' : A({ t: 'readStory' })}>${icon('read')} Đọc</button>` : ''}
    ${sd.gateStop ? (r.gateOff === r.loc.zone ? `<button disabled>${icon('gate')} Cổng tắt</button>` : `<button class="primary" ${A({ t: 'signal' })}>${icon('signal')} Gọi cổng</button>`) : ''}
  </div>`;
  if (ui.merge) left += mergeBox(r);
  const right = backpackHTML(r, 'stop');
  return `<div class="main"><div class="panel">${left}</div><div class="panel">${right}</div></div><div class="paths">${r.paths.map((p, i) => pathHTML(r, p, i)).join('')}</div>`;
}
const SIGN_NAME: Record<string, string> = { lap_lanh: 'Ánh lấp lánh', tieng_tho: 'Tiếng thở', meo_mo: 'Không khí méo mó' };
const OUTCOME_NAME: Record<string, string> = { treasure: 'thẻ quý', lure: 'mồi nhử', creature: 'sinh vật', lost: 'người lạc', phenomenon: 'hiện tượng', shortcut: 'lối tắt' };
function signKnowledge(sign: string): string {
  const k = S.profile.knowledge.signs[sign]; if (!k) return 'Chưa rõ nghĩa';
  return Object.entries(k).map(([o, n]) => `${OUTCOME_NAME[o]} ×${n}`).join(', ');
}
function pathHTML(r: Run, p: Path, i: number): string {
  const sign = pathSign(r, p);
  const st = r.stops[key(p.to)];
  const seeRare = r.equip && CARDS[r.equip.def].fx.equip?.seeRare;
  const closed = !isOpen(r, p.to.zone) && p.to.zone !== r.loc.zone;
  const kindIc = p.kind === 'deeper' ? 'deeper' : p.kind === 'back' ? 'back' : p.kind === 'route' ? 'route' : 'zone';
  const dest = p.to.zone === r.loc.zone ? ZONES[p.to.zone].stops[p.to.stop].name : ZONES[p.to.zone].name;
  return `<button class="path ${p.compass ? 'compass' : ''} ${st?.visited ? 'visited' : ''}" ${closed ? 'disabled' : A({ t: 'move', i })} title="${esc(p.label)}">
    <span class="pk">${icon(kindIc, 22)}</span>
    <span class="dest">${esc(dest)}</span>
    <span class="meta">${drain(moveCost(r, p.to))}${p.compass ? `<span class="cmp" title="La bàn warp: lối về phía cổng">${icon('compass', 18)}</span>` : ''}${sign ? `<span class="sign" title="${SIGN_NAME[sign]}: ${esc(signKnowledge(sign))}">${icon(sign, 18)}</span>` : ''}${p.questSign ? `<span class="qs" title="Nhiệm vụ">${icon('nhiemvu', 16)}</span>` : ''}${seeRare && p.rareHint ? `<span title="Có thẻ hiếm">${icon('rare', 16)}</span>` : ''}</span>
  </button>`;
}
function mergeButtons(c: CardInst): string {
  const m = ui.merge!; const d = CARDS[c.def];
  if (!m.main && ['don', 'the'].includes(d.type) && !c.merged) return `<button class="small" ${U('mMain', c.uid)} title="Lá chính">${icon('merge', 14)}①</button>`;
  if (m.main && m.main !== c.uid && !m.sub && d.prop) return `<button class="small" ${U('mSub', c.uid)} title="Lá phụ">${icon('merge', 14)}②</button>`;
  return '';
}
function mergeBox(r: Run): string {
  const m = ui.merge!; const st = stopHere(r);
  const f = (u?: number) => u === undefined ? undefined : r.backpack.find(c => c.uid === u) || st.items.find(c => c.uid === u);
  const main = f(m.main), sub = f(m.sub);
  let h = `<div class="info mergebox">${icon('merge', 16)} ① ${main ? `<b>${CARDS[main.def].name}</b>` : '<span class="muted">lá chính: Đòn hoặc Thế</span>'} + ② ${sub ? `<b>${CARDS[sub.def].name}</b>` : '<span class="muted">lá phụ cho tính chất</span>'}`;
  if (main && sub) {
    const chk = mergeCheck(r, main.uid, sub.uid);
    if (chk.ok) { const res: CardInst = { ...main, merged: CARDS[sub.def].prop! }; h += `<div class="row" style="margin-top:6px">${instHTML(res)}<div><div class="small">${esc(mergePreview(main, sub))}</div><div class="row" style="margin-top:6px"><button class="primary small" ${A({ t: 'merge', main: main.uid, sub: sub.uid })}>${icon('merge', 15)} Ghép ${drain(CFG.cost.merge)}</button><button class="small" ${U('mReset')}>Chọn lại</button></div></div></div>`; }
    else h += `<div class="warn">${esc(chk.why || '')}</div><button class="small" ${U('mReset')}>Chọn lại</button>`;
  }
  return h + '</div>';
}
function backpackHTML(r: Run, ctx: 'stop' | 'gate'): string {
  const st = r.mode === 'stop' ? stopHere(r) : null; const sd = ZONES[r.loc.zone].stops[r.loc.stop];
  let h = `<div class="bphead">${icon('vat', 16)} ${pips(r.backpack.length, CFG.backpackSlots, 'bp')}</div><div class="cards bp">`;
  for (const c of r.backpack) {
    const d = CARDS[c.def]; let acts = '';
    if (ctx === 'stop' && st) {
      if (ui.eventSel !== null && st.event) { const ch = EVENTS[st.event.id].choices[ui.eventSel]; const op = ch.ops.find(o => o.op === 'loseCard'); if (op && cardFilter(c, op.filter!)) acts += `<button class="small primary" ${A({ t: 'event', i: ui.eventSel, uid: c.uid })}>Trao</button>`; }
      if (d.type === 'vat' && d.outside) acts += `<button class="small primary" ${A({ t: 'use', uid: c.uid })} title="Dùng">${icon('spark', 15)}</button>`;
      if (d.type === 'trang') acts += `<button class="small" ${A({ t: 'equip', uid: c.uid })} title="Đeo">${icon('trang', 15)}</button>`;
      if (sd.trade && !r.tradeUsed && ['thuong', 'hiem', 'cuchiem'].includes(d.rarity)) acts += `<button class="small" ${A({ t: 'tradeOffer', uid: c.uid })} title="Đổi ở sạp">${icon('trade', 15)}</button>`;
      if (ui.merge) acts += mergeButtons(c);
      acts += `<button class="small" ${A({ t: 'drop', uid: c.uid })} title="Bỏ lại">${icon('down', 15)}</button>`;
    }
    const burnable = ctx === 'gate' && ui.burnMode && d.type !== 'nhiemvu';
    if (burnable) acts += `<button class="small ${ui.burn.includes(c.uid) ? 'sel' : ''}" ${U('burn', c.uid)} title="Đốt">${icon('burn', 15)}</button>`;
    if (ctx === 'gate' && d.fx.flare && !r.gate?.defending) acts += `<button class="small danger" ${A({ t: 'use', uid: c.uid })} title="Bắn pháo hiệu">${icon('flare', 15)}</button>`;
    h += instHTML(c, { acts, sel: ui.burn.includes(c.uid) || ui.merge?.main === c.uid || ui.merge?.sub === c.uid, burnGlow: burnable ? Math.min(1, value(c) / 12) : 0 });
  }
  for (let i = r.backpack.length; i < CFG.backpackSlots; i++) h += `<div class="card ghost"></div>`;
  h += `</div><div class="bphead">${icon('trang', 16)}</div><div class="cards bp">`;
  if (r.equip) {
    let acts = ctx === 'stop' ? `<button class="small" ${A({ t: 'unequip' })} title="Tháo ra balo">${icon('down', 15)}</button>` : '';
    if (ctx === 'gate' && ui.burnMode) acts += `<button class="small ${ui.burn.includes(r.equip.uid) ? 'sel' : ''}" ${U('burn', r.equip.uid)} title="Đốt">${icon('burn', 15)}</button>`;
    h += instHTML(r.equip, { acts, burnGlow: ctx === 'gate' && ui.burnMode ? Math.min(1, value(r.equip) / 12) : 0 });
  } else h += `<div class="card ghost"></div>`;
  return h + `</div>`;
}

// ---------- chiến đấu ----------
function intentHTML(r: Run, c: NonNullable<Run['combat']>, off = 0, big = true): string {
  const e = c.enemy!; const it = intentAt(c, off);
  const shy = ENEMIES[e.def].temper === 'shy';
  if (it.k === 'atk') return `<span class="intent atk" title="Tấn công">${icon('atk', big ? 30 : 18)}<b>${enemyAttackValue(r, c, off)}</b></span>`;
  if (it.k === 'heavy') return `<span class="intent heavy" title="Đánh mạnh">${icon('heavy', big ? 30 : 18)}<b>${enemyAttackValue(r, c, off)}</b></span>`;
  if (it.k === 'windup') { const nx = intentAt(c, off + 1); const nv = nx.v! + e.stacks - e.weaker + (r.collapsed ? c.turn + off + 1 : 0); return `<span class="intent wind" title="Lấy đà: lượt sau đánh mạnh">${icon('windup', big ? 30 : 18)}<span class="next">${icon('heavy', 16)}<b>${Math.max(1, nv)}</b></span></span>`; }
  return `<span class="intent calm" title="${shy && e.turnsAlive + off >= 2 ? 'Ẩn mình, rồi bỏ trốn' : 'Ẩn mình: chỉ nhận nửa sát thương'}">${icon('hide', big ? 30 : 18)}${shy && e.turnsAlive + off >= 2 ? icon('flee', 18) : ''}</span>`;
}
function weakHTML(r: Run, e: NonNullable<NonNullable<Run['combat']>['enemy']>): string {
  const k = S.profile.knowledge.creatures[e.def];
  const known = e.weakKnown || (e.def !== 'ke_san' && !e.mutations.includes('doi_yeu') && k?.weak);
  return `<span class="weak" title="${known ? 'Điểm yếu: ' + PROP_NAME[e.weak] : 'Chưa biết điểm yếu'}">${icon('crack', 16)}${known ? propIcon(e.weak, 18) : '<b>?</b>'}</span>`;
}
function handHTML(): string {
  const ps = playables(S); const c = S.run!.combat || S.run!.gate?.combat;
  return `<div class="cards hand">${ps.map(p => {
    const sealReady = !!p.def.fx.blank && p.ok;
    const resting = p.why === 'Đang nghỉ';
    return cardHTML(p.def, p.inst || null, { off: !p.ok, glow: sealReady, why: p.ok || resting || p.why?.includes('nhịp') || p.def.fx.blank ? '' : p.why, note: resting ? `${icon('refresh', 13)} nghỉ` : '', acts: `<button class="small primary" ${p.ok ? A({ t: 'play', id: p.id }) : 'disabled'} title="Đánh">${icon('end', 15)}</button>` });
  }).join('')}</div>${c ? '' : ''}`;
}
function statusChips(c: NonNullable<Run['combat']>): string {
  const b: string[] = [];
  if (c.block) b.push(`<span class="chip big" title="Chặn">${icon('block', 18)}<b>${c.block}</b></span>`);
  if (c.reduce) b.push(`<span class="chip big" title="Giảm đòn địch">${icon('reduce', 18)}<b>${c.reduce}</b></span>`);
  if (c.focus) b.push(`<span class="chip" title="Đòn kế tiếp mạnh hơn">${icon('focus', 16)}</span>`);
  if (c.doubleNext) b.push(`<span class="chip" title="Đòn kế tiếp đánh hai lần">${icon('twice', 16)}</span>`);
  if (c.ink) b.push(`<span class="chip" title="Đòn kế tiếp mang Bóng">${icon('drop', 16)}</span>`);
  if (c.stun) b.push(`<span class="chip" title="Địch mất lượt">${icon('stun', 16)}</span>`);
  if (c.evade) b.push(`<span class="chip" title="Tránh đòn sắp tới">${icon('evade', 16)}</span>`);
  if (c.noStab) b.push(`<span class="chip" title="Lượt này không giảm ổn định">${icon('nostab', 16)}</span>`);
  for (const a of c.activeAn) b.push(`<span class="chip an" title="${CARDS[a].name}">${icon('an', 16)}</span>`);
  return b.join('');
}
const floatsAt = (at: string) => ui.floats.filter(f => f.at === at).map((f, i) => `<span class="float ${f.cls}" style="animation-delay:${i * 0.12}s">${f.t}</span>`).join('');
function combatView(r: Run): string {
  const c = r.combat!; const e = c.enemy!; const ed = ENEMIES[e.def];
  const thr = ed.seal ? sealThreshold(e) : -1;
  const it = intentAt(c);
  const fores: string[] = [];
  for (let k = 1; c.turn + k <= c.foreseeUntil; k++) fores.push(intentHTML(r, c, k, false));
  const interrupt = it.k === 'windup' ? `<div class="ibar" title="Thanh ngắt: gây đủ sát thương lượt này để ngắt đòn mạnh"><i style="width:${Math.min(100, c.dmgTurn / CFG.interruptDamage * 100)}%"></i><span>${c.dmgTurn >= CFG.interruptDamage ? 'Ngắt!' : ''}</span></div>` : '';
  const kn = S.profile.knowledge.creatures[e.def];
  return `<div class="main combat">
  <div class="panel enemy ${ui.fx.includes('ehit') ? 'shake' : ''} ${ui.fx.includes('crack') ? 'flash' : ''}">
    <div class="foe">${creatureSVG(e.def, enemyHidden(c))}${e.crack ? `<span class="cracked" title="Vết rạn">${icon('crack', 44)}</span>` : ''}${floatsAt('enemy')}</div>
    <h2>${e.name}</h2>
    <div class="hpbar" title="${kn?.hp ? `Máu ${Math.max(0, e.hp)}/${e.maxHp}` : 'Máu'}"><i style="width:${Math.max(0, e.hp) / e.maxHp * 100}%"></i>${thr >= 0 ? `<span class="seal" style="left:${thr / e.maxHp * 100}%" title="Dưới vạch này thì phong ấn được"></span>` : ''}</div>
    <div class="row center">${intentHTML(r, c)}${weakHTML(r, e)}${e.mutations.map(m => `<span class="chip warn" title="Biến dị: ${mutName(m)}">${icon(m === 'hoi' ? 'heal' : m === 'doi_yeu' ? 'refresh' : 'first', 16)}</span>`).join('')}${e.stacks ? `<span class="chip warn" title="Mạnh thêm">${icon('dmg', 14)}+${e.stacks}</span>` : ''}${r.collapsed ? `<span class="chip warn" title="Sụp đổ: địch mạnh dần mỗi lượt">${icon('stab', 14)}</span>` : ''}</div>
    ${interrupt}
    ${fores.length ? `<div class="row center fores" title="Thấy trước">${icon('eye', 16)}${fores.join('')}</div>` : ''}
  </div>
  <div class="panel me ${ui.fx.includes('hurt') ? 'shake red' : ''}">
    <div class="row">${pips(c.beats, Math.max(2, c.beats), 'beats')}${c.vatUsed ? `<span class="chip dim" title="Đã dùng 1 lá Vật lượt này">${icon('vat', 14)}</span>` : ''}</div>
    <div class="row status">${statusChips(c)}</div>
    <div class="metrav">${travellerSVG()}${floatsAt('player')}</div>
  </div></div>
  ${handHTML()}
  <div class="bottombar"><button class="danger" ${A({ t: 'fleeStart' })} ${fleeOptions(r).length ? '' : 'disabled'}>${icon('run')} Chạy</button><button class="primary" ${A({ t: 'endTurn' })}>${icon('end')} Hết lượt</button></div>`;
}

// ---------- giữ cổng ----------
function gateView(r: Run): string {
  const g = r.gate!; const c = g.combat!;
  const sum = ui.burn.reduce((a, u) => { const x = r.backpack.find(cc => cc.uid === u) || (r.equip?.uid === u ? r.equip : null); return a + (x ? value(x) : 0); }, 0);
  const pred = Math.max(0, Math.min(CFG.gate.burnMax, Math.floor((g.burnTotal + sum) / CFG.gate.burnPerTurn)) - g.burnReduced);
  const seg = (i: number) => { const lo = i * CFG.gate.burnPerTurn; const f = Math.max(0, Math.min(1, (g.burnTotal - lo) / CFG.gate.burnPerTurn)); const fp = Math.max(0, Math.min(1, (g.burnTotal + sum - lo) / CFG.gate.burnPerTurn)); return `<span class="seg"><i style="width:${f * 100}%"></i><u style="width:${fp * 100}%"></u></span>`; };
  let h = sceneBox(r, `<div class="gateover ${ui.fx.includes('burn') ? 'burnfx' : ''}"><div class="ring" style="--open:${(CFG.gate.turns - g.turnsLeft) / CFG.gate.turns}"></div>${floatsAt('gate')}</div>`);
  h += `<div class="gatebar">
    <span title="Lượt chờ cổng mở">${icon('gate', 22)}${pips(g.turnsLeft, CFG.gate.turns, 'turns')}</span>
    <span class="intent atk" title="Đợt tấn công sắp tới">${icon('atk', 26)}<b>${Math.max(0, g.wave - (g.defending ? c.waveReduce : 0))}</b></span>
    <span class="burnbar" title="Đốt thẻ: mỗi ô đầy giúp cổng mở sớm 1 lượt">${icon('burn', 20)}${seg(0)}${seg(1)}</span>
    ${g.defending ? `<span class="row status">${pips(c.beats, Math.max(2, c.beats), 'beats')}${statusChips(c)}</span>` : ''}
  </div>`;
  if (g.defending) return `<div class="main"><div class="panel">${h}</div><div class="panel">${backpackHTML(r, 'gate')}</div></div>${handHTML()}<div class="bottombar"><span></span><button class="primary" ${A({ t: 'endTurn' })}>${icon('end')} Hết lượt</button></div>`;
  h += `<div class="actions">
    <button class="primary" ${A({ t: 'gateDefend' })} title="Thủ: dùng 2 nhịp như trong trận">${icon('defend')} Thủ</button>
    <button ${hasSpace(r) ? A({ t: 'gateLoot' }) : 'disabled'} title="Lục thêm: nhận 1 lá, chịu trọn đợt này, đợt sau mạnh hơn">${icon('loot')} Lục thêm</button>
    <button ${g.burnReduced >= CFG.gate.burnMax ? 'disabled' : U('burnMode')} class="${ui.burnMode ? 'sel' : ''}" title="Đốt thẻ: cổng mở sớm hơn, vẫn chịu trọn đợt này">${icon('burn')} ${ui.burnMode ? 'Huỷ' : 'Đốt thẻ'}</button>
  </div>`;
  if (ui.burnMode) h += `<div class="info">${icon('burn', 16)} Lá càng sáng càng cháy mạnh. ${pred ? `Sớm ${pips(pred, CFG.gate.burnMax, 'turns')}` : ''}<button class="primary small" ${ui.burn.length ? A({ t: 'gateBurn', uids: ui.burn }) : 'disabled'}>${icon('burn', 15)} Đốt</button></div>`;
  return `<div class="main"><div class="panel">${h}</div><div class="panel">${backpackHTML(r, 'gate')}</div></div>`;
}

// ---------- hộp chọn ----------
function pendingModal(r: Run): string {
  const p = r.pending; if (!p) return '';
  if (p.kind === 'teleport') return modal(`<h2>${icon('portal')} Dịch chuyển tới</h2><div class="row">${p.options.map(z => `<button ${A({ t: 'teleport', zone: z })}>${ZONES[z].name}</button>`).join('')}</div>`);
  if (p.kind === 'trade') { const give = r.backpack.find(c => c.uid === p.give)!; return modal(`<h2>${icon('trade')} Đổi ${esc(CARDS[give.def].name)} lấy</h2><div class="cards">${p.options.map((id, i) => cardHTML(CARDS[id], { uid: -1, def: id, uses: 0 }, { acts: `<button class="small primary" ${A({ t: 'tradePick', i })}>${icon('hand', 15)}</button>` })).join('')}</div><div class="row" style="margin-top:10px"><button ${A({ t: 'cancel' })}>Thôi</button></div>`); }
  if (p.kind === 'story') { const f = STORY[p.id]; return modal(`<h2>${esc(f.title)}</h2><div class="story">${esc(f.text)}</div><button class="primary" ${A({ t: 'ack' })}>Gấp trang lại</button>`); }
  if (p.kind === 'flee') {
    const canHp = r.hp > CFG.flee.hp;
    return modal(`<h2>${icon('run')} Chạy sang</h2>${p.options.map(z => `<div class="row fleerow"><b>${ZONES[z].name}</b><button class="danger small" ${canHp ? A({ t: 'flee', zone: z, pay: 'hp' }) : 'disabled'} title="Mất máu">${icon('heart', 15)}−${CFG.flee.hp}</button>${r.backpack.map(c => `<button class="small" ${A({ t: 'flee', zone: z, pay: c.uid })} title="Đánh rơi lá này">${icon('down', 14)} ${esc(CARDS[c.def].name)}</button>`).join('')}</div>`).join('')}<div class="row" style="margin-top:10px"><button ${A({ t: 'cancel' })}>Ở lại</button></div>`);
  }
  return '';
}
const modal = (inner: string, closeU = '') => `<div class="overlay"><div class="modal">${closeU ? `<button class="ib close" ${U(closeU)} title="Đóng">${icon('x')}</button>` : ''}${inner}</div></div>`;
function mapModal(r: Run): string {
  const soon = new Set<string>();
  const ws = r.closuresDone < CFG.closures.length && r.stability <= CFG.closures[r.closuresDone] + CFG.warnAhead;
  if (ws) nextClosures(r, 1).forEach(z => soon.add(z));
  if (ZONES[r.loc.zone].foresee || r.revealClosures) nextClosures(r, 2).forEach(z => soon.add(z));
  const lines: string[] = []; const seen = new Set<string>();
  for (const z of ZONE_IDS) for (const n of ZONES[z].neighbors) { const k = [z, n].sort().join(); if (seen.has(k)) continue; seen.add(k); lines.push(`<line x1="${ZONES[z].x}" y1="${ZONES[z].y}" x2="${ZONES[n].x}" y2="${ZONES[n].y}"/>`); }
  const gates = activeGates(r);
  const nodes = ZONE_IDS.map(z => {
    const d = ZONES[z]; const closed = !isOpen(r, z);
    return `<g><rect class="zone ${closed ? 'closed' : ''} ${soon.has(z) ? 'soon' : ''} ${r.visitedZones.includes(z) ? 'been' : ''}" x="${d.x - 9}" y="${d.y - 5}" width="18" height="10" rx="2"/>
      ${d.gate ? `<circle class="gate ${gates.includes(z) ? '' : 'off'}" cx="${d.x}" cy="${d.y}" r="7.5"/>` : ''}
      <text x="${d.x}" y="${d.y + 1}">${d.name}</text>
      ${r.loc.zone === z ? `<circle class="me" cx="${d.x + 8}" cy="${d.y - 4}" r="1.8"/>` : ''}</g>`;
  }).join('');
  return modal(`<svg class="mapsvg" viewBox="0 0 100 85" role="img" aria-label="Bản đồ 8 khu">${lines.join('')}${nodes}</svg>
    <div class="row muted small"><span class="lg me"></span>bạn <span class="lg gate"></span>cổng mở <span class="lg soon"></span>sắp đóng <span class="lg closed"></span>đã đóng</div>`, 'map');
}
function journalHTML(): string {
  const k = S.profile.knowledge;
  let h = `<h2>${icon('book')} Sổ tay lữ khách</h2><p class="muted small">Ghi lại những gì bạn đã thấy. Giữ cả khi gục.</p><h3>Sinh vật</h3><div class="bestiary">`;
  for (const [id, e] of Object.entries(ENEMIES)) {
    const c = k.creatures[id];
    if (!c?.seen) { h += `<div class="beast unknown"><div class="sil">?</div><b>???</b></div>`; continue; }
    const pat = c.pattern ? e.pattern.map(p => p.k === 'atk' ? `${icon('atk', 14)}${p.v}` : p.k === 'heavy' ? `${icon('heavy', 14)}${p.v}` : p.k === 'windup' ? icon('windup', 14) : icon('hide', 14)).join(' → ') : '<span class="muted">chưa rõ cách đánh</span>';
    const weak = id === 'ke_san' ? '<span class="muted small">đổi mỗi chuyến</span>' : c.weak ? propIcon(e.weak as string, 18) : '<b>?</b>';
    h += `<div class="beast">${creatureSVG(id)}<div><b>${e.name}</b><div class="small muted">${esc(e.temperText)}</div><div class="small">${icon('heart', 13)} ${c.hp ? e.hp : '?'} · ${icon('crack', 13)} ${weak}</div><div class="small">${pat}</div>${c.sealed && e.seal ? `<div class="small">${icon('seal', 13)} ${CARDS[e.seal].name.replace(' (phong ấn)', '')}</div>` : ''}<div class="small muted">gặp ${c.seen} · đánh ${c.fought}</div></div></div>`;
  }
  h += `</div><h3>Dấu hiệu trên lối đi</h3><div class="row">`;
  for (const s of ['lap_lanh', 'tieng_tho', 'meo_mo']) h += `<div class="signk">${icon(s, 22)} <b>${SIGN_NAME[s]}</b><div class="small">${esc(signKnowledge(s))}</div></div>`;
  h += `</div><h3>Khu vực</h3><div class="coll">`;
  for (const z of ZONE_IDS) h += k.zones.includes(z) ? `<div class="have"><b>${ZONES[z].name}</b><br><span class="small">${esc(ZONES[z].special)}</span></div>` : `<div>??? </div>`;
  return h + `</div>`;
}

// ---------- kết quả ----------
function resultView(): string {
  const res = S.result!;
  const title = res.kind === 'escape' ? 'Cổng mở. Bạn trở về.' : res.kind === 'flare' ? 'Pháo hiệu kéo bạn ra.' : res.kind === 'dead' ? 'Bạn gục trong giấc mơ.' : 'Bạn buông tay.';
  let h = `<div class="panel result ${res.kind}"><h1>${title}</h1>`;
  if (res.kind === 'escape') h += `<div class="${res.questDone ? 'info' : 'warn'}">${icon('quest', 16)} ${res.questDone ? `Xong nhiệm vụ · +${res.reward} nguyên liệu` : 'Chưa xong nhiệm vụ'}</div>`;
  else h += `<div class="warn">Mất hết thẻ của chuyến này. Sổ tay, bộ sưu tập và truyện vẫn còn.</div>`;
  for (const f of res.storyNew) h += `<h3>${esc(STORY[f].title)}</h3><div class="story">${esc(STORY[f].text)}</div>`;
  if (res.maxKeep > 0) {
    h += `<h2 style="margin-top:12px">Mang về ${pips(ui.keep.length, res.maxKeep, 'keep')}</h2><div class="cards">`;
    for (const c of res.pool) { const on = ui.keep.includes(c.uid); h += instHTML(c, { sel: on, acts: `<button class="small ${on ? 'sel' : 'primary'}" ${U('keep', c.uid)} title="${on ? 'Bỏ chọn' : 'Mang về'}">${on ? icon('x', 15) : icon('hand', 15)}</button>`, note: !COLLECTIBLE_IDS.includes(c.def) ? '' : !S.profile.collection[c.def] ? `${icon('rare', 13)} mới` : c.uses === 0 && !S.profile.collection[c.def].intact ? `${icon('rare', 13)} nguyên vẹn` : '' }); }
    h += `</div>`;
  }
  return h + `<div class="row" style="margin-top:12px"><button class="primary" ${A({ t: 'keep', uids: ui.keep })}>${icon('end')} Về nhà</button></div></div>`;
}
function summaryView(): string {
  const sm = S.summary!;
  let h = `<div class="panel"><h1>Về tới nhà</h1>`;
  if (sm.kept.length) h += `<div class="cards">${sm.kept.map(c => instHTML(c)).join('')}</div>`;
  for (const id of sm.newCollect) h += `<div class="info">${icon('rare', 16)} <b>${CARDS[id].name}</b> vào bộ sưu tập${sm.intactNew.includes(id) ? ' · nguyên vẹn' : ''}. <i>${esc(memLine(id))}</i></div>`;
  if (sm.kept.length) h += `<p class="muted">Ngoài cửa sổ, ${esc(realityLine(sm.kept[0].def))}</p>`;
  return h + `<button class="primary" ${A({ t: 'ack' })}>${icon('end')} Tiếp</button></div>`;
}
function realityLine(def: string): string {
  const p = CARDS[def].prop;
  return p === 're' ? 'một mầm cây nhú lên giữa khe gạch.' : p === 'sang' ? 'ngọn đèn đầu ngõ sáng lâu hơn mọi khi.' : p === 'bong' ? 'con mèo đen hàng xóm ngồi chờ ở bậc cửa.' : p === 'suong' ? 'sáng nay có sương, dù trời đang hè.' : 'ai đó gọi đúng tên một người đã bị quên.';
}

// ---------- nhà ----------
function homeView(): string {
  const p = S.profile;
  let h = `<div class="panel homehead"><h1 class="grow">Nhà của lữ khách</h1><span class="pill" title="Nguyên liệu để sửa thẻ">${icon('wear', 16)} <b>${p.materials}</b></span><span class="pill" title="Bộ sưu tập">${icon('rare', 16)} ${Object.keys(p.collection).length}/${COLLECTIBLE_IDS.length}</span><span class="pill" title="Rút thành công / số chuyến">${icon('gate', 16)} ${p.escapes}/${p.runs}</span><button class="ib" ${U('mute')} title="Âm thanh">${icon(sfx.isMuted() ? 'mute' : 'sound')}</button><button class="ib ${document.body.classList.contains('calm') ? 'sel' : ''}" ${U('calm')} title="Tắt chuyển động">${icon('motion')}</button></div>
    <div class="tabs">${([['prep', 'Chuẩn bị'], ['kho', `Kho`], ['bst', 'Bộ sưu tập'], ['sotay', 'Sổ tay'], ['truyen', 'Truyện']] as const).map(([k, n]) => `<button class="${ui.tab === k ? 'on' : ''}" ${U('tab', k)}>${n}</button>`).join('')}</div><div class="panel">`;
  if (ui.tab === 'prep') {
    h += `<div class="row">${Object.entries(QUESTS).map(([k, q]) => `<button class="quest ${S.homeQuest === k ? 'sel primary' : ''}" ${A({ t: 'setQuest', q: k })} title="${esc(q.text)}">${icon(k === 'thu_hoi' ? 'nhiemvu' : 'map', 18)} <b>${q.name}</b> <span class="small">${esc(q.title)}</span></button>`).join('')}</div>`;
    if (p.storage.length) h += `<h3 style="margin-top:12px">Mang theo 1 lá</h3><div class="cards">${p.storage.map(c => instHTML(c, { sel: S.homeBring === c.uid, acts: `<button class="small ${S.homeBring === c.uid ? 'sel' : ''}" ${A({ t: 'setBring', uid: S.homeBring === c.uid ? null : c.uid })}>${S.homeBring === c.uid ? icon('x', 15) : icon('hand', 15)}</button>` })).join('')}</div>`;
    h += `<h3 style="margin-top:12px">Ký ức của chính bạn</h3><div class="cards">${Object.values(BASIC).map(b => cardHTML(b, null)).join('')}</div>
      <div class="row" style="margin-top:14px"><button class="primary go" ${A({ t: 'startRun' })}>${icon('portal', 22)} Bước qua cổng warp</button><button class="small" ${U('reset')}>Chơi lại từ đầu</button></div>`;
  }
  if (ui.tab === 'kho') {
    h += `<div class="cards">`;
    for (const c of p.storage) { const cost = fullValue(c) - value(c); h += instHTML(c, { acts: `<button class="small" ${c.uses > 0 && p.materials >= cost ? A({ t: 'repair', uid: c.uid }) : 'disabled'} title="Sửa: ghi chép lại ký ức">${icon('wear', 15)}${c.uses > 0 ? `<b>${cost}</b>` : ''}</button><button class="small danger" ${A({ t: 'dismantle', uid: c.uid })} title="Tháo lấy nguyên liệu">${icon('x', 15)}+${value(c)}</button>` }); }
    if (!p.storage.length) h += `<p class="muted">Kho trống. Lá mang về từ cổng sẽ nằm ở đây.</p>`;
    h += `</div>`;
  }
  if (ui.tab === 'bst') {
    h += `<div class="coll">`;
    for (const id of COLLECTIBLE_IDS) { const e = p.collection[id]; const d = CARDS[id]; h += e ? `<div class="have" ${U('detail', { def: id, uses: e.intact ? 0 : 1 })}>${icon(d.type, 14)} <b>${esc(d.name.replace(' (phong ấn)', ''))}</b> ${RAR_SYM[d.rarity]}${e.intact ? ` ${icon('rare', 12)}` : ''}<br><i class="small">${esc(memLine(id))}</i></div>` : `<div title="${TYPE_NAME[d.type]}">${icon(d.type, 14)} ??? ${RAR_SYM[d.rarity]}</div>`; }
    h += `</div>`;
  }
  if (ui.tab === 'sotay') h += journalHTML();
  if (ui.tab === 'truyen') for (const [k, f] of Object.entries(STORY)) h += p.story.includes(k) ? `<h3>${esc(f.title)}</h3><div class="story">${esc(f.text)}</div>` : `<h3 class="muted">${icon('lock', 16)} ${esc(f.where)}</h3>`;
  return h + `</div>`;
}
function titleView(): string {
  return `<div class="panel titlep"><h1>Thẻ bài đi săn</h1><p class="muted">Bạn còn một chuyến đi dở trong giấc mơ.</p><button class="primary go" ${U('continue')}>${icon('portal', 22)} Tiếp tục</button></div>`;
}

// ---------- vẽ ----------
function render() {
  const app = document.getElementById('app')!;
  const r = S.run;
  document.body.classList.remove('tier-0', 'tier-1', 'tier-2', 'tier-3');
  if (r && S.screen === 'run') document.body.classList.add('tier-' + tierIdx(r.stability));
  let h = `<div class="rotate info">Xoay ngang điện thoại để dễ chơi hơn.</div>`;
  if (S.screen === 'run' && ui.title) h += titleView();
  else if (S.screen === 'home') h += homeView();
  else if (S.screen === 'result') h += resultView();
  else if (S.screen === 'summary') h += summaryView();
  else if (r) {
    const tip = tipFor();
    h += hud(r);
    if (tip) h += `<div class="tip"><span class="grow">${esc(tip[1])}</span><button class="small" ${U('tip', tip[0])}>Hiểu rồi</button></div>`;
    h += r.mode === 'combat' ? combatView(r) : r.mode === 'gate' ? gateView(r) : stopView(r);
    h += pendingModal(r);
    if (ui.map) h += mapModal(r);
    if (ui.journal) h += modal(journalHTML() + `<h3>Nhật ký chuyến đi</h3><div class="logbox">${r.msgs.slice(-30).map(m => `<div>${esc(m)}</div>`).join('')}</div><button class="small" ${U('export')}>Tải nhật ký hành động (JSON)</button>`, 'journal');
    if (ui.confirmQuit) h += modal(`<h2>Bỏ cuộc?</h2><p>Mất hết thẻ của chuyến này.</p><div class="row"><button class="danger" ${A({ t: 'giveUp' })}>Bỏ cuộc</button><button ${U('quit')}>Chơi tiếp</button></div>`);
  }
  if (ui.detail) h += detailModal();
  if (ui.toast) h += `<div class="toast" role="alert">${esc(ui.toast)}</div>`;
  app.innerHTML = h;
  ui.newUid = 0;
}

function onUi(k: string, v: any) {
  switch (k) {
    case 'map': ui.map = !ui.map; break;
    case 'journal': ui.journal = !ui.journal; break;
    case 'log': ui.journal = !ui.journal; break;
    case 'detail': ui.detail = ui.detail ? null : v; break;
    case 'saveExit': save(); ui.title = true; sfx.ambient(0); break;
    case 'continue': ui.title = false; ambient(); break;
    case 'quit': ui.confirmQuit = !ui.confirmQuit; break;
    case 'tab': ui.tab = v; break;
    case 'merge': ui.merge = ui.merge ? null : {}; break;
    case 'mMain': ui.merge = { main: v }; break;
    case 'mSub': if (ui.merge) ui.merge.sub = v; break;
    case 'mReset': ui.merge = {}; break;
    case 'burnMode': ui.burnMode = !ui.burnMode; ui.burn = []; break;
    case 'burn': ui.burn = ui.burn.includes(v) ? ui.burn.filter(x => x !== v) : [...ui.burn, v]; break;
    case 'keep': { const max = S.result?.maxKeep || 0; if (ui.keep.includes(v)) ui.keep = ui.keep.filter(x => x !== v); else if (ui.keep.length < max) ui.keep = [...ui.keep, v]; else ui.toast = `Chỉ mang về tối đa ${max} lá`; break; }
    case 'eventSel': ui.eventSel = ui.eventSel === v ? null : v; break;
    case 'tip': seenTips.push(v); localStorage.setItem(TIPS, JSON.stringify(seenTips)); break;
    case 'mute': sfx.setMuted(!sfx.isMuted()); if (!sfx.isMuted()) { sfx.pick(); ambient(); } break;
    case 'calm': document.body.classList.toggle('calm'); localStorage.setItem(CALM, document.body.classList.contains('calm') ? '1' : '0'); break;
    case 'reset': if (confirm('Xoá toàn bộ tiến trình?')) { localStorage.removeItem(SAVE); localStorage.removeItem(TIPS); seenTips.length = 0; S = newGame((Math.random() * 2 ** 31) >>> 0); save(); } break;
    case 'export': { const blob = new Blob([JSON.stringify({ seed: S.run?.seed, log: S.log }, null, 1)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `nhat-ky-${S.run?.seed}.json`; a.click(); break; }
  }
  render();
}

// chạm giữ (hoặc chuột phải) trên một lá để xem kỹ
let pressTimer = 0; let longPressed = false;
document.addEventListener('pointerdown', ev => {
  const card = (ev.target as HTMLElement).closest('[data-detail]') as HTMLElement | null; longPressed = false;
  if (!card) return;
  pressTimer = window.setTimeout(() => { longPressed = true; ui.detail = JSON.parse(card.dataset.detail!); render(); }, 480);
});
['pointerup', 'pointerleave', 'pointercancel', 'pointermove'].forEach(t => document.addEventListener(t, ev => { if (t === 'pointermove' && Math.abs((ev as PointerEvent).movementX) + Math.abs((ev as PointerEvent).movementY) < 4) return; clearTimeout(pressTimer); }));
document.addEventListener('contextmenu', ev => { const card = (ev.target as HTMLElement).closest('[data-detail]') as HTMLElement | null; if (card) { ev.preventDefault(); ui.detail = JSON.parse(card.dataset.detail!); render(); } });
document.addEventListener('click', ev => {
  if (longPressed) { longPressed = false; ev.preventDefault(); return; }
  const el = (ev.target as HTMLElement).closest('[data-a],[data-u]') as HTMLElement | null;
  if (!el || (el as HTMLButtonElement).disabled) return;
  if (el.dataset.a) {
    const a = JSON.parse(el.dataset.a) as Action;
    if (['merge', 'move', 'pick', 'drop', 'engage', 'observe', 'search'].includes(a.t)) ui.merge = null;
    if (a.t === 'event') ui.eventSel = null;
    if (a.t === 'gateBurn' || a.t === 'gateDefend' || a.t === 'gateLoot') { ui.burn = []; ui.burnMode = false; }
    if (a.t === 'keep') ui.keep = [];
    if (a.t === 'giveUp') ui.confirmQuit = false;
    if (a.t === 'startRun') { ui.title = false; ui.tab = 'prep'; }
    act(a);
  } else if (el.dataset.u) onUi(el.dataset.u, JSON.parse(el.dataset.v || '""'));
});
(window as any).__game = { get state() { return S; }, act };
render();
