// Giao diện: chỉ đọc trạng thái và gửi hành động cho lõi luật.
import './style.css';
import { step, newGame, tierIdx, value, maxUses, propsOf, stopHere, playables, intentAt, enemyHidden, sealThreshold, enemyAttackValue, mutName, gateDistance, hasSpace, mergeCheck, mergePreview, moveCost, warnings, nextClosures, pathSign, isOpen, activeGates, eventChoiceBlock, cardFilter, fullValue, fleeOptions, key } from '../core/engine';
import { CARDS, BASIC, ZONES, ZONE_IDS, ENEMIES, EVENTS, QUESTS, STORY, CFG, PROP_NAME, TYPE_NAME, RARITY_NAME, SLOT_NAME, COLLECTIBLE_IDS, type CardDef } from '../core/data';
import type { Action, CardInst, GameState, Run, Path } from '../core/types';

const SAVE = 'the-bai-di-san/save-v1';
const TIPS = 'the-bai-di-san/tips-v1';
const CALM = 'the-bai-di-san/calm';

let S: GameState = load();
const ui = {
  title: S.screen === 'run', tab: 'prep' as 'prep' | 'kho' | 'bst' | 'truyen', map: false, log: false, menu: false,
  merge: null as null | { main?: number; sub?: number }, burn: [] as number[], burnMode: false, keep: [] as number[],
  eventSel: null as null | number, toast: '' as string, confirmQuit: false,
};
const seenTips: string[] = JSON.parse(localStorage.getItem(TIPS) || '[]');
if (localStorage.getItem(CALM) === '1') document.body.classList.add('calm');

function load(): GameState {
  try { const raw = localStorage.getItem(SAVE); if (raw) { const s = JSON.parse(raw); if (s && s.v === 1) return s; } } catch { /* bỏ qua bản lưu hỏng */ }
  return newGame((Math.random() * 2 ** 31) >>> 0);
}
function save() { localStorage.setItem(SAVE, JSON.stringify(S)); }
function act(a: Action) {
  try { S = step(S, a); save(); ui.toast = ''; }
  catch (e) { ui.toast = (e as Error).message; }
  render();
}
const esc = (t: string) => t.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const A = (a: Action) => `data-a='${JSON.stringify(a).replace(/'/g, '&#39;')}'`;
const U = (k: string, v: unknown = '') => `data-u="${k}" data-v='${JSON.stringify(v)}'`;
const RAR_SYM: Record<string, string> = { thuong: '●', hiem: '◆◆', cuchiem: '★★★', dacbiet: '○' };

// ---------- thẻ ----------
function cardHTML(d: CardDef, inst: CardInst | null, opts: { acts?: string; off?: boolean; sel?: boolean; why?: string; note?: string } = {}): string {
  const basic = !!d.basic;
  const wear = inst && !basic && d.type !== 'vat' && d.type !== 'nhiemvu' ? Math.min(3, inst.uses) : 0;
  const props = inst ? propsOf(inst) : d.prop ? [d.prop] : [];
  const cls = ['card', `r-${d.rarity}`, basic ? 'basic' : '', d.sealed ? 'sealedc' : '', wear ? `w${wear}` : '', opts.off ? 'off' : '', opts.sel ? 'pick' : ''].join(' ');
  const typeName = d.type === 'trang' && d.slot ? `${TYPE_NAME[d.type]} · ${SLOT_NAME[d.slot]}` : TYPE_NAME[d.type];
  let foot = '';
  if (basic) foot = '<span>Cơ bản · không mất</span>';
  else if (inst && d.type !== 'nhiemvu') {
    const v = value(inst);
    foot = d.type === 'vat' ? `<span>Giá trị ${v}</span><span>dùng 1 lần</span>` : `<span>Giá trị ${v}</span><span>đã dùng ${inst.uses}/${maxUses(inst)}</span>`;
  }
  const cost = d.type === 'an' ? '2 nhịp' : d.type === 'vat' ? '0 nhịp' : d.type === 'trang' || d.type === 'nhiemvu' ? '' : '1 nhịp';
  let text = d.text;
  if (inst?.merged) text += ` <b>+ ${esc(mergeBonusText(inst.merged))}</b>`;
  return `<div class="${cls}" title="${esc(d.mem || '')}">
    <div class="top"><span>${typeName}${cost ? ' · ' + cost : ''}</span><span title="${RARITY_NAME[d.rarity]}">${basic || d.rarity === 'dacbiet' ? '' : RAR_SYM[d.rarity] + ' ' + RARITY_NAME[d.rarity]}</span></div>
    <div class="nm">${esc(d.name)}</div>
    <div class="tx">${text}</div>
    <div class="tags">${props.map(p => `<span class="tag${inst?.merged === p ? ' merged' : ''}">${PROP_NAME[p]}</span>`).join('')}</div>
    <div class="ft">${foot}</div>
    ${opts.note ? `<div class="ft"><i>${esc(opts.note)}</i></div>` : ''}
    ${opts.why ? `<div class="ft"><i>${esc(opts.why)}</i></div>` : ''}
    ${opts.acts ? `<div class="acts">${opts.acts}</div>` : ''}
  </div>`;
}
function mergeBonusText(p: string) { const b = (CFG.mergeBonus as any)[p]; return b.reduce ? `giảm ${b.reduce} đòn địch` : b.heal ? `hồi ${b.heal} máu` : b.dmg ? `gây thêm ${b.dmg}` : 'không giảm ổn định'; }
const instHTML = (c: CardInst, o: Parameters<typeof cardHTML>[2] = {}) => cardHTML(CARDS[c.def], c, o);

