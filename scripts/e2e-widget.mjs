// Tester kalenderen på hjemskjermen i emulator (etter scripts/e2e-android.mjs login). Kjøres av .github/workflows/android-test.yml.
// Slår på widgeten i appen, legger ut begge, sjekker at data hentes, oppdateres når appen lukkes, og slettes når den slås av.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const adb = (...a) => execFileSync('adb', a, { encoding: 'utf8', maxBuffer: 2e7 });
const prøv = f => { try { return f(); } catch (e) { return ''; } };
const bilde = n => prøv(() => writeFileSync(`/tmp/ut/widget-${n}.png`, execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 3e7 })));
const fil = n => prøv(() => adb('shell', 'run-as', 'no.sogni.familie', 'cat', 'no_backup/' + n));
const T0 = Date.now(); let feil = 0; const sjekk = (ok, t) => { console.log((ok ? 'OK: ' : '::error::') + t + ` [${Math.round((Date.now() - T0) / 1000)} s]`); if (!ok) feil++; return ok; };
async function vent(f, sek) { const slutt = Date.now() + sek * 1000; do { const v = await f(); if (v) return v; await sleep(1000); } while (Date.now() < slutt); return null; }

function knapper() {
  prøv(() => adb('shell', 'rm -f /sdcard/ui.xml; uiautomator dump /sdcard/ui.xml'));
  const x = prøv(() => adb('exec-out', 'cat', '/sdcard/ui.xml'));
  return [...x.matchAll(/<node [^>]*>/g)].map(m => { const a = k => (new RegExp(` ${k}="([^"]*)"`).exec(m[0]) || [])[1] || ''; const b = a('bounds').match(/\d+/g) || [0, 0, 0, 0];
    return { t: a('text') || a('content-desc'), x: (+b[0] + +b[2]) >> 1, y: (+b[1] + +b[3]) >> 1 }; });
}
async function trykk(re, sek = 20, rull) {
  const k = await vent(() => { const h = knapper().find(n => re.test(n.t)); if (!h && rull) prøv(() => sveip(0.46, 0.67, 0.46, 0.29)); return h; }, sek);
  if (k) adb('shell', 'input', 'tap', String(k.x), String(k.y)); else console.log('Fant ikke', String(re), 'blant', knapper().map(n => n.t).filter(Boolean).join(' | ').slice(0, 600));
  return !!k;
}
setTimeout(() => { console.log('::error::testen brukte mer enn 9 minutter'); process.exit(1); }, 9 * 60000).unref();
const status = () => console.log(prøv(() => adb('shell', 'dumpsys activity activities | grep -E "topResumedActivity"; dumpsys appwidget | grep -B2 -A8 no.sogni.familie | head -60')));
const [W, H] = adb('shell', 'wm', 'size').match(/(\d+)x(\d+)/).slice(1).map(Number);
const sveip = (x, y, x2, y2) => adb('shell', 'input', 'swipe', ...[x * W, y * H, x2 * W, y2 * H, 250].map(v => String(Math.round(v))));
let ws, id = 0; const kø = new Map();
async function koble() {
  prøv(() => adb('forward', 'tcp:9222', 'localabstract:chrome_devtools_remote'));
  const p = await vent(async () => { try { return (await (await fetch('http://127.0.0.1:9222/json')).json()).find(t => t.type === 'page' && /sogni-familie\.pages\.dev/.test(t.url)); } catch (e) { return null; } }, 60);
  if (!p) throw new Error('fant ikke siden i Chrome');
  if (ws) try { ws.close(); } catch (e) {}
  ws = new WebSocket(p.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  ws.onmessage = m => { const d = JSON.parse(m.data); if (kø.has(d.id)) { kø.get(d.id)(d); kø.delete(d.id); } };
}
const js = async e => { const i = ++id; const d = await Promise.race([new Promise(r => { kø.set(i, r); ws.send(JSON.stringify({ id: i, method: 'Runtime.evaluate', params: { expression: e, awaitPromise: true, returnByValue: true, userGesture: true } })); }), sleep(5000).then(() => ({}))]);
  if (d.result?.exceptionDetails) throw new Error(JSON.stringify(d.result.exceptionDetails.exception?.description || '')); return d.result?.result?.value; };
const jsVent = (e, sek) => vent(async () => { try { return await js(e); } catch (x) { return null; } }, sek);
const start = () => adb('shell', 'monkey', '-p', 'no.sogni.familie', '-c', 'android.intent.category.LAUNCHER', '1');
const hjem = async () => { adb('shell', 'input', 'keyevent', 'KEYCODE_HOME'); await sleep(2500); };

try {
  await koble().catch(async () => { console.log('Chrome svarte ikke, starter appen på nytt'); start(); await sleep(10000); await koble(); });
  console.log('app-versjon i nettleseren:', await js(`localStorage.getItem('sogni-app')`), '| fullskjerm:', await js(`matchMedia('(display-mode: standalone)').matches`));
  await jsVent(`!!(S.fam&&S.loaded.items)`, 40);
  await js(`(async()=>{const i=myWidget();if(i)await removeItem(i.id);const k=ymd(new Date());
    await saveItem('e2e-w1',{type:'event',text:'Tannlege',date:k,time:'09:15',who:S.mid,by:S.mid,at:Date.now()});
    await saveItem('e2e-w2',{type:'event',text:'Fotball',date:addDays(k,-7),time:'17:30',repeat:'weekly',who:'alle',color:'#c9a465',by:S.mid,at:Date.now()});
    await saveItem('e2e-w3',{type:'event',text:'Hemmelig',date:k,time:'20:00',who:S.mid,private:true,owner:S.mid,by:S.mid,at:Date.now()});
    if(!items('dinner').some(x=>x.date===k))await saveItem('din-'+k,{type:'dinner',date:k,text:'Fiskesuppe',e2e:1,by:S.mid,at:Date.now(),done:false});
    S.hub='widget';setTab('hjem');return 1})()`);
  sjekk(await jsVent(`!!document.querySelector('#wmake')`, 20), 'siden «Kalender på hjemskjermen» vises'); bilde('1-siden');
  await js(`document.querySelector('#wmake').click()`);
  sjekk(await jsVent(`!!document.querySelector('#wgo')`, 20), 'slått på i appen'); await sleep(1500);
  await js(`document.querySelector('#wgo').click()`);
  sjekk(await trykk(/Legg ut «Måneden»/, 30), 'SOGNI-appen åpnet valgsiden'); await sleep(2500); bilde('2-legg-ut');
  const LEGG = /^(Add to home screen|Add automatically|Add)$/i;
  sjekk(await trykk(LEGG), 'måneden lagt ut'); await sleep(5000); bilde('2b-etter'); status();
  sjekk(await trykk(/Legg ut «Dagen i dag»/, 20, true), 'valgsiden er fortsatt åpen'); await sleep(2500);
  sjekk(await trykk(LEGG), 'dagen i dag lagt ut'); await sleep(3000); status();
  const d = await vent(() => fil('widget-data').includes('"days"') && fil('widget-data'), 60);
  sjekk(d && d.includes('Tannlege') && d.includes('Fotball'), 'telefonen hentet kalenderen'); sjekk(d && !d.includes('Hemmelig'), 'private avtaler er ikke med');
  await hjem(); await sleep(4000); bilde('3-hjemskjerm');
  sveip(0.83, 0.42, 0.09, 0.42); await sleep(2500); bilde('4-hjemskjerm-neste');
  adb('shell', 'cmd', 'uimode', 'night', 'yes'); await sleep(5000); bilde('5-morkt'); sveip(0.09, 0.42, 0.83, 0.42); await sleep(2000); bilde('6-morkt-forste'); adb('shell', 'cmd', 'uimode', 'night', 'no'); await sleep(4000);

  // Ny avtale i appen -> hjem -> widgeten oppdateres av seg selv
  start(); await sleep(12000); await koble(); await jsVent(`!!(S.fam&&S.loaded.items)`, 40);
  await js(`saveItem('e2e-w4',{type:'event',text:'Nyavtale',date:ymd(new Date()),time:'12:00',who:'alle',by:S.mid,at:Date.now()}).then(()=>1)`); await hjem();
  const t0 = Date.now(); sjekk(await vent(() => fil('widget-data').includes('Nyavtale'), 90), `oppdatert av seg selv etter at appen ble lukket (${Math.round((Date.now() - t0) / 1000)} s)`);

  // Trykk på widgeten åpner appen
  let åpnet = false; for (let i = 0; i < 3 && !åpnet; i++) { åpnet = await trykk(/^SOGNI-kalender\. I dag/, 4); if (!åpnet) { sveip(0.83, 0.42, 0.09, 0.42); await sleep(2000); } }
  await sleep(12000); sjekk(åpnet && /com\.android\.chrome/.test(prøv(() => adb('shell', 'dumpsys activity activities | grep topResumedActivity'))), 'trykk på widgeten åpner SOGNI'); bilde('7-apnet');
  await koble(); await jsVent(`!!(S.fam&&S.loaded.items)`, 40);

  // Slå av -> nøkkel og kopi slettes fra telefonen
  await js(`removeItem(widgetId()).then(()=>1)`); await hjem();
  sjekk(await vent(() => !fil('widget-token') && !fil('widget-data'), 90), 'nøkkel og kopi slettet fra telefonen når den slås av'); await sleep(3000); bilde('8-slatt-av');
} catch (e) { sjekk(false, 'testen stoppet: ' + e.message); bilde('feil'); }
finally {
  prøv(() => writeFileSync('/tmp/ut/widget-logcat.txt', adb('logcat', '-d')));
  try { start(); await sleep(10000); await koble(); await jsVent(`!!(S.fam&&S.loaded.items)`, 40);
    await js(`(async()=>{for(const x of S.items.filter(i=>/^e2e-w/.test(i.id)||i.e2e||i.id===widgetId()))await removeItem(x.id);return 1})()`); console.log('Ryddet opp i testkontoen'); } catch (e) { console.log('::warning::Klarte ikke å rydde opp: ' + e.message); }
}
process.exit(feil ? 1 : 0);
