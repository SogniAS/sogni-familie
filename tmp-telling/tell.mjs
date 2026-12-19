// Engangs-telling av brukere/familier. Skriver bare tall, kryptert.
import { publicEncrypt, constants, randomBytes, createCipheriv } from 'node:crypto';
import { readFileSync } from 'node:fs';
const base = String(process.env.SUPABASE_URL||'').trim().replace(/\/+$/,'').replace(/\/rest\/v1$/,'');
const k = process.env.SUPABASE_SERVICE_ROLE_KEY;
const h = { apikey: k, authorization: `Bearer ${k}` };
const users = [];
for (let p = 1; p < 50; p++) {
  const r = await fetch(`${base}/auth/v1/admin/users?page=${p}&per_page=200`, { headers: h });
  if (!r.ok) throw new Error('users ' + r.status);
  const j = await r.json(); const list = j.users || [];
  users.push(...list); if (list.length < 200) break;
}
const test = new Set(users.filter(u => (u.email||'').toLowerCase() === 'test@sogni.no').map(u => u.id));
const real = users.filter(u => !test.has(u.id));
const now = Date.now(), d1 = now - 864e5, d7 = now - 7*864e5;
const t = x => x ? Date.parse(x) : 0;
const fam = await (await fetch(`${base}/rest/v1/families?select=id,owner_user,created_at`, { headers: h })).json();
const mem = await (await fetch(`${base}/rest/v1/members?select=family_id,user_id`, { headers: h })).json();
const testFam = new Set(fam.filter(f => test.has(f.owner_user)).map(f => f.id));
const rf = fam.filter(f => !testFam.has(f.id));
const rm = mem.filter(m => !testFam.has(m.family_id));
const out = {
  brukere: real.length,
  bekreftet: real.filter(u => u.email_confirmed_at || u.last_sign_in_at).length,
  innlogget_24t: real.filter(u => t(u.last_sign_in_at) > d1).length,
  innlogget_7d: real.filter(u => t(u.last_sign_in_at) > d7).length,
  nye_24t: real.filter(u => t(u.created_at) > d1).length,
  brukere_uten_familie: real.filter(u => !rm.some(m => m.user_id === u.id)).length,
  familier: rf.length,
  familier_nye_24t: rf.filter(f => t(f.created_at) > d1).length,
  personer_i_familier: rm.length,
  voksne_med_innlogging: rm.filter(m => m.user_id).length,
  per_familie: rf.map(f => rm.filter(m => m.family_id === f.id).length).sort((a,b)=>b-a),
  tid: new Date().toISOString()
};
const key = randomBytes(32), iv = randomBytes(12);
const c = createCipheriv('aes-256-gcm', key, iv);
const body = Buffer.concat([c.update(JSON.stringify(out)), c.final()]);
const ek = publicEncrypt({ key: readFileSync(new URL('./pub.pem', import.meta.url)), padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' }, key);
console.log('::notice title=telling::' + [ek, iv, c.getAuthTag(), body].map(b => b.toString('base64')).join('.'));
