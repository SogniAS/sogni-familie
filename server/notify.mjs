// /api/notify: sender varsel med en gang når noen skriver om et delt barn, eller i chatten på en tur.
// Kalles av appen og av den delte lenken rett etter at en melding er lagret. Serveren sjekker selv i databasen
// hva som er skrevet, så ingen kan sende egne varseltekster gjennom den.
// Trenger SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY og VAPID_PRIVATE_KEY i Cloudflare (Settings -> Variables and Secrets).
import { sendPush } from './webpush.mjs';
import { VAPID_PUBLIC } from './vapid.mjs';

const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json' } });

const testHits = new Map();

export default async function notify(request, env, deps = {}) {
  const base = String(env.SUPABASE_URL || '').trim().replace(/\/+$/, '').replace(/\/rest\/v1$/, '').replace(/\/+$/, ''), key = env.SUPABASE_SERVICE_ROLE_KEY, priv = env.VAPID_PRIVATE_KEY;
  if (!base || !key || !priv) return json({ ok: false, error: 'not_configured' }, 503);
  let b; try { b = await request.json(); } catch (e) { return json({ ok: false }, 400); }
  const rest = deps.rest || (async (method, path, body, prefer) => {
    const r = await fetch(`${base}/rest/v1/${path}`, { method, body: body ? JSON.stringify(body) : undefined,
      headers: { apikey: key, ...(key.startsWith('eyJ') ? { authorization: `Bearer ${key}` } : {}), 'content-type': 'application/json', ...(prefer ? { prefer } : {}) } });
    if (!r.ok) throw new Error(`${method} ${path.split('?')[0]}: ${r.status}`);
    return r.status === 204 ? null : r.json();
  });
  const since = new Date(Date.now() - 5 * 60000).toISOString();
  let family_id, member_id, by_user = null, by_link = false, title, text;
  if (b.kind === 'msg' && /^\d{1,15}$/.test(String(b.id))) {
    // Merk meldingen som varslet, bare én gang og bare hvis den er ny.
    const rows = await rest('PATCH', `child_msgs?id=eq.${b.id}&notified=eq.false&at=gt.${encodeURIComponent(since)}`, { notified: true }, 'return=representation');
    const m = rows && rows[0]; if (!m) return json({ ok: true, sent: 0 });
    ({ family_id, member_id, by_user, by_link } = m); title = `💬 ${m.by_name}`; text = m.text;
  } else if (b.kind === 'event' && /^lk-[a-f0-9]{12}$/.test(String(b.id)) && /^[a-f0-9]{24,64}$/.test(String(b.t))) {
    const l = (await rest('GET', `child_links?select=family_id,member_id&token=eq.${b.t}`))[0]; if (!l) return json({ ok: false }, 404);
    const it = (await rest('GET', `items?select=data,updated_at&family_id=eq.${l.family_id}&id=eq.${b.id}&updated_at=gt.${encodeURIComponent(since)}`))[0];
    if (!it || it.data.who !== l.member_id) return json({ ok: true, sent: 0 });
    ({ family_id, member_id } = l); by_link = true; title = `📅 ${it.data.byName || 'Den andre forelderen'} la inn en avtale`;
    text = `${it.data.text} ${it.data.date.split('-').reverse().slice(0, 2).map(Number).join('.')}.${it.data.time ? ' kl. ' + it.data.time : ''}`;
  } else if (b.kind === 'tmsg' && /^\d{1,15}$/.test(String(b.id))) {
    return json({ ok: true, sent: await tripPush(b, rest, since, deps, priv) });
  } else if (b.kind === 'test' && /^push-[\w-]{1,40}$/.test(String(b.id))) {
    // Prøvevarsel til telefonen man sitter med. Bare til seg selv, og høyst ett hvert 10. sekund.
    const tok = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, ''); if (!tok) return json({ ok: false, error: 'login' }, 401);
    const ur = await (deps.fetch || fetch)(`${base}/auth/v1/user`, { headers: { apikey: key, authorization: `Bearer ${tok}` } }); if (!ur.ok) return json({ ok: false, error: 'login' }, 401);
    const user = await ur.json(), last = testHits.get(user.id) || 0; if (Date.now() - last < 10000) return json({ ok: false, error: 'limit' }, 429);
    testHits.set(user.id, Date.now());
    const s = (await rest('GET', `items?select=family_id,id,data&type=eq.note&id=eq.${b.id}&owner_user=eq.${user.id}&data->>kind=eq.push&order=updated_at.desc&limit=1`))[0];
    if (!s || !s.data.sub) return json({ ok: false, error: 'no_sub' }, 404);
    const st = await (deps.send || sendPush)(s.data.sub, { title: 'Varslene virker 🎉', body: 'Slik ser det ut når SOGNI minner deg på noe.', url: '/?varsler=1', tag: 'sogni-test' }, { pub: VAPID_PUBLIC, priv, ttl: 300 });
    if (st === 404 || st === 410) await rest('DELETE', `items?family_id=eq.${s.family_id}&id=eq.${encodeURIComponent(s.id)}`).catch(() => {});
    return json({ ok: st < 300, sent: st < 300 ? 1 : 0, status: st });
  } else return json({ ok: false }, 400);

  const child = ((await rest('GET', `members?select=name&id=eq.${member_id}`))[0] || {}).name || 'barnet';
  const targets = [];
  // Familien i appen: alle som har slått på varsler (og har slått på meldinger), unntatt den som skrev.
  (await rest('GET', `items?select=id,owner_user,data&family_id=eq.${family_id}&type=eq.note&data->>kind=eq.push`))
    .filter(s => s.data && s.data.sub && s.data.msgs === true && !(by_user && s.owner_user === by_user))
    .forEach(s => targets.push({ sub: s.data.sub, url: '/?barn=' + member_id, del: `items?family_id=eq.${family_id}&id=eq.${encodeURIComponent(s.id)}` }));
  // Den andre forelderen via lenken (ikke den telefonen som skrev).
  const links = await rest('GET', `child_links?select=token&member_id=eq.${member_id}`);
  if (links.length) (await rest('GET', `child_subs?select=endpoint,token,sub&token=in.(${links.map(l => l.token).join(',')})`))
    .filter(s => !(by_link && s.endpoint === b.ep))
    .forEach(s => targets.push({ sub: s.sub, url: '/barn.html?t=' + s.token, del: `child_subs?endpoint=eq.${encodeURIComponent(s.endpoint)}` }));
  let sent = 0;
  await Promise.all(targets.map(async t => {
    try {
      const st = await (deps.send || sendPush)(t.sub, { title: `${title} om ${child}`, body: text.slice(0, 180), url: t.url }, { pub: VAPID_PUBLIC, priv });
      if (st === 404 || st === 410) await rest('DELETE', t.del).catch(() => {}); else if (st < 300) sent++;
    } catch (e) {}
  }));
  return json({ ok: true, sent });
}

