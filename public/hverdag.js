/* SOGNI · hverdagsfunksjoner: frister og betalinger, utstyr til i morgen, husk-datoer, lim inn melding,
   kjøreliste, bursdagsinvitasjoner, handleliste etter avdeling, angre sletting, avlyst, skjermtid.
   Lastes etter app.js og bruker funksjonene derfra. */

/* ---------- angre sletting ---------- */
let undoBuf=[],undoT=null;
removeItem=function(id){const x=findItem(id),p=Back.delItem(S.fid,id);
  if(x&&x.kind!=='push'){undoBuf.push(Object.assign({},x));clearTimeout(undoT);undoT=setTimeout(()=>{undoBuf=[]},8000);
    const n=undoBuf.length;setTimeout(()=>{toast(`${n===1?'«'+esc(String(undoBuf[0]&&undoBuf[0].text||'').slice(0,30))+'» er slettet':n+' ting er slettet'} <button class="undo" id="undoBtn">Angre</button>`);
      const b=$('#undoBtn');if(b)b.onclick=async()=>{const l=undoBuf;undoBuf=[];$('#toast').hidden=true;for(const y of l)await safe(saveItem(y.id,y));toast('Det er tilbake')}},0)}
  return p};

/* ---------- avlyst ---------- */
const isCx=(x,k)=>!!(x&&(x.cancelled||(k&&(x.cx||[]).includes(k))));
const evName=(x,k)=>(x.school?"🏫 ":"")+(isCx(x,k)?`<s>${esc(x.text)}</s> <span class="tag cxtag">Avlyst</span>`:esc(x.text));
function toggleCx(id,k){const x=findItem(id);if(!x)return;const d=Object.assign({},x);
  if(x.repeat){const l=(x.cx||[]).slice(),i=l.indexOf(k);if(i<0)l.push(k);else l.splice(i,1);d.cx=l}else d.cancelled=!x.cancelled;
  safe(saveItem(id,d));if(!x.private&&isCx(d,k))act(`avlyste «${x.text}» ${dayName(k)} ${parseYmd(k).getDate()}.`)}

/* ---------- frister og betalinger: notat kind:'bill' {text, due, amount, who, paid, note} ---------- */
const bills=()=>items('note').filter(x=>x.kind==='bill').sort((a,b)=>(a.paid-b.paid)||(a.due||'9').localeCompare(b.due||'9'));
const daysTo=(k,from)=>Math.round((parseYmd(k)-parseYmd(from||ymd(new Date())))/864e5);
const dueTxt=n=>n<0?(n===-1?'i går':-n+' dager siden'):n===0?'i dag':n===1?'i morgen':'om '+n+' dager';
const BILL_TPL=['SFO','Barnehage','Strøm','Husleie','Påmelding','Klassetur','Kontingent','Regning'];
function billSheet(x){const today=ymd(new Date());
  sheet(`<h2>${x?'Endre frist':'Ny frist eller betaling'}</h2><form class="stack" id="blf" style="margin-top:10px">
  <div class="field"><label for="blt">Hva gjelder det?</label><input class="input" id="blt" required maxlength="60" value="${x?esc(x.text):''}" placeholder="F.eks. Betale SFO, påmelding til fotball"></div>
  ${x?'':`<div class="chips">${BILL_TPL.map(t=>`<button type="button" class="fchip" data-bt="${t}">${t}</button>`).join('')}</div>`}
  <div class="grid2"><div class="field"><label for="bld">Frist</label><input class="input" type="date" id="bld" required value="${x?x.due:addDays(today,7)}"></div>
  <div class="field"><label for="bla">Beløp (kr)</label><input class="input" id="bla" inputmode="numeric" maxlength="7" value="${x&&x.amount?x.amount:''}" placeholder="Valgfritt"></div></div>
  <div class="field"><label for="blw">Hvem ordner det?</label><select class="select" id="blw">${whoOptions(x?x.who:'alle',true)}</select></div>
  <p class="muted small" style="margin:0">Dere får påminnelse dagen før i «God morgen»-varselet, og den vises på «I dag».</p>
  <button class="btn block">Lagre</button>${x?`<button type="button" class="btn line block" id="blp">${x.paid?'Ikke betalt likevel':'✓ Betalt / ordnet'}</button><button type="button" class="btn ghost block" id="blx">Slett</button>`:''}</form>`,()=>{
  document.querySelectorAll('[data-bt]').forEach(b=>b.onclick=()=>{$('#blt').value=b.dataset.bt});
  $('#blf').onsubmit=async e=>{e.preventDefault();const t=$('#blt').value.trim();if(!t)return;const a=parseInt(String($('#bla').value).replace(/\D/g,''),10);
    const d=Object.assign({},x||{type:'note',kind:'bill',paid:false,by:S.mid},{text:t.slice(0,60),due:$('#bld').value,amount:a>0?a:null,who:$('#blw').value,at:Date.now()});
    try{await saveItem(x?x.id:uid(),d);if(!x)act(`la inn fristen «${d.text}» ${longDate(d.due)}`);closeSheet()}catch(er){toast('Ble ikke lagret. Prøv igjen.')}};
  const p=$('#blp');if(p)p.onclick=()=>{payBill(x.id,!x.paid);closeSheet()};const dx=$('#blx');if(dx)dx.onclick=()=>{safe(removeItem(x.id));closeSheet()}})}
function payBill(id,on){const x=findItem(id);if(!x)return;safe(saveItem(id,Object.assign({},x,{paid:on,paidBy:S.mid,paidAt:Date.now()})));if(on)act(`har ordnet «${x.text}»`)}
function billRow(x){const n=x.due?daysTo(x.due):null;return `<div class="item ${x.paid?'done':''}"><input type="checkbox" class="check" data-bp="${x.id}" ${x.paid?'checked':''} aria-label="Betalt: ${esc(x.text)}">
  <button class="txt plain" data-be="${x.id}" style="text-align:left"><div class="main">${esc(x.text)}${x.amount?` <b>${x.amount} kr</b>`:''}</div><div class="meta" style="${!x.paid&&n!=null&&n<=1?'color:var(--accent);font-weight:700':''}">${x.paid?'Ordnet':'Frist '+(n!=null&&Math.abs(n)<=7?dueTxt(n):longDate(x.due))}${x.who&&x.who!=='alle'?' · '+esc(mname(x.who)):''}</div></button></div>`}
