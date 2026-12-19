// «Buskoved» — вход сервера (Cloudflare Worker). Логика и описание — в app.js; здесь только то, что нужно среде Cloudflare:
// обработчик запросов и класс часов. Других именованных экспортов тут быть не должно — среда их не принимает.
import { DurableObject } from 'cloudflare:workers';
import { clockEnsure, clockRing, handle } from './app.js';

const net = (...a) => fetch(...a);

// Часы: будильник раз в 5 минут, пока есть кому слать напоминания.
export class Clock extends DurableObject {
  async fetch() {
    await clockEnsure(this.ctx.storage, Date.now());
    return new Response('ok');
  }
  async alarm() {
    await clockRing(this.ctx.storage, this.env.KV, Date.now(), net);
  }
}

export default {
  fetch: (req, env, ctx) => handle(req, env.KV, Date.now(), net,
    () => ctx.waitUntil(env.CLOCK.get(env.CLOCK.idFromName('clock')).fetch('https://clock/ensure').catch(() => {}))),
};
