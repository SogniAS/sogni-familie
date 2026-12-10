// /api/kalender?t=<token>: familiens avtaler som en kalenderlenke (iCal) som Google, Samsung og iPhone kan abonnere på.
// Lenken lages i appen (Hjem → Spond og andre kalendere → «Se avtalene i mobilkalenderen») og lagres som et
// privat notat 'calfeed-<mid>' {kind:'calfeed', token}. Ingen ny tabell trengs.
// Trenger SUPABASE_URL og SUPABASE_SERVICE_ROLE_KEY i Cloudflare (finnes allerede).

const pad = n => String(n).padStart(2, '0');
const esc = s => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const ymdC = d => d.replace(/-/g, '');
// Lange linjer skal brytes etter 75 tegn (RFC 5545)
const fold = l => { const out = []; let s = l; while (s.length > 74) { out.push(s.slice(0, 74)); s = ' ' + s.slice(74); } out.push(s); return out.join('\r\n'); };
const addDay = d => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + 1); return x.toISOString().slice(0, 10); };

const VTZ = ['BEGIN:VTIMEZONE', 'TZID:Europe/Oslo',
  'BEGIN:DAYLIGHT', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0200', 'TZNAME:CEST', 'DTSTART:19700329T020000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', 'END:DAYLIGHT',
  'BEGIN:STANDARD', 'TZOFFSETFROM:+0200', 'TZOFFSETTO:+0100', 'TZNAME:CET', 'DTSTART:19701025T030000', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'END:STANDARD',
  'END:VTIMEZONE'];

export function buildIcs(events, members, famName, now = new Date()) {
  const name = id => (members.find(m => m.id === id) || {}).name || '';
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const old = new Date(now.getTime() - 90 * 864e5).toISOString().slice(0, 10);
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//SOGNI//Familieplanlegger//NO', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    `X-WR-CALNAME:${esc('SOGNI · ' + (famName || 'Familien'))}`, 'X-WR-TIMEZONE:Europe/Oslo', 'REFRESH-INTERVAL;VALUE=DURATION:PT1H', 'X-PUBLISHED-TTL:PT1H', ...VTZ];
  for (const { id, d } of events) {
    if (!d || !/^\d{4}-\d\d-\d\d$/.test(d.date || '') || !d.text) continue;
    if (!d.repeat && d.date < old) continue;
    const who = d.who === 'alle' ? 'Alle' : name(d.who);
    const busy = false; // lenken er personlig: egne private avtaler vises med navn
    L.push('BEGIN:VEVENT', `UID:${id}@sogni-familie`, `DTSTAMP:${stamp}`);
    if (/^\d\d:\d\d$/.test(d.time || '')) {
      const [h, m] = d.time.split(':').map(Number), st = `${ymdC(d.date)}T${pad(h)}${pad(m)}00`;
      const e = h * 60 + m + 60, ed = e >= 1440 ? addDay(d.date) : d.date, em = e % 1440;
      L.push(`DTSTART;TZID=Europe/Oslo:${st}`, `DTEND;TZID=Europe/Oslo:${ymdC(ed)}T${pad(Math.floor(em / 60))}${pad(em % 60)}00`);
    } else {
      L.push(`DTSTART;VALUE=DATE:${ymdC(d.date)}`, `DTEND;VALUE=DATE:${ymdC(addDay(d.date))}`);
    }
    const rr = { daily: 'FREQ=DAILY', weekdays: 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR', weekly: 'FREQ=WEEKLY', biweekly: 'FREQ=WEEKLY;INTERVAL=2' }[d.repeat];
    if (rr) {
      L.push(`RRULE:${rr}`);
      const ex = [...(d.skip || []), ...(d.cx || [])].filter(k => /^\d{4}-\d\d-\d\d$/.test(k));
      if (ex.length) L.push(/^\d\d:\d\d$/.test(d.time || '') ? `EXDATE;TZID=Europe/Oslo:${ex.map(k => ymdC(k) + 'T' + d.time.replace(':', '') + '00').join(',')}` : `EXDATE;VALUE=DATE:${ex.map(ymdC).join(',')}`);
    }
    L.push(`SUMMARY:${esc((busy ? 'Opptatt' : d.text) + (who ? ' (' + who + ')' : ''))}`);
    if (d.place && !busy) L.push(`LOCATION:${esc(d.place)}`);
    if (d.note && !busy) L.push(`DESCRIPTION:${esc(d.note)}`);
    if (d.cancelled) L.push('STATUS:CANCELLED');
    L.push('END:VEVENT');
  }
  L.push('END:VCALENDAR');
  return L.map(fold).join('\r\n') + '\r\n';
}

export default async function kalender(request, env, deps = {}) {
  const t = new URL(request.url).searchParams.get('t') || '';
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(t)) return new Response('Ugyldig lenke', { status: 400 });
  const base = String(env.SUPABASE_URL || '').trim().replace(/\/+$/, '').replace(/\/rest\/v1$/, '').replace(/\/+$/, ''), key = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!base || !key) return new Response('Ikke satt opp', { status: 503 });
  const rest = deps.rest || (async path => {
    const r = await fetch(`${base}/rest/v1/${path}`, { headers: { apikey: key, ...(key.startsWith('eyJ') ? { authorization: `Bearer ${key}` } : {}) } });
    if (!r.ok) throw new Error(`${path.split('?')[0]}: ${r.status}`);
    return r.json();
  });
  try {
    const link = (await rest(`items?select=family_id,owner_user,data&type=eq.note&data->>kind=eq.calfeed&data->>token=eq.${t}`))[0];
    if (!link) return new Response('Lenken finnes ikke lenger', { status: 404 });
    const fid = link.family_id;
    const [fam, members, rows] = await Promise.all([
      rest(`families?select=name&id=eq.${fid}`),
      rest(`members?select=id,name&family_id=eq.${fid}`),
      rest(`items?select=id,private,owner_user,data&family_id=eq.${fid}&type=eq.event`)]);
    // Felles avtaler, og private avtaler til den som laget lenken. Avtaler fra Spond/andre kalendere er ikke med (de har dem fra før).
    const ev = rows.filter(r => (!r.private || r.owner_user === link.owner_user) && !(r.data && r.data.src)).map(r => ({ id: r.id, d: r.data }));
    return new Response(buildIcs(ev, members, (fam[0] || {}).name), { headers: { 'content-type': 'text/calendar; charset=utf-8', 'cache-control': 'private, max-age=900' } });
  } catch (e) {
    return new Response('Prøv igjen senere', { status: 502 });
  }
}