function bindBills(root){root.querySelectorAll('[data-bp]').forEach(c=>c.onchange=()=>payBill(c.dataset.bp,c.checked));root.querySelectorAll('[data-be]').forEach(b=>b.onclick=()=>billSheet(findItem(b.dataset.be)))}
function billPage(el,back){const l=bills(),open=l.filter(x=>!x.paid),done=l.filter(x=>x.paid).slice(-8).reverse(),sum=open.reduce((a,x)=>a+(x.amount||0),0);
  el.innerHTML=back+`<div class="sechead"><div><div class="eyebrow">Hjem</div><h2>Frister og datoer</h2></div></div>
  <p class="muted" style="margin:-4px 0 12px">Påmeldinger, SFO, regninger og datoer dere må huske, som pass og garantier. Dere får beskjed i god tid.</p>
  <button class="btn block" id="bladd" style="margin-bottom:12px">+ Ny frist</button>
  ${sum?`<p class="small" style="margin:0 0 8px">Til sammen <b>${sum} kr</b> som ikke er betalt.</p>`:''}
  <div class="box" style="padding:4px 14px"><div class="list">${open.map(billRow).join('')||'<p class="empty" style="padding:12px 0">Ingen frister nå. 🎉</p>'}</div></div>
  ${done.length?`<div class="eyebrow" style="margin:16px 0 6px">Ordnet</div><div class="box" style="padding:4px 14px"><div class="list">${done.map(billRow).join('')}</div></div>`:''}
  ${allDatesBox()}`;
  $('#bladd').onclick=()=>billSheet();bindBills(el);bindAllDates()}
// Husk-datoer for hele familien (lagres fortsatt i familiekortet til hver person: info-<mid>.dates)
function allDatesBox(){const today=ymd(new Date()),l=[];items('note').filter(x=>x.kind==='info'&&member(x.who)).forEach(x=>(x.dates||[]).forEach((d,i)=>l.push({who:x.who,d,i,k:dateNext(d,today)})));
  l.sort((a,b)=>(a.k||'9').localeCompare(b.k||'9'));
  return `<div class="eyebrow" style="margin:18px 0 6px">Husk-datoer</div><p class="muted small" style="margin:0 0 8px">Pass, garantier, oppsigelser og årlig tannlege.</p>
  <div class="box" style="padding:4px 14px"><div class="list">${l.map(({who,d,i,k})=>{const n=k?daysTo(k):null;return `<div class="item"><div class="txt" data-ade="${who}|${i}" style="cursor:pointer"><div class="main">${esc(d.t)} <span class="muted small">· ${esc(mname(who))}</span>${d.yr?' <span class="muted small">↻ hvert år</span>':''}</div><div class="meta">${k?longDate(k)+(n!=null&&n>=-7&&n<=60?' · '+dueTxt(n):''):''}</div></div><button class="x" data-adx="${who}|${i}" aria-label="Fjern ${esc(d.t)}">×</button></div>`}).join('')||'<p class="empty" style="padding:12px 0">Ingen husk-datoer ennå.</p>'}</div></div>
  <button class="btn ghost block" id="adadd" style="margin-top:10px">+ Legg til husk-dato</button>`}
function bindAllDates(){const add=$('#adadd');if(add)add.onclick=()=>{const ms=S.fam.members;if(ms.length===1)return dateSheet(ms[0].id);
    sheet(`<h2>Hvem gjelder det?</h2><div class="stack" style="margin-top:10px">${ms.map(m=>`<button class="btn line block" data-adw="${m.id}">${esc(m.name)}</button>`).join('')}</div>`,()=>document.querySelectorAll('[data-adw]').forEach(b=>b.onclick=()=>{closeSheet();setTimeout(()=>dateSheet(b.dataset.adw),250)}))};
  document.querySelectorAll('[data-ade]').forEach(b=>b.onclick=()=>{const [w,i]=b.dataset.ade.split('|');dateSheet(w,+i)});
  document.querySelectorAll('[data-adx]').forEach(b=>b.onclick=async()=>{const [w,i]=b.dataset.adx.split('|'),x=infoOf(w),l=(x.dates||[]).slice();l.splice(+i,1);await safe(saveItem('info-'+w,Object.assign({},x,{dates:l,at:Date.now()})))})}

/* ---------- husk-datoer i familiekortet: info-<mid>.dates [{t, d, warn, yr}] ---------- */
const DATE_TPL=[['Pass går ut',90,0],['Garanti går ut',30,0],['Oppsigelsesfrist',14,0],['Tannlege',30,1],['EU-kontroll',30,0],['Forsikring fornyes',30,1],['Førerkort går ut',60,0]];
const dateNext=(d,today)=>{if(!d||!/^\d{4}-\d\d-\d\d$/.test(d.d||''))return null;if(!d.yr)return d.d;const y=+today.slice(0,4);let k=y+d.d.slice(4);if(k<today)k=(y+1)+d.d.slice(4);return k};
function remindDates(){const today=ymd(new Date()),out=[];items('note').filter(x=>x.kind==='info').forEach(x=>(x.dates||[]).forEach((d,i)=>{const k=dateNext(d,today);if(!k)return;const n=daysTo(k,today);
  if(n>=-7&&n<=(+d.warn||30))out.push({x,d,i,k,n})}));return out.sort((a,b)=>a.n-b.n)}
function datesBox(who){const x=infoOf(who),l=(x.dates||[]).map((d,i)=>({d,i,k:dateNext(d,ymd(new Date()))})).sort((a,b)=>(a.k||'9').localeCompare(b.k||'9'));
  return `<div class="eyebrow" style="margin:18px 0 6px">Husk-datoer</div><p class="muted small" style="margin:0 0 8px">Pass, garantier, oppsigelser og årlig tannlege. Dere får beskjed i god tid.</p>
  <div class="box" style="padding:4px 14px"><div class="list">${l.map(({d,i,k})=>{const n=k?daysTo(k):null;return `<div class="item"><div class="txt" data-de="${i}" style="cursor:pointer"><div class="main">${esc(d.t)}${d.yr?' <span class="muted small">↻ hvert år</span>':''}</div><div class="meta">${k?longDate(k)+(n!=null&&n>=-7&&n<=60?' · '+dueTxt(n):''):''}</div></div><button class="x" data-dx="${i}" aria-label="Fjern ${esc(d.t)}">×</button></div>`}).join('')||'<p class="empty" style="padding:10px 0;margin:0">Ingen datoer ennå.</p>'}</div></div>
  <button class="btn ghost block" id="dadd" style="margin-top:10px">+ Legg til husk-dato</button>`}
function bindDates(who){const add=$('#dadd');if(add)add.onclick=()=>dateSheet(who);document.querySelectorAll('[data-de]').forEach(b=>b.onclick=()=>dateSheet(who,+b.dataset.de));
  document.querySelectorAll('[data-dx]').forEach(b=>b.onclick=async()=>{const x=infoOf(who),l=(x.dates||[]).slice();l.splice(+b.dataset.dx,1);await safe(saveItem('info-'+who,Object.assign({},x,{dates:l,at:Date.now()})))})}