// ---------- mẹo một luật mỗi lúc ----------
function tipFor(): [string, string] | null {
  if (S.screen !== 'run' || !S.run) return null;
  const r = S.run; const list: [string, string][] = [];
  if (r.mode === 'stop') {
    const st = stopHere(r);
    list.push(['nhat', 'Mỗi điểm dừng được nhặt miễn phí 1 lá. Mỗi lá nhặt thêm làm giảm 5 độ ổn định.']);
    list.push(['loi', 'Luôn có 3 lối. Lối có dấu ➤ là lối la bàn warp chỉ về phía cổng.']);
    if (st.creature?.ambush) list.push(['phuckich', 'Có dấu vết phục kích. Quan sát trước thì bạn được đánh trước; ở lại nhặt đồ thì địch đánh trước.']);
    if (!hasSpace(r)) list.push(['day', 'Balo đầy. Bỏ hoặc ghép một lá trước khi nhặt lá mới.']);
    if (tierIdx(r.stability) >= 1) list.push(['onDinh', 'Độ ổn định càng thấp, thẻ càng quý nhưng sinh vật và sự kiện càng nhiều. Khu bắt đầu đóng ở mốc 60.']);
    if (r.backpack.some(c => ['don', 'the'].includes(CARDS[c.def].type))) list.push(['ghep', 'Ghép thẻ: lá chính giữ hiệu ứng, lá phụ cho tính chất. Kết quả hiện ra trước khi xác nhận.']);
    if (ZONES[r.loc.zone].stops[r.loc.stop].gateStop) list.push(['cong', 'Đây là cổng warp. Phát tín hiệu rồi giữ vị trí 3 lượt để rút về.']);
  }
  if (r.mode === 'combat') {
    list.push(['nhip', 'Mỗi lượt có 2 nhịp. Thẻ cơ bản vừa đánh phải nghỉ một lượt; thẻ nhặt được mòn sau mỗi lần dùng.']);
    list.push(['yeu', 'Đánh trúng điểm yếu tạo vết rạn, nâng ngưỡng phong ấn từ 1/3 lên 1/2 máu. Dùng Thẻ trống khi máu địch dưới vạch xanh.']);
    if (r.combat?.enemy && intentAt(r.combat).k === 'windup') list.push(['ngat', 'Địch đang lấy đà. Gây từ 7 sát thương trong lượt này để ngắt đòn mạnh.']);
  }
  if (r.mode === 'gate') list.push(['giu', 'Mỗi lượt chọn một việc: Thủ, Lục thêm hoặc Đốt thẻ. Mỗi 5 giá trị đốt giúp cổng mở nhanh hơn 1 lượt, tối đa 2 lượt.']);
  return list.find(t => !seenTips.includes(t[0])) || null;
}

// ---------- HUD ----------
function hud(r: Run): string {
  const t = CFG.tiers[tierIdx(r.stability)];
  const dist = gateDistance(r);
  const marks = [70, 40, 15, ...CFG.closures].map(m => `<span class="mark" style="left:${m}%"></span>`).join('');
  const q = QUESTS[r.quest];
  const qProg = r.quest === 'khao_sat' ? `${r.visitedZones.filter(z => z !== 'quang_truong').length}/${q.target}` : r.backpack.some(c => c.def === 'ho_so') ? 'đã có hồ sơ' : 'chưa có hồ sơ';
  return `<div class="hud">
    <div class="hp" aria-label="Máu">❤ ${Math.max(0, r.hp)}/${r.maxHp}</div>
    <div>
      <div class="stab"><span>Ổn định <b>${r.stability}</b> · ${t.name}</span><div class="bar"><i style="width:${r.stability}%"></i>${marks}</div></div>
      <div class="hudinfo">
        <span>📍 <b>${ZONES[r.loc.zone].name}</b> · ${ZONES[r.loc.zone].stops[r.loc.stop].name}</span>
        <span class="pill teal">Cổng: ${dist < 0 ? 'mất dấu' : dist === 0 ? 'ở đây' : dist + ' bước'}</span>
        ${r.hunter.active && !r.hunter.defeated ? `<span class="pill red">Kẻ săn đuổi: còn ${Math.max(0, r.hunter.distance)} điểm dừng</span>` : ''}
        ${r.follower ? `<span class="pill red">Bầy bướm bám theo</span>` : ''}
        <span>Nhiệm vụ: ${q.name} (${qProg})</span>
      </div>
    </div>
    <div class="row hudbtns">
      <button class="small" ${U('map')}>Bản đồ</button>
      <button class="small" ${U('log')}>Nhật ký</button>
      <button class="small" ${U('saveExit')}>Lưu và thoát</button>
      <button class="small danger" ${U('quit')}>Bỏ cuộc</button>
    </div>
  </div>`;
}

