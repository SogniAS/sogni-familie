/* ---------- Jobb og reiser: arbeidstider per dag, reiser borte, og turnus ----------
   Arbeidstider: notat 'work-<mid>' kind:'work' {who, fixed:[7 x 'HH:MM-HH:MM' | ''] (mandag først), days:{ymd:'HH:MM-HH:MM'|'fri'}}
   Reise: notat <uid> kind:'trip' {who, place, from:ymd, ft:'HH:MM', to:ymd, tt:'HH:MM', note} */
const workOf=who=>findItem('work-'+who);
const works=()=>items('note').filter(x=>x.kind==='work'&&member(x.who));
const trips=()=>items('note').filter(x=>x.kind==='trip'&&member(x.who)&&x.from&&x.to);
const dow=k=>(parseYmd(k).getDay()+6)%7;
const clk=t=>t?String(t).replace(':','.'):'';
function workOn(x,k){if(!x)return '';const d=x.days&&x.days[k];if(d==='fri')return '';if(d)return d;return (x.fixed||[])[dow(k)]||''}
const workTxt=s=>{const [a,b]=s.split('-');return b?`${clk(a)}–${clk(b)}`:clk(a)};
const tripsOn=k=>trips().filter(x=>x.from<=k&&x.to>=k).sort((a,b)=>(a.from+a.ft).localeCompare(b.from+b.ft));
function tripTxt(x,k){const n=`<b>${esc(mname(x.who))}</b>`,p=x.place?esc(x.place):'reise',dd=d=>d===k?'':DAYS[dow(d)]+' ';
  if(x.from===k&&x.to===k)return `✈️ ${n} i ${p} ${clk(x.ft)}${x.tt?'–'+clk(x.tt):''}`;
  if(x.from===k)return `✈️ ${n} reiser til ${p}${x.ft?' kl. '+clk(x.ft):''} · hjem ${dd(x.to)}${clk(x.tt)}`.trim();
  if(x.to===k)return `🏠 ${n} kommer hjem fra ${p}${x.tt?' kl. '+clk(x.tt):''}`;
  return `🧳 ${n} er i ${p} · hjem ${DAYS[dow(x.to)]} ${clk(x.tt)}`.trim()}
/* Alle jobb-linjer for en dag: turnus, arbeidstid og reiser */
function jobLines(k){if(!featOn('turnus'))return [];
  const w=works().map(x=>[x,workOn(x,k)]).filter(([,s])=>s).map(([x,s])=>`💼 ${esc(mname(x.who))} jobber ${workTxt(s)}`);
  return [...shiftsOn(k).map(shiftTxt),...w,...tripsOn(k).map(x=>tripTxt(x,k))]}

/* Hjem → Jobb og reiser */
function jobPage(el,back){const tab=S.jobTab||'tid';
  const head=`<div class="sechead"><div><div class="eyebrow">Kalender og skole</div><h2>Jobb og reiser</h2></div></div>
  <div class="seg" style="margin-bottom:12px">${[["tid","Arbeidstid"],["reise","Reiser"],["turnus","Turnus"]].map(([k,t])=>`<button data-jt="${k}" aria-pressed="${k===tab}">${t}</button>`).join('')}</div>`;
  if(tab==='turnus')rotaPage(el,back,head);else if(tab==='reise')tripPage(el,back+head);else workPage(el,back+head);
  el.querySelectorAll('[data-jt]').forEach(b=>b.onclick=()=>{S.jobTab=b.dataset.jt;paint()})}

function personChips(who,attr){return `<div class="chips" style="margin-bottom:12px">${S.fam.members.filter(m=>m.user_id).map(k=>`<button class="fchip" data-${attr}="${k.id}" aria-pressed="${k.id===who}"><span class="dot" style="background:${k.color}"></span>${esc(k.name)}</button>`).join('')}</div>`}