function dateSheet(who,idx){const e0=idx!=null?(infoOf(who).dates||[])[idx]:null;sheet(`<div class="eyebrow">${esc(mname(who))}</div><h2>${e0?'Endre husk-dato':'Ny husk-dato'}</h2><form class="stack" id="dtf" style="margin-top:10px">
  <div class="chips">${DATE_TPL.map(([t])=>`<button type="button" class="fchip" data-dt="${t}">${t}</button>`).join('')}</div>
  <div class="field"><label for="dtt">Hva skal dere huske?</label><input class="input" id="dtt" required maxlength="50" placeholder="F.eks. Pass går ut" value="${e0?esc(e0.t):''}"></div>
  <div class="grid2"><div class="field"><label for="dtd">Dato</label><input class="input" type="date" id="dtd" required value="${e0?e0.d:''}"></div>
  <div class="field"><label for="dtw">Si fra</label><select class="select" id="dtw">${[[7,'1 uke før'],[14,'2 uker før'],[30,'1 måned før'],[60,'2 måneder før'],[90,'3 måneder før']].map(([v,t])=>`<option value="${v}"${v===(e0?+e0.warn||30:30)?' selected':''}>${t}</option>`).join('')}</select></div></div>
  <label class="row" style="gap:8px;font-size:15px"><input type="checkbox" id="dty" style="width:22px;height:22px;accent-color:var(--accent)"${e0&&e0.yr?' checked':''}> Gjentas hvert år</label>
  <button class="btn block">Lagre</button>${e0?'<button type="button" class="btn ghost block" id="dtx">Slett</button>':''}</form>`,()=>{
  document.querySelectorAll('[data-dt]').forEach(b=>b.onclick=()=>{const f=DATE_TPL.find(x=>x[0]===b.dataset.dt);$('#dtt').value=f[0];$('#dtw').value=String(f[1]);$('#dty').checked=!!f[2]});
  $('#dtf').onsubmit=async e=>{e.preventDefault();const t=$('#dtt').value.trim();if(!t)return;const x=infoOf(who);
    const n={t:t.slice(0,50),d:$('#dtd').value,warn:+$('#dtw').value,yr:$('#dty').checked},l=(x.dates||[]).slice();if(e0)l[idx]=n;else l.push(n);
    try{await saveItem('info-'+who,Object.assign({},x,{dates:l,by:S.mid,at:Date.now()}));closeSheet()}catch(er){toast('Ble ikke lagret. Prøv igjen.')}}})}

/* ---------- utstyr: notat 'gear' {list:[{t, items:[…]}]} — hva barna trenger til hver aktivitet ---------- */
const GEAR_TPL={'Svømming':['Badetøy','Håndkle','Badehette','Sjampo'],'Fotball':['Fotballsko','Leggskinn','Drikkeflaske','Treningstøy'],'Gym':['Gymtøy','Joggesko','Håndkle'],
  'Turn':['Turntøy','Strikk til håret','Drikkeflaske'],'Ski':['Ski og staver','Skisko','Ekstra votter','Varm drikke'],'Håndball':['Innesko','Drikkeflaske','Treningstøy'],'Korps':['Instrument','Noter','Uniform'],'Speider':['Kniv','Lommelykt','Matpakke','Ullklær']};
const gearNote=()=>findItem('gear')||{type:'note',kind:'gear',text:'Utstyr',list:[]};
const gearRule=t=>{const lt=String(t||'').toLowerCase();return (gearNote().list||[]).find(r=>r.t&&lt.includes(r.t.toLowerCase())&&(r.items||[]).length)};
function gearOn(k){return items('event').filter(x=>occurs(x,k)&&!isCx(x,k)&&!x.busy).sort((a,b)=>(a.time||'99').localeCompare(b.time||'99')).map(e=>({e,r:gearRule(e.text)})).filter(o=>o.r)}
async function saveGear(list){const g=gearNote();await saveItem('gear',Object.assign({},g,{list:list.slice(0,60),by:S.mid,at:Date.now()}))}
function gearCard(){const now=new Date(),eve=now.getHours()>=14,k=eve?addDays(ymd(now),1):ymd(now),l=gearOn(k);if(!l.length)return '';
  const tick=ls.get('sogni_gear_'+k,[]);
  return `<section class="sec"><div class="lab"><span>${eve?'Pakk til i morgen':'Husk i dag'}</span><button class="lnk" data-hubgo="utstyr">Endre</button></div><div class="card" style="gap:10px">${l.map(({e,r},j)=>`<div><b>${esc(e.text)}</b>${e.who&&e.who!=='alle'?` <span class="muted small">· ${esc(mname(e.who))}</span>`:''}${e.time?` <span class="muted small">kl. ${esc(e.time)}</span>`:''}
    <div class="chips" style="margin-top:6px">${r.items.map((it,i)=>{const key=j+':'+i,on=tick.includes(key);return `<button class="fchip" data-gt="${key}" data-gk="${k}" aria-pressed="${on}">${on?'✓ ':''}${esc(it)}</button>`}).join('')}</div></div>`).join('')}</div></section>`}
function bindGear(root){root.querySelectorAll('[data-gt]').forEach(b=>b.onclick=()=>{const k=b.dataset.gk,l=ls.get('sogni_gear_'+k,[]),i=l.indexOf(b.dataset.gt);if(i<0)l.push(b.dataset.gt);else l.splice(i,1);ls.set('sogni_gear_'+k,l);paint()});
  root.querySelectorAll('[data-hubgo]').forEach(b=>b.onclick=()=>{S.hub=b.dataset.hubgo;setTab('hjem')})}
