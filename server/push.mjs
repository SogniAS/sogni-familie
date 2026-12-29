// Sjekker at varslene virker. Kjøres hver dag av .github/workflows/varsler.yml, som gir beskjed på e-post hvis noe er galt.
// Selve varslene sendes av server/varsler.mjs. Krever SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY og VAPID_PRIVATE_KEY.
import { createECDH } from 'node:crypto';
import { VAPID_PUBLIC } from './vapid.mjs';

export default async function check(env = process.env) {
  const base = String(env.SUPABASE_URL || '').trim().replace(/\/+$/, '').replace(/\/rest\/v1$/, '').replace(/\/+$/, ''), key = env.SUPABASE_SERVICE_ROLE_KEY, priv = env.VAPID_PRIVATE_KEY;
  if (!base || !key || !priv) { console.log('::error::SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY / VAPID_PRIVATE_KEY mangler'); process.exitCode = 1; return; }
  const bad = m => { console.log('::error::varsler-sjekk: ' + m); process.exitCode = 1; };
  const get = async p => { const r = await fetch(`${base}/rest/v1/${p}`, { headers: { apikey: key, ...(key.startsWith('eyJ') ? { authorization: `Bearer ${key}` } : {}) } }); if (!r.ok) throw new Error(r.status); return r.json(); };
  const e = createECDH('prime256v1'); e.setPrivateKey(Buffer.from(priv.trim(), 'base64url'));
  if (e.getPublicKey().toString('base64url') === VAPID_PUBLIC) console.log('varsler-sjekk: VAPID-nøkkel OK'); else bad('VAPID-nøkkelen passer ikke');
  const subs = await get('items?select=id&type=eq.note&data->>kind=eq.push');
  console.log(`varsler-sjekk: Supabase OK, ${subs.length} telefoner har slått på varsler`);
  const r = await fetch('https://sogni-familie.pages.dev/api/notify', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
  if (r.status === 400) console.log('varsler-sjekk: Cloudflare-nøkler OK'); else bad(`Cloudflare svarte ${r.status}`);
  try {
    const t = (await get('push_log?select=at&key=eq.tick'))[0], min = t ? Math.round((Date.now() - new Date(t.at)) / 60000) : null;
    if (min !== null && min <= 30) console.log(`varsler-sjekk: sist kjørt for ${min} min siden`); else bad(min === null ? 'har aldri kjørt. Er supabase/varsler.sql kjørt?' : `sist kjørt for ${min} minutter siden`);
  } catch (x) { bad(`fant ikke push_log (${x.message}). Er supabase/varsler.sql kjørt?`); }
}
