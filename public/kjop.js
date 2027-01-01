/* ---------- Kjøp i iPhone-appen (App Store) ----------
   Brukes bare i iPhone-appen fra App Store. Der krever Apple at abonnementet kjøpes med Apples eget kjøp,
   så her vises ikke Vipps-prisene. Selve kjøpet skjer i den lille iPhone-koden (SogniKjop), og serveren
   (/api/apple) spør Apple om kjøpet før abonnementet lagres på familien. */
const KJOP=(()=>{
  // Familiestørrelser i App Store. Endres her og i App Store Connect samtidig.
  const TIERS=[
    {max:5,name:'Familie',m:'no.sogni.familie.m5',a:'no.sogni.familie.a5'},
    {max:8,name:'Stor familie',m:'no.sogni.familie.m8',a:'no.sogni.familie.a8'},
    {max:10,name:'Storfamilie',m:'no.sogni.familie.m10',a:'no.sogni.familie.a10'}];
  const ALL=TIERS.flatMap(t=>[t.m,t.a]);
  const plug=()=>{try{return window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.SogniKjop||null}catch(e){return null}};
  const on=()=>{try{return localStorage.getItem('sogni-kilde')==='ios'&&!!plug()}catch(e){return false}};
  const size=()=>S.fam&&S.fam.members?S.fam.members.length:1;
  const tierFor=n=>TIERS.find(t=>n<=t.max)||TIERS[TIERS.length-1];
  const tierOf=pid=>TIERS.find(t=>t.m===pid||t.a===pid);
  let prods=null,sub=undefined,synced=false,subFid=null;
  const fmtDate=s=>{const d=new Date(s);return `${d.getDate()}. ${MONTHS[d.getMonth()]} ${d.getFullYear()}`};
  const isActive=r=>r&&['active','grace','billing'].includes(r.status)&&(!r.expires_at||new Date(r.expires_at)>new Date());

  async function loadProducts(){if(prods)return prods;try{const r=await plug().products({ids:ALL});prods={};(r.products||[]).forEach(p=>prods[p.id]=p)}catch(e){prods=null}return prods}
  async function loadSub(){subFid=S.fid;try{const {data}=await SB.from('store_subs').select('*').eq('family_id',S.fid).order('expires_at',{ascending:false});sub=(data||[]).find(isActive)||(data||[])[0]||null}catch(e){sub=null}return sub}

  async function tell(t){ // gi serveren beskjed om et kjøp
    const ses=(await SB.auth.getSession()).data.session;
    const r=await fetch('/api/apple',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+(ses&&ses.access_token||'')},body:JSON.stringify({transactionId:t.transactionId,familyId:S.fid})});
    const d=await r.json().catch(()=>({}));if(!r.ok||!d.ok)throw new Error(d.error||('http_'+r.status));return d.sub}

  // Ved oppstart: meld fra om aktive kjøp (fanger fornyelser), og lytt etter nye.
  // synced = hvilken bruker og familie som er meldt fra for, så et nytt kjøp blir sendt også etter utlogging og innlogging som en annen.
  let listening=false;const who=()=>USER&&S.fid?USER.id+'|'+S.fid:'';
  async function syncNow(){const k=who();if(synced===k||!on()||!k)return;synced=k;let n=0;
    try{const r=await plug().current();for(const t of (r.items||[]))if(ALL.includes(t.productId))await tell(t).then(()=>n++).catch(()=>{})}catch(e){}
    if(n){sub=undefined;if(S.hub==='abonnement')paint();gate()}
    if(!listening){listening=true;try{plug().addListener('transaction',t=>{if(ALL.includes(t.productId))tell(t).then(()=>{sub=undefined;if(S.hub==='abonnement')paint();gate()}).catch(()=>{})})}catch(e){}}}
  setInterval(()=>{if(who()&&synced!==who())syncNow()},2000);

  const priceLine=(p,unit)=>p?`${esc(p.price)} ${unit==='a'?'i året':'i måneden'}`:'';
  const trial=p=>p&&p.eligible&&p.intro&&p.intro.mode==='free'?(p.intro.unit==='1m'&&p.intro.count===1?'Første måned gratis':'Gratis prøveperiode'):'';

  function label(){const t=tierFor(size()),p=prods&&prods[t.m];return isActive(sub)?'Aktivt abonnement':(p?`${p.price} i måneden`:`${t.name}, opptil ${t.max} personer`)}

  function legal(){return `<p class="muted small" style="margin:12px 0 0">Abonnementet betales med Apple-kontoen din og fornyes automatisk til samme pris, hvis du ikke sier det opp senest 24 timer før perioden er slutt. Du sier opp i Innstillinger → navnet ditt → Abonnementer. Prøveperioden gjelder én gang per Apple-konto.</p>
    <p class="small" style="margin:8px 0 0"><a href="/vilkar.html" target="_blank" rel="noopener">Vilkår</a> · <a href="https://www.apple.com/legal/internet-services/itunes/dev/stdeula/" target="_blank" rel="noopener">Apples standardvilkår (EULA)</a> · <a href="/personvern.html" target="_blank" rel="noopener">Personvern</a></p>`}

  async function buy(pid,btn){const old=btn.textContent;btn.disabled=true;btn.textContent='Venter på App Store …';
    try{const r=await plug().purchase({id:pid,account:USER.id});
      if(r.status==='ok'){btn.textContent='Lagrer …';await tell(r);sub=undefined;toast('Takk! Abonnementet er i orden 🎉');paint();gate();return}
      if(r.status==='pending'){toast('Kjøpet venter på godkjenning (for eksempel «Spør om kjøp»).');}
      else if(r.status!=='cancelled')toast('Kjøpet gikk ikke gjennom. Prøv igjen.')}
    catch(e){toast(/other_account/.test(e.message)?'Dette kjøpet hører til en annen SOGNI-konto.':'Noe gikk galt ('+String(e.message||'').slice(0,30)+'). Du er ikke trukket to ganger. Prøv «Gjenopprett kjøp».')}
    btn.disabled=false;btn.textContent=old}

  async function restore(btn){btn.disabled=true;btn.textContent='Henter …';let n=0;
    let r=null,err='';try{r=await plug().restore()}catch(e){btn.disabled=false;btn.textContent='Gjenopprett kjøp';toast('Gjenopprettingen ble avbrutt.');return}
    for(const t of (r.items||[]))if(ALL.includes(t.productId)){try{await tell(t);n++}catch(e){err=e.message||'feil'}}
    if(!n&&/other_account/.test(err)){sub=undefined;toast('Kjøpet på denne Apple-kontoen hører til en annen SOGNI-konto.');paint();gate();return}
    if(!n&&err){sub=undefined;toast('Fant kjøpet, men klarte ikke å lagre det ('+String(err).slice(0,30)+'). Prøv igjen litt senere.');paint();gate();return}
    sub=undefined;toast(n?'Kjøpet er hentet tilbake.':'Fant ingen aktive kjøp på denne Apple-kontoen.');paint();gate()}

  function page(el,back){
    el.innerHTML=back+`<div class="sechead"><div><div class="eyebrow">Hjem</div><h2>Abonnement</h2></div></div><div id="kjopBox"><div class="box muted">Henter fra App Store …</div></div>`;
    Promise.all([loadProducts(),(sub===undefined||subFid!==S.fid)?loadSub():sub]).then(()=>{const box=$('#kjopBox');if(!box)return;
      const n=size(),need=tierFor(n),act=isActive(sub)?sub:null,have=act&&tierOf(act.product);
      let h='';
      if(act){h+=`<div class="box stack" style="gap:6px"><b>Dere har ${esc(have?have.name:'abonnement')} ✓</b><div class="small muted">${act.status==='billing'||act.status==='grace'?'Apple får ikke trukket betalingen. Sjekk betalingsmåten i App Store.':act.expires_at?`Fornyes ${fmtDate(act.expires_at)}, hvis det ikke er sagt opp.`:''}${act.sandbox?' (testkjøp)':''}</div>
        <button class="btn line sm" id="kman">Administrer eller si opp</button></div>`}
      const showTier=!act||(have&&have.max<n)?need:null;
      if(showTier){
        if(act)h+=`<p class="box small" style="margin:12px 0 0">Familien har nå ${n} personer. ${esc(have.name)} gjelder opptil ${have.max}. Bytt til ${esc(showTier.name)}, så justerer Apple prisen.</p>`;
        if(!prods||!prods[showTier.m]){h+=`<div class="box muted" style="margin-top:12px">Fikk ikke hentet prisene fra App Store. Sjekk nettet og prøv igjen.</div>`}
        else{const pm=prods[showTier.m],pa=prods[showTier.a];
          h+=`<div class="box stack" style="gap:10px;margin-top:${act?12:0}px"><div><b>${esc(showTier.name)}</b> <span class="muted small">· opptil ${showTier.max} personer (dere er ${n})</span></div>
          <button class="btn block" data-buy="${pm.id}">${trial(pm)?esc(trial(pm))+', så ':''}${priceLine(pm,'m')}</button>
          ${pa?`<button class="btn line block" data-buy="${pa.id}">${trial(pa)?esc(trial(pa))+', så ':''}${priceLine(pa,'a')}</button>`:''}
          <div class="small muted">${TIERS.map(t=>{const p=prods[t.m];return `${esc(t.name)} (opptil ${t.max}): ${p?esc(p.price):'–'}/mnd`}).join(' · ')}</div></div>`}}
      h+=`<button class="btn ghost sm" id="krest" style="margin-top:12px">Gjenopprett kjøp</button>`+legal();
      box.innerHTML=h;
      box.querySelectorAll('[data-buy]').forEach(b=>b.onclick=()=>buy(b.dataset.buy,b));
      const m=$('#kman');if(m)m.onclick=()=>plug().manage().catch(()=>toast('Åpne Innstillinger → navnet ditt → Abonnementer.'));
      $('#krest').onclick=e=>restore(e.target)})}

  function sizeSheet(full){const n=size();
    sheet(`<h2>${full?'Familien er full':'Slik er prisen'}</h2><p class="muted" style="margin:0 0 12px">${full?`En familie kan ha opptil ${TIERS[TIERS.length-1].max} personer.`:'Prisen avhenger av hvor mange dere er i familien. Alle voksne får hele appen, og barna får barnas app.'}</p>
    <div class="box" style="padding:4px 14px"><div class="list">${TIERS.map(t=>{const me=t===tierFor(n),p=prods&&prods[t.m];return `<div class="item" style="${me?'font-weight:700;color:var(--head)':''}"><span class="txt">${esc(t.name)}: opptil ${t.max} personer${me?' (dere nå)':''}</span><span>${p?esc(p.price)+'/mnd':''}</span></div>`}).join('')}</div></div>
    <p class="muted small" style="margin:12px 0 0">Du kjøper abonnementet under Hjem → Innstillinger → Abonnement.</p>`);loadProducts()}

  function note(){const n=size(),now=tierFor(n),nx=tierFor(n+1);return nx!==now?`Med en person til blir dere ${n+1}, og da trengs ${nx.name} (opptil ${nx.max} personer).`:`${now.name} gjelder opptil ${now.max} personer, så dette barnet er inkludert.`}


  /* Betalingsmur (bare iPhone-appen): etter 30 gratis dager må familien ha et aktivt abonnement.
     Dagene telles fra familien ble laget, men tidligst fra WALL_FROM, så de som brukte appen fra før får 30 nye dager. */
  const WALL_FROM='2027-01-01T00:00:00+01:00',TRIAL_DAYS=30;
  const trialEnd=()=>{const c=S.fam&&S.fam.created?new Date(S.fam.created):new Date(),f=new Date(WALL_FROM);return new Date(Math.max(c,f)+TRIAL_DAYS*864e5)};
  const daysLeft=()=>Math.ceil((trialEnd()-Date.now())/864e5);
  let gating=false,free=false,freeFid=null;
  async function loadFree(){freeFid=S.fid;try{const {data,error}=await SB.from('free_families').select('family_id').eq('family_id',S.fid).maybeSingle();free=!error&&!!data}catch(e){free=false}}
  async function gate(){if(!on()||!S.fam||!S.fid||gating)return;
    if(daysLeft()>0){wallOff();return}
    if(subFid!==S.fid)sub=undefined;
    gating=true;try{if(freeFid!==S.fid)await loadFree();if(sub===undefined)await loadSub()}finally{gating=false}
    if(free||isActive(sub)){wallOff();return}
    await loadProducts();wallOn()}
  function wallOff(){const w=document.getElementById('wall');if(w)w.remove()}
  function wallOn(){let w=document.getElementById('wall');if(!w){w=document.createElement('div');w.id='wall';w.setAttribute('role','dialog');w.setAttribute('aria-modal','true');document.body.appendChild(w)}
    const n=size(),t=tierFor(n),pm=prods&&prods[t.m],pa=prods&&prods[t.a],fam=S.fam&&S.fam.name||'Familien';
    w.innerHTML=`<div class="wallin"><div class="walllogo">${LOGO}</div><h1>Prøvemåneden er over</h1>
      <p class="walllead">${esc(fam)} har brukt SOGNI i ${TRIAL_DAYS} dager. Alt dere har lagt inn er trygt lagret og venter på dere.</p>
      <div class="wallplan"><div class="wallrow"><b>${esc(t.name)}</b><span class="walltag">Opptil ${t.max} personer</span></div>
        <div class="wallrow" style="margin-top:6px"><span class="wallprice">${pm?esc(pm.price):'…'}</span><span class="muted small">i måneden</span></div>
        <ul class="small"><li>Felles kalender, middag og lister</li><li>Varsler, To hjem og barnas app</li><li>Hele familien bruker samme abonnement</li></ul></div>
      ${pm?`<button class="btn block wallbuy" data-buy="${pm.id}">${trial(pm)?esc(trial(pm))+', så '+esc(pm.price)+' i måneden':'Fortsett for '+esc(pm.price)+' i måneden'}</button>`:`<div class="box small muted">Fikk ikke hentet prisene fra App Store. Sjekk nettet.</div><button class="btn block" id="wretry">Prøv igjen</button>`}
      ${pa?`<button class="btn line block" data-buy="${pa.id}">${trial(pa)?esc(trial(pa))+', så '+esc(pa.price)+' i året':'Betal for et år: '+esc(pa.price)}</button>`:''}
      <p class="muted small" style="text-align:center;margin:0">Det holder at én i familien betaler.</p>
      <button class="btn ghost block sm" id="wrest">Jeg har betalt før – gjenopprett kjøp</button>
      ${legal()}
      <div class="walllinks"><button class="link small" id="wlo">Logg ut</button><button class="link small" id="wdel">Slett kontoen</button></div></div>`;
    w.querySelectorAll('[data-buy]').forEach(b=>b.onclick=()=>buy(b.dataset.buy,b));
    $('#wrest').onclick=e=>restore(e.target);
    const r=$('#wretry');if(r)r.onclick=()=>{prods=null;sub=undefined;gate()};
    $('#wlo').onclick=()=>{wallOff();logout()};
    $('#wdel').onclick=()=>deleteAccountSheet()}
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){sub=undefined;freeFid=null;gate()}});

  if(on())loadProducts();
  return {on,page,label,sizeSheet,note,TIERS,gate,daysLeft};
})();
window.KJOP=KJOP;
