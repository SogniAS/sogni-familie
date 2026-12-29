// Nattlig sikkerhetskopi av databasen (gratis, mens Supabase er på gratisplanen).
// Henter alle tabellene med secret-nøkkelen, krypterer alt med den offentlige nøkkelen i scripts/backup-public.pem
// (RSA-OAEP + AES-256-GCM), og lagrer filen som et vedlegg til kjøringen i GitHub Actions i 30 dager.
// Repoet er offentlig, men filen kan bare åpnes med den private nøkkelen, som aldri ligger i GitHub.
// Gjenopprett med: node scripts/restore.mjs <fil.enc> <privat-nøkkel.pem>  (se restore.mjs)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { publicEncrypt, randomBytes, createCipheriv, constants } from 'node:crypto';
import { gzipSync } from 'node:zlib';

export const TABLES = { families: 'id', members: 'id', items: 'family_id,id', recipes: 'family_id,id', activity: 'id', feeds: 'id',
  child_links: 'token', child_msgs: 'id', child_subs: 'endpoint', kid_links: 'token', carpools: 'token', trip_links: 'token',
  trip_msgs: 'id', trip_blocks: 'family_id,item_id,guest', trip_subs: 'endpoint', trip_reports: 'id', trip_exps: 'id', trip_phones: 'family_id,item_id,person', child_reports: 'id' };

const base = String(process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '').replace(/\/rest\/v1$/, '').replace(/\/+$/, '');
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!base || !key) { console.log('backup: mangler SUPABASE_URL eller SUPABASE_SERVICE_ROLE_KEY'); process.exit(1); }
const H = { apikey: key, ...(key.startsWith('eyJ') ? { authorization: `Bearer ${key}` } : {}) };

const out = { laget: new Date().toISOString(), tabeller: {} };
for (const [t, order] of Object.entries(TABLES)) {
  const rows = [];
  for (let off = 0; ; off += 1000) {
    const r = await fetch(`${base}/rest/v1/${t}?select=*&order=${order}&limit=1000&offset=${off}`, { headers: H });
    if (!r.ok) {
      const txt = await r.text();
      // Tabellen finnes ikke (f.eks. hvis en SQL-fil ikke er kjørt ennå): hopp over i stedet for å stoppe hele kopien.
      if (r.status === 404 || /PGRST205|42P01/.test(txt)) { console.log(`backup: ${t} finnes ikke, hopper over`); break; }
      throw new Error(`${t}: ${r.status} ${txt.slice(0, 200)}`);
    }
    const page = await r.json(); rows.push(...page);
    if (page.length < 1000) break;
  }
  out.tabeller[t] = rows;
  console.log(`backup: ${t} ${rows.length} rader`);
}

const plain = gzipSync(Buffer.from(JSON.stringify(out)));
const aes = randomBytes(32), iv = randomBytes(12);
const c = createCipheriv('aes-256-gcm', aes, iv);
const body = Buffer.concat([c.update(plain), c.final()]), tag = c.getAuthTag();
const pub = readFileSync(new URL('./backup-public.pem', import.meta.url));
const wrapped = publicEncrypt({ key: pub, padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' }, aes);
// Format: "SOGNIBK1" | 2 byte lengde | innpakket nøkkel | 12 byte iv | 16 byte tag | kryptert gzip-JSON
const len = Buffer.alloc(2); len.writeUInt16BE(wrapped.length);
mkdirSync('backup', { recursive: true });
const name = `backup/sogni-${out.laget.slice(0, 10)}.enc`;
writeFileSync(name, Buffer.concat([Buffer.from('SOGNIBK1'), len, wrapped, iv, tag, body]));
console.log(`backup: lagret ${name} (${body.length} byte kryptert)`);
