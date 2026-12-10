/* ---------- Baby (0–2 år): mat, søvn, utvikling og permisjon ----------
   Babyen: notat 'baby-<mid>' kind:'baby' {who, birth, ms:{nøkkel:dato}, leave:[{id,from,to,who,kind}]}
   Logg: ett notat per hendelse, kind:'blog' {who, t:'breast'|'bottle'|'food'|'sleep', side:'v'|'h', ml, txt, s (ms), e (ms, null = pågår)}
   Hver hendelse er sitt eget notat, så to foreldre kan logge samtidig om natta uten å overskrive hverandre. */
HI.baby='<svg viewBox="0 0 24 24"><circle cx="12" cy="9" r="5.5"/><path d="M9.8 8.5h.01M14.2 8.5h.01M10.3 11c.9.7 2.5.7 3.4 0M7 15.5c-1.5 1-2.5 2.7-2.5 5h15c0-2.3-1-4-2.5-5"/></svg>';
const babyOf=who=>findItem('baby-'+who);
const babies=()=>items('note').filter(x=>x.kind==='baby'&&member(x.who));
const blogs=who=>items('note').filter(x=>x.kind==='blog'&&x.who===who).sort((a,b)=>b.s-a.s);
const hm=ms=>{const d=new Date(ms);return pad(d.getHours())+':'+pad(d.getMinutes())};
const dur=min=>{min=Math.max(0,Math.round(min));const h=Math.floor(min/60),m=min%60;return h?`${h} t${m?' '+m+' min':''}`:`${m} min`};
const bsince=ms=>dur((Date.now()-ms)/60000);
function ageTxt(birth){if(!birth)return '';const b=parseYmd(birth),n=new Date();let mo=(n.getFullYear()-b.getFullYear())*12+n.getMonth()-b.getMonth();if(n.getDate()<b.getDate())mo--;
  if(mo<2){const w=Math.floor((n-b)/(7*864e5));return w+(w===1?' uke':' uker')}return mo<24?mo+' måneder':Math.floor(mo/12)+' år og '+(mo%12)+' mnd'}
const ageMo=birth=>{if(!birth)return 0;const b=parseYmd(birth),n=new Date();return (n.getFullYear()-b.getFullYear())*12+n.getMonth()-b.getMonth()-(n.getDate()<b.getDate()?1:0)};
// Vanlige utviklingstrinn med alder i måneder (fra-til). Alle barn er forskjellige.
const MILES=[['smil','Smiler tilbake',1,3],['hode','Holder hodet selv',2,4],['ler','Ler høyt',3,5],['griper','Griper etter leker',3,5],['ruller','Ruller rundt',4,7],['sitter','Sitter uten støtte',6,9],['tann','Første tann',5,12],['kryper','Kryper',7,11],['reiser','Reiser seg opp',8,12],['vinker','Vinker ha det',8,12],['ord','Første ord',10,14],['gaar','Går selv',11,16],['peker','Peker på ting',10,15],['skje','Spiser med skje',12,18],['ord2','Sier to ord sammen',18,26],['loper','Løper',16,24]];
const LEAVE_K=[['mor','Mødrekvote'],['far','Fedrekvote'],['felles','Fellesperiode'],['ferie','Ferie'],['ulonnet','Ulønnet permisjon'],['bhg','Barnehagestart']];

async function babyLog(who,d){const me=member(S.mid);try{await saveItem(uid(),Object.assign({type:'note',kind:'blog',who,by:S.mid,byName:me?me.name:'',at:Date.now()},d));return true}catch(e){toast('Ble ikke lagret. Prøv igjen.');return false}}
const lastOf=(who,t)=>blogs(who).find(x=>t.includes(x.t));
function nextSide(who){const l=lastOf(who,['breast']);return l&&l.side==='v'?'h':'v'}
function sleeping(who){const l=lastOf(who,['sleep']);return l&&!l.e?l:null}
function feedRunning(who){const l=lastOf(who,['breast']);return l&&!l.e?l:null}
function todaySum(who){const t0=parseYmd(ymd(new Date())).getTime(),l=blogs(who).filter(x=>x.s>=t0);
  const meals=l.filter(x=>['breast','bottle','food'].includes(x.t)).length,diapers=l.filter(x=>x.t==='diaper').length,sleep=l.filter(x=>x.t==='sleep').reduce((n,x)=>n+((x.e||Date.now())-x.s)/60000,0),ml=l.filter(x=>x.t==='bottle').reduce((n,x)=>n+(+x.ml||0),0);
  return {meals,sleep,ml,diapers}}
const DPT={wet:'💧 Våt bleie',dirty:'💩 Bæsj',both:'💧💩 Våt og bæsj'};
const logTxt=x=>x.t==='diaper'?(DPT[x.dp]||'🧷 Bleie'):x.t==='dvit'?'☀️ D-vitamin':x.t==='temp'?`🌡️ ${String(x.c||'').replace('.',',')} °C`:x.t==='med'?`💊 ${esc(x.txt||'Medisin')}${x.dose?' · '+esc(x.dose):''}`:x.t==='breast'?`🤱 ${x.side==='v'?'Venstre':'Høyre'} bryst${x.e?' · '+dur((x.e-x.s)/60000):' · pågår'}`:x.t==='bottle'?`🍼 Flaske${x.ml?' '+x.ml+' ml':''}`:x.t==='food'?`🥣 ${esc(x.txt||'Mat')}`:`😴 Søvn${x.e?' · '+dur((x.e-x.s)/60000):' · sover nå'}`;

/* Hurtigknappene: brukes på I dag og på babysiden */
function babyQuick(who){const sl=sleeping(who),fr=feedRunning(who),ns=nextSide(who),lf=lastOf(who,['breast','bottle','food']);
  return `<div class="bq">
    ${fr?`<button class="btn" data-bq="stopfeed|${who}">⏹ Ferdig å amme (${bsince(fr.s)})</button>`:`<button class="btn${ns==='v'?'':' line'}" data-bq="breast-v|${who}">🤱 Venstre</button><button class="btn${ns==='h'?'':' line'}" data-bq="breast-h|${who}">🤱 Høyre</button>`}
    <button class="btn line" data-bq="bottle|${who}">🍼 Flaske</button><button class="btn line" data-bq="food|${who}">🥣 Mat</button>
    ${sl?`<button class="btn" data-bq="wake|${who}">☀️ Våknet (sov ${bsince(sl.s)})</button>`:`<button class="btn line" data-bq="sleep|${who}">😴 Sover nå</button>`}<button class="btn line" data-bq="diaper|${who}">🧷 Bleie</button></div>
    <p class="muted small" style="margin:6px 0 0">${lf?`Sist mat: ${logTxt(lf).replace(/ · pågår/,'')} kl. ${hm(lf.s)} (${bsince(lf.s)} siden).`:'Ingen mat logget ennå.'}${!fr&&lastOf(who,['breast'])?` Neste: <b>${ns==='v'?'venstre':'høyre'}</b>.`:''}${!sl&&lastOf(who,['sleep'])&&lastOf(who,['sleep']).e?` Våken i ${bsince(lastOf(who,['sleep']).e)}.`:''}</p>`}
function bindBabyQuick(el){el.querySelectorAll('[data-bq]').forEach(b=>b.onclick=async()=>{const [a,who]=b.dataset.bq.split('|'),now=Date.now();b.disabled=true;
  if(a==='breast-v'||a==='breast-h'){await babyLog(who,{t:'breast',side:a.slice(-1),s:now,e:null});toast('Amming startet. Trykk «Ferdig» når dere er ferdige.')}
  else if(a==='stopfeed'){const x=feedRunning(who);if(x)await safe(saveItem(x.id,Object.assign({},x,{e:now,at:now})))}
  else if(a==='sleep'){await babyLog(who,{t:'sleep',s:now,e:null});toast('God natt 😴')}
  else if(a==='wake'){const x=sleeping(who);if(x)await safe(saveItem(x.id,Object.assign({},x,{e:now,at:now})))}
  else if(a==='diaper')diaperSheet(who);
  else if(a.startsWith('dp-')){await babyLog(who,{t:'diaper',dp:a.slice(3),s:now,e:now});toast('Bleie logget 🧷')}
  else if(a==='dvit'){if(!dvitToday(who)){await babyLog(who,{t:'dvit',d:ymd(new Date()),s:now,e:now});toast('☀️ D-vitamin gitt')}}
  else if(a==='night')nightOpen(who);
  else if(a==='bottle'||a==='food')babyEntrySheet(who,a);b.disabled=false})}
