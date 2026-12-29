/* ---------- Turer og utflukter: familiens ønskeliste ----------
   Notat kind:'tur' {text, url, place, when (fritekst, f.eks. «Sommer 2027»), from, to (datoer, valgfritt),
   going:{mid:'ja'|'kanskje'|'nei'}, ideas:[{id,text,url,done,by}],
   shop/pack:[{id,text,done,by|byName}] (handleliste og huskeliste for turen, delt med venner via lenken), been (dato når dere har vært der), by, at} */
HI.mount='<svg viewBox="0 0 24 24"><path d="M3 20 9.5 8l4 7 2.5-4L21 20z"/><path d="M8 10.5l1.5 1 1.5-1"/></svg>';
const turer=()=>items('note').filter(x=>x.kind==='tur').sort((a,b)=>(a.from||'9999').localeCompare(b.from||'9999')||b.at-a.at);
const TVIS=[['alle','👨‍👩‍👧 Hele familien'],['voksne','👫 Bare de voksne'],['meg','🔒 Bare meg']];
const tvisOf=x=>x.private?'meg':x.vis==='voksne'?'voksne':'alle';
const turPeople=x=>{const v=tvisOf(x);return v==='meg'?S.fam.members.filter(m=>m.id===S.mid):v==='voksne'?S.fam.members.filter(isAdult):S.fam.members};
const GOING={ja:['✓','Blir med'],kanskje:['?','Kanskje'],nei:['✕','Blir ikke med']};
const safeUrl=u=>{u=String(u||'').trim();if(!u)return '';if(!/^https?:\/\//i.test(u))u='https://'+u;try{const p=new URL(u);return /^https?:$/.test(p.protocol)&&p.hostname.includes('.')?p.href:''}catch(e){return ''}};
const turWhen=x=>x.from?(x.to&&x.to!==x.from?rangeTxt(x.from,x.to)+(x.from.slice(0,7)===x.to.slice(0,7)?' '+MONTHS[parseYmd(x.to).getMonth()]:''):longDate(x.from)):(x.when||'');
function turGoingTxt(x){const g=x.going||{},gs=x.guests||{},ja=Object.keys(g).filter(m=>g[m]==='ja'&&member(m)).map(m=>esc(mname(m))).concat(Object.keys(gs).filter(n=>gs[n]==='ja').map(esc));return ja.length?ja.join(', ')+' blir med':'Ingen har svart ennå'}
// I kalenderen: turer med dato
function turLines(k){if(!featOn('turer'))return [];return turer().filter(x=>x.from&&!x.been&&k>=x.from&&k<=(x.to||x.from)).map(x=>`🏔️ ${k===x.from?'Tur: ':''}<b>${esc(x.text)}</b>${k===x.from&&x.to&&x.to!==x.from?' (til '+longDate(x.to)+')':''}`)}

function turPage(el,back){if(S.tur&&findItem(S.tur))return turDetail(el,back,findItem(S.tur));if(S.tur&&!S.loaded.items){el.innerHTML=back+'<p class="muted">Henter turen …</p>';return}S.tur=null;
  const k=ymd(new Date()),l=turer(),plan=l.filter(x=>x.from&&!x.been&&(x.to||x.from)>=k),wish=l.filter(x=>!x.been&&!plan.includes(x)),been=l.filter(x=>x.been).sort((a,b)=>b.been.localeCompare(a.been));
  const card=x=>{const n=(x.ideas||[]).length,g=x.going||{},me=g[S.mid];const v=tvisOf(x);return `<button class="card tcard" data-tu="${x.id}"><b>${esc(x.text)}${v!=='alle'?` <span class="muted small">${v==='meg'?'🔒':'👫'}</span>`:''}${x.shared?' <span class="muted small">👭</span>':''}</b>
    <span class="small">${[turWhen(x),x.place?esc(x.place):'',x.url?'🔗 '+esc(hostOf(x.url)):''].filter(Boolean).join(' · ')}</span>
    <span class="muted small">${turGoingTxt(x)}${n?` · ${n} ${n===1?'ting':'ting'} å gjøre`:''}</span>${!me&&!x.been?'<span class="tnew">Blir du med?</span>':''}</button>`};
  el.innerHTML=back+`<div class="sechead"><div><div class="eyebrow">Hjem</div><h2>Turer og utflukter</h2></div></div>
  <p class="muted" style="margin:-4px 0 12px">Samle turer dere drømmer om, store og små. Legg ved en lenke, så kan alle si om de blir med og skrive hva de vil gjøre.</p>
  <button class="btn block" id="tunew">+ Ny tur eller utflukt</button>
  ${plan.length?`<div class="lab" style="margin-top:16px"><span>📅 Planlagt</span></div>${plan.map(card).join('')}`:''}
  ${wish.length?`<div class="lab" style="margin-top:16px"><span>✨ Ønsker</span></div>${wish.map(card).join('')}`:''}
  ${been.length?`<details style="margin-top:16px"><summary class="small"><b>Har vært (${been.length})</b></summary>${been.map(card).join('')}</details>`:''}
  ${l.length?'':`<div class="card" style="margin-top:14px;gap:6px"><b>Forslag for å komme i gang</b><div class="chips">${['Julemarkedet','Trolltunga','Helgetur','Badetur','Fisketur','Hyttetur','Fornøyelsespark','Museum'].map(t=>`<button class="fchip" data-tsug="${t}">+ ${t}</button>`).join('')}</div></div>`}`;
  $('#tunew').onclick=()=>turSheet();
  el.querySelectorAll('[data-tu]').forEach(b=>b.onclick=()=>{S.tur=b.dataset.tu;S.tseg=null;paint();window.scrollTo(0,0)});
  el.querySelectorAll('[data-tsug]').forEach(b=>b.onclick=()=>turSheet(null,b.dataset.tsug))}

// Handleliste og huskeliste for turen. Hver endring går via databasen (trip_list_mine), så venner og familie kan krysse av samtidig.
const TLISTS=[['shop','🛒 Handleliste for turen','F.eks. pølser og kaffe','Hva må handles til turen? Legg det inn her.'],['pack','🎒 Husk til turen','F.eks. fyrstikker og sengetøy','Ting dere må ha med eller huske på.']];
async function turList(x,a,lst,lid,arg){const y=findItem(x.id);if(!y)return;
  const {error}=await SB.rpc('trip_list_mine',{fid:S.fid,iid:x.id,act:a,lst,lid:lid||'',arg:arg||''});if(!error)return;
  if(error.code!=='PGRST202')throw error; // Finnes ikke ennå (turer.sql ikke kjørt): lagre på gamlemåten
  const l=y[lst]||[];
  return saveItem(y.id,Object.assign({},y,{[lst]:a==='add'?l.concat({id:uid(),text:arg,done:false,by:S.mid}):a==='del'?l.filter(i=>i.id!==lid):l.map(i=>i.id===lid?Object.assign({},i,{done:arg==='1'}):i),at:Date.now()}))}
const turListHtml=(x,[k,name,ph,empty])=>{const l=(x[k]||[]).slice().sort((a,b)=>!!a.done-!!b.done),left=l.filter(i=>!i.done).length;
  return `<div class="lab" style="margin-top:4px"><span>${name}</span>${l.length?`<span class="muted small">${left?left+' igjen':'Alt er klart ✓'}</span>`:''}</div>
  ${l.length?`<div class="card" style="padding:4px 14px;margin-bottom:8px"><div class="list">${l.map(i=>`<div class="item${i.done?' done':''}"><input type="checkbox" class="check" data-tl="${k}|${esc(i.id)}" ${i.done?'checked':''} aria-label="${esc(i.text)}"><div class="txt"><div class="main">${esc(i.text)}</div><div class="meta">${i.byName?esc(i.byName)+' · venn':i.by?esc(mname(i.by)):''}</div></div><button class="lnk small" data-tlx="${k}|${esc(i.id)}" aria-label="Fjern ${esc(i.text)}">✕</button></div>`).join('')}</div></div>`:`<p class="muted small">${empty}</p>`}
  <form class="addrow" data-tlf="${k}"><input class="input" id="tl-${k}" maxlength="80" autocomplete="off" placeholder="${ph}" aria-label="Legg til: ${name.slice(3)}"><button class="btn">Legg til</button></form>`};

/* Chat på turen: tabell trip_msgs. Venner skriver via lenken (/tur.html), familien her. Hentes hvert 10. sekund mens den er åpen. */
S.tm=S.tm||{};S.tblk=S.tblk||{};
const tHidden=()=>ls.get('sogni_tm_skjult',[]);
const tMsgs=id=>(S.tm[id]||[]).filter(m=>!tHidden().includes(m.id));
const tNew=id=>{const s=ls.get('sogni_tm_sett',{})[id]||0;return tMsgs(id).filter(m=>m.id>s&&m.by_user!==USER.id).length};
function tSeen(id){const l=S.tm[id]||[],m=l.length?l[l.length-1].id:0,o=ls.get('sogni_tm_sett',{});if((o[id]||0)<m){o[id]=m;ls.set('sogni_tm_sett',o)}}
async function loadTm(id){let ch=false;try{const r=await q(SB.from('trip_msgs').select('id,by_name,by_user,by_guest,text,at').eq('family_id',S.fid).eq('item_id',id).order('id',{ascending:false}).limit(100)),l=(r||[]).slice().reverse();
    ch=!S.tm[id]||S.tmOff||JSON.stringify(l)!==JSON.stringify(S.tm[id]);S.tm[id]=l;S.tmOff=false}
  catch(e){if(/PGRST205|42P01/.test(e&&e.code||'')){ch=!S.tmOff;S.tmOff=true}if(!S.tm[id]){S.tm[id]=[];ch=true}}
  if(ch&&(S.tab==='hjem'||S.tab==='idag'))paint()}
async function loadTblk(id){try{S.tblk[id]=await q(SB.from('trip_blocks').select('guest,name').eq('family_id',S.fid).eq('item_id',id))||[];if(S.tur===id)paint()}catch(e){S.tblk[id]=[]}}
const chatOpen=()=>S.tab==='hjem'&&S.hub==='turer'&&S.tur&&S.tseg==='chat';
setInterval(()=>{if(S.fam&&document.visibilityState==='visible'&&chatOpen())loadTm(S.tur)},10000);
setInterval(()=>{if(!S.fam||document.visibilityState!=='visible'||!featOn('turer')||S.tmOff)return;if((S.tab==='idag'||S.tab==='hjem')&&!chatOpen())(S.tur&&S.hub==='turer'?[findItem(S.tur)].filter(Boolean):turPlan().slice(0,3)).forEach(x=>loadTm(x.id))},60000);
function chatHtml(x){if(S.tmOff)return '<p class="muted small" style="margin-top:14px">Chatten er ikke slått på ennå.</p>';
  const l=tMsgs(x.id),bl=S.tblk[x.id]||[];
  return `<div class="tmsgs" id="tmsgs">${l.length?l.map(m=>{const my=m.by_user===USER.id;return `<button type="button" class="tmsg${my?' me':''}" data-tm="${m.id}"><small>${my?'Deg':esc(m.by_name)+(m.by_guest?' · venn':'')} · ${cwhen(m.at)}</small>${esc(m.text)}</button>`}).join(''):`<p class="muted small">${x.shared?'Ingen meldinger ennå. Skriv den første!':'Del turen med en venn først, så kan dere skrive sammen her.'}</p>`}</div>
    <form id="tmf" class="addrow" style="align-items:flex-end"><textarea class="input" id="tl-chat" rows="2" maxlength="500" placeholder="Skriv en melding …" aria-label="Melding" style="min-height:48px"></textarea><button class="btn">Send</button></form>
    <p class="muted small" style="margin:8px 0 0">Alle som er med på turen, ser chatten. Trykk på en melding for å slette, rapportere eller blokkere. Når du skriver, godtar du <a href="/vilkar.html#chat" target="_blank" rel="noopener">reglene for chat</a>.</p>
    ${bl.length?`<div class="card" style="margin-top:12px;gap:6px"><b class="small">Blokkert fra turen</b>${bl.map(b=>`<div class="row between small"><span>${esc(b.name||'Venn')}</span><button class="lnk small" data-tub="${esc(b.guest)}">Opphev</button></div>`).join('')}</div>`:''}`}
function reportMail(m){return 'mailto:post@sogni.no?subject='+encodeURIComponent('Rapportert melding '+m.id)+'&body='+encodeURIComponent(`Melding ${m.id} fra «${m.by_name||m.name}»:\n${m.text}\n\nHva er galt? `)}
function msgSheet(x,id){const m=(S.tm[x.id]||[]).find(y=>y.id===id);if(!m)return;const my=m.by_user===USER.id;
  sheet(`<h2>${my?'Meldingen din':'Melding fra '+esc(m.by_name)}</h2><p class="muted small" style="overflow-wrap:anywhere">${esc(m.text)}</p><div class="stack" style="gap:8px">
    ${my||m.by_guest?'<button class="btn line block" id="tmd">Slett meldingen</button>':''}${my?'':'<button class="btn line block" id="tmr">Rapporter til SOGNI</button>'}${m.by_guest?`<button class="btn ghost block" id="tmb">Blokker ${esc(m.by_name)}</button><p class="muted small" style="margin:0">Den du blokkerer, kan ikke lenger se turen eller skrive. Vil du være helt sikker, kan du også stoppe delingen og lage en ny lenke til de andre.</p>`:''}</div>`,()=>{
    const d=$('#tmd');if(d)d.onclick=async()=>{closeSheet();await safe(q(SB.from('trip_msgs').delete().eq('id',m.id)));loadTm(x.id)};
    const rp=$('#tmr');if(rp)rp.onclick=async()=>{try{await q(SB.rpc('trip_report',{mid:m.id}))}catch(e){toast('Ble ikke sendt. Prøv igjen.');return}
      ls.set('sogni_tm_skjult',tHidden().concat(m.id).slice(-300));paint();
      sheet(`<h2>Takk, meldingen er rapportert</h2><p class="muted small">Den er skjult for deg, og SOGNI ser på den. Vil du fortelle mer eller få svar, kan du skrive til oss.</p><div class="stack" style="gap:8px"><a class="btn line block" href="${esc(reportMail(m))}">Skriv til post@sogni.no</a><button class="btn block" id="tmk">Ferdig</button></div>`,()=>{$('#tmk').onclick=closeSheet})};
    const b=$('#tmb');if(b)b.onclick=async()=>{closeSheet();try{await q(SB.from('trip_blocks').insert({family_id:S.fid,item_id:x.id,guest:m.by_guest,name:m.by_name}));toast(esc(m.by_name)+' er blokkert')}catch(e){if(e.code!=='23505')toast('Ble ikke lagret. Prøv igjen.')}loadTblk(x.id)}})}

/* Utgifter på turen (utgifter.js). Tabell trip_exps, bare gjennom trip_money_mine. */
S.tx=S.tx||{};
const txRpc=(id,a,x)=>q(SB.rpc('trip_money_mine',{fid:S.fid,iid:id,act:a,x:x||{}}));
async function loadTx(id){let ch=false;try{const r=await txRpc(id,'view');ch=JSON.stringify(r)!==JSON.stringify(S.tx[id])||S.txOff;S.tx[id]=r;S.txOff=false}
  catch(e){if(/PGRST202/.test(e&&e.code||'')){ch=!S.txOff;S.txOff=true}}
  if(ch&&(S.tab==='hjem'||S.tab==='idag'))paint()}
function txCtx(x){const r=S.tx[x.id]||{exps:[],phones:{}},me='m:'+S.mid,g=x.going||{},used=new Set(r.exps.flatMap(e=>[e.payer,e.to].concat(e.split||[])));
  const fam=S.fam.members.filter(m=>m.id===S.mid||g[m.id]==='ja'||g[m.id]==='kanskje'||used.has('m:'+m.id)).map(m=>({k:'m:'+m.id,n:m.name,ja:g[m.id]==='ja',adult:isAdult(m)}));
  const names=new Set(Object.keys(x.guests||{}).filter(n=>x.guests[n]!=='nei'));used.forEach(k=>{if(k&&k.startsWith('g:'))names.add(k.slice(2))});
  return {me,people:fam.concat([...names].map(n=>({k:'g:'+n,n,ja:(x.guests||{})[n]==='ja'}))),exps:r.exps,phones:r.phones||{},guest:false,esc,toast:m=>toast(esc(m)),need:()=>true,redraw:paint,reload:()=>loadTx(x.id),
    api:{add:e=>txRpc(x.id,'add',e),del:id=>txRpc(x.id,'del',{id}),img:id=>txRpc(x.id,'img',{id}),phone:(p,person)=>txRpc(x.id,'phone',person?{phone:p,person}:{phone:p})}}}
const txHtml=x=>S.txOff?'<p class="muted small" style="margin-top:14px">Utgifter er ikke slått på ennå.</p>':S.tx[x.id]?UTG.html(txCtx(x)):'<p class="muted small">Henter utgiftene …</p>';
setInterval(()=>{if(S.fam&&document.visibilityState==='visible'&&S.tab==='hjem'&&S.hub==='turer'&&S.tur&&S.tseg==='penger')loadTx(S.tur)},10000);

/* Én firkant øverst under Hjem: «Turer og utflukter» med de planlagte turene inni. På I dag vises neste tur når den er nær. */
const turPlan=()=>{const k=ymd(new Date());return turer().filter(x=>x.from&&!x.been&&(x.to||x.from)>=k)};
const tLeft=l=>{const n=(l||[]).filter(i=>!i.done).length;return n?n+' igjen':(l||[]).length?'Ferdig ✓':'Legg til'};
function turCards(near){if(!featOn('turer'))return '';const k=ymd(new Date()),l=near?turPlan().filter(x=>daysTo(x.from)<=14).slice(0,1):turPlan().slice(0,2);
  l.forEach(x=>{if(!S.tm[x.id]&&!S.tmOff&&!(S.tmBusy||{})[x.id]){(S.tmBusy=S.tmBusy||{})[x.id]=1;setTimeout(()=>loadTm(x.id).finally(()=>{delete S.tmBusy[x.id]}),0)}});
  l.forEach(x=>{if(!S.tx[x.id]&&!S.txOff&&!(S.txBusy||{})[x.id]){(S.txBusy=S.txBusy||{})[x.id]=1;setTimeout(()=>loadTx(x.id),0)}});
  const cards=l.map(x=>{const d=daysTo(x.from),n=S.tmOff?0:tNew(x.id),t=(s,ic,nm,sub,hot)=>`<button data-tc="${x.id}|${s}"><span aria-hidden="true">${ic}</span><b>${nm}</b><small${hot?' class="hot"':''}>${sub}</small></button>`;
    return `<div class="tripi"><button class="triph" data-tc="${x.id}|turen"><span class="tx"><b>${near?'🏔️ ':''}${esc(x.text)}</b><small>${esc(turWhen(x))}${d>0?' · '+daysTxt(d):' · nå'}</small></span><span class="go" aria-hidden="true">›</span></button>
      <div class="tripg">${t('shop','🛒','Handleliste',tLeft(x.shop))}${t('pack','🎒','Husk',tLeft(x.pack))}${t('gjore','✨','Ting å gjøre',(x.ideas||[]).length?tLeft(x.ideas):'Legg til')}${t('chat','💬','Chat',n?n+(n===1?' ny':' nye'):'Skriv sammen',n)}${S.txOff?'':t('penger','💰','Utgifter',S.tx[x.id]?UTG.status(txCtx(x)):'Del utgiftene likt')}</div></div>`});
  if(near)return cards.length?`<section class="card tripc">${cards[0]}</section>`:'';
  const all=turer(),w=all.filter(x=>!x.been).length-turPlan().length,p=turPlan().length;
  return `<section class="card tripc"><button class="triph" data-tc="|"><span class="tx"><b>🏔️ Turer og utflukter</b><small>${all.length?[p&&p+(p===1?' planlagt tur':' planlagte turer'),w>0&&w+(w===1?' ønske':' ønsker')].filter(Boolean).join(' · ')||'Se turene dere har vært på':'Planlegg en tur, og del den med en venn'}</small></span><span class="go" aria-hidden="true">›</span></button>${cards.join('')}</section>`}
function bindTurCards(el){el.querySelectorAll('[data-tc]').forEach(b=>b.onclick=()=>{const [id,s]=b.dataset.tc.split('|');S.tur=id||null;S.tseg=s||null;S.hub='turer';if(S.tab==='hjem')paint();else setTab('hjem');window.scrollTo(0,0)})}

const TSEG=[['turen','Turen'],['shop','Handle'],['pack','Husk'],['gjore','Gjøre'],['penger','Penger'],['chat','Chat']];
function turDetail(el,back,x){const g=x.going||{},ideas=x.ideas||[];if(!TSEG.some(([k])=>k===S.tseg))S.tseg='turen';const sg=S.tseg;
  if(!S.tm[x.id]&&!(S.tmBusy||{})[x.id]){(S.tmBusy=S.tmBusy||{})[x.id]=1;loadTm(x.id).finally(()=>{delete S.tmBusy[x.id]})}
  if(sg==='chat'){if(!S.tblk[x.id]){S.tblk[x.id]=[];loadTblk(x.id)}tSeen(x.id)}
  if(S.txKey!==x.id){S.txKey=x.id;UTG.reset()}UTG.keep(el.dataset.tur===x.id+'|penger'?el:null);
  // Siden tegnes på nytt når noen andre endrer turen: behold det man holder på å skrive
  const key=x.id+'|'+sg,same=el.dataset.tur===key,foc=document.activeElement&&document.activeElement.id,old=same&&el.querySelector('[id^="tl-"]'),draft=old?old.value:'';el.dataset.tur=key;
  const n=S.tmOff?0:tNew(x.id);
  const turen=()=>`${x.url?`<a class="btn line block" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">🔗 Åpne ${esc(hostOf(x.url))}</a>`:''}
  ${x.note?`<p class="small" style="margin:8px 0 0;white-space:pre-wrap">${esc(x.note)}</p>`:''}
  <div class="lab" style="margin-top:16px"><span>Hvem blir med?</span></div>
  <div class="card" style="gap:10px"><div class="row" style="gap:6px;flex-wrap:wrap">${Object.entries(GOING).map(([k,v])=>`<button class="btn sm${g[S.mid]===k?'':' line'}" data-tg="${k}">${v[0]} ${v[1]}</button>`).join('')}</div>
    <div class="list">${turPeople(x).filter(m=>m.id!==S.mid).map(m=>`<button class="item infor" data-tgm="${m.id}"><div class="txt"><div class="main">${esc(m.name)}</div><div class="meta">${g[m.id]?GOING[g[m.id]][1]:'Ikke svart'}${m.user_id?'':' · trykk for å svare for '+esc(m.name)}</div></div><span class="tgo t-${g[m.id]||'none'}">${g[m.id]?GOING[g[m.id]][0]:'–'}</span></button>`).join('')}${Object.entries(x.guests||{}).map(([n,v])=>`<div class="item"><div class="txt"><div class="main">${esc(n)} <span class="muted small">· venn</span></div><div class="meta">${GOING[v]?GOING[v][1]:''} via lenken</div></div><span class="tgo t-${esc(v)}">${GOING[v]?GOING[v][0]:'–'}</span></div>`).join('')}</div></div>
  <div class="stack" style="margin-top:14px;gap:8px">
    <button class="btn${x.shared?' line':''} block" id="tushare">👭 ${x.shared?'Delt med venner · se lenken':'Del turen med en venn'}</button>
    ${x.from?'':'<button class="btn line block" id="tudate">📅 Sett dato, så kommer turen i kalenderen og på forsiden</button>'}
    ${x.been?'<button class="btn ghost block" id="tunb">Flytt tilbake til ønsker</button>':'<button class="btn ghost block" id="tubeen">✓ Vi har vært der</button>'}</div>`;
  const gjore=()=>`<div class="lab" style="margin-top:4px"><span>Ting vi vil gjøre</span><button class="lnk" id="tiadd">+ Legg til</button></div>
  ${ideas.length?`<div class="card" style="padding:4px 14px"><div class="list">${ideas.map(i=>`<div class="item"><input type="checkbox" class="check" data-tid="${i.id}" ${i.done?'checked':''} aria-label="${esc(i.text)}"><div class="txt" style="margin-left:10px"><div class="main"${i.done?' style="text-decoration:line-through;opacity:.6"':''}>${esc(i.text)}</div><div class="meta">${i.url?`<a href="${esc(i.url)}" target="_blank" rel="noopener noreferrer">🔗 ${esc(hostOf(i.url))}</a> · `:''}${i.by?esc(mname(i.by)):i.byName?esc(i.byName):''}</div></div><button class="lnk small" data-tix="${i.id}" aria-label="Fjern ${esc(i.text)}">✕</button></div>`).join('')}</div></div>`:'<p class="muted small">En skitur, et badested, spill om kvelden … Alle kan legge til.</p>'}`;
  el.innerHTML=`<button class="back" id="tuback">‹ Turer og utflukter</button><button id="hback" hidden></button>
  <div class="sechead"><div><div class="eyebrow">${x.been?'Har vært · '+longDate(x.been):esc(turWhen(x))||'Ønske'}${tvisOf(x)!=='alle'?' · '+(tvisOf(x)==='meg'?'🔒 bare meg':'👫 bare de voksne'):''}</div><h2>${esc(x.text)}</h2></div><button class="btn sm ghost" id="tued">Endre</button></div>
  ${x.place?`<p style="margin:-4px 0 8px">📍 ${esc(x.place)}</p>`:''}
  <div class="seg tseg" role="tablist">${TSEG.map(([k,t])=>`<button data-ts="${k}" aria-pressed="${k===sg}">${t}${k==='chat'&&n?`<i>${n}</i>`:''}</button>`).join('')}</div>
  ${sg==='turen'?turen():sg==='gjore'?gjore():sg==='chat'?chatHtml(x):sg==='penger'?txHtml(x):turListHtml(x,TLISTS.find(t=>t[0]===sg))}`;
  $('#tuback').onclick=()=>{S.tur=null;S.tseg=null;paint();window.scrollTo(0,0)};
  $('#tued').onclick=()=>turSheet(x);
  el.querySelectorAll('[data-ts]').forEach(b=>b.onclick=()=>{S.tseg=b.dataset.ts;if(S.tseg==='chat')loadTm(x.id);if(S.tseg==='penger')loadTx(x.id);paint()});
  if(sg==='penger'){if(!S.tx[x.id]&&!S.txOff)loadTx(x.id);else if(!S.txOff)UTG.bind(el,txCtx(x))}
  if(sg==='penger'&&same&&foc&&/^u(w|a|ph)$/.test(foc)&&$('#'+foc))$('#'+foc).focus({preventScroll:true});
  {const i=el.querySelector('[id^="tl-"]');if(i&&same){i.value=draft;if(foc===i.id)i.focus({preventScroll:true})}}
  const save=fn=>{const y=findItem(x.id);if(y)return safe(saveItem(y.id,Object.assign({},y,fn(y),{at:Date.now()})))};
  if(sg==='turen'){const td=$('#tudate');if(td)td.onclick=()=>turSheet(x,null,true);$('#tushare').onclick=()=>turShare(x);
    el.querySelectorAll('[data-tg]').forEach(b=>b.onclick=()=>{const v=b.dataset.tg;save(y=>{const n=Object.assign({},y.going||{});if(n[S.mid]===v)delete n[S.mid];else n[S.mid]=v;return {going:n}});if(v==='ja'&&!x.private)act(`blir med på «${x.text}» 🏔️`)});
    el.querySelectorAll('[data-tgm]').forEach(b=>b.onclick=()=>{const m=b.dataset.tgm,order=[undefined,'ja','kanskje','nei'];save(y=>{const n=Object.assign({},y.going||{}),i=order.indexOf(n[m]);const nx=order[(i+1)%order.length];if(nx)n[m]=nx;else delete n[m];return {going:n}})});
    const be=$('#tubeen');if(be)be.onclick=()=>{save(()=>({been:ymd(new Date())}));toast('Så fint! Turen ligger under «Har vært».')};
    const nb=$('#tunb');if(nb)nb.onclick=()=>save(()=>({been:null}))}
  if(sg==='gjore'){el.querySelectorAll('[data-tid]').forEach(c=>c.onchange=()=>save(y=>({ideas:(y.ideas||[]).map(i=>i.id===c.dataset.tid?Object.assign({},i,{done:c.checked}):i)})));
    el.querySelectorAll('[data-tix]').forEach(b=>b.onclick=()=>save(y=>({ideas:(y.ideas||[]).filter(i=>i.id!==b.dataset.tix)})));
    $('#tiadd').onclick=()=>ideaSheet(x)}
  if(sg==='chat'&&$('#tmf')){const box=$('#tmsgs');box.scrollTop=box.scrollHeight;
    el.querySelectorAll('[data-tm]').forEach(b=>b.onclick=()=>msgSheet(x,+b.dataset.tm));
    el.querySelectorAll('[data-tub]').forEach(b=>b.onclick=async()=>{await safe(q(SB.from('trip_blocks').delete().eq('family_id',S.fid).eq('item_id',x.id).eq('guest',b.dataset.tub)));loadTblk(x.id)});
    $('#tmf').onsubmit=async e=>{e.preventDefault();const i=$('#tl-chat'),t=i.value.trim();if(!t)return;i.value='';
      try{const r=await q(SB.from('trip_msgs').insert({family_id:S.fid,item_id:x.id,by_name:(mname(S.mid)||'Meg').slice(0,40),by_user:USER.id,text:t}).select('id')),id=r&&r[0]&&r[0].id;if(id)pingNotify({kind:'tmsg',id});loadTm(x.id)}
      catch(er){const j=$('#tl-chat');if(j&&!j.value)j.value=t;toast(/bad_words/.test(er.message||'')?'Meldingen bryter reglene for chat og ble ikke sendt.':'Ble ikke sendt. Sjekk nettet og prøv igjen.')}}}
  el.querySelectorAll('[data-tl]').forEach(c=>c.onchange=()=>{const [k,id]=c.dataset.tl.split('|');turList(x,'done',k,id,c.checked?'1':'0').catch(()=>{c.checked=!c.checked;toast('Det ble ikke lagret. Sjekk nettet og prøv igjen.')})});
  el.querySelectorAll('[data-tlx]').forEach(b=>b.onclick=()=>{const [k,id]=b.dataset.tlx.split('|');safe(turList(x,'del',k,id))});
  el.querySelectorAll('[data-tlf]').forEach(f=>f.onsubmit=async e=>{e.preventDefault();const k=f.dataset.tlf,i=$('#tl-'+k),t=i.value.trim();if(!t)return;i.value='';
    try{await turList(x,'add',k,'',t)}catch(er){const n=$('#tl-'+k);if(n&&!n.value)n.value=t;toast(/full/.test(er.message||'')?'Listen er full.':'Det ble ikke lagret. Sjekk nettet og prøv igjen.')}})}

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
      else{const id=uid(),g={};g[S.mid]='ja';await safe(saveItem(id,Object.assign(d,{going:g,ideas:[],by:S.mid,at:Date.now()})));if(vis!=='meg')act(`foreslo en tur: «${t}». Blir du med? 🏔️`);S.tur=id;S.tseg=null;paint()}};
    const dx=$('#tux');if(dx)dx.onclick=()=>{closeSheet();S.tur=null;safe(removeItem(x.id)).then(()=>toast('Turen er slettet'))}})}
function ideaSheet(x){sheet(`<h2>Ting å gjøre</h2><form class="stack" id="tif" style="margin-top:10px">
  <div class="field"><label for="tit">Hva</label><input class="input" id="tit" maxlength="80" required placeholder="F.eks. skitur til toppen"></div>
  <div class="field"><label for="tiu">Lenke (valgfritt)</label><input class="input" id="tiu" inputmode="url" maxlength="400" placeholder="Lim inn lenke"></div>
  <button class="btn block">Legg til</button></form>`,()=>{
    $('#tif').onsubmit=async e=>{e.preventDefault();const t=$('#tit').value.trim().slice(0,80),raw=$('#tiu').value.trim(),url=safeUrl(raw);if(!t)return;if(raw&&!url){toast('Lenken ser ikke riktig ut.');return}
      closeSheet();const y=findItem(x.id);if(!y)return;await safe(saveItem(y.id,Object.assign({},y,{ideas:(y.ideas||[]).concat({id:uid(),text:t,url,done:false,by:S.mid}),at:Date.now()})))}})}

/* Del en tur med venner: lenke til /tur.html?t=… (de trenger ikke appen) */
async function turShare(x){let tok=null;
  try{const r=await q(SB.from('trip_links').select('token').eq('family_id',S.fid).eq('item_id',x.id));tok=r&&r[0]&&r[0].token}catch(e){toast('Deling av turer må slås på i lagringen først (turer.sql).');return}
  const link=()=>location.origin+'/tur.html?t='+tok;
  sheet(`<h2>👭 Del «${esc(x.text)}»</h2><p class="muted small" style="margin:0 0 12px">Vennene dine får en lenke til <b>bare denne turen</b>. Der kan de svare om de blir med, og dere har felles handleliste, huskeliste og chat for turen. De ser ikke noe annet i familien din, og de trenger ikke appen.</p><div id="tsb" class="stack"></div>`,()=>{
    const draw=()=>{$('#tsb').innerHTML=tok?`<button class="btn block" id="tss">📨 Send lenken</button><button class="btn line block" id="tsc">Kopier lenken</button><button class="btn ghost block" id="tsx">Stopp deling</button>`:`<button class="btn block" id="tsn">Lag lenke</button>`;
      const n=$('#tsn');if(n)n.onclick=async()=>{const a=new Uint8Array(16);crypto.getRandomValues(a);const t=[...a].map(b=>b.toString(16).padStart(2,'0')).join('');
        try{await q(SB.from('trip_links').insert({token:t,family_id:S.fid,item_id:x.id,created_by:USER.id}));tok=t;const y=findItem(x.id);if(y)await safe(saveItem(y.id,Object.assign({},y,{shared:true,at:Date.now()})));draw()}catch(e){toast('Lenken ble ikke laget. Har du kjørt turer.sql?')}};
      const s=$('#tss');if(s)s.onclick=async()=>{try{if(navigator.share){await navigator.share({title:x.text,text:`Blir du med på «${x.text}»? Her er turen, med felles handleliste, huskeliste og chat:`,url:link()});return}}catch(e){if(e&&e.name==='AbortError')return}try{await navigator.clipboard.writeText(link());toast('Lenken er kopiert')}catch(e){toast(link())}};
      const c=$('#tsc');if(c)c.onclick=async()=>{try{await navigator.clipboard.writeText(link());toast('Lenken er kopiert')}catch(e){toast(link())}};
      const xx=$('#tsx');if(xx)xx.onclick=async()=>{try{await q(SB.from('trip_links').delete().eq('token',tok));tok=null;const y=findItem(x.id);if(y)await safe(saveItem(y.id,Object.assign({},y,{shared:false,at:Date.now()})));toast('Delingen er stoppet');draw()}catch(e){toast('Prøv igjen.')}}};draw()})}
