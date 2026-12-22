// Рисует значок приложения кодом заставки (tools/icon-draw.js) — рыжая лапа на клубке.
// Запуск: node tools/icons.js   (нужен Playwright). Меняется значок — поднять номер в CACHE (sw.js).
// Пишет: apple-touch-icon.png (180), icon-192.png, icon-512.png, icon-maskable-512.png
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..'), D = path.join(ROOT, 'src', 'splash');
const src = fs.readdirSync(D).sort().filter((f) => f < '70').map((f) => fs.readFileSync(path.join(D, f), 'utf8')).join('\n');
const draw = fs.readFileSync(path.join(__dirname, 'icon-draw.js'), 'utf8');
(async () => {
  const browser = await chromium.launch(), page = await browser.newPage();
  page.on('pageerror', (e) => { console.error(String(e)); process.exitCode = 1; });
  await page.setContent('<body></body>');
  const keep = 'const G0=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,o){return G0.call(this,t,t==="webgl"?{...o,preserveDrawingBuffer:true}:o)};';
  await page.addScriptTag({ content: keep + 'window.ICON=(()=>{' + src + '\n' + draw + '\nreturn icon})();' });
  for (const [file, size, k] of [['apple-touch-icon.png', 180, 1], ['icon-192.png', 192, 1], ['icon-512.png', 512, 1], ['icon-maskable-512.png', 512, 0.8]]) {
    const png = await page.evaluate(async ([s, k2]) => { // уменьшаем вдвое за шаг — чётко и без ряби
      const im = new Image(); im.src = window.ICON(k2); await im.decode();
      let c = document.createElement('canvas'); c.width = c.height = 1024; c.getContext('2d').drawImage(im, 0, 0);
      for (let w = 1024; w > s;) { const n = Math.max(s, w / 2), d = document.createElement('canvas'); d.width = d.height = n; const x = d.getContext('2d', { alpha: false }); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, n, n); c = d; w = n; }
      return c.toDataURL('image/png');
    }, [size, k]);
    fs.writeFileSync(path.join(ROOT, file), Buffer.from(png.split(',')[1], 'base64'));
    console.log(file, size, Math.round(fs.statSync(path.join(ROOT, file)).size / 1024) + ' КБ');
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