function babyEntrySheet(who,t,x){if(t==='diaper')return diaperSheet(who,x);if(t==='temp'||t==='med')return healthSheet(who,t,x);if(t==='dvit'){if(x)confirmDel(x);return}const now=new Date(),tm=x?hm(x.s):pad(now.getHours())+':'+pad(now.getMinutes());
  sheet(`<h2>${t==='bottle'?'🍼 Flaske':t==='food'?'🥣 Mat':t==='sleep'?'😴 Søvn':'🤱 Amming'}</h2><form class="stack" id="bef" style="margin-top:10px">
  ${t==='bottle'?`<div class="chips">${[60,90,120,150,180,210].map(v=>`<button type="button" class="fchip" data-ml="${v}">${v} ml</button>`).join('')}</div><div class="field"><label for="beml">Mengde (ml)</label><input class="input" id="beml" inputmode="numeric" maxlength="4" value="${x&&x.ml||''}"></div>`:''}
  ${t==='food'?`<div class="chips">${['Grøt','Grønnsakpuré','Frukt','Brød','Middag','Yoghurt'].map(v=>`<button type="button" class="fchip" data-fd="${v}">${v}</button>`).join('')}</div><div class="field"><label for="betx">Hva?</label><input class="input" id="betx" maxlength="60" value="${x?esc(x.txt||''):''}" placeholder="F.eks. grøt og banan"></div>`:''}
  ${t==='breast'?`<div class="field"><label for="besd">Side</label><select class="select" id="besd"><option value="v"${x&&x.side==='h'?'':' selected'}>Venstre</option><option value="h"${x&&x.side==='h'?' selected':''}>Høyre</option></select></div>`:''}
  <div class="grid2"><div class="field"><label for="betm">Klokka</label><input class="input" type="time" id="betm" value="${tm}"></div>${t==='breast'||t==='sleep'?`<div class="field"><label for="bemn">Minutter</label><input class="input" id="bemn" inputmode="numeric" maxlength="4" value="${x&&x.e?Math.round((x.e-x.s)/60000):''}"></div>`:''}</div>
  <button class="btn block">Lagre</button>${x?'<button type="button" class="btn ghost block" id="bex">Slett</button>':''}</form>`,()=>{
    document.querySelectorAll('[data-ml]').forEach(b=>b.onclick=()=>{$('#beml').value=b.dataset.ml});
    document.querySelectorAll('[data-fd]').forEach(b=>b.onclick=()=>{$('#betx').value=b.dataset.fd});
    $('#bef').onsubmit=async e=>{e.preventDefault();const [h,m]=$('#betm').value.split(':').map(Number);const d=new Date(x?x.s:Date.now());d.setHours(h||0,m||0,0,0);if(d.getTime()>Date.now()+60000)d.setDate(d.getDate()-1);
      const s=d.getTime(),mn=$('#bemn')?parseInt($('#bemn').value,10):NaN,v={t,s};
      if(t==='bottle')v.ml=parseInt($('#beml').value,10)||null;if(t==='food')v.txt=$('#betx').value.trim().slice(0,60);if(t==='breast')v.side=$('#besd').value;
      if(t==='breast'||t==='sleep')v.e=mn>0?s+mn*60000:(x?x.e:s);else v.e=s;
      if(x){await safe(saveItem(x.id,Object.assign({},x,v,{at:Date.now()})))}else await babyLog(who,v);closeSheet()};
    const dx=$('#bex');if(dx)dx.onclick=()=>{closeSheet();safe(removeItem(x.id))}})}

/* I dag-kortet */
function babyCard(){if(!featOn('baby'))return '';const l=babies();if(!l.length)return '';
  return l.map(x=>{const s=todaySum(x.who);return `<section class="sec"><div class="lab"><span>👶 ${esc(mname(x.who))}</span><button class="lnk" data-bgo="${x.who}">Alt om ${esc(mname(x.who))}</button></div>
    <div class="card" style="gap:4px">${babyQuick(x.who)}<span class="muted small">I dag: ${s.meals} ${s.meals===1?'måltid':'måltider'}${s.ml?' ('+s.ml+' ml flaske)':''} · sovet ${dur(s.sleep)}${s.diapers?' · '+s.diapers+(s.diapers===1?' bleie':' bleier'):''}</span>${babyExtras(x)}</div></section>`}).join('')}
function bindBabyCard(el){bindBabyQuick(el);el.querySelectorAll('[data-bgo]').forEach(b=>b.onclick=()=>{S.hub='baby';S.bwho=b.dataset.bgo;setTab('hjem')})}

/* Babysiden */
function babyPage(el,back){const l=babies();if(S.bbusy&&$('#bsf'))return;
  if(!l.length||S.bsetup){S.bsetup=false;const kids=kidsOf();
    el.innerHTML=back+`<div class="sechead"><div><div class="eyebrow">Barna</div><h2>Baby</h2></div></div>
    <p class="muted" style="margin:-4px 0 12px">For de første to årene: amming og mat, søvn, utviklingstrinn og hvem som har permisjon når. Begge foreldre kan logge fra hver sin mobil.</p>
    <form class="card stack" id="bsf"><div class="field"><label for="bsw">Hvem er babyen?</label><select class="select" id="bsw">${kids.map(m=>`<option value="${m.id}">${esc(m.name)}</option>`).join('')}<option value="ny">+ Legg til ny baby</option></select></div>
    <div class="field" id="bsnf" ${kids.length?'hidden':''}><label for="bsn">Navn</label><input class="input" id="bsn" maxlength="24" placeholder="F.eks. Lille Ida"></div>
    <div class="field"><label for="bsb">Født (eller termin)</label><input class="input" type="date" id="bsb" value="${ymd(new Date())}" required></div><button class="btn block">Kom i gang</button></form>`;
    $('#bsw').onchange=()=>{$('#bsnf').hidden=$('#bsw').value!=='ny'};if(!kids.length)$('#bsw').value='ny';
    $('#bsf').onsubmit=async e=>{e.preventDefault();let who=$('#bsw').value;const birth=$('#bsb').value;S.bbusy=true;
      if(who==='ny'){const n=$('#bsn').value.trim();if(!n){toast('Skriv navnet.');S.bbusy=false;return}const used=S.fam.members.map(m=>m.color),color=COLORS.find(c=>!used.includes(c))||COLORS[0];
        await safe(Back.addMember(S.fid,{name:n.slice(0,24),color}));await new Promise(r=>setTimeout(r,700));const m=S.fam.members.find(m=>m.name===n.slice(0,24)&&!m.user_id);if(!m){toast('Prøv igjen.');S.bbusy=false;return}who=m.id}
      try{await saveItem('baby-'+who,{type:'note',kind:'baby',text:'Baby',who,birth,ms:{},leave:[],by:S.mid,at:Date.now()});S.bwho=who;S.bbusy=false;paint()}catch(er){S.bbusy=false;toast('Ble ikke lagret. Prøv igjen.')}};return}
  if(!S.bwho||!l.some(x=>x.who===S.bwho))S.bwho=l[0].who;const x=babyOf(S.bwho),who=x.who,m=member(who),tab=S.btab||'logg';
  el.innerHTML=back+`<div class="sechead"><div><div class="eyebrow">${esc(ageTxt(x.birth))}</div><h2>${esc(m.name)}</h2></div><button class="btn sm ghost" id="bedit">Endre</button></div>
  ${l.length>1?`<div class="chips" style="margin-bottom:10px">${l.map(b=>`<button class="fchip" data-bw="${b.who}" aria-pressed="${b.who===who}">${esc(mname(b.who))}</button>`).join('')}</div>`:''}
  <div class="chips btabs" style="margin-bottom:12px">${(tab==='logg'&&!S.bmore?BTABS.slice(0,1):BTABS).map(([k,t])=>`<button class="fchip" data-bt="${k}" aria-pressed="${k===tab}">${t}</button>`).join('')}${tab==='logg'&&!S.bmore?'<button class="fchip" id="bmore">Mer: helse, ny mat, dagbok …</button>':''}</div><div id="bbody"></div>
  <button class="btn ghost block" id="bnew" style="margin-top:16px">+ Legg til en baby til</button>`;
  el.querySelectorAll('[data-bw]').forEach(b=>b.onclick=()=>{S.bwho=b.dataset.bw;paint()});
  el.querySelectorAll('[data-bt]').forEach(b=>b.onclick=()=>{S.btab=b.dataset.bt;if(S.btab==='logg')S.bmore=false;paint()});{const bm=$('#bmore');if(bm)bm.onclick=()=>{S.bmore=true;paint()}}
  $('#bnew').onclick=()=>{S.bsetup=true;paint()};$('#bedit').onclick=()=>babyEditSheet(x);
  const body=$('#bbody');if(tab==='utv'){babyTeeth(body,x)}else if(tab==='helse'){if(healthOk())babyHealth(body,x);else healthConsent(body)}else if(tab==='mat')babyFoods(body,x);else if(tab==='dag')babyDiary(body,x);else if(tab==='perm')babyLeave(body,x);else babyLogView(body,x)}