function gearSheet(pre,idx){const g=gearNote(),cur=idx!=null?g.list[idx]:null;let its=cur?cur.items.slice():[];const name=cur?cur.t:(pre||'');
  const draw=()=>{$('#gits').innerHTML=its.map((t,i)=>`<button type="button" class="fchip" data-gx="${i}">${esc(t)} ×</button>`).join('')||'<span class="muted small">Ingen ting ennå.</span>';
    document.querySelectorAll('[data-gx]').forEach(b=>b.onclick=()=>{its.splice(+b.dataset.gx,1);draw()})};
  const tpl=Object.keys(GEAR_TPL).find(k=>name.toLowerCase().includes(k.toLowerCase()));if(!cur&&tpl)its=GEAR_TPL[tpl].slice();
  sheet(`<h2>Utstyr til aktiviteten</h2><p class="muted small" style="margin:2px 0 10px">Lag listen én gang. Så ser dere den kvelden før hver gang aktiviteten står i kalenderen.</p><form class="stack" id="gf">
    <div class="field"><label for="gt">Når avtalen heter noe med</label><input class="input" id="gt" required maxlength="40" value="${esc(tpl&&!cur?tpl:name)}" placeholder="F.eks. Svømming"></div>
    <div class="chips" id="gits"></div>
    <div class="addrow"><input class="input" id="gi" maxlength="40" placeholder="F.eks. Håndkle" aria-label="Ny ting"><button type="button" class="btn" id="gadd">Legg til</button></div>
    ${cur?'':`<div class="chips">${Object.keys(GEAR_TPL).map(k=>`<button type="button" class="fchip add" data-gtp="${k}">${k}</button>`).join('')}</div>`}
    <button class="btn block">Lagre</button>${cur?'<button type="button" class="btn line block" id="gdel">Slett listen</button>':''}</form>`,()=>{draw();
    $('#gadd').onclick=()=>{const t=$('#gi').value.trim();if(t){its.push(t.slice(0,40));$('#gi').value='';draw()}};
    $('#gi').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('#gadd').click()}};
    document.querySelectorAll('[data-gtp]').forEach(b=>b.onclick=()=>{$('#gt').value=b.dataset.gtp;its=GEAR_TPL[b.dataset.gtp].slice();draw()});
    $('#gf').onsubmit=async e=>{e.preventDefault();const t=$('#gt').value.trim();if(!t||!its.length){toast('Skriv navnet og minst én ting.');return}
      const l=(gearNote().list||[]).slice(),r={t:t.slice(0,40),items:its.slice(0,20)};if(idx!=null)l[idx]=r;else{const j=l.findIndex(x=>x.t.toLowerCase()===r.t.toLowerCase());if(j>=0)l[j]=r;else l.push(r)}
      try{await saveGear(l);closeSheet();toast('Utstyrslisten er lagret')}catch(er){toast('Ble ikke lagret. Prøv igjen.')}};
    const d=$('#gdel');if(d)d.onclick=async()=>{const l=(gearNote().list||[]).slice();l.splice(idx,1);await safe(saveGear(l));closeSheet()}})}
function gearPage(el,back){const l=gearNote().list||[];
  el.innerHTML=back+`<div class="sechead"><div><div class="eyebrow">Hjem</div><h2>Hva trengs i morgen?</h2></div></div>
  <p class="muted" style="margin:-4px 0 12px">Knytt utstyr til en aktivitet én gang, for eksempel svømming = badetøy og håndkle. Kvelden før kommer det en huskeliste på «I dag», og et varsel kl. 20 hvis det er slått på.</p>
  <button class="btn block" id="gnew" style="margin-bottom:12px">+ Ny utstyrsliste</button>
  <div class="stack">${l.map((r,i)=>`<button class="card" data-gi="${i}" style="text-align:left;gap:6px"><b>${esc(r.t)}</b><span class="small muted">${r.items.map(esc).join(', ')}</span></button>`).join('')||'<div class="card muted">Ingen lister ennå. Velg en aktivitet under for å starte.</div>'}</div>
  <div class="chips" style="margin-top:12px">${Object.keys(GEAR_TPL).filter(k=>!l.some(r=>r.t.toLowerCase()===k.toLowerCase())).map(k=>`<button class="fchip add" data-gq="${k}">+ ${k}</button>`).join('')}</div>`;
  $('#gnew').onclick=()=>gearSheet('');el.querySelectorAll('[data-gi]').forEach(b=>b.onclick=()=>gearSheet('',+b.dataset.gi));el.querySelectorAll('[data-gq]').forEach(b=>b.onclick=()=>gearSheet(b.dataset.gq))}

/* ---------- påminnelser på «I dag»: frister, husk-datoer, svarfrister ---------- */
function remindCard(){const today=ymd(new Date()),rows=[];
  if(featOn('frister'))bills().filter(x=>!x.paid&&x.due&&daysTo(x.due)<=3).forEach(x=>{const n=daysTo(x.due);rows.push(`<div class="item"><input type="checkbox" class="check" data-bp="${x.id}" aria-label="Ordnet: ${esc(x.text)}"><button class="txt plain" data-be="${x.id}" style="text-align:left"><div class="main">💳 ${esc(x.text)}${x.amount?` <b>${x.amount} kr</b>`:''}</div><div class="meta" style="${n<=1?'color:var(--accent);font-weight:700':''}">Frist ${dueTxt(n)}${x.who&&x.who!=='alle'?' · '+esc(mname(x.who)):''}</div></button></div>`)});
  remindDates().forEach(o=>rows.push(`<button class="item plain" data-hubgo="info" style="text-align:left;width:100%"><div class="txt"><div class="main">📌 ${esc(o.d.t)} <span class="muted small">· ${esc(mname(o.x.who))}</span></div><div class="meta">${dueTxt(o.n)} (${longDate(o.k)})</div></div></button>`));
  items('event').filter(x=>x.party&&x.party.rsvp&&!x.party.svar&&!isCx(x)&&daysTo(x.party.rsvp)<=2&&daysTo(x.party.rsvp)>=-1).forEach(x=>rows.push(`<button class="item plain" data-party="${x.id}" style="text-align:left;width:100%"><div class="txt"><div class="main">🎈 Svar på «${esc(x.text)}»</div><div class="meta">Svarfrist ${dueTxt(daysTo(x.party.rsvp))}</div></div></button>`));
  return rows.length?`<section class="sec"><div class="lab"><span>Husk</span>${featOn('frister')?'<button class="lnk" data-hubgo="frister">Alle frister</button>':''}</div><div class="card" style="padding:4px 14px"><div class="list">${rows.join('')}</div></div></section>`:''}
function bindRemind(root){bindBills(root);bindGear(root);root.querySelectorAll('[data-party]').forEach(b=>b.onclick=()=>partySheet(findItem(b.dataset.party)))}

/* ---------- lim inn melding eller skjermbilde → avtaler (samme lesing som skolebrev) ---------- */
function pasteSheet(){sheet(`<h2>Lim inn en melding</h2><p class="muted small" style="margin:2px 0 10px">Fra Vigilo, Spond, Facebook, SMS eller e-post. Kopier teksten og lim den inn her, så finner appen datoene.</p>
  <form class="stack" id="pmf"><textarea class="input" id="pmt" rows="7" maxlength="8000" placeholder="Lim inn meldingen her …" required></textarea>
  <button type="button" class="btn line block" id="pmp">📋 Lim inn fra utklippstavlen</button><button class="btn block">Finn avtalene</button>
  <button type="button" class="btn ghost block" id="pmi">🖼️ Har du et skjermbilde? Velg det her</button></form>`,()=>{
  $('#pmp').onclick=async()=>{try{const t=await navigator.clipboard.readText();if(t)$('#pmt').value=t;else toast('Utklippstavlen er tom.')}catch(e){toast('Trykk lenge i feltet og velg «Lim inn».')}};
  $('#pmi').onclick=brevStart;
  $('#pmf').onsubmit=e=>{e.preventDefault();const t=$('#pmt').value.trim();if(t.length<10){toast('Lim inn hele meldingen.');return}brevSend({text:t})}})}