// ---------- điểm dừng ----------
function stopView(r: Run): string {
  const st = stopHere(r); const z = ZONES[r.loc.zone]; const sd = z.stops[r.loc.stop];
  const free = st.picks === 0;
  const full = !hasSpace(r);
  const ws = warnings(r);
  const fores = z.foresee || r.revealClosures ? nextClosures(r, 2) : [];
  let html = `<div class="main"><div class="panel scene"><div class="layer l1"></div><div class="layer l2"></div><div class="content">
    <h2>${esc(sd.name)} <span class="muted" style="font-size:14px">· ${esc(z.name)}</span></h2>
    <div class="muted">${esc(sd.desc)}</div>
    <div class="muted" style="font-size:13px;margin-top:4px">Điểm riêng của khu: ${esc(z.special)}</div>
    ${ws.map(w => `<div class="warn">${esc(w)}</div>`).join('')}
    ${fores.length ? `<div class="info">Thấy trước: ${fores.map(f => ZONES[f].name).join(', ')} sẽ đóng tiếp theo.</div>` : ''}
    ${!isOpen(r, r.loc.zone) ? `<div class="warn">Khu này đã đóng. Bạn vẫn rời đi được qua các lối bên dưới.</div>` : ''}`;
  // sinh vật
  if (st.creature) {
    const e = ENEMIES[st.creature.def];
    if (st.creature.ambush) html += `<div class="thing ambush"><b>Dấu vết phục kích</b><div class="muted">Thứ gì đó đang nấp. Quan sát để lộ rõ và được đánh trước. Nhặt, tìm, ghép ở đây thì nó đánh trước.</div></div>`;
    else html += `<div class="thing creature"><b>${e.name}</b> · máu ${e.hp} · ${e.temperText}
      <div class="muted">${e.temper === 'guard' && st.guardedUid ? 'Nó đang canh một lá ở đây.' : e.temper === 'curious' ? 'Nếu bạn rời đi, nó sẽ bám theo và mạnh dần.' : e.temper === 'shy' ? 'Nó không tấn công. Phong ấn được nếu bạn đủ nhanh.' : ''}</div>
      <div class="row" style="margin-top:6px"><button class="danger small" ${A({ t: 'engage' })}>Chiến đấu (bạn đánh trước)</button></div></div>`;
  }
  // sự kiện
  if (st.event && !st.event.done) {
    const ev = EVENTS[st.event.id];
    html += `<div class="thing event"><b>${ev.title}</b><div>${esc(ev.text)}</div><div class="row" style="margin-top:6px">`;
    ev.choices.forEach((ch, i) => {
      const needCard = ch.ops.find(o => o.op === 'loseCard');
      if (needCard) {
        const any = r.backpack.some(c => cardFilter(c, needCard.filter!));
        html += `<button class="small ${ui.eventSel === i ? 'sel' : ''}" ${any ? U('eventSel', i) : 'disabled'}>${esc(ch.label)}${any ? '' : ' (không có lá phù hợp)'}</button>`;
      } else {
        const why = eventChoiceBlock(r, ch);
        html += `<button class="small" ${why ? 'disabled title="' + esc(why) + '"' : A({ t: 'event', i })}>${esc(ch.label)}${why ? ` (${esc(why)})` : ''}</button>`;
      }
    });
    html += `</div>${ui.eventSel !== null ? `<div class="info">Chọn lá trong balo để trao đi (nút "Trao lá này").</div>` : ''}</div>`;
  }
  // đồ dưới đất
  html += `<h3 style="margin-top:10px">Ở đây (${st.items.length})</h3><div class="cards">`;
  for (const c of st.items) {
    const guarded = st.guardedUid === c.uid && !!st.creature;
    const sfree = st.searchFree.some(g => g.includes(c.uid));
    const isFree = c.free || sfree || free;
    const label = guarded ? 'Nhặt (sinh vật sẽ tấn công)' : isFree ? 'Nhặt (miễn phí)' : `Nhặt (−${CFG.cost.extraPick} ổn định)`;
    let acts = `<button class="small ${guarded ? 'danger' : 'primary'}" ${full ? 'disabled' : A({ t: 'pick', uid: c.uid })}>${full ? 'Balo đầy' : label}</button>`;
    if (ui.merge) acts += mergeButtons(r, c);
    html += instHTML(c, { acts, note: guarded ? 'Đang bị canh giữ' : sfree ? 'Tìm được: nhặt miễn phí 1 lá' : c.free ? 'Rơi lại: nhặt miễn phí' : '' });
  }
  if (!st.items.length) html += `<div class="muted">Không còn gì.</div>`;
  html += `</div>`;
  // hành động
  const sCost = CFG.cost.search[st.searched] ?? 0;
  html += `<div class="row" style="margin-top:12px">
    <button ${st.observed ? 'disabled' : A({ t: 'observe' })}>Quan sát (−${CFG.cost.observe})</button>
    <button ${st.searched >= 2 ? 'disabled' : A({ t: 'search' })}>${st.searched >= 2 ? 'Đã tìm 2 lần' : st.searched === 1 ? `Tìm lần hai (−${sCost}, 1/3 đánh thức sinh vật)` : `Tìm kiếm (−${sCost})`}</button>
    <button ${U('merge')} class="${ui.merge ? 'sel' : ''}">${ui.merge ? 'Huỷ ghép' : `Ghép thẻ (−${CFG.cost.merge})`}</button>
    ${z.hide ? `<button ${r.hideUsed ? 'disabled' : A({ t: 'hide' })}>${r.hideUsed ? 'Đã ẩn nấp' : 'Ẩn nấp (+2 máu, +5 ổn định)'}</button>` : ''}
    ${sd.story ? `<button ${st.storyRead ? 'disabled' : A({ t: 'readStory' })}>${st.storyRead ? 'Đã đọc mảnh truyện' : 'Đọc mảnh truyện'}</button>` : ''}
    ${sd.gateStop ? (r.gateOff === r.loc.zone ? `<button disabled>Cổng đã ngừng hoạt động</button>` : `<button class="primary" ${A({ t: 'signal' })}>Phát tín hiệu gọi cổng</button>`) : ''}
  </div>`;
  if (ui.merge) html += mergeBox(r);
  if (sd.trade && !r.tradeUsed) html += `<div class="info">Sạp đổi đồ: bấm "Đổi" trên một lá trong balo để đổi lấy 1 trong 2 lá cùng độ hiếm (một lần mỗi chuyến).</div>`;
  html += `</div></div>`;
  // balo
  html += `<div class="panel">${backpackHTML(r, 'stop')}</div></div>`;
  // lối đi
  html += `<div class="paths">${r.paths.map((p, i) => pathHTML(r, p, i)).join('')}</div>`;
  return html;
}
function pathHTML(r: Run, p: Path, i: number): string {
  const sign = pathSign(r, p);
  const st = r.stops[key(p.to)];
  const signTxt = sign === 'lap_lanh' ? '✦ Ánh lấp lánh' : sign === 'tieng_tho' ? '∿ Tiếng thở' : sign === 'meo_mo' ? '≈ Không khí méo mó' : '';
  const seeRare = r.equip && CARDS[r.equip.def].fx.equip?.seeRare;
  const closed = !isOpen(r, p.to.zone) && p.to.zone !== r.loc.zone;
  return `<button class="path ${p.compass ? 'compass' : ''}" ${closed ? 'disabled' : A({ t: 'move', i })}>
    <span class="dest">${p.compass ? '➤ ' : ''}${esc(p.label)}</span>
    <span class="muted" style="font-size:13px">${esc(ZONES[p.to.zone].stops[p.to.stop].name)}${st?.visited ? ' · đã đến' : ''}</span>
    <span class="meta"><span>−${moveCost(r, p.to)} ổn định</span>${p.compass ? '<span class="pill teal">La bàn warp</span>' : ''}${signTxt ? `<span class="pill">${signTxt}</span>` : ''}${p.questSign ? '<span class="pill red">! Nhiệm vụ</span>' : ''}${seeRare && p.rareHint ? '<span class="pill">◆ Có thẻ hiếm</span>' : ''}${p.route ? '<span class="pill teal">Tuyến ẩn</span>' : ''}</span>
  </button>`;
}
function mergeButtons(r: Run, c: CardInst): string {
  const m = ui.merge!; const d = CARDS[c.def];
  let h = '';
  if (!m.main && ['don', 'the'].includes(d.type) && !c.merged) h += `<button class="small" ${U('mMain', c.uid)}>Chọn làm lá chính</button>`;
  if (m.main && m.main !== c.uid && !m.sub && d.prop) h += `<button class="small" ${U('mSub', c.uid)}>Chọn làm lá phụ</button>`;
  void r; return h;
}
function mergeBox(r: Run): string {
  const m = ui.merge!; const st = stopHere(r);
  const f = (u?: number) => u === undefined ? undefined : r.backpack.find(c => c.uid === u) || st.items.find(c => c.uid === u);
  const main = f(m.main), sub = f(m.sub);
  let h = `<div class="info"><b>Ghép ký ức.</b> Lá chính (Đòn hoặc Thế) giữ hiệu ứng, giá trị và số lần dùng; lá phụ cho tính chất rồi mất hẳn. Mỗi lá chỉ ghép một lần.<br>`;
  h += `Lá chính: <b>${main ? CARDS[main.def].name : 'chưa chọn'}</b> · Lá phụ: <b>${sub ? CARDS[sub.def].name : 'chưa chọn'}</b>`;
  if (main && sub) {
    const chk = mergeCheck(r, main.uid, sub.uid);
    h += chk.ok ? `<div style="margin-top:6px">Kết quả: <b>${CARDS[main.def].name}</b>: ${esc(mergePreview(main, sub))}</div><div class="row" style="margin-top:6px"><button class="primary small" ${A({ t: 'merge', main: main.uid, sub: sub.uid })}>Xác nhận ghép (−${CFG.cost.merge} ổn định)</button><button class="small" ${U('mReset')}>Chọn lại</button></div>` : `<div class="warn">${esc(chk.why || '')}</div><button class="small" ${U('mReset')}>Chọn lại</button>`;
  }
  return h + '</div>';
}
function backpackHTML(r: Run, ctx: 'stop' | 'gate'): string {
  const st = r.mode === 'stop' ? stopHere(r) : null; const sd = ZONES[r.loc.zone].stops[r.loc.stop];
  let h = `<h3>Balo ${r.backpack.length}/${CFG.backpackSlots}</h3><div class="cards">`;
  for (const c of r.backpack) {
    const d = CARDS[c.def]; let acts = '';
    if (ctx === 'stop' && st) {
      if (ui.eventSel !== null && st.event) {
        const ch = EVENTS[st.event.id].choices[ui.eventSel]; const op = ch.ops.find(o => o.op === 'loseCard');
        if (op && cardFilter(c, op.filter!)) acts += `<button class="small primary" ${A({ t: 'event', i: ui.eventSel, uid: c.uid })}>Trao lá này</button>`;
      }
      if (d.type === 'vat' && d.outside) acts += `<button class="small primary" ${A({ t: 'use', uid: c.uid })}>Dùng</button>`;
      if (d.type === 'trang') acts += `<button class="small" ${A({ t: 'equip', uid: c.uid })}>Đeo</button>`;
      if (sd.trade && !r.tradeUsed && ['thuong', 'hiem', 'cuchiem'].includes(d.rarity)) acts += `<button class="small" ${A({ t: 'tradeOffer', uid: c.uid })}>Đổi</button>`;
      if (ui.merge) acts += mergeButtons(r, c);
      acts += `<button class="small" ${A({ t: 'drop', uid: c.uid })}>Bỏ</button>`;
    }
    if (ctx === 'gate' && ui.burnMode && d.type !== 'nhiemvu') acts += `<button class="small ${ui.burn.includes(c.uid) ? 'sel' : ''}" ${U('burn', c.uid)}>${ui.burn.includes(c.uid) ? 'Bỏ chọn' : 'Đốt'} (${value(c)})</button>`;
    if (ctx === 'gate' && d.fx.flare && !r.gate?.defending) acts += `<button class="small danger" ${A({ t: 'use', uid: c.uid })}>Bắn pháo hiệu</button>`;
    h += instHTML(c, { acts, sel: ui.burn.includes(c.uid) || ui.merge?.main === c.uid || ui.merge?.sub === c.uid });
  }
  for (let i = r.backpack.length; i < CFG.backpackSlots; i++) h += `<div class="card ghost">Ô trống</div>`;
  h += `</div><h3 style="margin-top:10px">Trang bị</h3><div class="cards">`;
  if (r.equip) {
    let acts = ctx === 'stop' ? `<button class="small" ${A({ t: 'unequip' })}>Tháo ra balo</button>` : '';
    if (ctx === 'gate' && ui.burnMode) acts += `<button class="small ${ui.burn.includes(r.equip.uid) ? 'sel' : ''}" ${U('burn', r.equip.uid)}>Đốt (${value(r.equip)})</button>`;
    h += instHTML(r.equip, { acts, note: CARDS[r.equip.def].slot === 'giay' ? 'Mòn 1 lần sau mỗi khu' : 'Mòn 1 lần sau mỗi trận' });
  } else h += `<div class="card ghost">Chưa đeo gì</div>`;
  return h + `</div>`;
}

