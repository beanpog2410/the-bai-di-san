// Bản v1 (TypeScript): ghi docs/v1/index.html với mã băm để trình duyệt không giữ bản cũ.
// Trang chính: chép bản "Đi săn ký ức" từ game/ sang docs/, và ghi index.html ở gốc trỏ vào docs/ (Pages phục vụ từ gốc nhánh main).
import fs from 'fs'; import crypto from 'crypto';
const h = crypto.createHash('sha1').update(fs.readFileSync('docs/v1/app.js')).update(fs.readFileSync('docs/v1/app.css')).digest('hex').slice(0, 8);
const src = fs.readFileSync('public/index.html', 'utf8');
fs.writeFileSync('docs/v1/index.html', src.replace('app.css', `app.css?v=${h}`).replace('app.js', `app.js?v=${h}`));
fs.cpSync('game', 'docs', { recursive: true });
const g = crypto.createHash('sha1').update(fs.readFileSync('game/core.js')).update(fs.readFileSync('game/ui.js')).digest('hex').slice(0, 8);
let page = fs.readFileSync('game/index.html', 'utf8').replace('src="core.js"', `src="core.js?v=${g}"`).replace('src="ui.js"', `src="ui.js?v=${g}"`);
// Tranh thẻ là một tấm lưới: ảnh cũ trong bộ nhớ đệm đi với lưới mới sẽ hiện sai tranh, nên cũng cần mã băm.
const t = crypto.createHash('sha1').update(fs.readFileSync('game/img/the.jpg')).digest('hex').slice(0, 8);
page = page.replace('the.jpg', `the.jpg?v=${t}`);
fs.writeFileSync('docs/index.html', page);
fs.writeFileSync('index.html', page.replace('<head>', '<head><base href="docs/">'));
console.log('v1 v=' + h + ' · trang chính v=' + g);