function workPage(el,top){if(!S.tw||!member(S.tw))S.tw=S.mid;const who=S.tw,cur=workOf(who),wk=S.jw||0;
  const W=weekDays(wk).map(ymd),today=ymd(new Date());
  const row=(k,v,i)=>{const [a,b]=(v||'').split('-');return `<div class="wrow"><span class="wdn${k===today?' on':''}">${k?`${DAYS[i].slice(0,3)} ${parseYmd(k).getDate()}.`:DAYS[i].slice(0,3)}</span>
    <input class="input" type="time" data-wa="${i}" value="${a||''}" aria-label="${DAYS[i]} start"><span class="muted">–</span><input class="input" type="time" data-wb="${i}" value="${b||''}" aria-label="${DAYS[i]} slutt">
    <button type="button" class="lnk" data-wx="${i}" aria-label="Fri ${DAYS[i]}">Fri</button></div>`};
  el.innerHTML=top+personChips(who,'tw2')+`
  <p class="muted small" style="margin:0 0 10px">Skriv når du starter og slutter på jobb. Tom dag = fri. Tidene vises i kalenderen og på «I dag», så resten av familien ser når du jobber.</p>
  <div class="card" style="padding:10px 12px"><div class="lab" style="margin:0 0 6px"><span>Vanlig uke</span><small class="muted">gjentas hver uke</small></div>
   <form id="wfx">${DAYS.map((_,i)=>row('',(cur&&cur.fixed||[])[i],i)).join('')}<button class="btn block" style="margin-top:8px">Lagre vanlig uke</button></form></div>
  <div class="card" style="padding:10px 12px;margin-top:12px"><div class="lab" style="margin:0 0 6px"><button type="button" class="lnk" id="jwp" aria-label="Forrige uke">‹</button><span>Uke ${isoWeek(parseYmd(W[0]))}${wk===0?' (denne uka)':''}</span><button type="button" class="lnk" id="jwn" aria-label="Neste uke">›</button></div>
   <p class="muted small" style="margin:0 0 6px">Endre bare denne uka, for eksempel når vaktene er annerledes enn vanlig.</p>
   <form id="wwk">${W.map((k,i)=>row(k,workOn(cur,k),i)).join('')}<div class="grid2" style="margin-top:8px"><button type="button" class="btn line" id="wcp">Kopier forrige uke</button><button class="btn">Lagre uka</button></div></form></div>`;
  el.querySelectorAll('[data-tw2]').forEach(b=>b.onclick=()=>{S.tw=b.dataset.tw2;paint()});
  el.querySelectorAll('[data-wx]').forEach(b=>b.onclick=()=>{const f=b.closest('form');f.querySelector(`[data-wa="${b.dataset.wx}"]`).value='';f.querySelector(`[data-wb="${b.dataset.wx}"]`).value=''});
  $('#jwp').onclick=()=>{S.jw=wk-1;paint()};$('#jwn').onclick=()=>{S.jw=wk+1;paint()};
  const read=f=>DAYS.map((_,i)=>{const a=f.querySelector(`[data-wa="${i}"]`).value,b=f.querySelector(`[data-wb="${i}"]`).value;return a?a+(b?'-'+b:''):''});
  const base=()=>Object.assign({type:'note',kind:'work',text:'Arbeidstid',who,fixed:['','','','','','',''],days:{}},cur||{});
  const save=async(x,msg)=>{const old=addDays(today,-60);const days={};Object.keys(x.days||{}).filter(k=>k>=old).forEach(k=>days[k]=x.days[k]);
    try{await saveItem('work-'+who,Object.assign({},x,{days,by:S.mid,at:Date.now()}));toast(msg);act('oppdaterte arbeidstidene sine')}catch(e){toast('Ble ikke lagret. Prøv igjen.')}};
  $('#wfx').onsubmit=e=>{e.preventDefault();const x=base();x.fixed=read($('#wfx'));save(x,'Vanlig uke er lagret')};
  $('#wwk').onsubmit=e=>{e.preventDefault();const x=base(),v=read($('#wwk'));x.days=Object.assign({},x.days);
    W.forEach((k,i)=>{const f=(x.fixed||[])[i]||'';if(v[i]===f)delete x.days[k];else x.days[k]=v[i]||'fri'});save(x,'Uka er lagret')};
  $('#wcp').onclick=()=>{const f=$('#wwk');W.forEach((k,i)=>{const [a,b]=(workOn(cur,addDays(k,-7))||'').split('-');f.querySelector(`[data-wa="${i}"]`).value=a||'';f.querySelector(`[data-wb="${i}"]`).value=b||''});toast('Kopiert. Trykk «Lagre uka».')}}