// ---------- chiến đấu ----------
function intentText(r: Run, c: NonNullable<Run['combat']>, off = 0): string {
  const e = c.enemy!; const it = intentAt(c, off);
  if (it.k === 'atk') return `Tấn công ${enemyAttackValue(r, c, off)}`;
  if (it.k === 'heavy') return `Đánh mạnh ${enemyAttackValue(r, c, off)}${e.interrupted && off === 0 ? ' (đã bị ngắt)' : ''}`;
  if (it.k === 'windup') { const nx = intentAt(c, off + 1); return `Lấy đà: lượt sau đánh ${nx.v}. Gây từ ${CFG.interruptDamage} sát thương lượt này để ngắt`; }
  const shy = ENEMIES[e.def].temper === 'shy';
  return shy && e.turnsAlive + off >= 2 ? 'Ẩn mình, rồi bỏ trốn cuối lượt này' : 'Ẩn mình: chỉ nhận nửa sát thương';
}
function handHTML(r: Run): string {
  const ps = playables(S);
  return `<div class="cards hand">${ps.map(p => cardHTML(p.def, p.inst || null, { off: !p.ok, why: p.ok ? '' : p.why, acts: `<button class="small primary" ${p.ok ? A({ t: 'play', id: p.id }) : 'disabled'}>Đánh</button>` })).join('')}</div>`;
}
function combatStatus(c: NonNullable<Run['combat']>): string {
  const bits: string[] = [];
  if (c.block) bits.push(`Chặn ${c.block}`);
  if (c.reduce) bits.push(`Giảm đòn địch ${c.reduce}`);
  if (c.focus) bits.push(`Đòn kế tiếp +${c.focus}`);
  if (c.doubleNext) bits.push('Đòn kế tiếp đánh hai lần');
  if (c.ink) bits.push(`Đòn kế tiếp +${c.ink}, tính chất Bóng`);
  if (c.stun) bits.push('Địch mất hành động lượt này');
  if (c.evade) bits.push('Tránh hoàn toàn đòn sắp tới');
  if (c.noStab) bits.push('Lượt này không giảm ổn định');
  if (c.activeAn.length) bits.push('Ấn: ' + c.activeAn.map(a => CARDS[a].name).join(', '));
  return bits.join(' · ');
}
function combatView(r: Run): string {
  const c = r.combat!; const e = c.enemy!; const ed = ENEMIES[e.def];
  const thr = ed.seal ? sealThreshold(e) : -1;
  const it = intentAt(c);
  const fores: string[] = [];
  for (let k = 1; c.turn + k <= c.foreseeUntil; k++) fores.push(`Lượt ${c.turn + k}: ${intentText(r, c, k)}`);
  return `<div class="main">
  <div class="panel enemy">
    <div class="shape ${enemyHidden(c) ? 'hidden' : ''}"></div>
    <h2>${e.name}</h2>
    <div class="hpbar" aria-label="Máu địch"><i style="width:${Math.max(0, e.hp) / e.maxHp * 100}%"></i>${thr >= 0 ? `<span class="seal" style="left:${thr / e.maxHp * 100}%"></span>` : ''}</div>
    <div>Máu <b>${Math.max(0, e.hp)}/${e.maxHp}</b>${thr >= 0 ? ` · Ngưỡng phong ấn ≤ <b>${thr}</b>${e.crack ? ' (đã có vết rạn)' : ''}` : ' · Không phong ấn được'}</div>
    <div class="intent ${it.k === 'hide' ? 'calm' : ''}">Sắp làm: ${intentText(r, c)}</div>
    ${fores.length ? `<div class="info">${fores.join('<br>')}</div>` : ''}
    <div class="row" style="justify-content:center"><span class="pill">Điểm yếu: ${PROP_NAME[e.weak]}</span>${e.mutations.map(m => `<span class="pill red">Biến dị: ${mutName(m)}</span>`).join('')}${e.stacks ? `<span class="pill red">Mạnh thêm ${e.stacks}</span>` : ''}${e.weaker ? '<span class="pill">Sinh vật yếu (Yên)</span>' : ''}${r.collapsed ? `<span class="pill red">Sụp đổ: +${c.turn} sát thương</span>` : ''}</div>
    <div class="muted" style="margin-top:6px">${ed.temperText}</div>
    ${c.hunter ? '' : `<div class="muted">Hạ gục: nhận ${CARDS[e.holding!]?.name || 'vật nó giữ'}. Phong ấn: nhận thẻ ${ed.seal ? CARDS[ed.seal].name.replace(' (phong ấn)', '') : ''}, +${CFG.cost.seal} ổn định.</div>`}
  </div>
  <div class="panel">
    <div class="row"><b>Lượt ${c.turn}</b><span class="beats">${Array.from({ length: Math.max(c.beats, 2) }, (_, i) => `<i class="${i < c.beats ? 'on' : ''}"></i>`).join('')}</span><span>${c.beats} nhịp</span>${c.vatUsed ? '<span class="pill">Đã dùng Vật</span>' : ''}</div>
    <div style="margin:6px 0">${combatStatus(c) || '<span class="muted">Chưa có hiệu ứng.</span>'}</div>
    <div class="logbox">${r.msgs.slice(-8).map(m => `<div>${esc(m)}</div>`).join('')}</div>
  </div></div>
  ${handHTML(r)}
  <div class="bottombar"><button class="danger" ${A({ t: 'fleeStart' })} ${fleeOptions(r).length ? '' : 'disabled'}>Bỏ chạy</button><button class="primary" ${A({ t: 'endTurn' })}>Kết thúc lượt</button></div>`;
}