async function brevSend(body){sheet(`<h2>Leser …</h2><p class="muted">Det tar noen sekunder. Du får se datoene før noe legges inn.</p><div class="spin" aria-hidden="true" style="margin:18px auto"></div>`);
  const fail=t=>sheet(`<h2>Det gikk ikke</h2><p>${t}</p><button class="btn block" id="bragain">Prøv igjen</button>`,()=>{$('#bragain').onclick=pasteSheet});
  let r,d;try{const ses=(await SB.auth.getSession()).data.session;r=await fetch('/api/brev',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+(ses&&ses.access_token||'')},body:JSON.stringify(body)});d=await r.json().catch(()=>({}))}
  catch(e){return fail('Fikk ikke kontakt. Sjekk at du er på nett, og prøv igjen.')}
  if(!r.ok||!d.ok)return fail(d.error==='no_key'?'Denne funksjonen er ikke slått på helt ennå. Prøv igjen litt senere.':d.error==='limit'?'Du har lest mange meldinger den siste timen. Vent litt og prøv igjen.':d.error==='login'?'Du må logge inn på nytt først.':'Noe gikk galt. Prøv igjen.');
  if(!d.events.length)return fail('Jeg fant ingen datoer i meldingen.');
  brevPick(d.events)}

/* ---------- bursdagsinvitasjoner: avtale med party {name, rsvp, svar:'ja'|'nei'|'', gift, amount, bought} ---------- */
function inviteSheet(){const kids=S.fam.members.filter(isKid),today=ymd(new Date());
  sheet(`<h2>Bursdagsinvitasjon</h2><form class="stack" id="ivf" style="margin-top:10px">
  <div class="grid2"><div class="field"><label for="ivn">Hvem har bursdag?</label><input class="input" id="ivn" required maxlength="30" placeholder="F.eks. Nora"></div>
  <div class="field"><label for="ivw">Hvem er invitert?</label><select class="select" id="ivw">${(kids.length?kids:S.fam.members).map(m=>`<option value="${m.id}">${esc(m.name)}</option>`).join('')}</select></div></div>
  <div class="grid2"><div class="field"><label for="ivd">Dato</label><input class="input" type="date" id="ivd" required value="${addDays(today,7)}"></div><div class="field"><label for="ivh">Klokka</label><input class="input" type="time" id="ivh"></div></div>
  <div class="field"><label for="ivp">Sted</label><input class="input" id="ivp" maxlength="60" placeholder="Valgfritt"></div>
  <div class="field"><label for="ivr">Svar innen</label><input class="input" type="date" id="ivr" value="${addDays(today,3)}"></div>
  <div class="grid2"><div class="field"><label for="ivg">Gave</label><input class="input" id="ivg" maxlength="60" placeholder="F.eks. Lego eller bok"></div><div class="field"><label for="iva">Beløp (kr)</label><input class="input" id="iva" inputmode="numeric" maxlength="5" value="150"></div></div>
  <button class="btn block">Lagre</button></form>`,()=>{
  $('#ivf').onsubmit=async e=>{e.preventDefault();const n=$('#ivn').value.trim();if(!n)return;const who=$('#ivw').value,a=parseInt($('#iva').value,10);
    const d={type:'event',text:`Bursdag hos ${n.slice(0,30)}`,date:$('#ivd').value,time:$('#ivh').value,who,by:S.mid,at:Date.now(),done:false,private:false,owner:S.mid,repeat:'',remind:60,skip:[],color:'',vis:'alle',place:$('#ivp').value.trim(),
      party:{name:n.slice(0,30),rsvp:$('#ivr').value,svar:'',gift:$('#ivg').value.trim(),amount:a>0?a:null,bought:false}};
    try{await saveItem(uid(),d);act(`la inn bursdagsinvitasjon til ${mname(who)}: ${d.text}`);closeSheet()}catch(er){toast('Ble ikke lagret. Prøv igjen.')}}})}
function partyBox(x){const p=x.party||{};return `<div class="box stack" style="gap:8px;margin-bottom:12px"><b>🎈 Invitasjon</b>
  ${p.rsvp?`<span class="small">Svar innen ${longDate(p.rsvp)}${p.svar?'':' · <b style="color:var(--accent)">ikke svart ennå</b>'}</span>`:''}
  <div class="row" style="gap:8px"><button type="button" class="btn sm${p.svar==='ja'?'':' ghost'}" data-sv="ja" style="flex:1">${p.svar==='ja'?'✓ ':''}Kommer</button><button type="button" class="btn sm${p.svar==='nei'?'':' ghost'}" data-sv="nei" style="flex:1">${p.svar==='nei'?'✓ ':''}Kommer ikke</button></div>
  ${p.svar!=='nei'?`<label class="row" style="gap:8px;font-size:15px"><input type="checkbox" id="pgb" ${p.bought?'checked':''} style="width:22px;height:22px;accent-color:var(--accent)"> Gave kjøpt${p.gift?': '+esc(p.gift):''}${p.amount?' (ca. '+p.amount+' kr)':''}</label>`:''}</div>`}
function bindParty(x,after){document.querySelectorAll('[data-sv]').forEach(b=>b.onclick=async()=>{const cur=findItem(x.id),p=Object.assign({},cur.party,{svar:b.dataset.sv});await safe(saveItem(x.id,Object.assign({},cur,{party:p})));act(`svarte «${b.dataset.sv==='ja'?'kommer':'kommer ikke'}» på ${cur.text}`);after&&after()});
  const g=$('#pgb');if(g)g.onchange=()=>{const cur=findItem(x.id);safe(saveItem(x.id,Object.assign({},cur,{party:Object.assign({},cur.party,{bought:g.checked})})))}}
