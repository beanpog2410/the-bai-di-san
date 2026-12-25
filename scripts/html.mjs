// Ghi index.html (gốc và docs/) với mã băm để trình duyệt không giữ bản cũ.
import fs from 'fs'; import crypto from 'crypto';
const h = crypto.createHash('sha1').update(fs.readFileSync('docs/app.js')).update(fs.readFileSync('docs/app.css')).digest('hex').slice(0, 8);
const src = fs.readFileSync('public/index.html', 'utf8');
fs.writeFileSync('docs/index.html', src.replace('app.css', `app.css?v=${h}`).replace('app.js', `app.js?v=${h}`));
fs.writeFileSync('index.html', src.replace('href="app.css"', `href="docs/app.css?v=${h}"`).replace('src="app.js"', `src="docs/app.js?v=${h}"`));
console.log('index.html v=' + h);