// ---------- giữ cổng ----------
function gateView(r: Run): string {
  const g = r.gate!; const c = g.combat!;
  const sum = ui.burn.reduce((a, u) => { const x = r.backpack.find(cc => cc.uid === u) || (r.equip?.uid === u ? r.equip : null); return a + (x ? value(x) : 0); }, 0);
  const pred = Math.min(CFG.gate.burnMax, Math.floor((g.burnTotal + sum) / CFG.gate.burnPerTurn)) - g.burnReduced;
  let h = `<div class="main"><div class="panel">
    <h2>Giữ ${g.gate === 'dong' ? 'Cổng Đông' : 'Cổng Tây'}</h2>
    <div class="row"><span style="font-size:18px">Còn <b>${g.turnsLeft}</b> lượt</span><span class="beats">${Array.from({ length: CFG.gate.turns }, (_, i) => `<i class="${i < g.turnsLeft ? 'on' : ''}" style="border-color:var(--teal);${i < g.turnsLeft ? 'background:var(--teal)' : ''}"></i>`).join('')}</span></div>
    <div class="intent">Đợt tấn công sắp tới: ${g.wave} sát thương${g.defending && c.waveReduce ? ` (đã đánh lui ${c.waveReduce})` : ''}</div>
    <div>Thanh đốt thẻ: ${g.burnTotal} giá trị · đã nhanh ${g.burnReduced}/${CFG.gate.burnMax} lượt</div>
    <div class="bar" style="margin:6px 0"><i style="width:${Math.min(100, g.burnTotal / (CFG.gate.burnPerTurn * CFG.gate.burnMax) * 100)}%;background:var(--teal)"></i></div>
    <div class="logbox">${r.msgs.slice(-6).map(m => `<div>${esc(m)}</div>`).join('')}</div>`;
  if (g.defending) {
    h += `<div style="margin-top:8px" class="row"><b>Thủ:</b><span class="beats">${Array.from({ length: Math.max(c.beats, 2) }, (_, i) => `<i class="${i < c.beats ? 'on' : ''}"></i>`).join('')}</span> ${combatStatus(c)}</div><div class="muted">Thế chặn đợt tấn công; Đòn đánh lui, giảm nửa số sát thương gây ra.</div></div><div class="panel">${backpackHTML(r, 'gate')}</div></div>${handHTML(r)}<div class="bottombar"><span></span><button class="primary" ${A({ t: 'endTurn' })}>Kết thúc lượt</button></div>`;
    return h;
  }
  h += `<div class="row" style="margin-top:10px">
    <button class="primary" ${A({ t: 'gateDefend' })}>Thủ (dùng 2 nhịp như trong trận)</button>
    <button ${hasSpace(r) ? A({ t: 'gateLoot' }) : 'disabled'}>Lục thêm: nhận 1 lá, chịu trọn đợt này, đợt sau +${CFG.gate.lootBonus}</button>
    <button ${g.burnReduced >= CFG.gate.burnMax ? 'disabled' : U('burnMode')} class="${ui.burnMode ? 'sel' : ''}">${ui.burnMode ? 'Huỷ đốt' : 'Đốt thẻ'}</button>
  </div>`;
  if (ui.burnMode) h += `<div class="info">Chọn lá để đốt (cả món đang đeo). Đã chọn ${sum} giá trị → cổng nhanh hơn ${Math.max(0, pred)} lượt. Bạn vẫn chịu trọn đợt tấn công này.<div class="row" style="margin-top:6px"><button class="primary small" ${ui.burn.length ? A({ t: 'gateBurn', uids: ui.burn }) : 'disabled'}>Đốt các lá đã chọn</button></div></div>`;
  h += `</div><div class="panel">${backpackHTML(r, 'gate')}</div></div>`;
  return h;
}