function babyLogView(el,x){const who=x.who,l=blogs(who),days=[0,1,2].map(i=>addDays(ymd(new Date()),-i));const s=todaySum(who);
  el.innerHTML=`<div class="card" style="gap:6px">${babyQuick(who)}</div>
  <div class="grid2" style="margin-top:12px"><div class="card"><span class="k">Måltider i dag</span><span class="v">${s.meals}</span>${s.ml?`<span class="muted small">${s.ml} ml flaske</span>`:''}</div><div class="card"><span class="k">Søvn i dag</span><span class="v">${dur(s.sleep)}</span></div></div>
  <div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap"><button class="btn sm ghost" data-ba="breast">+ Amming i etterkant</button><button class="btn sm ghost" data-ba="sleep">+ Søvn i etterkant</button></div>
  ${days.map(k=>{const t0=parseYmd(k).getTime(),dl=l.filter(e=>e.s>=t0&&e.s<t0+864e5);return dl.length?`<section class="sec"><div class="lab"><span>${k===days[0]?'I dag':k===days[1]?'I går':dayName(k)}</span></div><div class="card" style="padding:4px 14px"><div class="list">${dl.map(e=>`<button class="item infor" data-be="${e.id}"><div class="txt"><div class="main">${logTxt(e)}</div><div class="meta">kl. ${hm(e.s)}${e.byName?' · '+esc(e.byName):''}</div></div></button>`).join('')}</div></div></section>`:''}).join('')||'<p class="muted" style="margin-top:12px">Trykk på knappene over når babyen spiser eller sover. Begge foreldre ser det samme.</p>'}`;
  bindBabyQuick(el);
  el.querySelectorAll('[data-ba]').forEach(b=>b.onclick=()=>babyEntrySheet(who,b.dataset.ba));
  el.querySelectorAll('[data-be]').forEach(b=>b.onclick=()=>{const e=findItem(b.dataset.be);if(e)babyEntrySheet(who,e.t,e)});
  // Rydd: slett egne logger eldre enn 60 dager
  const old=Date.now()-60*864e5;l.filter(e=>e.s<old&&e.by===S.mid).slice(0,20).forEach(e=>removeItem(e.id).catch(()=>{}))}
function babyMiles(el,x){const mo=ageMo(x.birth),ms=x.ms||{};const now=MILES.filter(m=>!ms[m[0]]&&mo>=m[2]-1&&mo<=m[3]+2),done=MILES.filter(m=>ms[m[0]]).sort((a,b)=>ms[b[0]].localeCompare(ms[a[0]])),later=MILES.filter(m=>!ms[m[0]]&&!now.includes(m));
  const row=(m,d)=>`<label class="item" style="cursor:pointer"><div class="txt"><div class="main">${m[1]}</div><div class="meta">${d?'✓ '+longDate(d):`Vanlig fra ${m[2]} til ${m[3]} måneder`}</div></div><input type="checkbox" class="check" data-mi="${m[0]}" ${d?'checked':''} aria-label="${m[1]}"></label>`;
  el.innerHTML=`<p class="muted small" style="margin:0 0 10px">Kryss av når det skjer, så lagres datoen. Alle barn er forskjellige, og tidene er bare vanlige spenn. Er du bekymret, snakk med helsestasjonen.</p>
  ${now.length?`<div class="lab"><span>Nå kan du se etter</span></div><div class="card" style="padding:4px 14px"><div class="list">${now.map(m=>row(m)).join('')}</div></div>`:''}
  ${done.length?`<div class="lab" style="margin-top:14px"><span>Har skjedd</span></div><div class="card" style="padding:4px 14px"><div class="list">${done.map(m=>row(m,ms[m[0]])).join('')}</div></div>`:''}
  ${later.length?`<details style="margin-top:14px"><summary class="small"><b>Senere og tidligere (${later.length})</b></summary><div class="card" style="padding:4px 14px;margin-top:8px"><div class="list">${later.map(m=>row(m)).join('')}</div></div></details>`:''}`;
  el.querySelectorAll('[data-mi]').forEach(c=>c.onchange=async()=>{const n=Object.assign({},x.ms||{});if(c.checked)n[c.dataset.mi]=ymd(new Date());else delete n[c.dataset.mi];
    await safe(saveItem(x.id,Object.assign({},x,{ms:n,at:Date.now()})));if(c.checked){const m=MILES.find(q=>q[0]===c.dataset.mi);act(`krysset av: ${mname(x.who)} – ${m[1].toLowerCase()} 🎉`);toast('🎉 '+m[1])}})}
function leaveNow(x,k){return (x.leave||[]).filter(p=>p.kind!=='bhg'&&k>=p.from&&k<=p.to)}
function babyLeave(el,x){const k=ymd(new Date()),l=(x.leave||[]).slice().sort((a,b)=>a.from.localeCompare(b.from)),cur=leaveNow(x,k),bhg=l.find(p=>p.kind==='bhg');
  const name=id=>id==='begge'?'Begge':mname(id);
  el.innerHTML=`<div class="card" style="gap:4px">${cur.length?cur.map(p=>`<b>🏡 ${esc(name(p.who))} er hjemme nå</b><span class="small">${esc((LEAVE_K.find(q=>q[0]===p.kind)||['',''])[1])} til ${longDate(p.to)} · ${Math.max(0,Math.round((parseYmd(p.to)-parseYmd(k))/864e5/7))} uker igjen</span>`).join(''):'<span class="muted">Ingen har permisjon i dag.</span>'}
    ${bhg?`<span class="small">🎒 Barnehagestart ${longDate(bhg.from)}</span>`:''}</div>
  ${l.length?`<div class="card" style="padding:4px 14px;margin-top:12px"><div class="list">${l.map(p=>`<button class="item infor" data-lv="${p.id}"><div class="txt"><div class="main">${esc(name(p.who))}: ${esc((LEAVE_K.find(q=>q[0]===p.kind)||['',''])[1])}</div><div class="meta">${p.kind==='bhg'?longDate(p.from):rangeTxt(p.from,p.to)}${p.to<k&&p.kind!=='bhg'?' · ferdig':''}</div></div></button>`).join('')}</div></div>`:''}
  <div class="row" style="gap:8px;margin-top:12px;flex-wrap:wrap"><button class="btn sm" id="lvadd">+ Legg til periode</button>${l.length?'':'<button class="btn sm ghost" id="lvgen">Lag forslag ut fra NAV-reglene</button>'}</div>
  <p class="muted small" style="margin:10px 0 0">Periodene vises i kalenderen, så alle ser hvem som er hjemme. Sjekk alltid din egen plan på nav.no.</p>`;
  $('#lvadd').onclick=()=>leaveSheet(x);el.querySelectorAll('[data-lv]').forEach(b=>b.onclick=()=>leaveSheet(x,(x.leave||[]).find(p=>p.id===b.dataset.lv)));
  const g=$('#lvgen');if(g)g.onclick=()=>leaveGen(x)}
