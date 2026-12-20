// Вход сервера «Buskoved»: только то, что ждёт Cloudflare (default и классы Durable Object). Логика — в app.js.
// Других экспортов здесь быть не должно — среда Cloudflare их не принимает.
import { DurableObject } from 'cloudflare:workers';
import { clockEnsure, clockRing, famName, handle, serial } from './app.js';

const net = (...a) => fetch(...a);
const clock = (env) => env.CLOCK.get(env.CLOCK.idFromName('clock')).fetch('https://clock/ensure').catch(() => {});

// Часы: раз в 5 минут — рассылка напоминаний.
export class Clock extends DurableObject {
  async fetch() { await clockEnsure(this.ctx.storage, Date.now()); return new Response('ok'); }
  async alarm() { await clockRing(this.ctx.storage, this.env.KV, Date.now(), net); }
}

// Семья: запросы одного журнала — по очереди, чтобы одновременные правки двух телефонов не затёрли друг друга.
export class Family extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.run = serial(); }
  async fetch(req) {
    return this.run(() => handle(req, this.env.KV, Date.now(), net, () => this.ctx.waitUntil(clock(this.env))));
  }
}

export default {
  async fetch(req, env, ctx) {
    const path = new URL(req.url).pathname;
    if (req.method === 'POST' && path.startsWith('/v1/') && path !== '/v1/new') {
      const name = await famName(req);
      if (name) return env.FAM.get(env.FAM.idFromName(name)).fetch(req);
    }
    return handle(req, env.KV, Date.now(), net, () => ctx.waitUntil(clock(env)));
  },
};
