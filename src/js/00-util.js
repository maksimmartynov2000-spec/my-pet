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

// Цвета категорий: розовый, голубой и их соседи.
const COLORS = [['pink', '#FF9EBB'], ['blue', '#9CCBFF'], ['lilac', '#C9B6FF'], ['mint', '#8FE3C4'], ['peach', '#FFC89C'], ['yellow', '#FFE08A'], ['coral', '#FF9F92'], ['snow', '#DADEE8']];
const COLOR = Object.fromEntries(COLORS);
const colorOf = (cat) => COLOR[cat && cat.color] || COLOR.pink;
