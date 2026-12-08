// Sender «God morgen»-varsel og søndagsoppsummering til dem som har slått det på i appen.
// Kjøres av GitHub Actions (.github/workflows/varsler.yml). Krever hemmelighetene
// SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY og VAPID_PRIVATE_KEY.
import ICS from '../public/ics.js';
import { sendPush } from './webpush.mjs';
import { VAPID_PUBLIC } from './vapid.mjs';
export { VAPID_PUBLIC };

const DAYS = ['mandag', 'tirsdag', 'onsdag', 'torsdag', 'fredag', 'lørdag', 'søndag'];

const parse = k => { const [y, m, d] = k.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
const ymd = d => d.toISOString().slice(0, 10);
const addDays = (k, n) => { const d = parse(k); d.setUTCDate(d.getUTCDate() + n); return ymd(d); };
const dow = k => (parse(k).getUTCDay() + 6) % 7;

export function occurs(x, k) {
  if (x.cancelled || (x.cx && x.cx.includes(k))) return false;
  if (x.skip && x.skip.includes(k)) return false;
  if (!x.repeat) return x.date === k;
  if (!x.date || k < x.date) return false;
  const diff = Math.round((parse(k) - parse(x.date)) / 864e5);
  return x.repeat === 'daily' || (x.repeat === 'weekdays' && dow(k) < 5) || (x.repeat === 'weekly' && diff % 7 === 0) || (x.repeat === 'biweekly' && diff % 14 === 0);
}

function bdayOn(x, k) {
  if (!/^\d\d-\d\d$/.test(x.md || '')) return false;
  const y = +k.slice(0, 4), leap = y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
  return k.slice(5) === (x.md === '02-29' && !leap ? '02-28' : x.md);
}

// Det en person ser i appen: felles ting, egne private ting, ikke egne «Opptatt»-skygger.
function visibleFor(rows, user, mid) {
  return rows.filter(r => !r.private || r.owner_user === user).map(r => (r.id ? Object.assign({ id: r.id }, r.data) : r.data))
    .filter(x => !(x.busy && x.owner === mid));
}
function baseHome(x, k) { const d = Math.floor((parse(k) - parse(x.start)) / 864e5);
  if (x.pat) { const n = x.pat.length, i = ((d % n) + n) % n; return x.pat[i] === 'b' ? x.b : x.a; }
  const p = Math.floor(d / (x.len || 7)); return ((p % 2) + 2) % 2 === 0 ? x.a : x.b; }
// Bytter dere har avtalt går foran ferieplanen (hol), som går foran den vanlige ordningen.
export function homeAt(x, k) { const l = (x.ex || []).filter(e => k >= e.from && k <= e.to), e = l.find(e => !e.hol) || l[0]; return e ? (e.at === 'b' ? x.b : x.a) : baseHome(x, k); }
function swapLines(data, k, names) {
  return data.filter(x => x.type === 'note' && x.kind === 'homes' && x.start).flatMap(x => {
    const at = homeAt(x, k); if (at === homeAt(x, addDays(k, -1))) return [];
    const h = ((x.hand || {})[at === x.a ? 'a' : 'b']) || {};
    return [`🔁 ${names[x.who] || 'Barnet'} flytter til ${at} i dag${h.who ? ` (${h.who} henter${h.where ? ' på ' + h.where.toLowerCase() : ''}${h.time ? ' kl. ' + h.time : ''})` : ''}`];
  });
}
// Husk-datoer fra familiekortet: varsel når det er «warn» dager, 7 dager og 1 dag igjen (årlige går igjen hvert år).
export function dueDate(d, today) { if (!d || !/^\d{4}-\d\d-\d\d$/.test(d.d || '')) return null; let k = d.d;
  if (d.yr) { const y = +today.slice(0, 4); k = y + d.d.slice(4); if (k < today) k = (y + 1) + d.d.slice(4); } return k; }
const daysTo = (k, today) => Math.round((parse(k) - parse(today)) / 864e5);
export function reminderLines(data, mid, today, names = {}) {
  const out = [];
  const clk = t => t ? String(t).replace(':', '.') : '';
  data.filter(x => x.type === 'note' && x.kind === 'trip' && x.from && x.to && x.from <= today && x.to >= today && x.who !== mid).forEach(x => {
    const n = names[x.who] || 'Noen', p = x.place || 'reise';
    if (x.from === today) out.push(`✈️ ${n} reiser til ${p} i dag${x.ft ? ' kl. ' + clk(x.ft) : ''}`);
    else if (x.to === today) out.push(`🏠 ${n} kommer hjem fra ${p} i dag${x.tt ? ' kl. ' + clk(x.tt) : ''}`);
    else out.push(`🧳 ${n} er i ${p}`); });
  data.filter(x => x.type === 'note' && x.kind === 'bill' && !x.paid && x.due && (!x.who || x.who === 'alle' || x.who === mid)).forEach(b => {
    const n = daysTo(b.due, today); if (n === 0 || n === 1) out.push(`💳 ${b.text}${b.amount ? ' (' + b.amount + ' kr)' : ''} ${n === 0 ? 'har frist i dag' : 'har frist i morgen'}`);
    else if (n < 0 && n >= -3) out.push(`⚠️ ${b.text} skulle vært ordnet ${-n === 1 ? 'i går' : -n + ' dager siden'}`); });
  data.filter(x => x.type === 'note' && x.kind === 'info').forEach(x => (x.dates || []).forEach(d => {
    const k = dueDate(d, today); if (!k) return; const n = daysTo(k, today), w = +d.warn || 30;
    if (n === w || n === 7 || n === 1 || (n === 0)) out.push(`📌 ${d.t}${names[x.who] ? ' (' + names[x.who] + ')' : ''}: ${n === 0 ? 'i dag' : n === 1 ? 'i morgen' : 'om ' + n + ' dager'}`); }));
  data.filter(x => x.type === 'event' && x.party && x.party.rsvp && !x.party.svar && !x.cancelled).forEach(e => {
    const n = daysTo(e.party.rsvp, today); if (n === 0 || n === 1) out.push(`🎈 Svar på «${e.text}» ${n === 0 ? 'i dag' : 'innen i morgen'}`); });
  return out;
}
// Utstyr: notat 'gear' {list:[{t, items:[…]}]}. Treff når avtalens navn inneholder t.
export function gearFor(data, k, names = {}) {
  const g = data.find(x => x.type === 'note' && x.kind === 'gear'); if (!g || !(g.list || []).length) return [];
  return data.filter(x => x.type === 'event' && occurs(x, k)).sort((a, b) => (a.time || '99').localeCompare(b.time || '99')).flatMap(e => {
    const lt = String(e.text || '').toLowerCase(), r = g.list.find(r => r.t && lt.includes(r.t.toLowerCase()) && (r.items || []).length);
    return r ? [{ ev: e, who: names[e.who] || '', items: r.items }] : [];
  });
}
// Baby: D-vitamin ikke gitt i dag (kveld), helsestasjon/vaksine om 7 dager eller i dag (morgen)
const babyNotes = data => data.filter(x => x.type === 'note' && x.kind === 'baby' && x.birth);
export function dvitMissing(data, today, names = {}) {
  return babyNotes(data).filter(x => x.dvit !== false && !data.some(b => b.type === 'note' && b.kind === 'blog' && b.t === 'dvit' && b.who === x.who && b.d === today)).map(x => `☀️ D-vitamin til ${names[x.who] || 'babyen'} er ikke krysset av i dag`);
}
const BHS = [['hb', 'Hjemmebesøk', { d: 10 }], ['4u', '4 uker', { w: 4 }], ['6u', '6 uker', { w: 6 }], ['2m', '2 måneder', { m: 2 }], ['3m', '3 måneder', { m: 3 }], ['4m', '4 måneder', { m: 4 }], ['5m', '5 måneder', { m: 5 }], ['6m', '6 måneder', { m: 6 }], ['8m', '8 måneder', { m: 8 }], ['10m', '10 måneder', { m: 10 }], ['12m', '1 år', { m: 12 }], ['15m', '15 måneder', { m: 15 }], ['18m', '17–18 måneder', { m: 17 }], ['2a', '2 år', { m: 24 }]];
const BVX = [['v6u', '6 uker', { w: 6 }], ['v3m', '3 måneder', { m: 3 }], ['v5m', '5 måneder', { m: 5 }], ['v12m', '12 måneder', { m: 12 }], ['v15m', '15 måneder', { m: 15 }]];
export function ageDue(birth, a) { if (a.d) return addDays(birth, a.d); if (a.w) return addDays(birth, a.w * 7);
  const b = parse(birth), d = new Date(Date.UTC(b.getUTCFullYear(), b.getUTCMonth() + a.m, 1)), last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate(); d.setUTCDate(Math.min(b.getUTCDate(), last)); return ymd(d); }
export function babyDueLines(data, today, names = {}) {
  const out = [];
  babyNotes(data).forEach(x => { const n = names[x.who] || 'babyen';
    BHS.forEach(h => { if ((x.hs || {})[h[0]]) return; const d = daysTo(ageDue(x.birth, h[2]), today); if (d === 7) out.push(`🩺 ${n}: ${h[0] === 'hb' ? 'hjemmebesøk fra helsestasjonen' : 'kontroll ved ' + h[1] + ' på helsestasjonen'} om en uke. Har dere time?`); });
    BVX.forEach(v => { if ((x.vax || {})[v[0]]) return; const d = daysTo(ageDue(x.birth, v[2]), today); if (d === 7 || d === 0) out.push(`💉 ${n}: vaksine ${v[1]} ${d === 0 ? 'er nå' : 'om en uke'}`); });
  });
  return out;
}
export function eveningText(data, mid, today, names = {}) {
  const tm = addDays(today, 1), l = gearFor(data, tm, names), dv = dvitMissing(data, today, names);
  if (!l.length && !dv.length) return null;
  const body = l.slice(0, 5).map(o => `${o.who ? o.who + ', ' : ''}${o.ev.text}: ${o.items.join(', ')}`).concat(dv).join('\n');
  return { title: l.length ? 'Husk til i morgen 🎒' : 'Husk D-vitamin ☀️', body, url: l.length ? '/?utstyr=1' : '/' };
}
const mine = (x, mid) => !x.who || x.who === 'alle' || x.who === mid || (x.private && x.owner === mid);

export function morningText(data, mid, today, recipes = [], names = {}) {
  const ev = data.filter(x => x.type === 'event' && mine(x, mid) && occurs(x, today))
    .sort((a, b) => (a.time || '99').localeCompare(b.time || '99'));
  const td = data.filter(x => x.type === 'todo' && !x.done && x.date === today && (x.who === mid || !x.who || x.who === 'alle'));
  const bd = data.filter(x => x.type === 'note' && x.kind === 'bday' && bdayOn(x, today));
  const din = data.find(x => x.type === 'dinner' && x.date === today);
  const dinName = din && (din.text || (typeof din.recipe === 'number' && recipes[din.recipe] && recipes[din.recipe].n));
  const lines = [];
  bd.forEach(b => lines.push(`🎂 ${b.text} har bursdag i dag!`));
  reminderLines(data, mid, today, names).forEach(l => lines.push(l));
  babyDueLines(data, today, names).forEach(l => lines.push(l));
  swapLines(data, today, names).forEach(l => lines.push(l));
  data.filter(x => x.type === 'event' && x.school && !mine(x, mid) && occurs(x, today)).forEach(x => lines.push(`🏫 ${names[x.who] ? names[x.who] + ': ' : ''}${x.text}`));
  ev.slice(0, 4).forEach(x => lines.push(`${x.school ? '🏫 ' : ''}${x.time ? x.time + ' ' : ''}${x.text}`));
  if (ev.length > 4) lines.push(`… og ${ev.length - 4} til`);
  if (td.length) lines.push(`☐ ${td.length} ${td.length === 1 ? 'gjøremål' : 'gjøremål'} i dag`);
  if (dinName) lines.push(`🍽️ Middag: ${dinName}`);
  if (!lines.length) return null;
  return { title: `God morgen! Dette skjer ${DAYS[dow(today)]}`, body: lines.join('\n'), url: '/' };
}

export function sundayText(data, mid, today, recipes = []) {
  const mon = addDays(today, (7 - dow(today)) % 7 || 7);
  const week = [...Array(7)].map((_, i) => addDays(mon, i));
  const per = week.map(k => data.filter(x => x.type === 'event' && mine(x, mid) && occurs(x, k)).length);
  const total = per.reduce((a, b) => a + b, 0);
  const top = per.indexOf(Math.max(...per));
  const bds = week.flatMap((k, i) => data.filter(x => x.type === 'note' && x.kind === 'bday' && bdayOn(x, k)).map(b => `🎂 ${b.text} ${DAYS[i]}`));
  const dins = week.filter(k => data.some(x => x.type === 'dinner' && x.date === k)).length;
  const lines = [];
  lines.push(total ? `${total} ${total === 1 ? 'avtale' : 'avtaler'}. Travlest ${DAYS[top]} (${per[top]}).` : 'Ingen avtaler ennå. En rolig uke 🌿');
  bds.forEach(b => lines.push(b));
  lines.push(dins ? `🍽️ Middag er planlagt ${dins} av 7 dager.` : '🍽️ Ingen middager planlagt ennå. Trykk for 7 tips.');
  return { title: 'Uka som kommer', body: lines.join('\n'), url: '/?uke=' + mon };
}

// Norsk klokkeslett (Europe/Oslo) -> millisekunder UTC.
export function osloMs(k, hhmm) {
  const [y, m, d] = k.split('-').map(Number), [h, mi] = String(hhmm || '08:00').split(':').map(Number);
  const guess = Date.UTC(y, m - 1, d, h || 0, mi || 0);
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Oslo', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(guess)).map(o => [o.type, o.value]));
  const asOslo = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute);
  return guess - (asOslo - guess);
}
// Påminnelser før avtaler («30 min før» osv.) som skal sendes nå. Sendes inntil 30 min for sent, eller 4 min for tidlig.
export function dueReminders(data, mid, now, sent = {}) {
  const today = ICS.todayOslo ? ICS.todayOslo() : ymd(new Date(now)), days = [today, addDays(today, 1), addDays(today, 2)];
  const out = [];
  data.filter(x => x.type === 'event' && +x.remind > 0 && !x.busy && (x.who === 'alle' || !x.who || x.who === mid || (x.private && x.owner === mid))).forEach(x => days.forEach(k => {
    if (!occurs(x, k)) return;
    const st = osloMs(k, x.time || '08:00'), fire = st - x.remind * 60000, key = `${x.id || x.text}@${k}@${mid}`;
    if (sent[key] || now < fire - 4 * 60000 || now > fire + 30 * 60000 || now >= st) return;
    const mins = Math.round((st - now) / 60000);
    const when = mins >= 120 ? `${k === today ? 'i dag' : 'i morgen'}${x.time ? ' kl. ' + x.time.replace(':', '.') : ''}` : `om ${mins >= 60 ? Math.round(mins / 60) + ' time' : Math.max(1, mins) + ' min'}`;
    out.push({ key, msg: { title: `🔔 ${x.text}`, body: `${when[0].toUpperCase() + when.slice(1)}${x.place ? ' · ' + x.place : ''}`, url: '/', tag: key } });
  }));
  return out;
}

