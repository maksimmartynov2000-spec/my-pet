// Рисует фактуры для оформления приложения кодом заставки (нитка, клубок, пол с тёплым светом) → src/art.css (картинки внутри).
// Запуск: node tools/art.js   (нужен Playwright). После правки — python3 tools/build.py.
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..'), D = path.join(ROOT, 'src', 'splash');
const src = fs.readdirSync(D).sort().filter((f) => f < '70').map((f) => fs.readFileSync(path.join(D, f), 'utf8')).join('\n');
const draw = fs.readFileSync(path.join(__dirname, 'art-draw.js'), 'utf8');
(async () => {
  const browser = await chromium.launch(), page = await browser.newPage();
  page.on('pageerror', (e) => { console.error(String(e)); process.exitCode = 1; });
  await page.setContent('<body></body>');
  const keep = 'const G0=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,o){return G0.call(this,t,t==="webgl"?{...o,alpha:true,preserveDrawingBuffer:true}:o)};';
  await page.addScriptTag({ content: keep + 'window.ART=(()=>{' + src + '\n' + draw + '\nreturn art})();' });
  const out = await page.evaluate(() => window.ART());
  let css = '/* Фактуры — рисует tools/art.js, руками не править */\n:root {\n';
  for (const [k, v] of Object.entries(out)) { css += '  --t-' + k + ': url("' + v + '");\n'; console.log(k, Math.round(v.length / 1024) + ' КБ'); }
  fs.writeFileSync(path.join(ROOT, 'src', 'art.css'), css + '}\n');
  await browser.close();
})();
