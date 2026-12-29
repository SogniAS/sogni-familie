// /api/widget: dataene til kalenderen på hjemskjermen (Android-widgeten, se android/…/widget).
// Appen lager et privat notat 'widget-<enhet>' {kind:'widget', token, priv, mid}. Widgeten sender nøkkelen i
// Authorization-hodet, og får bare lese: avtaler, middager og bursdager. Slettes notatet, slutter nøkkelen å virke.
// Trenger SUPABASE_URL og SUPABASE_SERVICE_ROLE_KEY i Cloudflare (finnes allerede).
import { occurs } from './varseltekst.mjs';
import ICS from '../public/ics.js';
import NAVN from './oppskriftsnavn.mjs';

const DAG = 864e5;
const ms = k => Date.parse(k + 'T12:00:00Z');
const ymd = t => new Date(t).toISOString().slice(0, 10);
const addDays = (k, n) => ymd(ms(k) + n * DAG);
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'private, no-store' } });

export function holidays(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3),
    h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451),
    mo = Math.floor((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1;
  const p = n => String(n).padStart(2, '0'), pask = `${y}-${p(mo)}-${p(da)}`;
  return { [`${y}-01-01`]: 'Første nyttårsdag', [addDays(pask, -3)]: 'Skjærtorsdag', [addDays(pask, -2)]: 'Langfredag', [pask]: 'Første påskedag', [addDays(pask, 1)]: 'Andre påskedag',
    [`${y}-05-01`]: 'Arbeidernes dag', [`${y}-05-17`]: 'Grunnlovsdag', [addDays(pask, 39)]: 'Kristi himmelfartsdag', [addDays(pask, 49)]: 'Første pinsedag', [addDays(pask, 50)]: 'Andre pinsedag',
    [`${y}-12-25`]: 'Første juledag', [`${y}-12-26`]: 'Andre juledag' };
}
const bday = (x, k) => { const y = +k.slice(0, 4), skudd = y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0); return k.slice(5) === (x.md === '02-29' && !skudd ? '02-28' : x.md); };

// rows: rader fra items {id, private, owner_user, data}. link: notatet til denne widgeten.
export function buildWidget(rows, members, recipes, fam, link, today) {
  const mid = link.data.mid, priv = !!link.data.priv, M = Object.fromEntries(members.map(m => [m.id, m]));
  const see = rows.filter(r => r.data && (r.private ? priv && r.owner_user === link.owner_user : !(priv && r.data.busy && r.data.owner === mid))).map(r => r.data);
  const ev = see.filter(x => x.type === 'event' && x.text && /^\d{4}-\d\d-\d\d$/.test(x.date || '')), bd = see.filter(x => x.type === 'note' && x.kind === 'bday' && /^\d\d-\d\d$/.test(x.md || ''));
  const rec = Object.fromEntries(recipes.map(r => [r.id, (r.data || {}).n]));
  const din = {}; see.filter(x => x.type === 'dinner' && x.date).forEach(x => { const n = (x.recipe != null ? NAVN[x.recipe] : x.fr ? rec[x.fr] : '') || x.text; if (n) din[x.date] = String(n).slice(0, 60); });
  // Fra mandagen før månedens første dag og 80 dager fram, så widgeten også virker uten nett når måneden skifter.
  const start = addDays(today.slice(0, 8) + '01', -7), slutt = addDays(today, 80), days = {};
  for (let k = start; k <= slutt; k = addDays(k, 1)) {
    const o = {}, h = holidays(+k.slice(0, 4))[k]; if (h) o.h = h;
    const e = ev.filter(x => occurs(x, k)).sort((a, b) => (a.time || '99').localeCompare(b.time || '99')).slice(0, 12).map(x => {
      const m = M[x.who], c = x.busy ? '#8a7f76' : x.color || (m && m.color);
      return { n: String(x.text).slice(0, 60), ...(/^\d\d:\d\d$/.test(x.time || '') ? { t: x.time } : {}), ...(m ? { w: m.name } : {}), ...(/^#[0-9a-f]{6}$/i.test(c || '') ? { c } : {}) };
    });
    bd.filter(x => bday(x, k)).forEach(x => e.unshift({ n: '🎂 ' + String(x.text || '').slice(0, 50), c: '#b7766e' }));
    if (e.length) o.e = e; if (din[k]) o.d = din[k];
    if (Object.keys(o).length) days[k] = o;
  }
  return { v: 1, fam: fam || '', days };
}

export default async function widget(request, env, deps = {}) {
  const t = (/^Bearer ([A-Za-z0-9_-]{32,64})$/.exec(request.headers.get('authorization') || '') || [])[1];
  if (!t) return json({ error: 'token' }, 401);
  const base = String(env.SUPABASE_URL || '').trim().replace(/\/+$/, '').replace(/\/rest\/v1$/, '').replace(/\/+$/, ''), key = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!base || !key) return json({ error: 'not_configured' }, 503);
  const rest = deps.rest || (async path => {
    const r = await fetch(`${base}/rest/v1/${path}`, { headers: { apikey: key, ...(key.startsWith('eyJ') ? { authorization: `Bearer ${key}` } : {}) } });
    if (!r.ok) throw new Error(`${path.split('?')[0]}: ${r.status}`);
    return r.json();
  });
  try {
    const link = (await rest(`items?select=family_id,owner_user,data&type=eq.note&private=is.true&data->>kind=eq.widget&data->>token=eq.${t}`))[0];
    if (!link || !link.owner_user) return json({ error: 'gone' }, 404);
    const fid = link.family_id;
    const [fam, members, rows, notes, recipes] = await Promise.all([
      rest(`families?select=name&id=eq.${fid}`),
      rest(`members?select=id,name,color,user_id&family_id=eq.${fid}`),
      rest(`items?select=id,private,owner_user,data&family_id=eq.${fid}&type=in.(event,dinner)`),
      rest(`items?select=id,private,owner_user,data&family_id=eq.${fid}&type=eq.note&data->>kind=eq.bday`),
      rest(`recipes?select=id,data->n&family_id=eq.${fid}`)]);
    // Har personen forlatt familien (eller blitt fjernet), skal widgeten slutte å virke.
    if (!members.some(m => m.user_id === link.owner_user)) return json({ error: 'gone' }, 404);
    return json(buildWidget(rows.concat(notes), members, recipes.map(r => ({ id: r.id, data: { n: r.n } })), (fam[0] || {}).name, link, deps.today || ICS.todayOslo()));
  } catch (e) {
    return json({ error: 'later' }, 502);
  }
}
