// Åpner en nattlig sikkerhetskopi (laget av scripts/backup.mjs).
//   node scripts/restore.mjs sogni-2026-12-10.enc BACKUP_PRIVATE_KEY.pem            -> skriver sogni-2026-12-10.json
//   node scripts/restore.mjs sogni-2026-12-10.enc BACKUP_PRIVATE_KEY.pem --skriv-tilbake
//     -> legger radene tilbake i Supabase (upsert, sletter ingenting). Trenger SUPABASE_URL og SUPABASE_SERVICE_ROLE_KEY.
import { readFileSync, writeFileSync } from 'node:fs';
import { privateDecrypt, createDecipheriv, constants } from 'node:crypto';
import { gunzipSync } from 'node:zlib';

const [file, keyFile, flag] = process.argv.slice(2);
if (!file || !keyFile) { console.log('Bruk: node scripts/restore.mjs <fil.enc> <privat-nøkkel.pem> [--skriv-tilbake]'); process.exit(1); }
const buf = readFileSync(file);
if (buf.subarray(0, 8).toString() !== 'SOGNIBK1') throw new Error('Ikke en SOGNI-sikkerhetskopi');
const n = buf.readUInt16BE(8); let p = 10;
const wrapped = buf.subarray(p, p += n), iv = buf.subarray(p, p += 12), tag = buf.subarray(p, p += 16), body = buf.subarray(p);
const aes = privateDecrypt({ key: readFileSync(keyFile), padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' }, wrapped);
const d = createDecipheriv('aes-256-gcm', aes, iv); d.setAuthTag(tag);
const data = JSON.parse(gunzipSync(Buffer.concat([d.update(body), d.final()])).toString());
for (const [t, rows] of Object.entries(data.tabeller)) console.log(`${t}: ${rows.length} rader`);
if (flag !== '--skriv-tilbake') { const o = file.replace(/\.enc$/, '') + '.json'; writeFileSync(o, JSON.stringify(data, null, 2)); console.log('Skrev', o); process.exit(0); }

const base = String(process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '').replace(/\/rest\/v1$/, '').replace(/\/+$/, ''), key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!base || !key) throw new Error('Mangler SUPABASE_URL eller SUPABASE_SERVICE_ROLE_KEY');
const H = { apikey: key, ...(key.startsWith('eyJ') ? { authorization: `Bearer ${key}` } : {}), 'content-type': 'application/json', prefer: 'resolution=merge-duplicates' };
// Rekkefølgen tar hensyn til fremmednøkler: familier først.
const ORDER = ['families', 'members', 'items', 'recipes', 'activity', 'feeds', 'child_links', 'child_msgs', 'child_subs', 'kid_links', 'carpools', 'trip_links', 'trip_msgs', 'trip_blocks', 'trip_subs', 'trip_exps', 'trip_phones', 'trip_reports', 'child_reports'];
// id i activity og child_msgs lages alltid av databasen og kan ikke skrives. De legges inn som nye rader
// (bruk derfor --skriv-tilbake bare på en tom eller ødelagt database, ellers kan meldinger komme dobbelt).
const IDENTITY = new Set(['activity', 'child_msgs', 'trip_msgs', 'trip_exps', 'trip_reports', 'child_reports']);
for (const t of ORDER) {
  const rows = data.tabeller[t] || [];
  for (let i = 0; i < rows.length; i += 500) {
    const r = await fetch(`${base}/rest/v1/${t}`, { method: 'POST', headers: IDENTITY.has(t) ? { ...H, prefer: 'return=minimal' } : H, body: JSON.stringify(rows.slice(i, i + 500).map(r => { if (!IDENTITY.has(t)) return r; const { id, ...rest } = r; return rest; })) });
    if (!r.ok) throw new Error(`${t}: ${r.status} ${(await r.text()).slice(0, 300)}`);
  }
  console.log(`${t}: ${rows.length} rader skrevet tilbake`);
}
