// Kjøp i iPhone-appen (App Store-abonnement).
//  POST /api/apple        fra appen etter kjøp / ved oppstart: { transactionId, familyId } + innlogging
//  POST /api/apple-varsel fra Apple (App Store Server Notifications V2): { signedPayload }
// Vi stoler aldri på det appen eller varselet sier: serveren spør alltid Apple direkte
// (App Store Server API) om abonnementets status, og lagrer svaret i tabellen store_subs.
// Trenger i Cloudflare: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, APPLE_IAP_KEY_ID, APPLE_IAP_ISSUER_ID, APPLE_IAP_KEY (innholdet i .p8-fila).

export const BUNDLE_ID = 'no.sogni.familie';
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json' } });
const enc = new TextEncoder();
const b64u = buf => { let s = ''; new Uint8Array(buf).forEach(b => s += String.fromCharCode(b)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64u = s => { s = String(s).replace(/-/g, '+').replace(/_/g, '/'); s += '='.repeat((4 - s.length % 4) % 4); return Uint8Array.from(atob(s), c => c.charCodeAt(0)); };

// Leser innholdet i en JWS uten å sjekke signaturen. Brukes bare på svar vi har hentet selv fra Apple over HTTPS,
// eller for å finne transaksjons-ID-en i et varsel (som vi så slår opp hos Apple).
export const jwsPayload = jws => { try { return JSON.parse(new TextDecoder().decode(unb64u(String(jws).split('.')[1]))); } catch (e) { return null; } };

const pemToDer = pem => Uint8Array.from(atob(String(pem).replace(/-----[^-]+-----/g, '').replace(/\\n/g, '').replace(/\s+/g, '')), c => c.charCodeAt(0));

export async function appleToken(env, now = Date.now()) {
  const key = await crypto.subtle.importKey('pkcs8', pemToDer(env.APPLE_IAP_KEY), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const head = b64u(enc.encode(JSON.stringify({ alg: 'ES256', kid: String(env.APPLE_IAP_KEY_ID).trim(), typ: 'JWT' })));
  const iat = Math.floor(now / 1000);
  const body = b64u(enc.encode(JSON.stringify({ iss: String(env.APPLE_IAP_ISSUER_ID).trim(), iat, exp: iat + 1800, aud: 'appstoreconnect-v1', bid: BUNDLE_ID })));
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(head + '.' + body));
  return `${head}.${body}.${b64u(sig)}`;
}

const HOSTS = { Production: 'https://api.storekit.itunes.apple.com', Sandbox: 'https://api.storekit-sandbox.itunes.apple.com' };
const STATUS = { 1: 'active', 2: 'expired', 3: 'billing', 4: 'grace', 5: 'revoked' };

// Spør Apple om abonnementet som transaksjonen hører til. Prøver ekte butikk først, så sandkasse (TestFlight).
export async function lookup(env, transactionId, f = fetch) {
  if (!/^\d{1,20}$/.test(String(transactionId))) return null;
  const tok = await appleToken(env);
  // Før appen er godkjent i App Store svarer ekte butikk 401 (ikke 404) for testkjøp, så da prøver vi sandkassen.
  let err = null;
  for (const [envName, host] of Object.entries(HOSTS)) {
    const r = await f(`${host}/inApps/v1/subscriptions/${transactionId}`, { headers: { authorization: `Bearer ${tok}` } });
    if (r.status === 404) continue;
    if (!r.ok) { err = err || new Error('apple_' + r.status); continue; }
    const d = await r.json();
    if (d.bundleId && d.bundleId !== BUNDLE_ID) return null;
    let best = null;
    for (const g of d.data || []) for (const lt of g.lastTransactions || []) {
      const t = jwsPayload(lt.signedTransactionInfo) || {};
      if (t.bundleId !== BUNDLE_ID) continue;
      const row = {
        original_tx: String(lt.originalTransactionId || t.originalTransactionId),
        product: t.productId,
        expires_at: t.expiresDate ? new Date(t.expiresDate).toISOString() : null,
        status: t.revocationDate ? 'revoked' : (STATUS[lt.status] || 'expired'),
        env: envName,
        account: t.appAccountToken || null,
        exp: t.expiresDate || 0
      };
      if (!best || row.exp > best.exp) best = row;
    }
    return best;
  }
  if (err) throw err;
  return null;
}

const sbBase = env => String(env.SUPABASE_URL || '').trim().replace(/\/+$/, '').replace(/\/rest\/v1$/, '').replace(/\/+$/, '');
const sbHead = env => ({ apikey: env.SUPABASE_SERVICE_ROLE_KEY, authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`, 'content-type': 'application/json' });
const ready = env => sbBase(env) && env.SUPABASE_SERVICE_ROLE_KEY && env.APPLE_IAP_KEY && env.APPLE_IAP_KEY_ID && env.APPLE_IAP_ISSUER_ID;

async function save(env, f, row, familyId, userId) {
  const body = { original_tx: row.original_tx, store: 'apple', product: row.product, expires_at: row.expires_at, status: row.status, env: row.env, updated_at: new Date().toISOString() };
  if (familyId) body.family_id = familyId;
  if (userId) body.user_id = userId;
  const r = await f(`${sbBase(env)}/rest/v1/store_subs?on_conflict=original_tx`, {
    method: 'POST', headers: { ...sbHead(env), prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(body)
  });
  if (!r.ok) throw new Error('db_' + r.status);
}

const pub = row => ({ product: row.product, status: row.status, expires: row.expires_at, sandbox: row.env === 'Sandbox' });

// Fra appen.
export async function sync(request, env, deps = {}) {
  if (!ready(env)) return json({ ok: false, error: 'not_configured' }, 503);
  const f = deps.fetch || fetch, base = sbBase(env);
  const tok = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!tok) return json({ ok: false, error: 'login' }, 401);
  const ur = await f(`${base}/auth/v1/user`, { headers: { apikey: env.SUPABASE_SERVICE_ROLE_KEY, authorization: `Bearer ${tok}` } });
  if (!ur.ok) return json({ ok: false, error: 'login' }, 401);
  const user = await ur.json();
  let b; try { b = await request.json(); } catch (e) { return json({ ok: false }, 400); }
  const fam = String(b.familyId || '');
  if (!/^[0-9a-f-]{36}$/i.test(fam)) return json({ ok: false, error: 'family' }, 400);
  const mr = await f(`${base}/rest/v1/members?select=id&family_id=eq.${fam}&user_id=eq.${user.id}`, { headers: sbHead(env) });
  if (!mr.ok || !(await mr.json()).length) return json({ ok: false, error: 'family' }, 403);
  let row;
  try { row = await lookup(env, b.transactionId, f); } catch (e) { console.error('apple lookup', e && e.message); return json({ ok: false, error: String(e && e.message || 'apple').slice(0, 40) }, 502); }
  if (!row) { console.error('apple not_found', b.transactionId); return json({ ok: false, error: 'not_found' }, 404); }
  // Kjøpet må være gjort fra denne kontoen (appAccountToken = Supabase-brukerens id), så ingen kan
  // koble andres kjøp til sin familie.
  if (!row.account || row.account.toLowerCase() !== String(user.id).toLowerCase()) {
    // Unntak: kontoen som kjøpte er slettet. Da kan kjøpet flyttes til den som er logget inn nå
    // (bare den som har Apple-kontoen med kjøpet, kan sende det hit).
    let gone = false;
    if (row.account && /^[0-9a-f-]{36}$/i.test(row.account)) {
      const gr = await f(`${base}/auth/v1/admin/users/${row.account}`, { headers: sbHead(env) }).catch(() => null);
      gone = !!gr && gr.status === 404;
    }
    if (!gone) return json({ ok: false, error: 'other_account' }, 403);
  }
  try { await save(env, f, row, fam, user.id); } catch (e) { console.error('apple save', e && e.message); return json({ ok: false, error: String(e && e.message || 'db').slice(0, 40) }, 500); }
  return json({ ok: true, sub: pub(row) });
}

// Sjekk av oppsettet uten å vise noen hemmeligheter: GET /api/apple
// Spør Apple om en transaksjon som ikke finnes. 404 betyr at nøkkelen virker, 401 at nøkkelen, nøkkel-ID-en eller utsteder-ID-en er feil.
export async function check(env, deps = {}) {
  const f = deps.fetch || fetch;
  const out = { ok: false, oppsett: { supabase: !!sbBase(env), service: !!env.SUPABASE_SERVICE_ROLE_KEY, key: !!env.APPLE_IAP_KEY, keyId: !!env.APPLE_IAP_KEY_ID, issuer: !!env.APPLE_IAP_ISSUER_ID } };
  if (!ready(env)) return json(out);
  let tok;
  try { tok = await appleToken(env); out.nokkel = 'ok'; } catch (e) { out.nokkel = 'kan ikke leses: ' + String(e && e.name || e).slice(0, 40); return json(out); }
  out.keyIdLengde = String(env.APPLE_IAP_KEY_ID).trim().length;
  out.keyIdMellomrom = String(env.APPLE_IAP_KEY_ID) !== String(env.APPLE_IAP_KEY_ID).trim();
  out.issuerForm = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(env.APPLE_IAP_ISSUER_ID).trim()) ? 'uuid' : 'ikke uuid';
  out.issuerMellomrom = String(env.APPLE_IAP_ISSUER_ID) !== String(env.APPLE_IAP_ISSUER_ID).trim();
  for (const [k, host] of Object.entries(HOSTS)) {
    try { const r = await f(`${host}/inApps/v1/subscriptions/1000000000000001`, { headers: { authorization: `Bearer ${tok}` } }); out[k] = r.status; } catch (e) { out[k] = 'feil'; }
  }
  const db = await f(`${sbBase(env)}/rest/v1/store_subs?select=original_tx&limit=1`, { headers: sbHead(env) }).catch(() => null);
  out.tabell = db ? db.status : 'feil';
  out.ok = out.Sandbox !== 401 && out.tabell === 200;   // ekte butikk svarer 401 til appen er godkjent i App Store
  return json(out);
}

// Fra Apple.
export async function notify(request, env, deps = {}) {
  if (!ready(env)) return json({ ok: false }, 503);
  const f = deps.fetch || fetch;
  let b; try { b = await request.json(); } catch (e) { return json({ ok: false }, 400); }
  const p = jwsPayload(b.signedPayload);
  if (!p || !p.data) return json({ ok: true });   // TEST-varsler o.l.
  if (p.data.bundleId && p.data.bundleId !== BUNDLE_ID) return json({ ok: true });
  const t = jwsPayload(p.data.signedTransactionInfo) || {};
  if (!t.transactionId) return json({ ok: true });
  let row;
  try { row = await lookup(env, t.transactionId, f); } catch (e) { return json({ ok: false }, 500); }   // 500 = Apple prøver igjen senere
  if (!row) return json({ ok: true });
  // Ny rad uten familie (varselet kom før appen meldte fra): finn familien via kontoen som kjøpte.
  let fam = null, uid = null;
  const er = await f(`${sbBase(env)}/rest/v1/store_subs?select=family_id&original_tx=eq.${encodeURIComponent(row.original_tx)}`, { headers: sbHead(env) });
  const existing = er.ok ? await er.json() : [];
  if (!existing.length && row.account) {
    uid = row.account;
    const mr = await f(`${sbBase(env)}/rest/v1/members?select=family_id&user_id=eq.${encodeURIComponent(uid)}&order=created_at.asc&limit=1`, { headers: sbHead(env) });
    const m = mr.ok ? await mr.json() : [];
    if (m.length) fam = m[0].family_id;
  }
  await save(env, f, row, fam, uid);
  return json({ ok: true });
}
