/* ---------- Turer og utflukter: familiens ønskeliste ----------
   Notat kind:'tur' {text, url, place, when (fritekst, f.eks. «Sommer 2027»), from, to (datoer, valgfritt),
   going:{mid:'ja'|'kanskje'|'nei'}, ideas:[{id,text,url,done,by}], been (dato når dere har vært der), by, at} */
HI.mount='<svg viewBox="0 0 24 24"><path d="M3 20 9.5 8l4 7 2.5-4L21 20z"/><path d="M8 10.5l1.5 1 1.5-1"/></svg>';
const turer=()=>items('note').filter(x=>x.kind==='tur').sort((a,b)=>(a.from||'9999').localeCompare(b.from||'9999')||b.at-a.at);
const TVIS=[['alle','👨‍👩‍👧 Hele familien'],['voksne','👫 Bare de voksne'],['meg','🔒 Bare meg']];
const tvisOf=x=>x.private?'meg':x.vis==='voksne'?'voksne':'alle';
const turPeople=x=>{const v=tvisOf(x);return v==='meg'?S.fam.members.filter(m=>m.id===S.mid):v==='voksne'?S.fam.members.filter(m=>m.user_id):S.fam.members};
const GOING={ja:['✓','Blir med'],kanskje:['?','Kanskje'],nei:['✕','Blir ikke med']};
const safeUrl=u=>{u=String(u||'').trim();if(!u)return '';if(!/^https?:\/\//i.test(u))u='https://'+u;try{const p=new URL(u);return /^https?:$/.test(p.protocol)&&p.hostname.includes('.')?p.href:''}catch(e){return ''}};
const turWhen=x=>x.from?(x.to&&x.to!==x.from?rangeTxt(x.from,x.to):longDate(x.from)):(x.when||'');
function turGoingTxt(x){const g=x.going||{},gs=x.guests||{},ja=Object.keys(g).filter(m=>g[m]==='ja'&&member(m)).map(m=>esc(mname(m))).concat(Object.keys(gs).filter(n=>gs[n]==='ja').map(esc));return ja.length?ja.join(', ')+' blir med':'Ingen har svart ennå'}
// I kalenderen: turer med dato
function turLines(k){if(!featOn('turer'))return [];return turer().filter(x=>x.from&&!x.been&&k>=x.from&&k<=(x.to||x.from)).map(x=>`🏔️ ${k===x.from?'Tur: ':''}<b>${esc(x.text)}</b>${k===x.from&&x.to&&x.to!==x.from?' (til '+longDate(x.to)+')':''}`)}

function turPage(el,back){if(S.tur&&findItem(S.tur))return turDetail(el,back,findItem(S.tur));S.tur=null;
  const k=ymd(new Date()),l=turer(),plan=l.filter(x=>x.from&&!x.been&&(x.to||x.from)>=k),wish=l.filter(x=>!x.been&&!plan.includes(x)),been=l.filter(x=>x.been).sort((a,b)=>b.been.localeCompare(a.been));
  const card=x=>{const n=(x.ideas||[]).length,g=x.going||{},me=g[S.mid];const v=tvisOf(x);return `<button class="card tcard" data-tu="${x.id}"><b>${esc(x.text)}${v!=='alle'?` <span class="muted small">${v==='meg'?'🔒':'👫'}</span>`:''}${x.shared?' <span class="muted small">👭</span>':''}</b>
    <span class="small">${[turWhen(x),x.place?esc(x.place):'',x.url?'🔗 '+esc(hostOf(x.url)):''].filter(Boolean).join(' · ')}</span>
    <span class="muted small">${turGoingTxt(x)}${n?` · ${n} ${n===1?'ting':'ting'} å oppleve`:''}</span>${!me&&!x.been?'<span class="tnew">Blir du med?</span>':''}</button>`};
  el.innerHTML=back+`<div class="sechead"><div><div class="eyebrow">Familien</div><h2>Turer og utflukter</h2></div></div>
  <p class="muted" style="margin:-4px 0 12px">Samle turer dere drømmer om, store og små. Legg ved en lenke, så kan alle si om de blir med og skrive hva de vil oppleve.</p>
  <button class="btn block" id="tunew">+ Ny tur eller utflukt</button>
  ${plan.length?`<div class="lab" style="margin-top:16px"><span>📅 Planlagt</span></div>${plan.map(card).join('')}`:''}
  ${wish.length?`<div class="lab" style="margin-top:16px"><span>✨ Ønsker</span></div>${wish.map(card).join('')}`:''}
  ${been.length?`<details style="margin-top:16px"><summary class="small"><b>Har vært (${been.length})</b></summary>${been.map(card).join('')}</details>`:''}
  ${l.length?'':`<div class="card" style="margin-top:14px;gap:6px"><b>Forslag for å komme i gang</b><div class="chips">${['Julemarkedet','Trolltunga','Helgetur','Badetur','Fisketur','Hyttetur','Fornøyelsespark','Museum'].map(t=>`<button class="fchip" data-tsug="${t}">+ ${t}</button>`).join('')}</div></div>`}`;
  $('#tunew').onclick=()=>turSheet();
  el.querySelectorAll('[data-tu]').forEach(b=>b.onclick=()=>{S.tur=b.dataset.tu;paint();window.scrollTo(0,0)});
  el.querySelectorAll('[data-tsug]').forEach(b=>b.onclick=()=>turSheet(null,b.dataset.tsug))}

function turDetail(el,back,x){const g=x.going||{},ideas=x.ideas||[],ms=S.fam.members;
  el.innerHTML=`<button class="back" id="tuback">‹ Turer og utflukter</button><button id="hback" hidden></button>
  <div class="sechead"><div><div class="eyebrow">${x.been?'Har vært · '+longDate(x.been):esc(turWhen(x))||'Ønske'}${tvisOf(x)!=='alle'?' · '+(tvisOf(x)==='meg'?'🔒 bare meg':'👫 bare de voksne'):''}</div><h2>${esc(x.text)}</h2></div><button class="btn sm ghost" id="tued">Endre</button></div>
  ${x.place?`<p style="margin:-4px 0 8px">📍 ${esc(x.place)}</p>`:''}
  ${x.url?`<a class="btn line block" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">🔗 Åpne ${esc(hostOf(x.url))}</a>`:''}
  ${x.note?`<p class="small" style="margin:8px 0 0;white-space:pre-wrap">${esc(x.note)}</p>`:''}
  <div class="lab" style="margin-top:16px"><span>Hvem blir med?</span></div>
  <div class="card" style="gap:10px"><div class="row" style="gap:6px;flex-wrap:wrap">${Object.entries(GOING).map(([k,v])=>`<button class="btn sm${g[S.mid]===k?'':' line'}" data-tg="${k}">${v[0]} ${v[1]}</button>`).join('')}</div>
    <div class="list">${turPeople(x).filter(m=>m.id!==S.mid).map(m=>`<button class="item infor" data-tgm="${m.id}"><div class="txt"><div class="main">${esc(m.name)}</div><div class="meta">${g[m.id]?GOING[g[m.id]][1]:'Ikke svart'}${m.user_id?'':' · trykk for å svare for '+esc(m.name)}</div></div><span class="tgo t-${g[m.id]||'none'}">${g[m.id]?GOING[g[m.id]][0]:'–'}</span></button>`).join('')}${Object.entries(x.guests||{}).map(([n,v])=>`<div class="item"><div class="txt"><div class="main">${esc(n)} <span class="muted small">· venn</span></div><div class="meta">${GOING[v]?GOING[v][1]:''} via lenken</div></div><span class="tgo t-${esc(v)}">${GOING[v]?GOING[v][0]:'–'}</span></div>`).join('')}</div>
    <button class="btn sm line" id="tushare" style="align-self:flex-start">👭 ${x.shared?'Delt med venner · se lenken':'Del med venner'}</button></div>
  <div class="lab" style="margin-top:16px"><span>Ting vi vil oppleve</span><button class="lnk" id="tiadd">+ Legg til</button></div>
  ${ideas.length?`<div class="card" style="padding:4px 14px"><div class="list">${ideas.map(i=>`<div class="item"><input type="checkbox" class="check" data-tid="${i.id}" ${i.done?'checked':''} aria-label="${esc(i.text)}"><div class="txt" style="margin-left:10px"><div class="main"${i.done?' style="text-decoration:line-through;opacity:.6"':''}>${esc(i.text)}</div><div class="meta">${i.url?`<a href="${esc(i.url)}" target="_blank" rel="noopener noreferrer">🔗 ${esc(hostOf(i.url))}</a> · `:''}${i.by?esc(mname(i.by)):i.byName?esc(i.byName):''}</div></div><button class="lnk small" data-tix="${i.id}" aria-label="Fjern ${esc(i.text)}">✕</button></div>`).join('')}</div></div>`:'<p class="muted small">En restaurant dere vil prøve, en utsikt, et badested … Alle kan legge til.</p>'}
  <div class="stack" style="margin-top:18px;gap:8px">
    ${x.from?'':'<button class="btn line block" id="tudate">📅 Sett dato, så kommer den i kalenderen</button>'}
    ${x.been?'<button class="btn ghost block" id="tunb">Flytt tilbake til ønsker</button>':'<button class="btn ghost block" id="tubeen">✓ Vi har vært der</button>'}</div>`;
  $('#tuback').onclick=()=>{S.tur=null;paint();window.scrollTo(0,0)};
  $('#tued').onclick=()=>turSheet(x);const td=$('#tudate');if(td)td.onclick=()=>turSheet(x,null,true);
  const save=fn=>{const y=findItem(x.id);if(y)return safe(saveItem(y.id,Object.assign({},y,fn(y),{at:Date.now()})))};
  el.querySelectorAll('[data-tg]').forEach(b=>b.onclick=()=>{const v=b.dataset.tg;save(y=>{const n=Object.assign({},y.going||{});if(n[S.mid]===v)delete n[S.mid];else n[S.mid]=v;return {going:n}});if(v==='ja')act(`blir med på «${x.text}» 🏔️`)});
  el.querySelectorAll('[data-tgm]').forEach(b=>b.onclick=()=>{const m=b.dataset.tgm,order=[undefined,'ja','kanskje','nei'];save(y=>{const n=Object.assign({},y.going||{}),i=order.indexOf(n[m]);const nx=order[(i+1)%order.length];if(nx)n[m]=nx;else delete n[m];return {going:n}})});
  el.querySelectorAll('[data-tid]').forEach(c=>c.onchange=()=>save(y=>({ideas:(y.ideas||[]).map(i=>i.id===c.dataset.tid?Object.assign({},i,{done:c.checked}):i)})));
  el.querySelectorAll('[data-tix]').forEach(b=>b.onclick=()=>save(y=>({ideas:(y.ideas||[]).filter(i=>i.id!==b.dataset.tix)})));
  $('#tiadd').onclick=()=>ideaSheet(x);$('#tushare').onclick=()=>turShare(x);
  const be=$('#tubeen');if(be)be.onclick=()=>{save(()=>({been:ymd(new Date())}));toast('Så fint! Turen ligger under «Har vært».')};
  const nb=$('#tunb');if(nb)nb.onclick=()=>save(()=>({been:null}))}

function turSheet(x,sug,dateOnly){const ms=S.fam.members;
  sheet(`<h2>${x?(dateOnly?'Sett dato':'Endre tur'):'Ny tur eller utflukt'}</h2><form class="stack" id="tuf" style="margin-top:10px">
  <div class="field"${dateOnly?' hidden':''}><label for="tut">Hva</label><input class="input" id="tut" maxlength="60" required value="${x?esc(x.text):sug?esc(sug):''}" placeholder="F.eks. Julemarkedet i Bergen"></div>
  <div class="field"${dateOnly?' hidden':''}><label for="tuu">Lenke (valgfritt)</label><input class="input" id="tuu" inputmode="url" maxlength="400" value="${x?esc(x.url||''):''}" placeholder="Lim inn lenken til stedet"></div>
  <div class="field"${dateOnly?' hidden':''}><label for="tup">Sted (valgfritt)</label><input class="input" id="tup" maxlength="60" value="${x?esc(x.place||''):''}" placeholder="F.eks. Odda"></div>
  <div class="field"${dateOnly?' hidden':''}><label for="tuw">Når, omtrent (valgfritt)</label><input class="input" id="tuw" maxlength="40" value="${x?esc(x.when||''):''}" placeholder="F.eks. sommeren 2027, en gang i høstferien"></div>
  <div class="field"${dateOnly?' hidden':''}><span class="flabel">Hvem kan se turen?</span><div class="seg" id="tuvis" style="margin-top:6px">${TVIS.map(([k,t])=>`<button type="button" data-tv="${k}" aria-pressed="${(x?tvisOf(x):'alle')===k}">${t}</button>`).join('')}</div><span class="muted small" id="tuvh"></span></div>
  <details${dateOnly||(x&&x.from)?' open':''}><summary class="small"><b>Fast dato</b> (da kommer turen i kalenderen)</summary><div class="grid2" style="margin-top:8px"><div class="field"><label for="tuf1">Fra</label><input class="input" type="date" id="tuf1" value="${x&&x.from||''}"></div><div class="field"><label for="tuf2">Til og med</label><input class="input" type="date" id="tuf2" value="${x&&x.to||''}"></div></div></details>
  <div class="field"${dateOnly?' hidden':''}><label for="tun">Notat (valgfritt)</label><textarea class="input" id="tun" rows="2" maxlength="400">${x?esc(x.note||''):''}</textarea></div>
  <button class="btn block">Lagre</button>${x&&!dateOnly?'<button type="button" class="btn ghost block" id="tux">Slett turen</button>':''}</form>`,()=>{
    let vis=x?tvisOf(x):'alle';const vh=()=>{$('#tuvh').textContent=vis==='meg'?'Bare du ser turen. Du kan dele den med venner med en lenke.':vis==='voksne'?'Barna ser den ikke. Fin for kjæresteturer og overraskelser.':'Alle i familien ser turen.'};vh();
    document.querySelectorAll('[data-tv]').forEach(b=>b.onclick=()=>{vis=b.dataset.tv;document.querySelectorAll('[data-tv]').forEach(y=>y.setAttribute('aria-pressed',y.dataset.tv===vis));vh()});
    $('#tuf').onsubmit=async e=>{e.preventDefault();const t=$('#tut').value.trim().slice(0,60);if(!t)return;const raw=$('#tuu').value.trim(),url=safeUrl(raw);if(raw&&!url){toast('Lenken ser ikke riktig ut.');return}
      let f=$('#tuf1').value,to=$('#tuf2').value;if(!f&&to)f=to;if(f&&to&&to<f){toast('Sjekk datoene.');return}
      const d={type:'note',kind:'tur',text:t,url,place:$('#tup').value.trim().slice(0,60),when:$('#tuw').value.trim().slice(0,40),from:f||null,to:to||f||null,note:$('#tun').value.trim().slice(0,400),vis,private:vis==='meg',owner:vis==='meg'?S.mid:''};
      closeSheet();if(x){const y=findItem(x.id)||x;await safe(saveItem(x.id,Object.assign({},y,d,{at:Date.now()})));if(f&&!x.from&&vis!=='meg')act(`satte dato for «${t}»: ${longDate(f)} 📅`)}
      else{const id=uid(),g={};g[S.mid]='ja';await safe(saveItem(id,Object.assign(d,{going:g,ideas:[],by:S.mid,at:Date.now()})));if(vis!=='meg')act(`foreslo en tur: «${t}». Blir du med? 🏔️`);S.tur=id;paint()}};
    const dx=$('#tux');if(dx)dx.onclick=()=>{closeSheet();S.tur=null;safe(removeItem(x.id)).then(()=>toast('Turen er slettet'))}})}
function ideaSheet(x){sheet(`<h2>Ting å oppleve</h2><form class="stack" id="tif" style="margin-top:10px">
  <div class="field"><label for="tit">Hva</label><input class="input" id="tit" maxlength="80" required placeholder="F.eks. spise på fiskerestauranten"></div>
  <div class="field"><label for="tiu">Lenke (valgfritt)</label><input class="input" id="tiu" inputmode="url" maxlength="400" placeholder="Lim inn lenke"></div>
  <button class="btn block">Legg til</button></form>`,()=>{
    $('#tif').onsubmit=async e=>{e.preventDefault();const t=$('#tit').value.trim().slice(0,80),raw=$('#tiu').value.trim(),url=safeUrl(raw);if(!t)return;if(raw&&!url){toast('Lenken ser ikke riktig ut.');return}
      closeSheet();const y=findItem(x.id);if(!y)return;await safe(saveItem(y.id,Object.assign({},y,{ideas:(y.ideas||[]).concat({id:uid(),text:t,url,done:false,by:S.mid}),at:Date.now()})))}})}

/* Del en tur med venner: lenke til /tur.html?t=… (de trenger ikke appen) */
async function turShare(x){let tok=null;
  try{const r=await q(SB.from('trip_links').select('token').eq('family_id',S.fid).eq('item_id',x.id));tok=r&&r[0]&&r[0].token}catch(e){toast('Deling av turer må slås på i lagringen først (turer.sql).');return}
  const link=()=>location.origin+'/tur.html?t='+tok;
  sheet(`<h2>👭 Del «${esc(x.text)}»</h2><p class="muted small" style="margin:0 0 12px">Vennene dine får en lenke til <b>bare denne turen</b>. Der kan de svare om de blir med og legge til ting dere vil oppleve. De trenger ikke appen.</p><div id="tsb" class="stack"></div>`,()=>{
    const draw=()=>{$('#tsb').innerHTML=tok?`<button class="btn block" id="tss">📨 Send lenken</button><button class="btn line block" id="tsc">Kopier lenken</button><button class="btn ghost block" id="tsx">Stopp deling</button>`:`<button class="btn block" id="tsn">Lag lenke</button>`;
      const n=$('#tsn');if(n)n.onclick=async()=>{const a=new Uint8Array(16);crypto.getRandomValues(a);const t=[...a].map(b=>b.toString(16).padStart(2,'0')).join('');
        try{await q(SB.from('trip_links').insert({token:t,family_id:S.fid,item_id:x.id,created_by:USER.id}));tok=t;const y=findItem(x.id);if(y)await safe(saveItem(y.id,Object.assign({},y,{shared:true,at:Date.now()})));draw()}catch(e){toast('Lenken ble ikke laget. Har du kjørt turer.sql?')}};
      const s=$('#tss');if(s)s.onclick=async()=>{try{if(navigator.share){await navigator.share({title:x.text,text:`Blir du med på «${x.text}»? Svar her:`,url:link()});return}}catch(e){if(e&&e.name==='AbortError')return}try{await navigator.clipboard.writeText(link());toast('Lenken er kopiert')}catch(e){toast(link())}};
      const c=$('#tsc');if(c)c.onclick=async()=>{try{await navigator.clipboard.writeText(link());toast('Lenken er kopiert')}catch(e){toast(link())}};
      const xx=$('#tsx');if(xx)xx.onclick=async()=>{try{await q(SB.from('trip_links').delete().eq('token',tok));tok=null;const y=findItem(x.id);if(y)await safe(saveItem(y.id,Object.assign({},y,{shared:false,at:Date.now()})));toast('Delingen er stoppet');draw()}catch(e){toast('Prøv igjen.')}}};draw()})}
