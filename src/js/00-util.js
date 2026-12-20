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

// Цвета категорий — тёплые: рыжий, персиковый, мёд, терракота, карамель, крем, олива, латте (решение от 20.12.2026).
// Имена — прежние (по ним цвет хранится в журнале), значения — новые.
const COLORS = [ // ключи только дописывать: по ним категории хранят цвет; порядок — как в выборе
  ['pink', '#FF9A52', 'Рыжий'], ['pumpkin', '#EC8540', 'Тыква'], ['apricot', '#FFB06A', 'Абрикос'], ['amber', '#F2A93B', 'Янтарь'], ['peach', '#FFC08F', 'Персик'], ['yellow', '#FFD173', 'Мёд'], ['mustard', '#E2B33F', 'Горчица'],
  ['quince', '#DCC860', 'Айва'], ['wheat', '#EFD7A4', 'Пшеница'], ['blue', '#F3E3C8', 'Крем'], ['sand', '#D9BE93', 'Песок'], ['snow', '#C9B5A3', 'Латте'], ['lilac', '#D69A5E', 'Карамель'], ['cinnamon', '#BC7449', 'Корица'],
  ['cocoa', '#A97C5D', 'Какао'], ['choco', '#8E5F48', 'Шоколад'], ['clay', '#DB8B67', 'Глина'], ['coral', '#EE7C5C', 'Терракота'], ['rust', '#D2643F', 'Ржавчина'], ['brick', '#C55548', 'Кирпич'], ['berry', '#B9707A', 'Брусника'],
  ['plum', '#A98591', 'Слива'], ['mint', '#C7C69A', 'Олива'], ['sage', '#A8BC8E', 'Шалфей'], ['moss', '#8EA267', 'Мох'], ['fern', '#6F9B6C', 'Папоротник'], ['pine', '#7FA38E', 'Хвоя'], ['stone', '#A9A397', 'Камень']];
const COLOR = Object.fromEntries(COLORS.map((c) => [c[0], c[1]]));
const colorOf = (cat) => COLOR[cat && cat.color] || COLOR.pink;