// ---------- hộp chọn (pending) ----------
function pendingModal(r: Run): string {
  const p = r.pending; if (!p) return '';
  if (p.kind === 'teleport') return modal(`<h2>Lõi warp nứt</h2><p>Chọn khu còn mở để dịch chuyển tới.</p><div class="row">${p.options.map(z => `<button ${A({ t: 'teleport', zone: z })}>${ZONES[z].name}</button>`).join('')}</div>`);
  if (p.kind === 'trade') { const give = r.backpack.find(c => c.uid === p.give)!; return modal(`<h2>Sạp đổi đồ</h2><p>Đổi <b>${CARDS[give.def].name}</b> lấy một trong hai lá:</p><div class="cards">${p.options.map((id, i) => cardHTML(CARDS[id], { uid: -1, def: id, uses: 0 }, { acts: `<button class="small primary" ${A({ t: 'tradePick', i })}>Lấy lá này</button>` })).join('')}</div><div class="row" style="margin-top:10px"><button ${A({ t: 'cancel' })}>Thôi, không đổi</button></div>`); }
  if (p.kind === 'story') { const f = STORY[p.id]; return modal(`<h2>${esc(f.title)}</h2><div class="story">${esc(f.text)}</div><p class="muted">Mảnh truyện đã ghi vào sổ, kể cả khi bạn không về được.</p><button class="primary" ${A({ t: 'ack' })}>Gấp trang lại</button>`); }
  if (p.kind === 'flee') {
    const canHp = r.hp > CFG.flee.hp;
    return modal(`<h2>Bỏ chạy</h2><p>Chạy sang khu kế bên còn mở. Chọn trả giá: mất ${CFG.flee.hp} máu hoặc đánh rơi 1 lá.</p>
      ${p.options.map(z => `<h3>${ZONES[z].name}</h3><div class="row"><button class="danger" ${canHp ? A({ t: 'flee', zone: z, pay: 'hp' }) : 'disabled'}>Mất ${CFG.flee.hp} máu</button>${r.backpack.map(c => `<button class="small" ${A({ t: 'flee', zone: z, pay: c.uid })}>Rơi ${CARDS[c.def].name}</button>`).join('')}</div>`).join('')}
      <div class="row" style="margin-top:10px"><button ${A({ t: 'cancel' })}>Ở lại chiến đấu</button></div>`);
  }
  return '';
}
const modal = (inner: string, closeU = '') => `<div class="overlay"><div class="modal">${inner}${closeU ? `<div class="row" style="margin-top:12px"><button ${U(closeU)}>Đóng</button></div>` : ''}</div></div>`;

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
    return `<g><rect class="zone ${closed ? 'closed' : ''} ${soon.has(z) ? 'soon' : ''}" x="${d.x - 9}" y="${d.y - 5}" width="18" height="10" rx="2"/>
      ${d.gate ? `<circle class="gate ${gates.includes(z) ? '' : 'off'}" cx="${d.x}" cy="${d.y}" r="7.5"/>` : ''}
      <text x="${d.x}" y="${d.y - 0.6}">${d.name}</text>
      <text x="${d.x}" y="${d.y + 3.2}" style="font-size:2.4px">${closed ? 'đã đóng' : soon.has(z) ? 'sắp đóng' : d.gate ? (gates.includes(z) ? (d.gate === 'dong' ? 'Cổng Đông' : 'Cổng Tây') : 'cổng tắt') : r.visitedZones.includes(z) ? 'đã đến' : ''}</text>
      ${r.loc.zone === z ? `<circle class="me" cx="${d.x + 8}" cy="${d.y - 4}" r="1.8"/>` : ''}</g>`;
  }).join('');
  return modal(`<h2>Bản đồ giấc mơ</h2><svg class="mapsvg" viewBox="0 0 100 85" role="img" aria-label="Bản đồ 8 khu">${lines.join('')}${nodes}</svg>
    <div class="row muted" style="font-size:13px"><span>● đỏ: bạn đang ở đây</span><span>Vòng xanh ngọc: cổng còn hoạt động</span><span>Viền đỏ đứt: sắp đóng</span><span>Ổn định ${r.stability}</span></div>`, 'map');
}