function leaveSheet(x,p){const adults=S.fam.members.filter(isAdult),k=ymd(new Date());
  sheet(`<h2>${p?'Endre periode':'Ny periode'}</h2><form class="stack" id="lvf" style="margin-top:10px">
  <div class="field"><label for="lvk">Hva slags</label><select class="select" id="lvk">${LEAVE_K.map(([v,t])=>`<option value="${v}"${p&&p.kind===v?' selected':''}>${t}</option>`).join('')}</select></div>
  <div class="field"><label for="lvw">Hvem er hjemme</label><select class="select" id="lvw">${adults.map(m=>`<option value="${m.id}"${p&&p.who===m.id?' selected':''}>${esc(m.name)}</option>`).join('')}<option value="begge"${p&&p.who==='begge'?' selected':''}>Begge</option></select></div>
  <div class="grid2"><div class="field"><label for="lva">Fra</label><input class="input" type="date" id="lva" value="${p?p.from:k}" required></div><div class="field"><label for="lvb">Til og med</label><input class="input" type="date" id="lvb" value="${p?p.to:addDays(k,7*15-1)}" required></div></div>
  <button class="btn block">Lagre</button>${p?'<button type="button" class="btn ghost block" id="lvx">Slett</button>':''}</form>`,()=>{
    $('#lvf').onsubmit=async e=>{e.preventDefault();const f=$('#lva').value,t=$('#lvk').value==='bhg'?$('#lva').value:$('#lvb').value;if(!f||!t||t<f){toast('Sjekk datoene.');return}
      const n={id:p?p.id:uid(),kind:$('#lvk').value,who:$('#lvw').value,from:f,to:t};const leave=(x.leave||[]).filter(q=>!p||q.id!==p.id).concat(n);
      await safe(saveItem(x.id,Object.assign({},x,{leave,at:Date.now()})));closeSheet()};
    const dx=$('#lvx');if(dx)dx.onclick=async()=>{await safe(saveItem(x.id,Object.assign({},x,{leave:(x.leave||[]).filter(q=>q.id!==p.id),at:Date.now()})));closeSheet()}})}
function leaveGen(x){const adults=S.fam.members.filter(isAdult);
  sheet(`<h2>Forslag til permisjon</h2><p class="muted small" style="margin:0 0 10px">Lager et forslag ut fra vanlige NAV-regler. Du kan endre alt etterpå. Sjekk alltid med nav.no.</p><form class="stack" id="lgf">
  <div class="field"><label for="lgd">Fødselsdato (eller termin)</label><input class="input" type="date" id="lgd" value="${x.birth||ymd(new Date())}"></div>
  <div class="field"><label for="lgp">Dekning</label><select class="select" id="lgp"><option value="100">100 % (15 + 15 uker + 16 uker felles)</option><option value="80">80 % (19 + 19 uker + 20 uker felles)</option></select></div>
  <div class="grid2"><div class="field"><label for="lgm">Mor</label><select class="select" id="lgm">${adults.map((m,i)=>`<option value="${m.id}"${i===0?' selected':''}>${esc(m.name)}</option>`).join('')}</select></div><div class="field"><label for="lgf2">Far / medmor</label><select class="select" id="lgf2">${adults.map((m,i)=>`<option value="${m.id}"${i===1?' selected':''}>${esc(m.name)}</option>`).join('')}</select></div></div>
  <div class="field"><label for="lgs">Hvem tar fellesperioden?</label><select class="select" id="lgs"><option value="m">Mor</option><option value="f">Far / medmor</option><option value="half">Halvparten hver</option></select></div>
  <button class="btn block">Lag forslag</button></form>`,()=>{
    $('#lgf').onsubmit=async e=>{e.preventDefault();const b=$('#lgd').value,p80=$('#lgp').value==='80',q=p80?19:15,f=p80?20:16,mo=$('#lgm').value,fa=$('#lgf2').value,sp=$('#lgs').value;
      const out=[];let d=b;const per=(who,kind,w)=>{if(w<=0)return;const to=addDays(d,w*7-1);out.push({id:uid(),who,kind,from:d,to});d=addDays(to,1)};
      per(mo,'mor',q);if(sp==='m')per(mo,'felles',f);else if(sp==='half')per(mo,'felles',Math.ceil(f/2));per(fa,'far',q);if(sp==='f')per(fa,'felles',f);else if(sp==='half')per(fa,'felles',Math.floor(f/2));
      await safe(saveItem(x.id,Object.assign({},x,{leave:(x.leave||[]).concat(out),birth:x.birth||b,at:Date.now()})));closeSheet();toast('Forslaget er laget. Trykk på en periode for å endre.')}})}
// Permisjon i kalenderen
function leaveLines(k){if(!featOn('baby'))return [];return babies().flatMap(x=>(x.leave||[]).filter(p=>p.kind==='bhg'?p.from===k:k>=p.from&&k<=p.to).map(p=>p.kind==='bhg'?`🎒 ${esc(mname(x.who))} begynner i barnehagen`:(p.from===k?`🏡 ${esc(p.who==='begge'?'Begge':mname(p.who))} starter ${esc((LEAVE_K.find(q=>q[0]===p.kind)||['',''])[1].toLowerCase())}`:p.to===k?`🏡 Siste dag med ${esc((LEAVE_K.find(q=>q[0]===p.kind)||['',''])[1].toLowerCase())} for ${esc(p.who==='begge'?'begge':mname(p.who))}`:'')).filter(Boolean))}
setInterval(()=>{if(S.tab==='idag'&&featOn('baby')&&babies().some(x=>sleeping(x.who)||feedRunning(x.who))&&$('#sheetWrap').hidden)paint()},60000);

/* ---------- Ekstra: bleie, D-vitamin, helse, vekst, vaksiner, ny mat, tenner, dagbok, nattmodus ----------
   I babynotatet: grow:[{id,d,kg,cm,hc}], hs:{nøkkel:dato}, vax:{nøkkel:dato}, foods:{navn:{d,r,n}}, teeth:[{id,d,w}], dvit:false = av
   Egne notater: kind 'blog' t:'diaper'{dp}, t:'dvit'{d}, t:'temp'{c}, t:'med'{txt,dose}. Dagbok: kind 'bdiary' {who,d,text,img} */
const BTABS=[['logg','Mat og søvn'],['helse','Helse'],['mat','Ny mat'],['utv','Utvikling'],['dag','Dagbok'],['perm','Permisjon']];
// Helsestasjonsprogrammet 0–2 år (vanlige tidspunkt)
const HSK=[['hb','Hjemmebesøk',{d:10}],['4u','4 uker',{w:4}],['6u','6 uker',{w:6}],['2m','2 måneder',{m:2}],['3m','3 måneder',{m:3}],['4m','4 måneder',{m:4}],['5m','5 måneder',{m:5}],['6m','6 måneder',{m:6}],['8m','8 måneder',{m:8}],['10m','10 måneder',{m:10}],['12m','1 år',{m:12}],['15m','15 måneder',{m:15}],['18m','17–18 måneder',{m:17}],['2a','2 år',{m:24}]];
// Barnevaksinasjonsprogrammet (FHI). Gis vanligvis på helsestasjonen.
const VAX=[['v6u','6 uker',{w:6},'Rotavirus (drikkes)'],['v3m','3 måneder',{m:3},'6-i-1-vaksine, pneumokokk og rotavirus'],['v5m','5 måneder',{m:5},'6-i-1-vaksine og pneumokokk'],['v12m','12 måneder',{m:12},'6-i-1-vaksine og pneumokokk'],['v15m','15 måneder',{m:15},'MMR (meslinger, kusma og røde hunder)']];
const ALLERG=['Melk','Egg','Peanøtt','Hvete','Fisk','Soya','Sesam','Nøtter','Skalldyr'];
const FIRSTF=['Grøt','Potet','Gulrot','Søtpotet','Brokkoli','Banan','Eple','Pære','Avokado','Kylling','Laks','Bær'];
const FREACT={ok:['✓','Gikk fint'],mild:['~','Litt reaksjon'],reak:['!','Allergisk reaksjon']};
const TEETH=['Nede midt','Oppe midt','Oppe ved siden av','Nede ved siden av','Første jeksel','Hjørnetann','Andre jeksel'];
function ageDue(birth,a){if(!birth)return '';if(a.d)return addDays(birth,a.d);if(a.w)return addDays(birth,a.w*7);const b=parseYmd(birth),d=new Date(b.getFullYear(),b.getMonth()+a.m,1),last=new Date(d.getFullYear(),d.getMonth()+1,0).getDate();d.setDate(Math.min(b.getDate(),last));return ymd(d)}
const daysTil=k=>Math.round((parseYmd(k)-parseYmd(ymd(new Date())))/864e5);
const whenTxt=n=>n===0?'i dag':n===1?'i morgen':n>1?'om '+n+' dager':n===-1?'i går':(-n)+' dager siden';
function ageAt(birth,k){if(!birth||!k||k<birth)return '';const b=parseYmd(birth),n=parseYmd(k);let mo=(n.getFullYear()-b.getFullYear())*12+n.getMonth()-b.getMonth();if(n.getDate()<b.getDate())mo--;
  if(mo<2){const w=Math.floor((n-b)/(7*864e5));return w+(w===1?' uke':' uker')}return mo<24?mo+' mnd':Math.floor(mo/12)+' år '+(mo%12?mo%12+' mnd':'')}
