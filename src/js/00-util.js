// Мелочи: поиск элементов, хранилище на устройстве (ключи «bkv:…»), номера записей.
const $ = (s, el) => (el || document).querySelector(s);
const $$ = (s, el) => [...(el || document).querySelectorAll(s)];
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ESC[c]);
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

const store = {
  get(k, def) {
    try { const v = localStorage.getItem('bkv:' + k); return v == null ? def : JSON.parse(v); } catch (e) { return def; }
  },
  set(k, v) {
    try { localStorage.setItem('bkv:' + k, JSON.stringify(v)); return true; } catch (e) { return false; }
  },
  del(k) { try { localStorage.removeItem('bkv:' + k); } catch (e) { /* нет хранилища */ } },
};

const ID_ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
function newId(n) {
  const a = new Uint8Array(n || 10);
  crypto.getRandomValues(a);
  let s = '';
  for (const x of a) s += ID_ABC[x % ID_ABC.length];
  return s;
}
const todayStr = () => Core.localDate(new Date());
const nowTime = () => Core.localTime(new Date());
const deviceTz = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { return ''; } };

// Где открыто приложение — от этого зависит, как включаются уведомления.
const IS_IOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const IS_STANDALONE = () => (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
const REDUCED = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

// Цвета категорий: 41 готовый — тёплые, природные, холодные и розовые (решение от 20.12.2026 «побольше разных»), и свой любой.
// Имена первых — прежние (по ним цвет хранится в журнале), значения — новые.
const COLORS = [ // ключи только дописывать: по ним категории хранят цвет; порядок — как в выборе (по 7 в ряд на iPhone)
  ['pink', '#FF9A52', 'Рыжий'], ['pumpkin', '#EC8540', 'Тыква'], ['apricot', '#FFB06A', 'Абрикос'], ['amber', '#F2A93B', 'Янтарь'], ['peach', '#FFC08F', 'Персик'], ['coral', '#EE7C5C', 'Терракота'], ['rust', '#D2643F', 'Ржавчина'],
  ['brick', '#C55548', 'Кирпич'], ['clay', '#DB8B67', 'Глина'], ['yellow', '#FFD173', 'Мёд'], ['mustard', '#E2B33F', 'Горчица'], ['quince', '#DCC860', 'Айва'], ['wheat', '#EFD7A4', 'Пшеница'], ['blue', '#F3E3C8', 'Крем'],
  ['sand', '#D9BE93', 'Песок'], ['snow', '#C9B5A3', 'Латте'], ['lilac', '#D69A5E', 'Карамель'], ['cinnamon', '#BC7449', 'Корица'], ['cocoa', '#A97C5D', 'Какао'], ['choco', '#8E5F48', 'Шоколад'], ['stone', '#A9A397', 'Камень'],
  ['lime', '#BFD86A', 'Лайм'], ['mint', '#C7C69A', 'Олива'], ['sage', '#A8BC8E', 'Шалфей'], ['moss', '#8EA267', 'Мох'], ['fern', '#6F9B6C', 'Папоротник'], ['pine', '#7FA38E', 'Хвоя'], ['aqua', '#8FDBC0', 'Мята'],
  ['teal', '#52C2B4', 'Бирюза'], ['ice', '#C4E6F4', 'Лёд'], ['sky', '#9DD3F2', 'Небо'], ['azure', '#79B5F0', 'Голубой'], ['cobalt', '#6390E8', 'Синий'], ['indigo', '#8589E8', 'Индиго'], ['lavender', '#B9A9F2', 'Лаванда'],
  ['violet', '#9E7DE2', 'Фиалка'], ['orchid', '#D48BDA', 'Орхидея'], ['rose', '#F4A3BD', 'Розовый'], ['raspb', '#E06A92', 'Малина'], ['berry', '#B9707A', 'Брусника'], ['plum', '#A98591', 'Слива']];
const COLOR = Object.fromEntries(COLORS.map((c) => [c[0], c[1]]));
// цвет — ключ из COLORS или свой «#RRGGBB» (выбран в палитре телефона)
const colorVal = (v) => (typeof v === 'string' && (COLOR[v] || (/^#[0-9a-f]{6}$/i.test(v) ? v : ''))) || '';
const colorOf = (cat) => colorVal(cat && cat.color) || COLOR.pink;
const isPale = (hex) => { const n = parseInt(hex.slice(1), 16); return (n >> 16) * 0.3 + (n >> 8 & 255) * 0.59 + (n & 255) * 0.11 > 138; }; // на светлой плитке значок тёмный, на тёмной — кремовый
// цвет значка в календаре: свой (mc) или как у категории
const markColor = (cat) => colorVal(cat && cat.mc) || colorOf(cat);