// ---------- kết quả ----------
function resultView(): string {
  const res = S.result!;
  const title = res.kind === 'escape' ? 'Cổng mở. Bạn trở về.' : res.kind === 'flare' ? 'Pháo hiệu kéo bạn ra khỏi giấc mơ.' : res.kind === 'dead' ? 'Bạn đã gục trong giấc mơ.' : 'Bạn đã buông tay.';
  let h = `<div class="panel"><h1>${title}</h1>`;
  h += `<div class="muted">${res.moves} điểm dừng · ${res.fights} trận · ổn định còn ${res.stability} · máu ${res.hp}</div>`;
  if (res.kind === 'escape') h += `<div class="${res.questDone ? 'info' : 'warn'}">Nhiệm vụ "${esc(res.questName)}": ${res.questDone ? `hoàn thành, nhận ${res.reward} nguyên liệu` : 'chưa hoàn thành'}.</div>`;
  else h += `<div class="warn">Mất toàn bộ thẻ nhặt được và lá mang theo. Bộ sưu tập và phần truyện đã mở vẫn còn.</div>`;
  for (const f of res.storyNew) h += `<h3>Mảnh truyện: ${esc(STORY[f].title)}</h3><div class="story">${esc(STORY[f].text)}</div>`;
  if (res.maxKeep > 0) {
    h += `<h2 style="margin-top:12px">Chọn tối đa ${res.maxKeep} lá mang về (${ui.keep.length}/${res.maxKeep})</h2><p class="muted">Hiện thực chỉ chịu được một lượng nhỏ ký ức. Các lá còn lại sẽ mất.</p><div class="cards">`;
    for (const c of res.pool) { const on = ui.keep.includes(c.uid); h += instHTML(c, { sel: on, acts: `<button class="small ${on ? 'sel' : 'primary'}" ${U('keep', c.uid)}>${on ? 'Bỏ chọn' : 'Mang về'}</button>`, note: !S.profile.collection[c.def] ? 'Mới: sẽ ghi vào bộ sưu tập' : c.uses === 0 && !S.profile.collection[c.def].intact ? 'Bản nguyên vẹn đầu tiên' : '' }); }
    if (!res.pool.length) h += `<div class="muted">Không có lá nào.</div>`;
    h += `</div>`;
  }
  h += `<div class="row" style="margin-top:12px"><button class="primary" ${A({ t: 'keep', uids: ui.keep })}>${res.maxKeep ? 'Xác nhận và về nhà' : 'Về nhà'}</button></div></div>`;
  return h;
}
function summaryView(): string {
  const sm = S.summary!;
  let h = `<div class="panel"><h1>Về tới nhà</h1>`;
  if (sm.kept.length) h += `<p>Mang về: ${sm.kept.map(c => `<b>${CARDS[c.def].name}</b>`).join(', ')}.</p>`;
  for (const id of sm.newCollect) h += `<div class="info">Bộ sưu tập ghi thêm: <b>${CARDS[id].name}</b>${sm.intactNew.includes(id) ? ' (nguyên vẹn)' : ''}. <i>${esc(CARDS[id].mem || '')}</i></div>`;
  for (const id of sm.intactNew.filter(x => !sm.newCollect.includes(x))) h += `<div class="info">Có thêm dấu nguyên vẹn: <b>${CARDS[id].name}</b>.</div>`;
  if (sm.kept.length) h += `<p class="muted">Ngoài cửa sổ, có một thứ nhỏ đã khác đi: ${esc(realityLine(sm.kept[0].def))}</p>`;
  return h + `<button class="primary" ${A({ t: 'ack' })}>Tiếp tục</button></div>`;
}
function realityLine(def: string): string {
  const p = CARDS[def].prop;
  return p === 're' ? 'một mầm cây nhú lên giữa khe gạch.' : p === 'sang' ? 'ngọn đèn đầu ngõ sáng lâu hơn mọi khi.' : p === 'bong' ? 'con mèo đen hàng xóm ngồi chờ ở bậc cửa.' : p === 'suong' ? 'sáng nay có sương, dù trời đang hè.' : 'ai đó gọi đúng tên một người đã bị quên.';
}

// ---------- nhà ----------
function homeView(): string {
  const p = S.profile;
  let h = `<div class="panel"><div class="row"><h1 class="grow">Thẻ bài đi săn · Nhà của lữ khách</h1><span class="pill">Nguyên liệu: <b>${p.materials}</b></span></div>
    <div class="muted">Chuyến đã đi: ${p.runs} · rút thành công ${p.escapes} · pháo hiệu ${p.flares} · gục ${p.deaths} · bộ sưu tập ${Object.keys(p.collection).length}/${COLLECTIBLE_IDS.length} · truyện ${p.story.length}/3</div></div>
    <div class="tabs" style="margin-top:10px">${([['prep', 'Chuẩn bị'], ['kho', `Kho (${p.storage.length})`], ['bst', 'Bộ sưu tập'], ['truyen', 'Truyện']] as const).map(([k, n]) => `<button class="${ui.tab === k ? 'on' : ''}" ${U('tab', k)}>${n}</button>`).join('')}</div><div class="panel">`;
  if (ui.tab === 'prep') {
    h += `<h2>Nhiệm vụ chuyến này</h2><div class="row">${Object.entries(QUESTS).map(([k, q]) => `<button class="${S.homeQuest === k ? 'sel primary' : ''}" ${A({ t: 'setQuest', q: k })}><b>${q.name}:</b> ${esc(q.title)} (+${q.reward} nguyên liệu)</button>`).join('')}</div>
      <p class="muted">${esc(QUESTS[S.homeQuest].text)}</p>
      <h2>Lá mang theo từ kho (tối đa 1)</h2>`;
    if (!p.storage.length) h += `<p class="muted">Kho còn trống. Mỗi chuyến bạn luôn có 5 thẻ cơ bản và 1 Thẻ trống.</p>`;
    else h += `<div class="cards">${p.storage.map(c => instHTML(c, { sel: S.homeBring === c.uid, acts: `<button class="small ${S.homeBring === c.uid ? 'sel' : ''}" ${A({ t: 'setBring', uid: S.homeBring === c.uid ? null : c.uid })}>${S.homeBring === c.uid ? 'Bỏ chọn' : 'Mang theo'}</button>` })).join('')}</div>`;
    h += `<h2 style="margin-top:12px">Thẻ cơ bản (luôn có, không chiếm ô balo)</h2><div class="cards">${Object.values(BASIC).map(b => cardHTML(b, null)).join('')}</div>
      <div class="row" style="margin-top:14px"><button class="primary" style="min-width:240px;min-height:56px" ${A({ t: 'startRun' })}>Bước qua cổng warp</button>
      <label class="row muted"><input type="checkbox" ${document.body.classList.contains('calm') ? 'checked' : ''} ${U('calm')}> Tắt chuyển động</label>
      <button class="small" ${U('reset')}>Xoá hết và chơi lại từ đầu</button></div>`;
  }
  if (ui.tab === 'kho') {
    h += `<h2>Kho thẻ</h2><p class="muted">Sửa: lữ khách ghi chép lại ký ức để giữ phong ấn, tốn nguyên liệu bằng phần giá trị đã mất. Tháo: nhận nguyên liệu bằng giá trị hiện tại.</p><div class="cards">`;
    for (const c of p.storage) { const cost = fullValue(c) - value(c); h += instHTML(c, { acts: `<button class="small" ${c.uses > 0 && p.materials >= cost ? A({ t: 'repair', uid: c.uid }) : 'disabled'}>${c.uses > 0 ? `Sửa (${cost})` : 'Còn nguyên'}</button><button class="small danger" ${A({ t: 'dismantle', uid: c.uid })}>Tháo (+${value(c)})</button>` }); }
    if (!p.storage.length) h += `<p class="muted">Chưa có lá nào. Lá mang về từ cổng sẽ nằm ở đây.</p>`;
    h += `</div>`;
  }
  if (ui.tab === 'bst') {
    h += `<h2>Bộ sưu tập ${Object.keys(p.collection).length}/${COLLECTIBLE_IDS.length}</h2><p class="muted">Lá mang về lần đầu được ghi vĩnh viễn. Mang về bản còn nguyên thì có dấu nguyên vẹn ✓.</p><div class="coll">`;
    for (const id of COLLECTIBLE_IDS) { const e = p.collection[id]; const d = CARDS[id]; h += e ? `<div class="have" title="${esc(d.mem || '')}"><b>${esc(d.name)}</b><br>${TYPE_NAME[d.type]} · ${RARITY_NAME[d.rarity]}${e.intact ? ' · nguyên vẹn ✓' : ''}<br><i>${esc(d.mem || '')}</i></div>` : `<div>??? <span class="muted">${TYPE_NAME[d.type]} · ${RARITY_NAME[d.rarity]}</span></div>`; }
    h += `</div>`;
  }
  if (ui.tab === 'truyen') {
    h += `<h2>Mảnh truyện</h2>`;
    for (const [k, f] of Object.entries(STORY)) h += p.story.includes(k) ? `<h3>${esc(f.title)} <span class="muted">· ${esc(f.where)}</span></h3><div class="story">${esc(f.text)}</div>` : `<h3 class="muted">Chưa mở · gợi ý: ${esc(f.where)}</h3>`;
  }
  return h + `</div>`;
}
function titleView(): string {
  return `<div class="panel" style="max-width:640px;margin:40px auto;text-align:center"><h1>Thẻ bài đi săn</h1><p class="muted">Bạn đang có một chuyến đi dở trong giấc mơ.</p>
    <div class="row" style="justify-content:center"><button class="primary" style="min-width:220px" ${U('continue')}>Tiếp tục chuyến đi</button></div></div>`;
}