async function bset(who,fn){const x=babyOf(who);if(!x)return;await safe(saveItem(x.id,Object.assign({},x,fn(x),{at:Date.now()})))}
const dvitToday=who=>blogs(who).find(x=>x.t==='dvit'&&x.d===ymd(new Date()));
// Det som skjer snart: helsestasjon og vaksiner (7 dager før til 14 dager etter, til det er krysset av)
function babyDue(x){const out=[];HSK.forEach(h=>{const k=ageDue(x.birth,h[2]),n=daysTil(k);if(!(x.hs||{})[h[0]]&&n<=7&&n>=-7)out.push({k,n,t:`🩺 Helsestasjonen: ${h[0]==='hb'?'hjemmebesøk':'kontroll ved '+h[1]}`})});
  VAX.forEach(v=>{const k=ageDue(x.birth,v[2]),n=daysTil(k);if(!(x.vax||{})[v[0]]&&n<=7&&n>=-7)out.push({k,n,t:`💉 Vaksine ${v[1]}: ${v[3]}`})});return out.sort((a,b)=>a.k.localeCompare(b.k))}
function babyExtras(x){const who=x.who,dv=x.dvit!==false?dvitToday(who):null,due=babyDue(x),med=lastOf(who,['med']),night=new Date().getHours()>=21||new Date().getHours()<6;
  return `${x.dvit!==false?(dv?`<span class="small">☀️ D-vitamin gitt${dv.byName?' av '+esc(dv.byName):''} kl. ${hm(dv.s)} ✓</span>`:`<button class="btn sm line" data-bq="dvit|${who}" style="align-self:flex-start">☀️ Gi D-vitamin i dag</button>`):''}
  ${med&&Date.now()-med.s<12*36e5?`<span class="small">💊 ${esc(med.txt||'Medisin')} kl. ${hm(med.s)} (${bsince(med.s)} siden)</span>`:''}
  ${due.map(d=>`<span class="small">${d.t} · ${d.n<0?'var for '+(-d.n)+' dager siden':whenTxt(d.n)}</span>`).join('')}
  <button class="${night?'btn sm':'lnk small'}" data-bq="night|${who}" style="align-self:flex-start">🌙 Nattmodus</button>`}
function delSheet(x,title){sheet(`<h2>${title}</h2><p class="muted">Logget kl. ${hm(x.s)}${x.byName?' av '+esc(x.byName):''}.</p><button class="btn ghost block" id="dlx" style="margin-top:10px">Slett</button>`,()=>{$('#dlx').onclick=()=>{closeSheet();safe(removeItem(x.id))}})}
function diaperSheet(who,x){const now=new Date(),tm=x?hm(x.s):pad(now.getHours())+':'+pad(now.getMinutes());
  sheet(`<h2>🧷 Bleie</h2><div class="field" style="margin-top:8px"><label for="dpt">Klokka</label><input class="input" type="time" id="dpt" value="${tm}"></div>
  <div class="bq" style="margin-top:12px">${Object.entries(DPT).map(([k,t])=>`<button class="btn${x&&x.dp===k?'':' line'}" data-dp="${k}">${t}</button>`).join('')}</div>${x?'<button type="button" class="btn ghost block" id="dpx" style="margin-top:10px">Slett</button>':''}`,()=>{
    document.querySelectorAll('[data-dp]').forEach(b=>b.onclick=async()=>{const [h,m]=$('#dpt').value.split(':').map(Number),d=new Date(x?x.s:Date.now());d.setHours(h||0,m||0,0,0);if(d.getTime()>Date.now()+60000)d.setDate(d.getDate()-1);
      const v={t:'diaper',dp:b.dataset.dp,s:d.getTime(),e:d.getTime()};closeSheet();if(x)await safe(saveItem(x.id,Object.assign({},x,v,{at:Date.now()})));else await babyLog(who,v)});
    const dx=$('#dpx');if(dx)dx.onclick=()=>{closeSheet();safe(removeItem(x.id))}})}
function healthSheet(who,t,x){const now=new Date(),tm=x?hm(x.s):pad(now.getHours())+':'+pad(now.getMinutes()),x0=babyOf(who),young=ageMo(x0&&x0.birth)<3;
  sheet(`<h2>${t==='temp'?'🌡️ Temperatur':'💊 Medisin'}</h2><form class="stack" id="hlf" style="margin-top:10px">
  ${t==='temp'?`<div class="field"><label for="hlc">Grader (°C)</label><input class="input" id="hlc" inputmode="decimal" maxlength="5" value="${x?String(x.c).replace('.',','):''}" placeholder="F.eks. 38,2" required></div>`:
  `<div class="chips">${['Paracet','Ibux','Nesespray','Saltvann','Krem'].map(v=>`<button type="button" class="fchip" data-md="${v}">${v}</button>`).join('')}</div>
  <div class="field"><label for="hlt">Hva</label><input class="input" id="hlt" maxlength="40" value="${x?esc(x.txt||''):''}" required></div><div class="field"><label for="hld">Dose (valgfritt)</label><input class="input" id="hld" maxlength="30" value="${x?esc(x.dose||''):''}" placeholder="F.eks. 2,5 ml"></div>
  <p class="muted small" style="margin:0">Følg pakningsvedlegget for riktig dose og tid mellom dosene. Spør apoteket om du er usikker.</p>`}
  <div class="field"><label for="hlm">Klokka</label><input class="input" type="time" id="hlm" value="${tm}"></div>
  ${t==='temp'?`<p class="muted small" style="margin:0">Ring lege eller legevakt (116 117) hvis babyen ${young?'er under 3 måneder og har 38 °C eller mer, eller ':''}er slapp, ikke vil drikke, puster tungt, eller hvis du er bekymret.</p>`:''}
  <button class="btn block">Lagre</button>${x?'<button type="button" class="btn ghost block" id="hlx">Slett</button>':''}</form>`,()=>{
    document.querySelectorAll('[data-md]').forEach(b=>b.onclick=()=>{$('#hlt').value=b.dataset.md});
    $('#hlf').onsubmit=async e=>{e.preventDefault();const [h,m]=$('#hlm').value.split(':').map(Number),d=new Date(x?x.s:Date.now());d.setHours(h||0,m||0,0,0);if(d.getTime()>Date.now()+60000)d.setDate(d.getDate()-1);
      const v={t,s:d.getTime(),e:d.getTime()};if(t==='temp'){const c=parseFloat($('#hlc').value.replace(',','.'));if(!(c>30&&c<45)){toast('Skriv graden, f.eks. 38,2');return}v.c=Math.round(c*10)/10}else{v.txt=$('#hlt').value.trim().slice(0,40);v.dose=$('#hld').value.trim().slice(0,30)}
      closeSheet();if(x)await safe(saveItem(x.id,Object.assign({},x,v,{at:Date.now()})));else await babyLog(who,v);
      if(t==='temp'&&v.c>=38)toast(young?'Feber hos baby under 3 måneder: ring lege eller legevakt 116 117.':'Feber. Gi nok å drikke, og ring legevakt 116 117 om du er bekymret.')};
    const dx=$('#hlx');if(dx)dx.onclick=()=>{closeSheet();safe(removeItem(x.id))}})}

