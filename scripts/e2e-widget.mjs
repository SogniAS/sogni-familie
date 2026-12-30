// Tester kalenderen på hjemskjermen i emulator (etter scripts/e2e-android.mjs login). Kjøres av .github/workflows/android-test.yml.
// Slår på widgeten i appen, legger ut begge, sjekker at data hentes, oppdateres når appen lukkes, og slettes når den slås av.
import { sleep, adb, prøv, bilde, fil, sjekk, status, sveip, js, jsVent, start, hjem, vent, trykk, koble, feil } from './e2e-felles.mjs';
import { existsSync, writeFileSync } from 'node:fs';

try {
  await koble().catch(async () => { console.log('Chrome svarte ikke, starter appen på nytt'); start(); await sleep(10000); await koble(); });
  console.log('app-versjon i nettleseren:', await js(`localStorage.getItem('sogni-app')`), '| fullskjerm:', await js(`matchMedia('(display-mode: standalone)').matches`));
  await jsVent(`!!(S.fam&&S.loaded.items)`, 40);
  await js(`(async()=>{for(const x of S.items.filter(i=>/^e2e-w/.test(i.id)||i.kind==='widget'))await removeItem(x.id);const k=ymd(new Date());
    await saveItem('e2e-w1',{type:'event',text:'Tannlege',date:k,time:'09:15',who:S.mid,by:S.mid,at:Date.now()});
    await saveItem('e2e-w2',{type:'event',text:'Fotball',date:addDays(k,-7),time:'17:30',repeat:'weekly',who:'alle',color:'#c9a465',by:S.mid,at:Date.now()});
    await saveItem('e2e-w3',{type:'event',text:'Hemmelig',date:k,time:'20:00',who:S.mid,private:true,owner:S.mid,by:S.mid,at:Date.now()});
    if(!items('dinner').some(x=>x.date===k))await saveItem('din-'+k,{type:'dinner',date:k,text:'Fiskesuppe',e2e:1,by:S.mid,at:Date.now(),done:false});
    S.hub='widget';setTab('hjem');return 1})()`);
  sjekk(await jsVent(`!!document.querySelector('#wmake')`, 20), 'siden «Kalender på hjemskjermen» vises'); bilde('widget-1-siden');
  await js(`document.querySelector('#wmake').click()`);
  sjekk(await jsVent(`!!document.querySelector('#wgo')`, 20), 'slått på i appen'); await sleep(1500);
  await js(`document.querySelector('#wgo').click()`);
  sjekk(await trykk(/Legg ut «Måneden»/, 30), 'SOGNI-appen åpnet valgsiden'); await sleep(2500); bilde('widget-2-legg-ut');
  const LEGG = /^(Add to home screen|Add automatically|Add)$/i;
  sjekk(await trykk(LEGG), 'måneden lagt ut'); await sleep(5000); bilde('widget-2b-etter'); status();
  sjekk(await trykk(/Legg ut «Dagen i dag»/, 20, true), 'valgsiden er fortsatt åpen'); await sleep(2500);
  sjekk(await trykk(LEGG), 'dagen i dag lagt ut'); await sleep(3000); status();
  const d = await vent(() => fil('widget-data').includes('"days"') && fil('widget-data'), 60);
  sjekk(d && d.includes('Tannlege') && d.includes('Fotball'), 'telefonen hentet kalenderen'); sjekk(d && !d.includes('Hemmelig'), 'private avtaler er ikke med'); sjekk(d && !d.includes('Nyavtale'), 'starter uten den nye avtalen');
  await hjem(); await sleep(4000); bilde('widget-3-hjemskjerm');
  sveip(0.83, 0.42, 0.09, 0.42); await sleep(2500); bilde('widget-4-hjemskjerm-neste');
  adb('shell', 'cmd', 'uimode', 'night', 'yes'); await sleep(5000); bilde('widget-5-morkt'); sveip(0.09, 0.42, 0.83, 0.42); await sleep(2000); bilde('widget-6-morkt-forste'); adb('shell', 'cmd', 'uimode', 'night', 'no'); await sleep(4000);

  // Ny avtale i appen -> hjem -> widgeten oppdateres av seg selv
  // Verste tilfelle: Android har lukket Chrome mens appen lå i bakgrunnen. Da får ikke appen beskjed fra Chrome når den lukkes.
  // Krever at Chrome har bekreftet appen, og det er den bare på testgrener med android/test-nokkel.p12.
  if (existsSync('android/test-nokkel.p12')) { await sleep(8000); prøv(() => adb('shell', 'am', 'kill', 'com.android.chrome')); await sleep(2000); console.log('Chrome i gang før åpning:', prøv(() => adb('shell', 'pidof', 'com.android.chrome')).trim() || 'nei'); }
  start(); await sleep(12000); await koble(); await jsVent(`!!(S.fam&&S.loaded.items)`, 40);
  await js(`saveItem('e2e-w4',{type:'event',text:'Nyavtale',date:ymd(new Date()),time:'12:00',who:'alle',by:S.mid,at:Date.now()}).then(()=>1)`); await hjem();
  const t0 = Date.now(); const kom = sjekk(await vent(() => fil('widget-data').includes('Nyavtale'), 90), `oppdatert av seg selv etter at appen ble lukket (${Math.round((Date.now() - t0) / 1000)} s)`);
  // Vanlig tilfelle: åpne igjen med en gang, og lukk
  start(); await sleep(6000); await koble(); await jsVent(`!!(S.fam&&S.loaded.items)`, 40);
  await js(`removeItem('e2e-w4').then(()=>1)`); await hjem();
  if (kom) sjekk(await vent(() => { const d = fil('widget-data'); return d.includes('"days"') && !d.includes('Nyavtale'); }, 90), 'oppdatert igjen neste gang appen ble lukket');

  // Trykk på widgeten åpner appen
  let åpnet = false; for (let i = 0; i < 3 && !åpnet; i++) { åpnet = await trykk(/^SOGNI-kalender\. I dag/, 4); if (!åpnet) { sveip(0.83, 0.42, 0.09, 0.42); await sleep(2000); } }
  await sleep(12000); sjekk(åpnet && /com\.android\.chrome/.test(prøv(() => adb('shell', 'dumpsys activity activities | grep topResumedActivity'))), 'trykk på widgeten åpner SOGNI'); bilde('widget-7-apnet');
  await koble(); await jsVent(`!!(S.fam&&S.loaded.items)`, 40);

  // Slå av -> nøkkel og kopi slettes fra telefonen
  await js(`removeItem(widgetId()).then(()=>1)`); await hjem();
  sjekk(await vent(() => !fil('widget-token') && !fil('widget-data'), 90), 'nøkkel og kopi slettet fra telefonen når den slås av'); await sleep(3000); bilde('widget-8-slatt-av');
} catch (e) { sjekk(false, 'testen stoppet: ' + e.message); bilde('widget-feil'); }
finally {
  prøv(() => writeFileSync('/tmp/ut/widget-logcat.txt', adb('logcat', '-d')));
  try { start(); await sleep(10000); await koble(); await jsVent(`!!(S.fam&&S.loaded.items)`, 40);
    await js(`(async()=>{for(const x of S.items.filter(i=>/^e2e-w/.test(i.id)||i.e2e||i.kind==='widget'))await removeItem(x.id);return 1})()`); console.log('Ryddet opp i testkontoen'); } catch (e) { console.log('::warning::Klarte ikke å rydde opp: ' + e.message); }
}
process.exit(feil ? 1 : 0);