// ---------- vẽ ----------
function render() {
  const app = document.getElementById('app')!;
  const r = S.run;
  document.body.classList.remove('tier-yen', 'tier-xao', 'tier-ran', 'tier-sup');
  if (r && S.screen === 'run') document.body.classList.add('tier-' + CFG.tiers[tierIdx(r.stability)].id);
  let h = `<div class="rotate info">Màn hình ngang dễ chơi hơn. Hãy xoay ngang điện thoại.</div>`;
  if (S.screen === 'run' && ui.title) h += titleView();
  else if (S.screen === 'home') h += homeView();
  else if (S.screen === 'result') h += resultView();
  else if (S.screen === 'summary') h += summaryView();
  else if (r) {
    const tip = tipFor();
    h += hud(r);
    if (tip) h += `<div class="tip"><span class="grow">💡 ${esc(tip[1])}</span><button class="small" ${U('tip', tip[0])}>Đã hiểu</button></div>`;
    h += r.mode === 'combat' ? combatView(r) : r.mode === 'gate' ? gateView(r) : stopView(r);
    h += pendingModal(r);
    if (ui.map) h += mapModal(r);
    if (ui.log) h += modal(`<h2>Nhật ký chuyến đi</h2><div class="logbox" style="max-height:60vh">${r.msgs.map(m => `<div>${esc(m)}</div>`).join('')}</div><div class="row" style="margin-top:8px"><button class="small" ${U('export')}>Tải nhật ký hành động (JSON)</button></div>`, 'log');
    if (ui.confirmQuit) h += modal(`<h2>Bỏ cuộc?</h2><p>Bạn sẽ mất toàn bộ thẻ nhặt được và lá mang theo. Bộ sưu tập và truyện đã mở vẫn giữ.</p><div class="row"><button class="danger" ${A({ t: 'giveUp' })}>Bỏ cuộc</button><button ${U('quit')}>Chơi tiếp</button></div>`);
  }
  if (ui.toast) h += `<div class="toast" role="alert">${esc(ui.toast)}</div>`;
  app.innerHTML = h;
}

function onUi(k: string, v: any) {
  switch (k) {
    case 'map': ui.map = !ui.map; break;
    case 'log': ui.log = !ui.log; break;
    case 'saveExit': save(); ui.title = true; break;
    case 'continue': ui.title = false; break;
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
    case 'calm': document.body.classList.toggle('calm'); localStorage.setItem(CALM, document.body.classList.contains('calm') ? '1' : '0'); break;
    case 'reset': if (confirm('Xoá toàn bộ tiến trình?')) { localStorage.removeItem(SAVE); localStorage.removeItem(TIPS); seenTips.length = 0; S = newGame((Math.random() * 2 ** 31) >>> 0); save(); } break;
    case 'export': { const blob = new Blob([JSON.stringify({ seed: S.run?.seed, log: S.log }, null, 1)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `nhat-ky-${S.run?.seed}.json`; a.click(); break; }
  }
  render();
}

document.addEventListener('click', ev => {
  const el = (ev.target as HTMLElement).closest('[data-a],[data-u]') as HTMLElement | null;
  if (!el || (el as HTMLButtonElement).disabled) return;
  if (el.dataset.a) {
    const a = JSON.parse(el.dataset.a) as Action;
    // dọn trạng thái giao diện tạm sau mỗi hành động
    if (a.t !== 'merge' || true) { if (['merge', 'move', 'pick', 'drop', 'engage', 'observe', 'search'].includes(a.t)) ui.merge = null; }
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
void [ZONE_IDS, key];
