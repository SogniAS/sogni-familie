// Felles hjelpere for testene i emulator (e2e-varsel.mjs og e2e-widget.mjs).
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
export const sleep = ms => new Promise(r => setTimeout(r, ms));
export const adb = (...a) => execFileSync('adb', a, { encoding: 'utf8', maxBuffer: 2e7 });
export const prøv = f => { try { return f(); } catch (e) { return ''; } };
export const bilde = n => prøv(() => writeFileSync(`/tmp/ut/${n}.png`, execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 3e7 })));
export const fil = n => prøv(() => adb('shell', 'run-as', 'no.sogni.familie', 'cat', 'no_backup/' + n));
export const T0 = Date.now(); export let feil = 0; export const sjekk = (ok, t) => { console.log((ok ? 'OK: ' : '::error::') + t + ` [${Math.round((Date.now() - T0) / 1000)} s]`); if (!ok) feil++; return ok; };
export async function vent(f, sek) { const slutt = Date.now() + sek * 1000; do { const v = await f(); if (v) return v; await sleep(1000); } while (Date.now() < slutt); return null; }

export function knapper() {
  prøv(() => adb('shell', 'rm -f /sdcard/ui.xml; uiautomator dump /sdcard/ui.xml'));
  const x = prøv(() => adb('exec-out', 'cat', '/sdcard/ui.xml'));
  return [...x.matchAll(/<node [^>]*>/g)].map(m => { const a = k => (new RegExp(` ${k}="([^"]*)"`).exec(m[0]) || [])[1] || ''; const b = a('bounds').match(/\d+/g) || [0, 0, 0, 0];
    return { t: a('text') || a('content-desc'), x: (+b[0] + +b[2]) >> 1, y: (+b[1] + +b[3]) >> 1 }; });
}
export async function trykk(re, sek = 20, rull) {
  const k = await vent(() => { const h = knapper().find(n => re.test(n.t) && (!rull || n.y < 0.9 * H)); /* helt nederst treffer trykket Androids egen sveipelinje */ if (!h && rull) prøv(() => sveip(0.46, 0.67, 0.46, 0.29)); return h; }, sek);
  if (k) adb('shell', 'input', 'tap', String(k.x), String(k.y)); else console.log('Fant ikke', String(re), 'blant', knapper().map(n => n.t).filter(Boolean).join(' | ').slice(0, 600));
  return !!k;
}
setTimeout(() => { console.log('::error::testen brukte mer enn 9 minutter'); process.exit(1); }, 9 * 60000).unref();
export const status = () => console.log(prøv(() => adb('shell', 'dumpsys activity activities | grep -E "topResumedActivity"; dumpsys appwidget | grep -B2 -A8 no.sogni.familie | head -60')));
const [W, H] = adb('shell', 'wm', 'size').match(/(\d+)x(\d+)/).slice(1).map(Number);
export const sveip = (x, y, x2, y2) => adb('shell', 'input', 'swipe', ...[x * W, y * H, x2 * W, y2 * H, 250].map(v => String(Math.round(v))));
let ws, id = 0; const kø = new Map();
export async function koble() {
  prøv(() => adb('forward', 'tcp:9222', 'localabstract:chrome_devtools_remote'));
  const p = await vent(async () => { try { return (await (await fetch('http://127.0.0.1:9222/json')).json()).find(t => t.type === 'page' && /sogni-familie\.pages\.dev/.test(t.url)); } catch (e) { return null; } }, 60);
  if (!p) throw new Error('fant ikke siden i Chrome');
  if (ws) try { ws.close(); } catch (e) {}
  ws = new WebSocket(p.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  ws.onmessage = m => { const d = JSON.parse(m.data); if (kø.has(d.id)) { kø.get(d.id)(d); kø.delete(d.id); } };
}
export const js = async e => { const i = ++id; const d = await Promise.race([new Promise(r => { kø.set(i, r); ws.send(JSON.stringify({ id: i, method: 'Runtime.evaluate', params: { expression: e, awaitPromise: true, returnByValue: true, userGesture: true } })); }), sleep(5000).then(() => ({}))]);
  if (d.result?.exceptionDetails) throw new Error(JSON.stringify(d.result.exceptionDetails.exception?.description || '')); return d.result?.result?.value; };
export const jsVent = (e, sek) => vent(async () => { try { return await js(e); } catch (x) { return null; } }, sek);
export const start = () => adb('shell', 'monkey', '-p', 'no.sogni.familie', '-c', 'android.intent.category.LAUNCHER', '1');
export const hjem = async () => { adb('shell', 'input', 'keyevent', 'KEYCODE_HOME'); await sleep(2500); };
