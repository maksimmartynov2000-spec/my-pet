// Рисует значок приложения — рыжая кошачья лапка на тёмном фоне с розово-голубым кольцом.
// Запуск: node tools/icons.js   (нужен Playwright)
// Пишет: apple-touch-icon.png (180), icon-192.png, icon-512.png, icon-maskable-512.png
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..');

// k — во сколько раз рисунок меньше поля (у «маскируемого» значка края обрезаются — рисунок мельче)
function svg(size, k) {
  const paw = `
    <g fill="url(#fur)">
      <ellipse cx="36" cy="94" rx="26" ry="32" transform="rotate(-28 36 94)"/>
      <ellipse cx="79" cy="46" rx="28" ry="37" transform="rotate(-9 79 46)"/>
      <ellipse cx="141" cy="46" rx="28" ry="37" transform="rotate(9 141 46)"/>
      <ellipse cx="184" cy="94" rx="26" ry="32" transform="rotate(28 184 94)"/>
      <path d="M110 82c44 0 80 28 80 66 0 32-28 52-80 52s-80-20-80-52c0-38 36-66 80-66z"/>
    </g>
    <g fill="url(#pad)">
      <ellipse cx="37" cy="90" rx="13" ry="17" transform="rotate(-28 37 90)"/>
      <ellipse cx="79" cy="43" rx="14" ry="19" transform="rotate(-9 79 43)"/>
      <ellipse cx="141" cy="43" rx="14" ry="19" transform="rotate(9 141 43)"/>
      <ellipse cx="183" cy="90" rx="13" ry="17" transform="rotate(28 183 90)"/>
      <path d="M110 104c24 0 44 18 44 39 0 15-11 24-25 24-8 0-12-3.5-19-3.5S99 167 91 167c-14 0-25-9-25-24 0-21 20-39 44-39z"/>
    </g>
    <g fill="#fff" opacity=".35"><ellipse cx="73" cy="34" rx="5" ry="7" transform="rotate(-12 73 34)"/><ellipse cx="135" cy="34" rx="5" ry="7" transform="rotate(4 135 34)"/><ellipse cx="96" cy="120" rx="9" ry="6" transform="rotate(-24 96 120)"/></g>`;
  const s = 1.36 * k; // лапка 220×200 в поле 512
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2E241C"/><stop offset="1" stop-color="#16120F"/></linearGradient>
    <linearGradient id="ring" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFD173"/><stop offset=".5" stop-color="#FFA85E"/><stop offset="1" stop-color="#F4855A"/></linearGradient>
    <radialGradient id="fur" cx=".5" cy=".35" r=".75"><stop offset="0" stop-color="#FFC27F"/><stop offset=".6" stop-color="#F7A65A"/><stop offset="1" stop-color="#E5822F"/></radialGradient>
    <linearGradient id="pad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFCDBE"/><stop offset="1" stop-color="#F2967F"/></linearGradient>
  </defs>
  <rect width="512" height="512" fill="url(#bg)"/>
  <circle cx="256" cy="256" r="${190 * k}" fill="none" stroke="url(#ring)" stroke-width="${14 * k}" stroke-linecap="round" stroke-dasharray="${2 * k} ${31.2 * k}" opacity=".95"/>
  <g transform="translate(${256 - 110 * s} ${262 - 110 * s}) scale(${s})">${paw}</g>
</svg>`;
}

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  for (const [file, size, k] of [['apple-touch-icon.png', 180, 1], ['icon-192.png', 192, 1], ['icon-512.png', 512, 1], ['icon-maskable-512.png', 512, 0.78]]) {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent('<style>html,body{margin:0;background:#16120F}svg{display:block}</style>' + svg(size, k));
    await page.screenshot({ path: path.join(ROOT, file), clip: { x: 0, y: 0, width: size, height: size } });
    console.log(file, size);
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
