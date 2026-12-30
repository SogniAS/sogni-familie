// Tester varsler i Android-appen i emulator (etter e2e-android.mjs login og igjen).
// Nei til varsler skal ikke låse dem for alltid: appen skal kunne spørre igjen, og ellers åpne varselinnstillingene.
import { existsSync } from 'node:fs';
import { sleep, adb, prøv, bilde, sjekk, js, start, vent, trykk, knapper, koble, feil } from './e2e-felles.mjs';
// Chrome lar bare appen styre varslene når den er bekreftet med assetlinks.json. Det er den bare på testgrener med android/test-nokkel.p12.
if (!existsSync('android/test-nokkel.p12')) { console.log('Hopper over varseltesten: testappen er ikke bekreftet på denne grenen'); process.exit(0); }
const topp = () => prøv(() => adb('shell', 'dumpsys activity activities | grep topResumedActivity'));
const tillatt = () => js('Notification.permission');
const spør = async () => { await js(`(()=>{window.__svar='venter';Notification.requestPermission().then(r=>window.__svar=r);return 1})()`); await sleep(2500); };
const svar = () => vent(async () => { const r = await js('window.__svar').catch(() => 0); return r && r !== 'venter' ? r : null; }, 15);
const JA = /^(Allow|Tillat)$/i, NEI = /^(Don.t allow|Ikke tillat)$/i;
const åpne = async () => { start(); await sleep(8000); await koble(); await sleep(2000); };
try {
  await koble().catch(åpne);
  let p = await tillatt(); sjekk(p === 'default', `nyinstallert: varsler er «${p}»`);
  await spør(); bilde('varsel-1-spor'); sjekk(await trykk(JA, 10), 'Android spør om lov'); const r1 = await svar(); sjekk(r1 === 'granted', `etter Tillat: «${r1}»`);
  await js(`navigator.serviceWorker.ready.then(r=>r.showNotification('SOGNI-test')).then(()=>1)`);
  sjekk(await vent(() => /pkg=no\.sogni\.familie/.test(prøv(() => adb('shell', 'dumpsys', 'notification', '--noredact'))), 15), 'varselet kommer fra SOGNI'); bilde('varsel-2-varsel');

  adb('shell', 'pm', 'revoke', 'no.sogni.familie', 'android.permission.POST_NOTIFICATIONS');
  for (const a of ['no.sogni.familie', 'com.android.chrome']) adb('shell', 'am', 'force-stop', a);
  await sleep(5000); await åpne();
  p = await tillatt(); sjekk(p === 'default', `slått av: «${p}» (skal ikke være denied)`);
  let innst = false;
  for (let i = 1; i <= 4 && !innst; i++) {
    await spør(); innst = /settings/i.test(topp()); if (innst) break;
    const nei = await trykk(NEI, 6); await sleep(1500); innst = /settings/i.test(topp()); console.log(`nei nr. ${i}: trykket ${nei}, svar ${await js('window.__svar').catch(() => '?')}, innstillinger ${innst}`);
  }
  bilde('varsel-3-innstillinger'); sjekk(innst, 'når Android ikke spør mer, åpnes varselinnstillingene');
  if (innst) {
    if (!await trykk(/^All SOGNI.*notifications$|^Allow notifications$|^Tillat varsler$/i, 10)) console.log(knapper().map(k => k.t).filter(Boolean).join(' | '));
    await sleep(1500); bilde('varsel-4-paa'); adb('shell', 'input', 'keyevent', 'KEYCODE_BACK'); const r = await svar(); sjekk(r === 'granted', `slått på i innstillingene: «${r}»`);
  }
} catch (e) { sjekk(false, 'varseltesten stoppet: ' + e.message); bilde('varsel-feil'); }
process.exit(feil ? 1 : 0);
