// /api/varsler: sender varslene som skal ut akkurat nå. Kalles hvert 5. minutt av databasen (supabase/varsler.sql).
// GitHub sin tidsplan ble brukt før, men den kjørte flere timer for sent, så påminnelsene kom aldri fram.
// Alt som er sendt står i tabellen push_log, så ingenting sendes to ganger.
// Trenger SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY og VAPID_PRIVATE_KEY i Cloudflare.
import './oppskrifter.mjs';
import '../public/recipes.js';
import { sendPush } from './webpush.mjs';
import { VAPID_PUBLIC } from './vapid.mjs';
import { visibleFor, morningText, sundayText, eveningText, dueReminders } from './varseltekst.mjs';

const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json' } });
// Cloudflare tillater få kall per kjøring. Resten tas 5 minutter senere, for push_log vet hvem som mangler.
const MAX_DIGEST = 8, MAX_REMIND = 20;

export function osloClock(now) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Oslo', hourCycle: 'h23', weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit' })
    .formatToParts(new Date(now)).map(o => [o.type, o.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, hour: +p.hour, sunday: p.weekday === 'Sun' };
}
// Hvilken oppsummering som skal ut nå. To timers vindu, så et kort brudd ikke gjør noe.
export function digestNow({ hour, sunday }) {
  if (hour === 7 || hour === 8) return 'morning';
  if (sunday && (hour === 18 || hour === 19)) return 'sunday';
  if (hour === 20 || hour === 21) return 'evening';
  return null;
}

// Rare data i én familie skal ikke stoppe varslene til de andre.
const safely = (other, f) => { try { return f(); } catch (e) { console.log('varsler: feil i teksten', e && e.message); return other; } };

export default async function varsler(request, env, deps = {}) {
  const base = String(env.SUPABASE_URL || '').trim().replace(/\/+$/, '').replace(/\/rest\/v1$/, '').replace(/\/+$/, ''), key = env.SUPABASE_SERVICE_ROLE_KEY, priv = env.VAPID_PRIVATE_KEY;
  if (!base || !key || !priv) return json({ ok: false, error: 'not_configured' }, 503);
  const given = request.headers.get('x-sogni-cron') || '';
  if (!/^[a-f0-9]{64}$/.test(given)) return json({ ok: false }, 401);
  const rest = deps.rest || (async (method, path, body, prefer) => {
    const r = await fetch(`${base}/rest/v1/${path}`, { method, body: body ? JSON.stringify(body) : undefined,
      headers: { apikey: key, ...(key.startsWith('eyJ') ? { authorization: `Bearer ${key}` } : {}), 'content-type': 'application/json', ...(prefer ? { prefer } : {}) } });
    if (!r.ok) throw new Error(`${method} ${path.split('?')[0]}: ${r.status}`);
    const t = await r.text(); return t ? JSON.parse(t) : null;
  });
  const own = (await rest('GET', 'cron_key?select=key&id=eq.1'))[0];
  if (!own || own.key !== given) return json({ ok: false }, 401);

  const now = deps.now || Date.now(), clock = osloClock(now), mode = digestNow(clock);
  const push = deps.send || sendPush;
  const subs = (await rest('GET', 'items?select=family_id,id,owner_user,data&type=eq.note&data->>kind=eq.push&order=family_id,id')).filter(s => s.data && s.data.sub);
  const inFams = l => `family_id=in.(${[...new Set(l.map(s => s.family_id))].join(',')})`;
  const byFam = rows => rows.reduce((o, r) => ((o[r.family_id] = o[r.family_id] || []).push(r), o), {});
  // Setter av nøklene og gir tilbake bare de som ikke var tatt fra før.
  const claim = async keys => new Set(keys.length ? (await rest('POST', 'push_log?on_conflict=key', keys.map(k => ({ key: k })), 'resolution=ignore-duplicates,return=representation') || []).map(r => r.key) : []);
  const release = k => rest('DELETE', `push_log?key=eq.${encodeURIComponent(k)}`).catch(() => {});
  const send = async (s, k, msg, ttl) => {
    let st = 0; try { st = await push(s.data.sub, msg, { pub: VAPID_PUBLIC, priv, ttl }); } catch (e) {}
    if (st >= 200 && st < 300) return 1;
    if (st === 404 || st === 410) await rest('DELETE', `items?family_id=eq.${s.family_id}&id=eq.${encodeURIComponent(s.id)}`).catch(() => {});
    else { console.log('varsler', st); await release(k); } // prøves igjen om 5 minutter
    return 0;
  };
  const out = { ok: true, remind: 0, digest: 0, mode };

  const rs = subs.filter(s => s.data.remind !== false);
  if (rs.length) {
    const ev = byFam(await rest('GET', `items?select=family_id,id,private,owner_user,data&${inFams(rs)}&type=eq.event&data->>remind=neq.0`));
    const due = rs.flatMap(s => safely([], () => dueReminders(visibleFor(ev[s.family_id] || [], s.owner_user, s.data.mid), s.data.mid, now).map(r => ({ s, k: `r:${s.family_id}:${s.id}:${r.key}`, msg: r.msg }))));
    if (due.length) {
      const got = new Set((await rest('GET', `push_log?select=key&key=like.r:*&at=gt.${encodeURIComponent(new Date(now - 2 * 36e5).toISOString())}`)).map(r => r.key));
      const list = due.filter(d => !got.has(d.k)).slice(0, MAX_REMIND), mine = await claim(list.map(d => d.k));
      out.remind = (await Promise.all(list.filter(d => mine.has(d.k)).map(d => send(d.s, d.k, d.msg, 1800)))).reduce((a, b) => a + b, 0);
    }
  }

  if (mode) {
    const pre = `d:${mode}:${clock.day}:`, want = subs.filter(s => s.data[mode]);
    const got = new Set(want.length ? (await rest('GET', `push_log?select=key&key=like.${pre}*`)).map(r => r.key) : []);
    const kOf = s => `${pre}${s.family_id}:${s.id}`, list = want.filter(s => !got.has(kOf(s))).slice(0, MAX_DIGEST), mine = await claim(list.map(kOf)), l = list.filter(s => mine.has(kOf(s)));
    if (l.length) {
      try {
        const rows = byFam(await rest('GET', `items?select=family_id,id,private,owner_user,data&${inFams(l)}&type=in.(event,todo,dinner,note)`));
        const mem = byFam(await rest('GET', `members?select=family_id,id,name&${inFams(l)}`)), rec = globalThis.window.SOGNI_RECIPES || [];
        out.digest = (await Promise.all(l.map(s => {
          const data = visibleFor(rows[s.family_id] || [], s.owner_user, s.data.mid), names = Object.fromEntries((mem[s.family_id] || []).map(m => [m.id, m.name]));
          const msg = safely(null, () => mode === 'sunday' ? sundayText(data, s.data.mid, clock.day, rec) : mode === 'evening' ? eveningText(data, s.data.mid, clock.day, names) : morningText(data, s.data.mid, clock.day, rec, names));
          return msg ? send(s, kOf(s), msg, 3 * 3600) : 0;
        }))).reduce((a, b) => a + b, 0);
      } catch (e) { await Promise.all(l.map(s => release(kOf(s)))); throw e; }
    }
  }
  // Livstegn, som den daglige sjekken ser etter.
  await rest('POST', 'push_log?on_conflict=key', [{ key: 'tick', at: new Date(now).toISOString() }], 'resolution=merge-duplicates');
  return json(out);
}
