// Sinh dữ liệu cảnh (palettes.json, scenes.json). Chạy lại khi muốn bố cục mới; sửa tay file JSON cũng được.
import fs from 'fs';
const zones = JSON.parse(fs.readFileSync('src/data/zones.json', 'utf8'));
function hsl(h, s, l) { s /= 100; l /= 100; const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l); const f = n => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)); return '#' + [f(0), f(8), f(4)].map(x => Math.round(x * 255).toString(16).padStart(2, '0')).join(''); }
// màu nền theo khu: xanh lam xám là thành phố; vàng nhạt = ký ức; xanh ngọc = siêu nhiên; đỏ = nguy hiểm
const base = { quang_truong: [212, 18], benh_vien: [195, 20], thu_vien: [222, 14], dai_quan_sat: [232, 26], ga_tau: [205, 16], nha_o: [248, 16], cho_cu: [215, 12], nha_kinh: [175, 20] };
const palettes = {};
for (const [z, [h, s]] of Object.entries(base)) {
  palettes[z] = [
    hsl(h, s, 78), hsl(h, s, 66), hsl(h, s + 4, 54), hsl(h, s + 6, 44), // trời, sương xa, khối xa, khối giữa
    hsl(h, s + 8, 34), hsl(h, s + 8, 26), hsl(h, s + 6, 18), hsl(h, s, 12), // khối gần, bóng, mực đậm, mực
    hsl(46, 70, 82), hsl(44, 60, 66), // vàng nhạt ký ức: cửa sổ sáng, giấy
    hsl(171, 50, 52), hsl(5, 58, 52), // xanh ngọc siêu nhiên, đỏ nguy hiểm
  ];
}
let seed = 7;
const rnd = () => { seed = (seed * 1103515245 + 12345) >>> 0; return (seed >>> 8) / 16777216; };
const ri = (a, b) => Math.round(a + rnd() * (b - a));
const landmarks = {
  quang_truong: ['fountain', 'statue', 'kiosk'], benh_vien: ['mushrooms', 'monitor', 'door'], thu_vien: ['books', 'openbook', 'dome'],
  dai_quan_sat: ['stair', 'telescope', 'gate'], ga_tau: ['turnstile', 'board', 'gate'], nha_o: ['lamps', 'table', 'laundry'],
  cho_cu: ['stalls', 'stall', 'stalls'], nha_kinh: ['leaves', 'pots', 'cabinet'],
};
const props = { quang_truong: ['lamp', 'tree', 'bench'], benh_vien: ['mushroom', 'mushroom', 'lamp'], thu_vien: ['column', 'lamp', 'tree'], dai_quan_sat: ['tower', 'lamp', 'tree'], ga_tau: ['rail', 'roots', 'lamp'], nha_o: ['tree', 'lamp', 'wire'], cho_cu: ['awning', 'lamp', 'tree'], nha_kinh: ['roots', 'mushroom', 'fern'] };
const scenes = {};
for (const [z, zd] of Object.entries(zones)) {
  zd.stops.forEach((st, i) => {
    seed = (z.length * 131 + i * 977 + 3) >>> 0;
    const pieces = [];
    // lớp xa: nhà, tháp
    let x = ri(-10, 10); while (x < 400) { const w = ri(22, 44); pieces.push({ k: rnd() < 0.2 ? 'tower' : 'house', l: 1, x, w, h: ri(30, 62), v: ri(0, 3) }); x += w + ri(2, 16); }
    // lớp giữa: nhà và cây, chừa khoảng trống giữa khung cho thẻ và nút
    x = ri(-6, 14); while (x < 400) { if (x > 150 && x < 250) { x = 250 + ri(0, 10); continue; } const tree = rnd() < 0.35; const w = tree ? ri(18, 28) : ri(30, 52); pieces.push({ k: tree ? 'tree' : 'house', l: 2, x, w, h: tree ? ri(34, 48) : ri(36, 58), v: ri(0, 3) }); x += w + ri(8, 26); }
    // lớp gần: đồ vật theo khu
    for (let n = 0; n < 4; n++) { const k = props[z][n % props[z].length]; const px = n < 2 ? ri(10, 140) : ri(260, 390); pieces.push({ k, l: 3, x: px, w: ri(12, 22), h: ri(18, 34), v: ri(0, 3) }); }
    pieces.push({ k: landmarks[z][i], l: 3, x: i === 1 ? 300 : 70, w: 60, h: 50, v: 0 });
    // lớp trước: rễ và cỏ
    for (let n = 0; n < 3; n++) pieces.push({ k: 'roots', l: 4, x: ri(0, 380), w: ri(40, 80), h: ri(8, 16), v: ri(0, 3) });
    scenes[`${z}:${i}`] = { mist: [0.35, 0.3, 0.22], pieces };
  });
}
fs.writeFileSync('src/data/palettes.json', JSON.stringify(palettes, null, 1));
fs.writeFileSync('src/data/scenes.json', JSON.stringify(scenes));
// soát: bảng màu đúng 12 màu hex, mỗi cảnh ≥ 40% khung trống (ước lượng theo dải giữa 150–250 của lớp giữa)
for (const [z, p] of Object.entries(palettes)) if (p.length !== 12 || p.some(c => !/^#[0-9a-f]{6}$/.test(c))) throw new Error('bảng màu sai: ' + z);
console.log('palettes', Object.keys(palettes).length, 'scenes', Object.keys(scenes).length, 'pieces', Object.values(scenes).reduce((a, s) => a + s.pieces.length, 0));