/* Helse-fanen */
function babyHealth(el,x){const who=x.who,k=ymd(new Date()),hl=blogs(who).filter(e=>e.t==='temp'||e.t==='med').slice(0,8),g=(x.grow||[]).slice().sort((a,b)=>b.d.localeCompare(a.d)),last=g[0],prev=g[1];
  const dvDays=[6,5,4,3,2,1,0].map(i=>addDays(k,-i)),dvl=blogs(who).filter(e=>e.t==='dvit');
  const hsRow=h=>{const due=ageDue(x.birth,h[2]),d=(x.hs||{})[h[0]];return `<label class="item" style="cursor:pointer"><div class="txt"><div class="main">${h[1]}</div><div class="meta">${d?'✓ '+longDate(d):'Rundt '+longDate(due)}</div></div><input type="checkbox" class="check" data-hs="${h[0]}" ${d?'checked':''} aria-label="${h[1]}"></label>`};
  const vxRow=v=>{const due=ageDue(x.birth,v[2]),d=(x.vax||{})[v[0]];return `<label class="item" style="cursor:pointer"><div class="txt"><div class="main">${v[1]}: ${v[3]}</div><div class="meta">${d?'✓ Tatt '+longDate(d):'Rundt '+longDate(due)}</div></div><input type="checkbox" class="check" data-vx="${v[0]}" ${d?'checked':''} aria-label="Vaksine ${v[1]}"></label>`};
  const old=addDays(k,-14),hsNext=HSK.filter(h=>!(x.hs||{})[h[0]]&&ageDue(x.birth,h[2])>=old),hsDone=HSK.filter(h=>!hsNext.includes(h));
  const diff=(a,b,u,f)=>a!=null&&b!=null&&a!==''&&b!==''?` (${a-b>=0?'+':''}${f(a-b)} ${u})`:'';
  el.innerHTML=`<div class="lab"><span>☀️ D-vitamin</span></div><div class="card" style="gap:8px">
    ${x.dvit===false?'<span class="muted small">Påminnelse om D-vitamin er slått av.</span>':`<div class="row" style="gap:6px">${dvDays.map(d=>`<span class="dvd${dvl.some(e=>e.d===d)?' on':''}" title="${longDate(d)}">${dayName(d).slice(0,1).toUpperCase()+dayName(d).slice(1,2)}</span>`).join('')}</div>
    ${dvitToday(who)?'<span class="small">Gitt i dag ✓</span>':`<button class="btn sm" data-bq="dvit|${who}" style="align-self:flex-start">☀️ Gi D-vitamin i dag</button>`}`}
    <label class="row small" style="gap:8px;cursor:pointer"><input type="checkbox" id="dvon" ${x.dvit!==false?'checked':''}> Minn oss på D-vitamin hver dag</label>
    <span class="muted small">Anbefales fra 1 ukes alder. Har du varselet «Husk til i morgen» på, får du et varsel om kvelden hvis det ikke er krysset av.</span></div>

  <div class="lab" style="margin-top:14px"><span>🌡️ Feber og medisin</span></div><div class="card" style="gap:8px">
    <div class="row" style="gap:8px"><button class="btn sm line" data-hl="temp">🌡️ Temperatur</button><button class="btn sm line" data-hl="med">💊 Medisin</button></div>
    ${hl.length?`<div class="list">${hl.map(e=>`<button class="item infor" data-be="${e.id}"><div class="txt"><div class="main">${logTxt(e)}</div><div class="meta">${e.s>=parseYmd(k).getTime()?'i dag':dayName(ymd(new Date(e.s)))} kl. ${hm(e.s)} · ${bsince(e.s)} siden${e.byName?' · '+esc(e.byName):''}</div></div></button>`).join('')}</div>`:'<span class="muted small">Logg feber og medisin, så ser begge foreldre når det sist ble gitt.</span>'}</div>

  <div class="lab" style="margin-top:14px"><span>📏 Vekst</span><button class="lnk" id="grnew">+ Ny måling</button></div><div class="card" style="gap:4px">
    ${last?`<div class="grid3"><div><span class="k">Vekt</span><span class="v">${last.kg?String(last.kg).replace('.',',')+' kg':'–'}</span><span class="muted small">${prev?diff(last.kg,prev.kg,'g',v=>Math.round(v*1000)).trim():''}</span></div><div><span class="k">Lengde</span><span class="v">${last.cm?String(last.cm).replace('.',',')+' cm':'–'}</span><span class="muted small">${prev?diff(last.cm,prev.cm,'cm',v=>String(Math.round(v*10)/10).replace('.',',')).trim():''}</span></div><div><span class="k">Hode</span><span class="v">${last.hc?String(last.hc).replace('.',',')+' cm':'–'}</span></div></div>
    <span class="muted small">Målt ${longDate(last.d)}${ageAt(x.birth,last.d)?' ('+ageAt(x.birth,last.d)+')':''}</span>
    ${g.length>1?`<details><summary class="small">Alle målinger (${g.length})</summary><div class="list">${g.map(m=>`<button class="item infor" data-gr="${m.id}"><div class="txt"><div class="main">${[m.kg&&String(m.kg).replace('.',',')+' kg',m.cm&&String(m.cm).replace('.',',')+' cm',m.hc&&'hode '+String(m.hc).replace('.',',')+' cm'].filter(Boolean).join(' · ')}</div><div class="meta">${longDate(m.d)}</div></div></button>`).join('')}</div></details>`:''}`:'<span class="muted small">Skriv inn vekt og lengde fra helsestasjonen, så ser dere utviklingen.</span>'}</div>

  <div class="lab" style="margin-top:14px"><span>🩺 Helsestasjonen</span><button class="lnk" id="hstime">+ Legg inn time</button></div>
  <div class="card" style="padding:4px 14px"><div class="list">${hsNext.slice(0,3).map(hsRow).join('')}</div>${hsNext.length>3||hsDone.length?`<details style="margin:4px 0 8px"><summary class="small">Hele programmet</summary><div class="list">${hsNext.slice(3).concat(hsDone).map(hsRow).join('')}</div></details>`:''}</div>

  <div class="lab" style="margin-top:14px"><span>💉 Vaksiner</span></div>
  <div class="card" style="padding:4px 14px"><div class="list">${VAX.map(vxRow).join('')}</div></div>
  <p class="muted small" style="margin:8px 0 0">Etter barnevaksinasjonsprogrammet. Dere får påminnelse på I dag en uke før. Helsestasjonen gir beskjed om endringer.</p>`;
  bindBabyQuick(el);
  $('#dvon').onchange=()=>bset(who,()=>({dvit:$('#dvon').checked}));
  el.querySelectorAll('[data-hl]').forEach(b=>b.onclick=()=>healthSheet(who,b.dataset.hl));
  el.querySelectorAll('[data-be]').forEach(b=>b.onclick=()=>{const e=findItem(b.dataset.be);if(e)healthSheet(who,e.t,e)});
  $('#grnew').onclick=()=>growSheet(x);el.querySelectorAll('[data-gr]').forEach(b=>b.onclick=()=>growSheet(x,(x.grow||[]).find(m=>m.id===b.dataset.gr)));
  $('#hstime').onclick=()=>hsTimeSheet(x);
  el.querySelectorAll('[data-hs]').forEach(c=>c.onchange=()=>bset(who,y=>{const n=Object.assign({},y.hs||{});if(c.checked)n[c.dataset.hs]=ymd(new Date());else delete n[c.dataset.hs];return {hs:n}}));
  el.querySelectorAll('[data-vx]').forEach(c=>c.onchange=()=>bset(who,y=>{const n=Object.assign({},y.vax||{});if(c.checked)n[c.dataset.vx]=ymd(new Date());else delete n[c.dataset.vx];return {vax:n}}))}
function growSheet(x,m){const num=v=>v!=null&&v!==''?String(v).replace('.',','):'';
  sheet(`<h2>${m?'Endre måling':'Ny måling'}</h2><form class="stack" id="grf" style="margin-top:10px">
  <div class="field"><label for="grd">Dato</label><input class="input" type="date" id="grd" value="${m?m.d:ymd(new Date())}" required></div>
  <div class="grid3"><div class="field"><label for="grk">Vekt (kg)</label><input class="input" id="grk" inputmode="decimal" maxlength="6" value="${m?num(m.kg):''}" placeholder="5,4"></div><div class="field"><label for="grc">Lengde (cm)</label><input class="input" id="grc" inputmode="decimal" maxlength="5" value="${m?num(m.cm):''}" placeholder="58"></div><div class="field"><label for="grh">Hode (cm)</label><input class="input" id="grh" inputmode="decimal" maxlength="5" value="${m?num(m.hc):''}" placeholder="39"></div></div>
  <button class="btn block">Lagre</button>${m?'<button type="button" class="btn ghost block" id="grx">Slett</button>':''}</form>`,()=>{
    $('#grf').onsubmit=async e=>{e.preventDefault();const f=id=>{const v=parseFloat($(id).value.replace(',','.'));return v>0&&v<200?v:null};const n={id:m?m.id:uid(),d:$('#grd').value,kg:f('#grk'),cm:f('#grc'),hc:f('#grh')};
      if(!n.kg&&!n.cm&&!n.hc){toast('Skriv minst én måling.');return}closeSheet();await bset(x.who,y=>({grow:(y.grow||[]).filter(q=>!m||q.id!==m.id).concat(n)}))};
    const dx=$('#grx');if(dx)dx.onclick=()=>{closeSheet();bset(x.who,y=>({grow:(y.grow||[]).filter(q=>q.id!==m.id)}))}})}
