/**
 * Cloudflare Worker miễn phí (0 đồng) bắn Web Push Notification cho JLPT N3 Mondai Web.
 * - Dùng chung 100% logic kịch bản & 45 câu thoại từ public/js/lib/notify.js.
 * - Cron 15 phút: kiểm tra từng thiết bị theo múi giờ cục bộ, áp luật Smart Skip & chống spam.
 * - Endpoint /api/test-delay: cho phép Admin Sandbox hẹn bắn Push thật sau 15 giây để test tắt trình duyệt.
 */
import { buildPushPayload } from '@block65/webcrypto-web-push';
import N3Notify from '../../public/js/lib/notify.js';

// Lịch tên Boss T2 (1) → CN (0) đồng bộ với public/js/lib/boss.js
const BOSS_NAMES_BY_DOW = {
  1: 'Buggy',
  2: 'Crocodile',
  3: 'Enel',
  4: 'Caesar',
  5: 'Doflamingo',
  6: 'Big Mom',
  0: 'Kaido'
};

function corsHeaders(req, env) {
  const origin = req.headers.get('Origin') || '';
  const allowed = [env.ALLOWED_ORIGIN || 'https://jlpt-n3-mondai.web.app', 'http://localhost:3123', 'http://127.0.0.1:3123'];
  const allowOrigin = allowed.includes(origin) ? origin : allowed[0];
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Vary': 'Origin'
  };
}

function json(data, status, headers) {
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: Object.assign({ 'Content-Type': 'application/json' }, headers || {})
  });
}

async function keyForEndpoint(endpoint) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(endpoint));
  const hex = Array.from(new Uint8Array(buf), b => b.toString(16).padStart(2, '0')).join('');
  return 'sub:' + hex.slice(0, 32);
}

function localTimeParts(nowMs, tzOffsetMin) {
  const offset = Number.isFinite(Number(tzOffsetMin)) ? Number(tzOffsetMin) : 420;
  const d = new Date(nowMs + offset * 60000);
  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  return {
    dayKey: `${yyyy}-${mm}-${dd}`,
    hour: d.getUTCHours(),
    minute: d.getUTCMinutes(),
    dayOfWeek: d.getUTCDay()
  };
}

async function sendWebPush(subscription, notification, env) {
  const vapid = {
    subject: env.VAPID_SUBJECT || 'mailto:admin@jlpt-n3-mondai.web.app',
    publicKey: env.VAPID_PUBLIC_KEY,
    privateKey: env.VAPID_PRIVATE_KEY
  };
  const payload = await buildPushPayload(
    { data: JSON.stringify(notification), options: { ttl: 3600 } },
    subscription,
    vapid
  );
  return fetch(subscription.endpoint, payload);
}

export default {
  async fetch(req, env, ctx) {
    const cors = corsHeaders(req, env);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    const url = new URL(req.url);

    if (req.method === 'POST' && url.pathname === '/api/subscribe') {
      let body;
      try { body = await req.json(); } catch { return json({ error: 'invalid_json' }, 400, cors); }
      const sub = body && body.subscription;
      const state = body && body.state;
      if (!sub || !sub.endpoint || !state) return json({ error: 'missing_fields' }, 400, cors);
      const key = await keyForEndpoint(sub.endpoint);
      const prevRaw = await env.SUBS.get(key);
      const prev = prevRaw ? JSON.parse(prevRaw) : null;
      const mergedState = Object.assign({}, state, {
        sent: (prev && prev.state && prev.state.sent) || {}
      });
      await env.SUBS.put(key, JSON.stringify({ subscription: sub, state: mergedState, updatedAt: Date.now() }));
      return json({ ok: true }, 200, cors);
    }

    if (req.method === 'POST' && url.pathname === '/api/unsubscribe') {
      let body;
      try { body = await req.json(); } catch { return json({ error: 'invalid_json' }, 400, cors); }
      if (body && body.endpoint) {
        const key = await keyForEndpoint(body.endpoint);
        await env.SUBS.delete(key);
      }
      return json({ ok: true }, 200, cors);
    }

    if (req.method === 'POST' && url.pathname === '/api/test-delay') {
      let body;
      try { body = await req.json(); } catch { return json({ error: 'invalid_json' }, 400, cors); }
      const sub = body && body.subscription;
      const noti = body && body.notification;
      if (!sub || !sub.endpoint || !noti) return json({ error: 'missing_fields' }, 400, cors);
      const delaySec = Math.max(5, Math.min(30, Number(body.delaySec) || 15));
      ctx.waitUntil(
        new Promise(r => setTimeout(r, delaySec * 1000))
          .then(() => sendWebPush(sub, noti, env))
          .catch(() => {})
      );
      return json({ ok: true, scheduledInSec: delaySec }, 200, cors);
    }

    return json({ ok: true, service: 'n3-mondai-push' }, 200, cors);
  },

  async scheduled(event, env) {
    const nowMs = event.scheduledTime || Date.now();
    let cursor;
    do {
      const list = await env.SUBS.list({ prefix: 'sub:', cursor });
      cursor = list.list_complete ? undefined : list.cursor;
      for (const item of list.keys) {
        const raw = await env.SUBS.get(item.name);
        if (!raw) continue;
        let rec;
        try { rec = JSON.parse(raw); } catch { continue; }
        if (!rec || !rec.subscription || !rec.state) continue;

        const nowParts = localTimeParts(nowMs, rec.state.tzOffsetMin);
        const bossName = BOSS_NAMES_BY_DOW[nowParts.dayOfWeek] || 'Buggy';
        const decision = N3Notify.evaluateSchedule(rec.state, {
          dayKey: nowParts.dayKey,
          hour: nowParts.hour,
          minute: nowParts.minute,
          bossName
        });
        if (!decision.fire) continue;

        try {
          const res = await sendWebPush(rec.subscription, decision.notification, env);
          if (res.status === 404 || res.status === 410) {
            await env.SUBS.delete(item.name);
            continue;
          }
          if (res.ok) {
            rec.state.sent = rec.state.sent || {};
            rec.state.sent[decision.scenario] = decision.sentMark;
            if (decision.nextPaused) rec.state.paused = true;
            await env.SUBS.put(item.name, JSON.stringify(rec));
          }
        } catch { /* bỏ qua lỗi mạng tạm thời */ }
      }
    } while (cursor);
  }
};
