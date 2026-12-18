// Ende-til-ende-test av Android-appen i emulator: kjøres av .github/workflows/android-test.yml.
// Snakker med Chrome i emulatoren via DevTools (adb forward tcp:9222 localabstract:chrome_devtools_remote).
// Steg: finn SOGNI-siden -> åpne kodesiden for testkontoen -> hent kode fra Supabase admin (ingen e-post sendes)
// (samme kode som står i e-posten) -> skriv koden -> sjekk at «I dag» vises.
// Bruk: node scripts/e2e-android.mjs <steg> der steg er «login» (full innlogging) eller «igjen» (allerede innlogget).
import { writeFileSync } from 'node:fs';
const steg = process.argv[2] || 'login';
const EMAIL = process.env.E2E_EMAIL || 'test@sogni.no';
const base = String(process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '').replace(/\/rest\/v1$/, '');
const key = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const fail = m => { console.log('::error::' + m); process.exitCode = 1; };

async function finnSide() {
  for (let i = 0; i < 60; i++) {
    try {
      const l = await (await fetch('http://127.0.0.1:9222/json')).json();
      const p = l.find(t => t.type === 'page' && /sogni-familie\.pages\.dev/.test(t.url));
      if (p) return p;
      if (i % 10 === 0) console.log('Sider i Chrome:', l.map(t => t.url).join(' | ') || '(ingen)');
    } catch (e) { if (i % 10 === 0) console.log('Venter på Chrome DevTools …', e.message); }
    await sleep(2000);
  }
  return null;
}
let ws, id = 0; const venter = new Map();
function send(method, params = {}) {
  return new Promise((res, rej) => { const i = ++id; venter.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });
}
async function js(expr) {
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.text + ' ' + JSON.stringify(r.exceptionDetails.exception?.description || ''));
  return r.result.value;
}
async function vent(expr, sek, hva) {
  for (let i = 0; i < sek * 2; i++) { try { if (await js(expr)) return true; } catch (e) {} await sleep(500); }
  fail('Tidsavbrudd: ' + hva); return false;
}
const tilstand = `(()=>{const n=document.querySelector('nav.tabs');const vis=n&&getComputedStyle(n).display!=='none'&&n.offsetHeight>0;
  return {url:location.href,em:!!document.querySelector('#em'),cd:!!document.querySelector('#cd'),fam:!!document.querySelector('#fn2'),
  navn:!!document.querySelector('#nm'),meny:!!vis,aktiv:(document.querySelector('.tab.active,.tab[aria-current]')||{}).textContent||'',
  feil:(document.querySelector('#err:not([hidden])')||{}).textContent||'',standalone:matchMedia('(display-mode: standalone)').matches,
  ua:navigator.userAgent,tekst:document.body.innerText.slice(0,400)}})()`;
async function bilde(navn) {
  try { const r = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync('/tmp/ut/' + navn + '.png', Buffer.from(r.data, 'base64')); } catch (e) { console.log('Skjermbilde feilet', e.message); }
}

const side = await finnSide();
if (!side) { fail('Fant ikke SOGNI-siden i Chrome (appen åpnet den ikke)'); process.exit(1); }
console.log('Fant siden:', side.url);
ws = new WebSocket(side.webSocketDebuggerUrl);
await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id && venter.has(d.id)) { const v = venter.get(d.id); venter.delete(d.id); d.error ? v.rej(new Error(d.error.message)) : v.res(d.result); } };
await send('Runtime.enable'); await send('Page.enable');
await vent(`document.readyState==='complete'&&(!!document.querySelector('#em,#cd,#fn2,#nm')||(()=>{const n=document.querySelector('nav.tabs');return !!n&&n.offsetHeight>0})())`, 40, 'siden lastet ikke');
let t = await js(tilstand); console.log('Start:', JSON.stringify(t));
if (/kilde=android/.test(side.url) === false) console.log('::warning::Siden ble ikke åpnet med ?kilde=android');
await bilde(steg + '-1-start');

if (steg === 'igjen') {
  if (t.em || t.cd) fail('Brukeren ble logget ut da appen ble åpnet på nytt');
  else if (!t.meny) fail('Menyen vises ikke etter ny åpning');
  else console.log('OK: fortsatt innlogget etter ny åpning, aktiv fane:', t.aktiv.trim());
  ws.close(); process.exit();
}

if (!t.em) { console.log('::warning::Var allerede innlogget, logger ut først'); await js(`(async()=>{try{await SB.auth.signOut()}catch(e){};localStorage.clear();location.reload()})()`).catch(()=>{}); await sleep(4000);
  await vent(`!!document.querySelector('#em')`, 30, 'innloggingssiden kom ikke etter utlogging'); }
if (!key || !base) { fail('Mangler SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY'); process.exit(1); }

// Vi trykker IKKE «Send meg en kode» her: det sender en ekte e-post og bruker av kvoten (30 e-poster i timen)
// som testerne trenger. Vi åpner kodesiden slik knappen gjør, og bruker en kode laget av Supabase (ingen e-post sendes).
await js(`(()=>{const e=document.querySelector('#em');e.value=${JSON.stringify(EMAIL)};localStorage.setItem('sogni_email',${JSON.stringify(EMAIL)});codeScreen(${JSON.stringify(EMAIL)});return 1})()`);
await vent(`!!document.querySelector('#cd')`, 15, 'kodesiden kom ikke');
t = await js(tilstand);
await bilde('login-2-kode');
if (!t.cd) { fail('Kunne ikke sende kode: ' + t.feil); process.exit(1); }

// Hent en gyldig kode for samme e-post (ingen e-post sendes). Prøv opptil 3 ganger i tilfelle en annen test laget en ny kode samtidig.
for (let forsok = 1; forsok <= 3; forsok++) {
  const r = await fetch(base + '/auth/v1/admin/generate_link', { method: 'POST', headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'magiclink', email: EMAIL }) });
  const g = await r.json();
  const kode = g.email_otp || g.properties?.email_otp;
  if (!kode) { fail('Fikk ikke kode fra Supabase: ' + r.status + ' ' + JSON.stringify(g).slice(0, 200)); process.exit(1); }
  console.log('Fikk kode med', String(kode).length, 'tegn (forsøk ' + forsok + ')');
  await js(`(()=>{const e=document.querySelector('#cd');e.value=${JSON.stringify(String(kode))};document.querySelector('#f').requestSubmit();return 1})()`);
  await vent(`(()=>{const n=document.querySelector('nav.tabs');return (n&&n.offsetHeight>0&&!document.querySelector('#cd'))||!!document.querySelector('#err:not([hidden])')||!!document.querySelector('#fn2')})()`, 40, '«I dag» kom ikke etter at koden ble skrevet inn');
  t = await js(tilstand);
  if (!t.cd || forsok === 3) break;
  console.log('Koden ble avvist (' + t.feil + '), prøver med en ny');
  await sleep(5000 + Math.random() * 10000);
}
await sleep(3000);
t = await js(tilstand); console.log('Etter innlogging:', JSON.stringify(t));
await bilde('login-3-i-dag');
if (t.feil) fail('Innlogging feilet: ' + t.feil);
else if (t.fam || t.navn) console.log('::warning::Innlogget, men testkontoen har ingen familie (viser «start familie»)');
else if (!t.meny) fail('Menyen vises ikke etter innlogging');
else console.log('OK: logget inn med e-postkode og landet på', t.aktiv.trim() || '(ukjent fane)', '| standalone:', t.standalone);
ws.close();