function hsTimeSheet(x){const nx=HSK.find(h=>!(x.hs||{})[h[0]]&&ageDue(x.birth,h[2])>=addDays(ymd(new Date()),-14)),due=nx?ageDue(x.birth,nx[2]):ymd(new Date()),adults=S.fam.members.filter(isAdult);
  sheet(`<h2>🩺 Time på helsestasjonen</h2><p class="muted small" style="margin:0 0 10px">Timen legges i kalenderen med påminnelse, så begge ser den.</p><form class="stack" id="hsf">
  <div class="field"><label for="hst">Hva</label><input class="input" id="hst" maxlength="60" value="Helsestasjonen – ${esc(mname(x.who))}${nx?' '+nx[1]:''}${nx&&VAX.some(v=>v[1]===nx[1]||(v[2].m&&v[2].m===nx[2].m)||(v[2].w&&v[2].w===nx[2].w))?' + vaksine':''}"></div>
  <div class="grid2"><div class="field"><label for="hsd">Dato</label><input class="input" type="date" id="hsd" value="${due<ymd(new Date())?ymd(new Date()):due}" required></div><div class="field"><label for="hsh">Klokka</label><input class="input" type="time" id="hsh" value="10:00"></div></div>
  <div class="field"><label for="hsw">Hvem blir med</label><select class="select" id="hsw">${adults.map(m=>`<option value="${m.id}"${m.id===S.mid?' selected':''}>${esc(m.name)}</option>`).join('')}<option value="alle">Begge / alle</option></select></div>
  <button class="btn block">Legg i kalenderen</button></form>`,()=>{
    $('#hsf').onsubmit=async e=>{e.preventDefault();const d={type:'event',text:$('#hst').value.trim().slice(0,60)||'Helsestasjonen',date:$('#hsd').value,time:$('#hsh').value,who:$('#hsw').value,by:S.mid,at:Date.now(),done:false,private:false,owner:S.mid,repeat:'',remind:1440,skip:[],color:'',vis:'alle',baby:x.who};
      await safe(saveItem(uid(),d));closeSheet();toast('Lagt i kalenderen med påminnelse dagen før.')}})}

/* Ny mat og allergener */
function babyFoods(el,x){const f=x.foods||{},names=Object.keys(f).sort((a,b)=>(f[b].d||'').localeCompare(f[a].d||'')),reacts=names.filter(n=>f[n].r&&f[n].r!=='ok'),mo=ageMo(x.birth);
  const st=n=>f[n]?FREACT[f[n].r||'ok']:null;
  el.innerHTML=`${mo<4?'<p class="muted small" style="margin:0 0 10px">De fleste begynner å smake på mat rundt 4–6 måneder. Spør helsestasjonen når det passer for dere.</p>':''}
  ${reacts.length?`<div class="card hneed" style="gap:4px;margin-bottom:12px"><b>⚠️ Reaksjoner</b>${reacts.map(n=>`<span class="small">${esc(n)}: ${FREACT[f[n].r][1].toLowerCase()}${f[n].n?' – '+esc(f[n].n):''}</span>`).join('')}</div>`:''}
  <div class="lab"><span>Allergener</span></div><div class="card" style="gap:8px"><div class="chips">${ALLERG.map(a=>{const s=st(a);return `<button class="fchip fd ${s?'fd-'+(f[a].r||'ok'):''}" data-fn="${esc(a)}">${s?s[0]+' ':''}${a}</button>`}).join('')}</div>
    <span class="muted small">Det er ikke nødvendig å vente med disse. Gi én ny ting om gangen, og litt flere ganger. Spør helsestasjonen hvis det er allergi i familien.</span></div>
  <div class="lab" style="margin-top:14px"><span>Har smakt (${names.length})</span><button class="lnk" id="fdnew">+ Ny mat</button></div>
  ${names.length?`<div class="card" style="padding:4px 14px"><div class="list">${names.map(n=>`<button class="item infor" data-fn="${esc(n)}"><div class="txt"><div class="main">${st(n)[0]} ${esc(n)}</div><div class="meta">${f[n].d?longDate(f[n].d):''}${f[n].r&&f[n].r!=='ok'?' · '+FREACT[f[n].r][1]:''}${f[n].n?' · '+esc(f[n].n):''}</div></div></button>`).join('')}</div></div>`:'<p class="muted small">Trykk «+ Ny mat» når babyen smaker noe nytt.</p>'}
  <details style="margin-top:12px"><summary class="small">Forslag til første mat</summary><div class="chips" style="margin-top:8px">${FIRSTF.filter(n=>!f[n]).map(n=>`<button class="fchip" data-fn="${n}">+ ${n}</button>`).join('')}</div></details>`;
  el.querySelectorAll('[data-fn]').forEach(b=>b.onclick=()=>foodSheet(x,b.dataset.fn));$('#fdnew').onclick=()=>foodSheet(x)}
function foodSheet(x,name){const f=(x.foods||{})[name]||null;
  sheet(`<h2>${name?esc(name):'Ny mat'}</h2><form class="stack" id="fdf" style="margin-top:10px">
  ${name?'':`<div class="field"><label for="fdn">Hva smakte babyen?</label><input class="input" id="fdn" maxlength="30" required placeholder="F.eks. gulrot"></div>`}
  <div class="field"><label for="fdd">Første gang</label><input class="input" type="date" id="fdd" value="${f&&f.d||ymd(new Date())}"></div>
  <div class="field"><label for="fdr">Hvordan gikk det?</label><select class="select" id="fdr">${Object.entries(FREACT).map(([k,v])=>`<option value="${k}"${f&&f.r===k?' selected':''}>${v[1]}</option>`).join('')}</select></div>
  <div class="field"><label for="fdo">Notat (valgfritt)</label><input class="input" id="fdo" maxlength="80" value="${f?esc(f.n||''):''}" placeholder="F.eks. utslett rundt munnen"></div>
  <button class="btn block">Lagre</button>${f?'<button type="button" class="btn ghost block" id="fdx">Fjern</button>':''}</form>`,()=>{
    $('#fdf').onsubmit=async e=>{e.preventDefault();const n=(name||$('#fdn').value.trim()).slice(0,30);if(!n)return;const v={d:$('#fdd').value,r:$('#fdr').value,n:$('#fdo').value.trim().slice(0,80)};closeSheet();
      await bset(x.who,y=>{const o=Object.assign({},y.foods||{});o[n]=v;return {foods:o}});if(v.r==='reak')toast('Ved pustevansker eller hevelse: ring 113. Snakk ellers med fastlegen.')};
    const dx=$('#fdx');if(dx)dx.onclick=()=>{closeSheet();bset(x.who,y=>{const o=Object.assign({},y.foods||{});delete o[name];return {foods:o}})}})}

/* Tenner (øverst i Utvikling) */
function babyTeeth(el,x){const t=(x.teeth||[]).slice().sort((a,b)=>a.d.localeCompare(b.d));
  el.innerHTML=`<div class="lab"><span>🦷 Tenner: ${t.length}</span><button class="lnk" id="tnew">+ Ny tann</button></div>
  ${t.length?`<div class="card" style="padding:4px 14px;margin-bottom:14px"><div class="list">${t.map((q,i)=>`<button class="item infor" data-tt="${q.id}"><div class="txt"><div class="main">${i+1}. ${esc(q.w||'Tann')}</div><div class="meta">${longDate(q.d)}${ageAt(x.birth,q.d)?' · '+ageAt(x.birth,q.d):''}</div></div></button>`).join('')}</div></div>`:'<p class="muted small" style="margin:0 0 14px">De fleste får første tann mellom 5 og 12 måneder. Mange sikler og biter mer før den kommer.</p>'}
  <div id="bmiles"></div>`;
  babyMiles($('#bmiles'),x);$('#tnew').onclick=()=>toothSheet(x);el.querySelectorAll('[data-tt]').forEach(b=>b.onclick=()=>toothSheet(x,(x.teeth||[]).find(q=>q.id===b.dataset.tt)))}
