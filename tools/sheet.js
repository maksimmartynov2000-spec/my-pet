// Лист всех значков — посмотреть глазами: node tools/sheet.js → .work/icons.png
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const ctx = {};
vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'src/js/20-icons.js'), 'utf8') + '\nthis.ICONS = ICONS; this.ICON_PICK = ICON_PICK;', ctx);
const COLORS = ['#FF9EBB', '#9CCBFF', '#C9B6FF', '#8FE3C4', '#FFC89C', '#FFE08A', '#FF9F92', '#DADEE8'];
const names = Object.keys(ctx.ICONS);
const cell = (n, i) => `<div class="c"><div class="b" style="color:${COLORS[i % COLORS.length]}"><svg viewBox="0 0 24 24">${ctx.ICONS[n]}</svg></div><span>${n}</span></div>`;
const html = `<!doctype html><meta charset="utf-8"><style>
body{margin:0;background:#15161A;color:#A3A7B3;font:12px -apple-system,system-ui,sans-serif;padding:20px;width:1100px}
.g{display:grid;grid-template-columns:repeat(10,1fr);gap:14px}
.c{display:flex;flex-direction:column;align-items:center;gap:6px}
.b{width:84px;height:84px;border-radius:26px;display:grid;place-items:center;background:color-mix(in srgb,currentColor 16%,#24262D)}
svg{width:52px;height:52px;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}
svg .f{fill:currentColor;fill-opacity:.22} svg .t{fill:currentColor;fill-opacity:.22;stroke:none} svg .d{fill:currentColor;stroke:none}
h3{color:#fff;margin:18px 0 10px}
.s .b{width:44px;height:44px;border-radius:14px} .s svg{width:24px;height:24px}
</style><h3>Крупно</h3><div class="g">${names.map(cell).join('')}</div><h3>В размер приложения</h3><div class="g s">${names.map(cell).join('')}</div>`;
(async () => {
  const { chromium } = require('playwright');
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1140, height: 800 }, deviceScaleFactor: 2 });
  await p.setContent(html);
  await p.screenshot({ path: path.join(ROOT, '.work/icons.png'), fullPage: true });
  await b.close();
  console.log(names.length + ' значков → .work/icons.png');
})();
