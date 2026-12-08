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
  const meals=l.filter(x=>x.t!=='sleep').length,sleep=l.filter(x=>x.t==='sleep').reduce((n,x)=>n+((x.e||Date.now())-x.s)/60000,0),ml=l.filter(x=>x.t==='bottle').reduce((n,x)=>n+(+x.ml||0),0);
  return {meals,sleep,ml}}
const logTxt=x=>x.t==='breast'?`🤱 ${x.side==='v'?'Venstre':'Høyre'} bryst${x.e?' · '+dur((x.e-x.s)/60000):' · pågår'}`:x.t==='bottle'?`🍼 Flaske${x.ml?' '+x.ml+' ml':''}`:x.t==='food'?`🥣 ${esc(x.txt||'Mat')}`:`😴 Søvn${x.e?' · '+dur((x.e-x.s)/60000):' · sover nå'}`;

/* Hurtigknappene: brukes på I dag og på babysiden */
function babyQuick(who){const sl=sleeping(who),fr=feedRunning(who),ns=nextSide(who),lf=lastOf(who,['breast','bottle','food']);
  return `<div class="bq">
    ${fr?`<button class="btn" data-bq="stopfeed|${who}">⏹ Ferdig å amme (${bsince(fr.s)})</button>`:`<button class="btn${ns==='v'?'':' line'}" data-bq="breast-v|${who}">🤱 Venstre</button><button class="btn${ns==='h'?'':' line'}" data-bq="breast-h|${who}">🤱 Høyre</button>`}
    <button class="btn line" data-bq="bottle|${who}">🍼 Flaske</button><button class="btn line" data-bq="food|${who}">🥣 Mat</button>
    ${sl?`<button class="btn" data-bq="wake|${who}">☀️ Våknet (sov ${bsince(sl.s)})</button>`:`<button class="btn line" data-bq="sleep|${who}">😴 Sover nå</button>`}</div>
    <p class="muted small" style="margin:6px 0 0">${lf?`Sist mat: ${logTxt(lf).replace(/ · pågår/,'')} kl. ${hm(lf.s)} (${bsince(lf.s)} siden).`:'Ingen mat logget ennå.'}${!fr&&lastOf(who,['breast'])?` Neste: <b>${ns==='v'?'venstre':'høyre'}</b>.`:''}${!sl&&lastOf(who,['sleep'])&&lastOf(who,['sleep']).e?` Våken i ${bsince(lastOf(who,['sleep']).e)}.`:''}</p>`}
function bindBabyQuick(el){el.querySelectorAll('[data-bq]').forEach(b=>b.onclick=async()=>{const [a,who]=b.dataset.bq.split('|'),now=Date.now();b.disabled=true;
  if(a==='breast-v'||a==='breast-h'){await babyLog(who,{t:'breast',side:a.slice(-1),s:now,e:null});toast('Amming startet. Trykk «Ferdig» når dere er ferdige.')}
  else if(a==='stopfeed'){const x=feedRunning(who);if(x)await safe(saveItem(x.id,Object.assign({},x,{e:now,at:now})))}
  else if(a==='sleep'){await babyLog(who,{t:'sleep',s:now,e:null});toast('God natt 😴')}
  else if(a==='wake'){const x=sleeping(who);if(x)await safe(saveItem(x.id,Object.assign({},x,{e:now,at:now})))}
  else if(a==='bottle'||a==='food')babyEntrySheet(who,a);b.disabled=false})}
function babyEntrySheet(who,t,x){const now=new Date(),tm=x?hm(x.s):pad(now.getHours())+':'+pad(now.getMinutes());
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
    <div class="card" style="gap:4px">${babyQuick(x.who)}<span class="muted small">I dag: ${s.meals} måltider${s.ml?' ('+s.ml+' ml flaske)':''} · sovet ${dur(s.sleep)}</span></div></section>`}).join('')}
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
  el.innerHTML=back+`<div class="sechead"><div><div class="eyebrow">${esc(ageTxt(x.birth))}</div><h2>${esc(m.name)}</h2></div></div>
  ${l.length>1?`<div class="chips" style="margin-bottom:10px">${l.map(b=>`<button class="fchip" data-bw="${b.who}" aria-pressed="${b.who===who}">${esc(mname(b.who))}</button>`).join('')}</div>`:''}
  <div class="seg" style="margin-bottom:12px">${[['logg','Mat og søvn'],['utv','Utvikling'],['perm','Permisjon']].map(([k,t])=>`<button data-bt="${k}" aria-pressed="${k===tab}">${t}</button>`).join('')}</div><div id="bbody"></div>
  <button class="btn ghost block" id="bnew" style="margin-top:16px">+ Legg til en baby til</button>`;
  el.querySelectorAll('[data-bw]').forEach(b=>b.onclick=()=>{S.bwho=b.dataset.bw;paint()});
  el.querySelectorAll('[data-bt]').forEach(b=>b.onclick=()=>{S.btab=b.dataset.bt;paint()});
  $('#bnew').onclick=()=>{S.bsetup=true;paint()};
  const body=$('#bbody');if(tab==='utv')babyMiles(body,x);else if(tab==='perm')babyLeave(body,x);else babyLogView(body,x)}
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
function leaveSheet(x,p){const adults=S.fam.members.filter(m=>m.user_id),k=ymd(new Date());
  sheet(`<h2>${p?'Endre periode':'Ny periode'}</h2><form class="stack" id="lvf" style="margin-top:10px">
  <div class="field"><label for="lvk">Hva slags</label><select class="select" id="lvk">${LEAVE_K.map(([v,t])=>`<option value="${v}"${p&&p.kind===v?' selected':''}>${t}</option>`).join('')}</select></div>
  <div class="field"><label for="lvw">Hvem er hjemme</label><select class="select" id="lvw">${adults.map(m=>`<option value="${m.id}"${p&&p.who===m.id?' selected':''}>${esc(m.name)}</option>`).join('')}<option value="begge"${p&&p.who==='begge'?' selected':''}>Begge</option></select></div>
  <div class="grid2"><div class="field"><label for="lva">Fra</label><input class="input" type="date" id="lva" value="${p?p.from:k}" required></div><div class="field"><label for="lvb">Til og med</label><input class="input" type="date" id="lvb" value="${p?p.to:addDays(k,7*15-1)}" required></div></div>
  <button class="btn block">Lagre</button>${p?'<button type="button" class="btn ghost block" id="lvx">Slett</button>':''}</form>`,()=>{
    $('#lvf').onsubmit=async e=>{e.preventDefault();const f=$('#lva').value,t=$('#lvk').value==='bhg'?$('#lva').value:$('#lvb').value;if(!f||!t||t<f){toast('Sjekk datoene.');return}
      const n={id:p?p.id:uid(),kind:$('#lvk').value,who:$('#lvw').value,from:f,to:t};const leave=(x.leave||[]).filter(q=>!p||q.id!==p.id).concat(n);
      await safe(saveItem(x.id,Object.assign({},x,{leave,at:Date.now()})));closeSheet()};
    const dx=$('#lvx');if(dx)dx.onclick=async()=>{await safe(saveItem(x.id,Object.assign({},x,{leave:(x.leave||[]).filter(q=>q.id!==p.id),at:Date.now()})));closeSheet()}})}
function leaveGen(x){const adults=S.fam.members.filter(m=>m.user_id);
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