function toothSheet(x,q){sheet(`<h2>${q?'Endre tann':'🦷 Ny tann'}</h2><form class="stack" id="ttf" style="margin-top:10px">
  <div class="field"><label for="ttw">Hvilken</label><select class="select" id="ttw">${TEETH.map(t=>`<option${q&&q.w===t?' selected':''}>${t}</option>`).join('')}</select></div>
  <div class="field"><label for="ttd">Dato</label><input class="input" type="date" id="ttd" value="${q?q.d:ymd(new Date())}" required></div>
  <button class="btn block">Lagre</button>${q?'<button type="button" class="btn ghost block" id="ttx">Slett</button>':''}</form>`,()=>{
    $('#ttf').onsubmit=async e=>{e.preventDefault();const n={id:q?q.id:uid(),w:$('#ttw').value,d:$('#ttd').value},first=!(x.teeth||[]).length&&!q;closeSheet();
      await bset(x.who,y=>{const o={teeth:(y.teeth||[]).filter(z=>!q||z.id!==q.id).concat(n)};if(!(y.ms||{}).tann){o.ms=Object.assign({},y.ms||{},{tann:n.d})}return o});
      if(first){act(`fikk første tann: ${mname(x.who)} 🦷`);toast('🦷 Første tann!')}};
    const dx=$('#ttx');if(dx)dx.onclick=()=>{closeSheet();bset(x.who,y=>({teeth:(y.teeth||[]).filter(z=>z.id!==q.id)}))}})}

/* Dagbok med bilder */
const bdiary=who=>items('note').filter(x=>x.kind==='bdiary'&&x.who===who).sort((a,b)=>(b.d||'').localeCompare(a.d||'')||b.at-a.at);
function babyDiary(el,x){const l=bdiary(x.who);
  el.innerHTML=`<button class="btn block" id="dnew">📷 Nytt minne</button>
  ${l.length?l.map(e=>`<button class="card dcard" data-dy="${e.id}">${imgOk(e.img)?`<img src="${e.img}" alt="" loading="lazy">`:''}<div><span class="muted small">${longDate(e.d)}${ageAt(x.birth,e.d)?' · '+ageAt(x.birth,e.d):''}</span><div>${esc(e.text||'')}</div></div></button>`).join(''):'<p class="muted" style="margin-top:12px">Ta vare på små øyeblikk: første smil, første bad, første tur. Begge foreldre ser og kan skrive i dagboka.</p>'}`;
  $('#dnew').onclick=()=>diarySheet(x);el.querySelectorAll('[data-dy]').forEach(b=>b.onclick=()=>diarySheet(x,findItem(b.dataset.dy)))}
function diarySheet(x,e){let img=e&&imgOk(e.img)?e.img:'';
  const draw=()=>{const p=$('#dyp');if(p)p.innerHTML=img?`<img src="${img}" alt="Bilde" style="width:100%;border-radius:12px">`:''; const b=$('#dyi');if(b)b.textContent=img?'Bytt bilde':'📷 Legg til bilde'};
  sheet(`<h2>${e?'Minne':'Nytt minne'}</h2><form class="stack" id="dyf" style="margin-top:10px"><div id="dyp"></div>
  <div class="row" style="gap:8px"><button type="button" class="btn line" id="dyi" style="flex:1"></button>${img?'<button type="button" class="btn ghost" id="dyr">Fjern bilde</button>':''}</div>
  <div class="field"><label for="dyd">Dato</label><input class="input" type="date" id="dyd" value="${e?e.d:ymd(new Date())}" required></div>
  <div class="field"><label for="dyt">Hva skjedde?</label><textarea class="input" id="dyt" rows="3" maxlength="400" placeholder="F.eks. første gang i badekaret">${e?esc(e.text||''):''}</textarea></div>
  <button class="btn block">Lagre</button>${e?'<button type="button" class="btn ghost block" id="dyx">Slett</button>':''}</form>`,()=>{draw();
    $('#dyi').onclick=async()=>{const r=await pickPhoto();if(r){img=r;draw()}};const rr=$('#dyr');if(rr)rr.onclick=()=>{img='';rr.remove();draw()};
    $('#dyf').onsubmit=async ev=>{ev.preventDefault();const text=$('#dyt').value.trim().slice(0,400);if(!text&&!img){toast('Skriv noe eller legg til et bilde.');return}
      const d={type:'note',kind:'bdiary',who:x.who,d:$('#dyd').value,text,img,by:S.mid,at:Date.now()};closeSheet();await safe(saveItem(e?e.id:uid(),Object.assign({},e||{},d)));if(!e)act(`la til et minne i dagboka til ${mname(x.who)} 📷`)};
    const dx=$('#dyx');if(dx)dx.onclick=()=>{closeSheet();safe(removeItem(e.id))}})}

/* Nattmodus: svart skjerm med svake, røde knapper */
function nightOpen(who){S.bnight=who;nightDraw()}
function nightDraw(){let o=$('#bnight');if(!S.bnight||!babyOf(S.bnight)){S.bnight=null;if(o)o.remove();document.body.classList.remove('nightmode');return}
  if(!o){o=document.createElement('div');o.id='bnight';o.setAttribute('role','dialog');o.setAttribute('aria-label','Nattmodus');document.body.appendChild(o);document.body.classList.add('nightmode')}
  const who=S.bnight,now=new Date(),s=todaySum(who);
  const h=`<div class="nclock">${pad(now.getHours())}:${pad(now.getMinutes())}</div><div class="nname">${esc(mname(who))}</div>${babyQuick(who)}
  <div class="bq" style="margin-top:8px"><button class="btn line" data-bq="dp-wet|${who}">💧 Våt bleie</button><button class="btn line" data-bq="dp-dirty|${who}">💩 Bæsj</button></div>
  <p class="small" style="margin:10px 0 0">I dag: ${s.meals} ${s.meals===1?'måltid':'måltider'} · sovet ${dur(s.sleep)} · ${s.diapers} ${s.diapers===1?'bleie':'bleier'}</p>
  <button class="btn ghost block" id="bnx" style="margin-top:18px">Lukk nattmodus</button>`;
  if(o.dataset.h!==h){o.innerHTML=h;o.dataset.h=h;bindBabyQuick(o);$('#bnx').onclick=()=>{S.bnight=null;nightDraw()}}}
setInterval(()=>{if(S.bnight)nightDraw()},1500);

function babyEditSheet(x){const m=member(x.who),noLogin=m&&!m.user_id,own=S.fam.owner===(USER&&USER.id);
  sheet(`<h2>Endre ${esc(mname(x.who))}</h2><form class="stack" id="bef2" style="margin-top:10px">
  <div class="field"><label for="ben">Navn</label><input class="input" id="ben" required maxlength="24" value="${esc(m?m.name:'')}"></div>
  <div class="field"><label for="beb">Født (eller termin)</label><input class="input" type="date" id="beb" required value="${x.birth||''}"></div>
  <button class="btn block">Lagre</button>
  <button type="button" class="btn line block" id="berm">Ta ${esc(mname(x.who))} ut av babysiden</button><p class="muted small" style="margin:-4px 0 0">${esc(mname(x.who))} blir i familien som før.</p>
  ${noLogin&&own?`<button type="button" class="btn ghost block" id="bermm">Fjern ${esc(mname(x.who))} helt fra familien</button>`:''}</form>`,()=>{
    $('#bef2').onsubmit=async e=>{e.preventDefault();const n=$('#ben').value.trim().slice(0,24),b=$('#beb').value;if(!n||!b)return;closeSheet();
      if(m&&n!==m.name)await safe(Back.updateMember(m.id,{name:n,color:m.color}));const y=babyOf(x.who);if(y&&b!==y.birth)await safe(saveItem(y.id,Object.assign({},y,{birth:b,at:Date.now()})));toast('Lagret')};
    $('#berm').onclick=()=>sheet(`<h2>Ta ${esc(mname(x.who))} ut av babysiden?</h2><p class="muted">${esc(mname(x.who))} blir i familien. Det som er logget på babysiden (mat, søvn, vekst, vaksiner og utvikling), slettes.</p><div class="row" style="gap:8px;margin-top:10px"><button class="btn line" id="bno" style="flex:1">Avbryt</button><button class="btn" id="byes" style="flex:1">Ta ut</button></div>`,()=>{
      $('#bno').onclick=closeSheet;$('#byes').onclick=async()=>{closeSheet();await safe(removeItem(x.id));blogs(x.who).forEach(e=>removeItem(e.id).catch(()=>{}));S.bwho=null;toast(mname(x.who)+' er tatt ut av babysiden')}});
    const mm=$('#bermm');if(mm)mm.onclick=async()=>{await safe(removeItem(x.id));blogs(x.who).forEach(e=>removeItem(e.id).catch(()=>{}));removeMemberSheet(x.who)}})}