function partySheet(x){if(!x)return;sheet(`<div class="eyebrow">${longDate(x.date)}${x.time?' · kl. '+esc(x.time):''}</div><h2>${esc(x.text)}</h2><p class="muted small" style="margin:2px 0 12px">For ${esc(mname(x.who))}${x.place?' · 📍 '+esc(x.place):''}</p>${partyBox(x)}<button class="btn line block" id="pgo">Åpne avtalen</button>`,()=>{bindParty(x,()=>setTimeout(()=>partySheet(findItem(x.id)),300));$('#pgo').onclick=()=>eventActions(x.id,x.date)})}
function partiesHtml(){const today=ymd(new Date()),l=items('event').filter(x=>x.party&&x.date>=today).sort((a,b)=>a.date.localeCompare(b.date));
  return `<div class="row between" style="margin:4px 0 8px"><div class="eyebrow">Invitasjoner</div><button class="lnk" id="ivnew">+ Ny invitasjon</button></div>
  <div class="stack" style="margin-bottom:16px">${l.map(x=>{const p=x.party;return `<button class="card" data-party="${x.id}" style="text-align:left;gap:4px"><b>${esc(x.text)}${isCx(x)?' <span class="tag cxtag">Avlyst</span>':''}</b><span class="small muted">${esc(mname(x.who))} · ${longDate(x.date)}${x.time?' kl. '+esc(x.time):''}</span>
    <span class="small">${p.svar==='ja'?'✓ Kommer':p.svar==='nei'?'Kommer ikke':'⏳ Ikke svart'+(p.rsvp?' · frist '+dueTxt(daysTo(p.rsvp)):'')}${p.svar!=='nei'&&(p.gift||p.amount)?` · 🎁 ${p.bought?'kjøpt':'ikke kjøpt'}${p.amount?' ('+p.amount+' kr)':''}`:''}</span></button>`}).join('')||'<div class="card muted">Fått en bursdagsinvitasjon? Legg den inn, så husker dere svarfrist og gave.</div>'}</div>`}

/* ---------- kjøreliste delt med andre familier (tabell carpools, side /kjoring.html?t=) ---------- */
function carpoolPage(el,back){el.innerHTML=back+`<div class="sechead"><div><div class="eyebrow">Hjem</div><h2>Kjøreliste</h2></div></div>
  <p class="muted" style="margin:-4px 0 12px">Del kjøringen til trening med andre foreldre. De får en lenke der de skriver seg på, og trenger ikke appen.</p>
  <button class="btn block" id="cpnew" style="margin-bottom:12px">+ Ny kjøreliste</button><div class="stack" id="cpl"><p class="muted">Henter …</p></div>`;
  $('#cpnew').onclick=()=>carpoolSheet();loadCarpools()}
async function loadCarpools(){const box=$('#cpl');if(!box)return;let rows;
  try{rows=await q(SB.from('carpools').select('token,title,slots,created_at').eq('family_id',S.fid).order('created_at',{ascending:false}))}catch(e){box.innerHTML=`<div class="card small">Kjøreliste må slås på i lagringen én gang. Kjør filen <b>hverdag.sql</b> i Supabase (SQL Editor).</div>`;return}
  const today=ymd(new Date());
  box.innerHTML=rows.length?rows.map(r=>{const nx=(r.slots||[]).filter(s=>s.d>=today),open=nx.filter(s=>!s.dit||!s.hjem).length;return `<button class="card" data-cp="${r.token}" style="text-align:left;gap:4px"><b>🚗 ${esc(r.title)}</b><span class="small muted">${nx.length?`Neste ${longDate(nx[0].d)}${nx[0].t?' kl. '+esc(nx[0].t):''} · ${open?open+' ganger mangler sjåfør':'alle har sjåfør'}`:'Ferdig'}</span></button>`}).join(''):'<div class="card muted">Ingen kjørelister ennå.</div>';
  box.querySelectorAll('[data-cp]').forEach(b=>b.onclick=()=>carpoolView(rows.find(r=>r.token===b.dataset.cp)))}
function carpoolSheet(pre){const today=ymd(new Date()),wd=pre&&pre.date?(parseYmd(pre.date).getDay()+6)%7:0;
  sheet(`<h2>Ny kjøreliste</h2><form class="stack" id="cpf" style="margin-top:10px">
  <div class="field"><label for="cpt">Aktivitet</label><input class="input" id="cpt" required maxlength="50" value="${pre?esc(pre.text):''}" placeholder="F.eks. Fotball G12 tirsdag"></div>
  <div class="grid2"><div class="field"><label for="cpd">Første gang</label><input class="input" type="date" id="cpd" required value="${pre&&pre.date>=today?pre.date:today}"></div><div class="field"><label for="cph">Klokka</label><input class="input" type="time" id="cph" value="${pre&&pre.time?esc(pre.time):''}"></div></div>
  <div class="field"><label for="cpw">Hvor mange uker?</label><select class="select" id="cpw">${[4,6,8,10,12].map(n=>`<option value="${n}"${n===8?' selected':''}>${n} uker, én gang i uka</option>`).join('')}</select></div>
  <button class="btn block">Lag listen</button></form>`,()=>{
  $('#cpf').onsubmit=async e=>{e.preventDefault();const t=$('#cpt').value.trim();if(!t)return;const d0=$('#cpd').value,n=+$('#cpw').value,tm=$('#cph').value;
    const slots=[...Array(n)].map((_,i)=>({d:addDays(d0,7*i),t:tm,dit:'',hjem:''}));const a=new Uint8Array(16);crypto.getRandomValues(a);const tok=[...a].map(b=>b.toString(16).padStart(2,'0')).join('');
    try{await q(SB.from('carpools').insert({token:tok,family_id:S.fid,title:t.slice(0,50),slots}));act(`laget kjøreliste for ${t}`);carpoolView({token:tok,title:t,slots})}
    catch(er){toast('Kjøreliste må slås på i lagringen først (hverdag.sql).')}}})}
function carpoolView(r){if(!r)return;const link=location.origin+'/kjoring.html?t='+r.token,me_=(me()||{}).name||'';const today=ymd(new Date());
  sheet(`<h2>🚗 ${esc(r.title)}</h2><p class="muted small" style="margin:2px 0 10px">Trykk på en ledig plass for å skrive deg på. Send lenken til de andre foreldrene.</p>
  <div class="box" style="padding:4px 14px"><div class="list">${(r.slots||[]).map((s,i)=>s.d<addDays(today,-1)?'':`<div class="item" style="flex-wrap:wrap"><div class="txt" style="min-width:110px"><div class="main" style="text-transform:capitalize">${dayName(s.d).slice(0,3)} ${parseYmd(s.d).getDate()}. ${MONTHS[parseYmd(s.d).getMonth()].slice(0,3)}</div>${s.t?`<div class="meta">kl. ${esc(s.t)}</div>`:''}</div>
    ${['dit','hjem'].map(w=>`<button class="fchip" data-cs="${i}" data-cw="${w}" aria-pressed="${!!s[w]}">${w==='dit'?'Dit':'Hjem'}: ${s[w]?esc(s[w]):'ledig'}</button>`).join('')}</div>`).join('')}</div></div>
  <button class="btn block" id="cps" style="margin-top:12px">📨 Send lenken</button><button class="btn ghost block" id="cpx">Slett kjørelisten</button>`,()=>{
  document.querySelectorAll('[data-cs]').forEach(b=>b.onclick=async()=>{const s=r.slots[+b.dataset.cs],w=b.dataset.cw,v=s[w]===me_?'':s[w]?null:me_;if(v===null){toast(`${esc(s[w])} har tatt denne.`);return}
    try{await q(SB.rpc('carpool_take',{t:r.token,i:+b.dataset.cs,role:w,who:v}));s[w]=v;carpoolView(r)}catch(e){toast('Ble ikke lagret. Prøv igjen.')}});
  $('#cps').onclick=async()=>{const txt=`Kjøreliste for ${r.title}. Skriv deg på de gangene du kan kjøre:`;try{if(navigator.share){await navigator.share({title:r.title,text:txt,url:link});return}}catch(e){if(e&&e.name==='AbortError')return}
    try{await navigator.clipboard.writeText(link);toast('Lenken er kopiert')}catch(e){toast(esc(link))}};
  $('#cpx').onclick=async()=>{try{await q(SB.from('carpools').delete().eq('token',r.token));closeSheet();loadCarpools()}catch(e){toast('Ble ikke slettet.')}}})}