// Chat på en tur: varsel til familien (private turer: bare eieren) og til venner med lenken, unntatt den som skrev og de som er blokkert.
async function tripPush(b, rest, since, deps, priv) {
  const m = ((await rest('PATCH', `trip_msgs?id=eq.${b.id}&notified=eq.false&at=gt.${encodeURIComponent(since)}`, { notified: true }, 'return=representation')) || [])[0];
  if (!m) return 0;
  const f = `family_id=eq.${m.family_id}&item_id=eq.${encodeURIComponent(m.item_id)}`;
  const it = (await rest('GET', `items?select=private,owner_user,data&family_id=eq.${m.family_id}&id=eq.${encodeURIComponent(m.item_id)}`))[0]; if (!it) return 0;
  const targets = (await rest('GET', `items?select=id,owner_user,data&family_id=eq.${m.family_id}&type=eq.note&data->>kind=eq.push`))
    .filter(s => s.data && s.data.sub && s.data.msgs === true && !(m.by_user && s.owner_user === m.by_user) && (!it.private || s.owner_user === it.owner_user))
    .map(s => ({ sub: s.data.sub, url: '/?tur=' + encodeURIComponent(m.item_id), del: `items?family_id=eq.${m.family_id}&id=eq.${encodeURIComponent(s.id)}` }));
  const links = await rest('GET', `trip_links?select=token&${f}`);
  if (links.length) {
    const blocked = new Set((await rest('GET', `trip_blocks?select=guest&${f}`)).map(x => x.guest));
    (await rest('GET', `trip_subs?select=endpoint,token,guest,sub&token=in.(${links.map(l => l.token).join(',')})`))
      .filter(s => s.guest !== m.by_guest && !blocked.has(s.guest))
      .forEach(s => targets.push({ sub: s.sub, url: '/tur.html?t=' + s.token + '&chat=1', del: `trip_subs?endpoint=eq.${encodeURIComponent(s.endpoint)}` }));
  }
  let sent = 0;
  await Promise.all(targets.map(async t => {
    try {
      const st = await (deps.send || sendPush)(t.sub, { title: `💬 ${m.by_name} · ${it.data.text || 'Tur'}`, body: m.text.slice(0, 180), url: t.url }, { pub: VAPID_PUBLIC, priv });
      if (st === 404 || st === 410) await rest('DELETE', t.del).catch(() => {}); else if (st < 300) sent++;
    } catch (e) {}
  }));
  return sent;
}