function tripPage(el,top){const today=ymd(new Date());const l=trips().filter(x=>x.to>=today).sort((a,b)=>(a.from+a.ft).localeCompare(b.from+b.ft));
  const old=trips().filter(x=>x.to<today).sort((a,b)=>b.from.localeCompare(a.from)).slice(0,5);
  const card=x=>`<button class="card hub" data-trip="${x.id}"><span class="hi emo">${x.from<=today&&x.to>=today?'🧳':'✈️'}</span><span class="tx"><b>${esc(mname(x.who))} · ${esc(x.place||'Reise')}</b><small>${DAYS[dow(x.from)]} ${parseYmd(x.from).getDate()}.${parseYmd(x.from).getMonth()+1} ${clk(x.ft)} – ${DAYS[dow(x.to)]} ${parseYmd(x.to).getDate()}.${parseYmd(x.to).getMonth()+1} ${clk(x.tt)}${x.note?' · '+esc(x.note):''}</small></span><span class="go">›</span></button>`;
  el.innerHTML=top+`<p class="muted small" style="margin:0 0 10px">Legg inn når noen er bortreist, så ser hele familien det i kalenderen og på «I dag»: når de drar, hvor de er og når de kommer hjem.</p>
  <button class="btn block" id="tpnew">+ Ny reise</button>
  <div class="stack" style="margin-top:12px">${l.length?l.map(card).join(''):'<p class="muted small">Ingen reiser lagt inn.</p>'}</div>
  ${old.length?`<div class="lab" style="margin-top:16px"><span>Tidligere</span></div><div class="stack">${old.map(card).join('')}</div>`:''}`;
  $('#tpnew').onclick=()=>tripSheet();el.querySelectorAll('[data-trip]').forEach(b=>b.onclick=()=>tripSheet(findItem(b.dataset.trip)))}

function tripSheet(x,pre){const t=ymd(new Date()),last=trips().filter(y=>y.who===S.mid).map(y=>y.place).filter(Boolean);
  const places=[...new Set(last)].slice(0,4);const from=(pre&&pre.from)||(x?x.from:t);
  sheet(`<h2>${x?'Endre reise':'Ny reise'}</h2><form class="stack" id="tpf" style="margin-top:10px">
  <div class="field"><label for="tpw">Hvem reiser?</label><select class="select" id="tpw">${S.fam.members.map(m=>`<option value="${m.id}"${m.id===(x?x.who:S.mid)?' selected':''}>${esc(m.name)}</option>`).join('')}</select></div>
  <div class="field"><label for="tpp">Hvor?</label><input class="input" id="tpp" maxlength="40" required value="${x?esc(x.place||''):''}" placeholder="F.eks. Oslo"></div>
  ${places.length&&!x?`<div class="chips">${places.map(p=>`<button type="button" class="fchip" data-tpq="${esc(p)}">${esc(p)}</button>`).join('')}</div>`:''}
  <div class="grid2"><div class="field"><label for="tpd1">Drar</label><input class="input" type="date" id="tpd1" required value="${from}"></div><div class="field"><label for="tpt1">Klokka</label><input class="input" type="time" id="tpt1" value="${x?x.ft||'':'07:30'}"></div></div>
  <div class="grid2"><div class="field"><label for="tpd2">Kommer hjem</label><input class="input" type="date" id="tpd2" required value="${x?x.to:addDays(from,1)}"></div><div class="field"><label for="tpt2">Klokka</label><input class="input" type="time" id="tpt2" value="${x?x.tt||'':'22:00'}"></div></div>
  <div class="field"><label for="tpn">Notat (valgfritt)</label><input class="input" id="tpn" maxlength="120" value="${x?esc(x.note||''):''}" placeholder="F.eks. kundemøte, hotell, fly SK 123"></div>
  <button class="btn block">Lagre</button>${x?'<button type="button" class="btn ghost block" id="tpx">Slett reisen</button>':''}</form>`,()=>{
    document.querySelectorAll('[data-tpq]').forEach(b=>b.onclick=()=>{$('#tpp').value=b.dataset.tpq});
    $('#tpd1').onchange=()=>{if($('#tpd2').value<$('#tpd1').value)$('#tpd2').value=$('#tpd1').value};
    $('#tpf').onsubmit=async e=>{e.preventDefault();const a=$('#tpd1').value,b=$('#tpd2').value;if(!a||!b)return;if(b<a){toast('Hjem-dagen må være etter dagen du drar.');return}
      const d=Object.assign({},x||{type:'note',kind:'trip',by:S.mid},{text:'Reise',who:$('#tpw').value,place:$('#tpp').value.trim().slice(0,40),from:a,ft:$('#tpt1').value,to:b,tt:$('#tpt2').value,note:$('#tpn').value.trim().slice(0,120),at:Date.now()});
      try{await saveItem(x?x.id:uid(),d);if(!x)act(`la inn reise: ${mname(d.who)} til ${d.place} ${longDate(a)}`);closeSheet()}catch(er){toast('Ble ikke lagret. Prøv igjen.')}};
    const dx=$('#tpx');if(dx)dx.onclick=()=>{closeSheet();safe(removeItem(x.id))}})}