/* ---------- handleliste: avdelinger og faste varer (notat 'staples' {list:[…]}) ---------- */
const SHOP_SEC=[['🥦 Frukt og grønt','eple banan pære appelsin klementin sitron lime druer bær jordbær blåbær melon avokado tomat agurk salat paprika løk hvitløk gulrot potet brokkoli blomkål squash sopp mais kål purre ingefær frukt grønnsak urter persille koriander basilikum spinat ruccola'],
  ['🍞 Brød og bakst','brød rundstykke loff knekkebrød lompe tortilla pita bagett boller kake flatbrød rugbrød'],
  ['🧀 Meieri og egg','melk lettmelk helmelk havremelk fløte rømme yoghurt kesam kvarg ost brunost smør margarin egg cottage skyr crème'],
  ['🥩 Kjøtt og fisk','kjøtt kylling kjøttdeig karbonade pølse pølser bacon skinke laks torsk fisk reker filet biff svin lam kebab fiskekaker fiskepinner pålegg salami leverpostei kalkun'],
  ['🥫 Tørrvarer','pasta spagetti ris mel sukker salt pepper krydder havregryn müsli frokostblanding nøtter boks tomatsaus buljong olje eddik sennep ketchup majones taco syltetøy honning nugatti peanøttsmør bønner linser'],
  ['❄️ Frysevarer','frossen frosne is pizza frysepizza pommes erter'],
  ['🥤 Drikke','juice brus vann kaffe te saft øl vin kakao'],
  ['🍫 Snacks og godteri','chips sjokolade godteri snacks popcorn kjeks'],
  ['🧻 Hus og hygiene','dopapir tørkerull oppvask zalo vaskemiddel tøymykner såpe sjampo balsam tannkrem tannbørste bleier våtservietter plaster deodorant søppelpose poser folie bakepapir batteri lyspære']];
const shopSec=t=>{const w=String(t||'').toLowerCase();for(const[n,k]of SHOP_SEC)if(k.split(' ').some(x=>w.includes(x)))return n;return '🛒 Annet'};
const staples=()=>(findItem('staples')||{}).list||[];
async function toggleStaple(t){const n=findItem('staples')||{type:'note',kind:'staples',text:'Faste varer',list:[]},l=(n.list||[]).slice(),i=l.findIndex(x=>x.toLowerCase()===t.toLowerCase());
  if(i<0)l.push(t.slice(0,40));else l.splice(i,1);await safe(saveItem('staples',Object.assign({},n,{list:l.slice(0,60),by:S.mid,at:Date.now()})));toast(i<0?`«${esc(t)}» er en fast vare nå`:`«${esc(t)}» er ikke fast vare lenger`)}

/* ---------- skjermtid: notat 'screen-<mid>' {who, limit, wlimit, rules:[…], log:{dato:min}} ---------- */
const SCREEN_RULES=['Lekser før skjerm','Ingen skjerm ved middagsbordet','Mobilen ligger i stua om natten','Skjermen av en time før leggetid','Spør før du laster ned spill'];
const screenOf=mid=>findItem('screen-'+mid)||{type:'note',kind:'screen',text:'Skjermtid',who:mid,limit:60,wlimit:120,rules:[],log:{}};
const screenLimit=(x,k)=>{const d=parseYmd(k).getDay();return d===0||d===6?(x.wlimit??120):(x.limit??60)};
function screenPage(el,back){const kids=S.fam.members.filter(isKid);if(!kids.length){el.innerHTML=back+`<div class="sechead"><div><div class="eyebrow">Hjem</div><h2>Skjermtid</h2></div></div><div class="card muted">Legg til barna under Familien først.</div>`;return}
  if(!S.rwho||!kids.some(k=>k.id===S.rwho))S.rwho=kids[0].id;const mid=S.rwho,x=screenOf(mid),k=ymd(new Date()),used=(x.log||{})[k]||0,lim=screenLimit(x,k);
  const opt=(v,sel)=>[0,30,45,60,90,120,150,180,240].map(n=>`<option value="${n}"${n===sel?' selected':''}>${n?n+' min':'Ingen grense'}</option>`).join('');
  el.innerHTML=back+`<div class="sechead"><div><div class="eyebrow">Hjem</div><h2>Skjermtid</h2></div></div>
  <p class="muted" style="margin:-4px 0 12px">Enkle avtaler om skjerm som alle kan se. Barna ser reglene og tiden sin i barnas app.</p>
  <div class="chips" style="margin-bottom:14px">${kids.map(m=>`<button class="fchip" data-rw="${m.id}" aria-pressed="${m.id===mid}"><span class="dot" style="background:${m.color}"></span>${esc(m.name)}</button>`).join('')}</div>
  <div class="card hero" style="cursor:default"><span class="eyebrow">I dag</span><span class="ttl">${used} min${lim?' av '+lim:''}</span><span class="small">${lim?(used>=lim?'Tiden er brukt opp':`${lim-used} min igjen`):'Ingen grense i dag'}</span></div>
  <div class="row" style="gap:8px;margin:10px 0 16px"><button class="btn line" data-sm="-15" style="flex:1">−15 min</button><button class="btn" data-sm="15" style="flex:1">+15 min</button><button class="btn line" data-sm="30" style="flex:1">+30 min</button></div>
  <div class="grid2"><div class="field"><label for="scl">Hverdager</label><select class="select" id="scl">${opt(0,x.limit??60)}</select></div><div class="field"><label for="scw">Helg</label><select class="select" id="scw">${opt(0,x.wlimit??120)}</select></div></div>
  <div class="eyebrow" style="margin:16px 0 6px">Regler</div><div class="box" style="padding:4px 14px"><div class="list">${(x.rules||[]).map((r,i)=>`<div class="item"><div class="txt"><div class="main">${esc(r)}</div></div><button class="x" data-srx="${i}" aria-label="Fjern">×</button></div>`).join('')||'<p class="empty" style="padding:10px 0;margin:0">Ingen regler ennå.</p>'}</div></div>
  <form class="addrow" id="srf" style="margin-top:10px"><input class="input" id="srt" maxlength="60" placeholder="Ny regel" aria-label="Ny regel"><button class="btn">Legg til</button></form>
  <div class="chips" style="margin-top:10px">${SCREEN_RULES.filter(r=>!(x.rules||[]).includes(r)).map(r=>`<button class="fchip add" data-sr="${esc(r)}">+ ${esc(r)}</button>`).join('')}</div>`;
  const save=p=>safe(saveItem('screen-'+mid,Object.assign({},screenOf(mid),p,{by:S.mid,at:Date.now()})));
  el.querySelectorAll('[data-rw]').forEach(b=>b.onclick=()=>{S.rwho=b.dataset.rw;paint()});
  el.querySelectorAll('[data-sm]').forEach(b=>b.onclick=()=>{const c=screenOf(mid),lg=Object.assign({},c.log||{});lg[k]=Math.max(0,(lg[k]||0)+ +b.dataset.sm);Object.keys(lg).sort().slice(0,-30).forEach(d=>delete lg[d]);save({log:lg})});
  $('#scl').onchange=()=>save({limit:+$('#scl').value});$('#scw').onchange=()=>save({wlimit:+$('#scw').value});
  const addR=r=>{const c=screenOf(mid);if(r&&!(c.rules||[]).includes(r))save({rules:(c.rules||[]).concat(r.slice(0,60)).slice(0,20)})};
  $('#srf').onsubmit=e=>{e.preventDefault();addR($('#srt').value.trim());$('#srt').value=''};
  el.querySelectorAll('[data-sr]').forEach(b=>b.onclick=()=>addR(b.dataset.sr));
  el.querySelectorAll('[data-srx]').forEach(b=>b.onclick=()=>{const c=screenOf(mid),l=(c.rules||[]).slice();l.splice(+b.dataset.srx,1);save({rules:l})})}