export default async function runPush(mode, env = process.env, deps = {}) {
  const base = String(env.SUPABASE_URL || '').trim().replace(/\/+$/, '').replace(/\/rest\/v1$/, '').replace(/\/+$/, ''), key = env.SUPABASE_SERVICE_ROLE_KEY, priv = env.VAPID_PRIVATE_KEY;
  if (!base || !key || !priv) { console.log('varsler: SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY / VAPID_PRIVATE_KEY mangler'); return { sent: 0 }; }
  if (mode === 'check') {
    const { createECDH } = await import('node:crypto');const e = createECDH('prime256v1');e.setPrivateKey(Buffer.from(priv.trim(), 'base64url'));
    const ok = e.getPublicKey().toString('base64url') === VAPID_PUBLIC;
    console.log(`varsler-sjekk: VAPID-nøkkel ${ok ? 'OK' : 'PASSER IKKE'}`);
    const subs = await (deps.rest || (async (m, p) => { const r = await fetch(`${base}/rest/v1/${p}`, { headers: { apikey: key, ...(key.startsWith('eyJ') ? { authorization: `Bearer ${key}` } : {}) } }); if (!r.ok) throw new Error('supabase ' + r.status); return r.json(); }))('GET', 'items?select=id&type=eq.note&data->>kind=eq.push');
    console.log(`varsler-sjekk: Supabase OK, ${subs.length} telefoner har slått på varsler`);
    try { const anon = ((await import('node:fs')).readFileSync(new URL('../public/config.js', import.meta.url), 'utf8').match(/supabaseAnonKey:\s*"([^"]+)"/) || [])[1];
      const r = await fetch(`${base}/rest/v1/rpc/child_plan`, { method: 'POST', headers: { apikey: anon, 'content-type': 'application/json' }, body: JSON.stringify({ t: '0'.repeat(32) }) });
      console.log(`varsler-sjekk: delte barn i databasen ${r.ok ? 'OK' : 'MANGLER (' + r.status + ')'}`); } catch (e) { console.log('varsler-sjekk: delte barn feil', e.message); }
    try { const r = await fetch('https://sogni-familie.pages.dev/api/notify', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
      console.log(`varsler-sjekk: Cloudflare-nøkler ${r.status === 400 ? 'OK' : r.status === 503 ? 'MANGLER' : 'ukjent (' + r.status + ')'}`); } catch (e) { console.log('varsler-sjekk: Cloudflare feil', e.message); }
    if (!ok) process.exitCode = 1; return { sent: 0 };
  }
  const webpush = deps.webpush || { async sendNotification(sub, body, o) {
    const st = await sendPush(sub, body, { pub: VAPID_PUBLIC, priv, ttl: o && o.TTL });
    if (st >= 300) { const e = new Error('push ' + st); e.statusCode = st; throw e; } } };
  if (webpush.setVapidDetails) webpush.setVapidDetails('https://sogni-familie.pages.dev', VAPID_PUBLIC, priv.trim());
  const rest = deps.rest || (async (method, path) => {
    const r = await fetch(`${base}/rest/v1/${path}`, { method,
      headers: { apikey: key, ...(key.startsWith('eyJ') ? { authorization: `Bearer ${key}` } : {}) } });
    if (!r.ok) throw new Error(`${method} ${path.split('?')[0]}: ${r.status}`);
    return method === 'GET' ? r.json() : null;
  });
  let recipes = [];
  try { const g = {}; new Function('window', (await import('node:fs')).readFileSync(new URL('../public/recipes.js', import.meta.url), 'utf8'))(g); recipes = g.SOGNI_RECIPES || []; } catch (e) {}
  const today = deps.today || ICS.todayOslo();
  if (mode === 'remind') return runRemind(rest, webpush, deps);
  const field = mode === 'sunday' ? 'sunday' : mode === 'evening' ? 'evening' : 'morning';
  const subs = (await rest('GET', 'items?select=family_id,id,owner_user,data&type=eq.note&data->>kind=eq.push'))
    .filter(s => s.data && s.data.sub && s.data[field]);
  const fams = {}, names = {};
  let sent = 0;
  for (const s of subs) {
    try {
      if (!fams[s.family_id]) fams[s.family_id] = await rest('GET', `items?select=id,private,owner_user,data&family_id=eq.${s.family_id}&type=in.(event,todo,dinner,note)`);
      if (!names[s.family_id]) names[s.family_id] = Object.fromEntries((await rest('GET', `members?select=id,name&family_id=eq.${s.family_id}`)).map(m => [m.id, m.name]));
      const data = visibleFor(fams[s.family_id], s.owner_user, s.data.mid);
      const msg = field === 'sunday' ? sundayText(data, s.data.mid, today, recipes) : field === 'evening' ? eveningText(data, s.data.mid, today, names[s.family_id]) : morningText(data, s.data.mid, today, recipes, names[s.family_id]);
      if (!msg) continue;
      await webpush.sendNotification(s.data.sub, JSON.stringify(msg), { TTL: 6 * 3600 });
      sent++;
    } catch (e) {
      if (e && (e.statusCode === 404 || e.statusCode === 410)) await rest('DELETE', `items?family_id=eq.${s.family_id}&id=eq.${encodeURIComponent(s.id)}`).catch(() => {});
      else console.log('varsler', s.id, e && (e.statusCode || e.message));
    }
  }
  console.log(`varsler (${field}): sendt ${sent} av ${subs.length}`);
  return { sent };
}

// Kjøres hvert 5. minutt. Husker hva som er sendt i en fil (GitHub Actions cache), så ingenting sendes to ganger.
async function runRemind(rest, webpush, deps = {}) {
  const fs = await import('node:fs'), file = deps.sentFile || 'remsent.json', now = deps.now || Date.now();
  let sent = {}; try { sent = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) {}
  const subs = (await rest('GET', 'items?select=family_id,id,owner_user,data&type=eq.note&data->>kind=eq.push')).filter(s => s.data && s.data.sub && s.data.remind !== false);
  const fams = {}; let n = 0;
  for (const s of subs) {
    try {
      if (!fams[s.family_id]) fams[s.family_id] = await rest('GET', `items?select=id,private,owner_user,data&family_id=eq.${s.family_id}&type=eq.event`);
      const data = visibleFor(fams[s.family_id], s.owner_user, s.data.mid);
      for (const r of dueReminders(data, s.data.mid, now, sent)) {
        sent[r.key] = now; // også om sendingen feiler, så det ikke spammes
        await webpush.sendNotification(s.data.sub, JSON.stringify(r.msg), { TTL: 1800 }); n++;
      }
    } catch (e) {
      if (e && (e.statusCode === 404 || e.statusCode === 410)) await rest('DELETE', `items?family_id=eq.${s.family_id}&id=eq.${encodeURIComponent(s.id)}`).catch(() => {});
      else console.log('påminnelse', s.id, e && (e.statusCode || e.message));
    }
  }
  Object.keys(sent).forEach(k => { if (now - sent[k] > 3 * 864e5) delete sent[k]; });
  fs.writeFileSync(file, JSON.stringify(sent));
  console.log(`påminnelser: sendt ${n}`);
  return { sent: n };
}