/* ---------- Skolen: egne notater for skoledagen (julegrøt, turdag, gym) ----------
   Lagres som vanlig avtale med school:true, så det vises i kalenderen, barnas app og morgenvarselet. */
const SCHOOL_TPL=['Julegrøt','Juleavslutning','Turdag','Utedag','Gym','Ta med matpakke','Aktivitetsdag','Foreldremøte','Fridag','Bibliotek'];
const schoolEvOn=k=>items('event').filter(x=>(x.school||x.fromLetter)&&occurs(x,k)&&!isCx(x,k));
function schoolWho(x){return x.who==='alle'||!x.who?'':mname(x.who)}
function schoolSheet(k){k=k||ymd(new Date());const kids=kidsOf(),sd=schoolCfg()?schoolDay(k):null;
  const up=[];for(let i=0;i<14;i++){const d=addDays(k,i);schoolEvOn(d).forEach(x=>up.push([d,x]))}
  const hw=featOn('lekser')?homework().filter(x=>!x.done&&x.due&&x.due<=addDays(k,1)):[];
  sheet(`<h2>Skolen</h2><p class="muted small" style="margin:2px 0 12px">${sd?esc(sd.name):(parseYmd(k).getDay()%6===0?'Helg':'Vanlig skoledag')} i dag.${hw.length?` 📚 ${hw.length} ${hw.length===1?'lekse':'lekser'} til i morgen.`:''}</p>
  ${up.length?`<div class="box" style="padding:4px 14px;margin-bottom:12px"><div class="list">${up.map(([d,x])=>`<div class="item"><div class="txt"><div class="main">${esc(x.text)}${x.time?' kl. '+esc(x.time):''}</div><div class="meta">${d===k?'I dag':dayName(d)+' '+shortDate(parseYmd(d))}${schoolWho(x)?' · '+esc(schoolWho(x)):''}</div></div>${x.school?`<button class="x" data-sdx="${x.id}" aria-label="Slett ${esc(x.text)}">×</button>`:''}</div>`).join('')}</div></div>`:''}
  <form class="stack" id="sdf"><div class="lab" style="margin:0"><span>Legg til for skolen</span></div>
   <div class="chips">${SCHOOL_TPL.map(t=>`<button type="button" class="fchip" data-sdt="${t}">${t}</button>`).join('')}</div>
   <div class="field"><label for="sdt">Hva skjer?</label><input class="input" id="sdt" maxlength="60" required placeholder="F.eks. julegrøt på skolen"></div>
   <div class="grid2"><div class="field"><label for="sdd">Dag</label><input class="input" type="date" id="sdd" required value="${k}"></div><div class="field"><label for="sdh">Klokka (valgfritt)</label><input class="input" type="time" id="sdh"></div></div>
   ${kids.length?`<div class="field"><label for="sdw">Hvem?</label><select class="select" id="sdw">${kids.map(m=>`<option value="${m.id}">${esc(m.name)}</option>`).join('')}${kids.length>1?'<option value="alle">Alle barna</option>':''}</select></div>`:''}
   <button class="btn block">Legg til</button></form>
  <button class="btn ghost block" id="sdr" style="margin-top:10px">Skoleruta: kommune, ferier og fridager</button>`,()=>{
    document.querySelectorAll('[data-sdt]').forEach(b=>b.onclick=()=>{$('#sdt').value=b.dataset.sdt;$('#sdt').focus()});
    document.querySelectorAll('[data-sdx]').forEach(b=>b.onclick=()=>{closeSheet();safe(removeItem(b.dataset.sdx))});
    $('#sdr').onclick=()=>{closeSheet();S.hub='skole';setTab('hjem')};
    $('#sdf').onsubmit=async e=>{e.preventDefault();const t=$('#sdt').value.trim();if(!t)return;const w=$('#sdw')?$('#sdw').value:'alle';
      const d={type:'event',text:t.slice(0,60),date:$('#sdd').value,time:$('#sdh').value,who:w,by:S.mid,at:Date.now(),done:false,private:false,owner:S.mid,repeat:'',remind:0,skip:[],school:true};
      try{await saveItem(uid(),d);act(`la inn «${d.text}» på skolen ${longDate(d.date)}${w!=='alle'?' for '+mname(w):''}`);toast('Lagt til');closeSheet();schoolSheet(k)}catch(er){toast('Ble ikke lagret. Prøv igjen.')}}})}
