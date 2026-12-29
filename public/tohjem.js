/* ---------- To hjem: notat kind:'homes' per barn ----------
   {who, a, b, start, len (gammel: dager per periode), pat: 'aabb…' (ny: ett tegn per dag fra start, gjentas), pk: valgt ordning,
    take:[tekst], tick:{for,d:[]}, ex:[{from,to,at,why,hol?}] unntak (hol = fra ferieplanen), hol:{jul,vinter,paske,host,sommer}: regel,
    hand:{a:{who,where,time},b:{…}}, req:[{id,from,to,at,why,byName,byLink,byUser,st:'wait'|'yes'|'no',ansBy,ts}] bytte-forespørsler}
   Delte utgifter: notat kind:'cexp' {who, text, amount, date, paid:'a'|'b', share: % som hjem a betaler, img, byName, settled}
   Meldinger mellom foreldrene: tabell child_msgs. Den andre forelderen bruker /barn.html?t=… (RPC child_plan / child_homes). */
const homesAll=()=>items('note').filter(x=>x.kind==='homes'&&member(x.who));
const TAKE_TPL=['Gymtøy','Lader','Medisin','Lekser og skolebøker','Kosedyr','Yndlingsleke','Klær som skal tilbake'];
// Ferdige ordninger. Ett tegn per dag fra mandag i uke 1: a = hjem 1, b = hjem 2.
const HPATS=[
  ['uke','Annenhver uke','aaaaaaabbbbbbb'],
  ['2uker','To uker hvert sted','aaaaaaaaaaaaaabbbbbbbbbbbbbb'],
  ['223','2-2-3 (bytter ofte, små barn)','aabbaaabbaabbb'],
  ['5225','5-2-2-5','aabbaaaaabbbbb'],
  ['helg','Annenhver helg (fre–søn)','aaaabbbaaaaaaa'],
  ['helg+','Annenhver helg + onsdag','aababbbaabaaaa'],
  ['egen','Lag din egen','']];
function baseHome(x,k){const d=Math.floor((parseYmd(k)-parseYmd(x.start))/864e5);
  if(x.pat){const n=x.pat.length,i=((d%n)+n)%n;return x.pat[i]==='b'?x.b:x.a}
  const len=x.len||7,p=Math.floor(d/len);return ((p%2)+2)%2===0?x.a:x.b}
// Byttet dere selv, går det foran ferieplanen. Ferieplanen går foran den vanlige ordningen.
const exOn=(x,k)=>{const l=(x.ex||[]).filter(e=>k>=e.from&&k<=e.to);return l.find(e=>!e.hol)||l[0]};
function homeAt(x,k){const e=exOn(x,k);return e?(e.at==='b'?x.b:x.a):baseHome(x,k)}
function homeOf(x,k){const at=homeAt(x,k);let next=null;for(let i=1;i<=150&&!next;i++){const d=addDays(k,i);if(homeAt(x,d)!==at)next=d}
  return {at,next:next||addDays(k,150),ex:exOn(x,k),swapToday:homeAt(x,addDays(k,-1))!==at}}
const homesOn=k=>homesAll().map(x=>({x,h:homeOf(x,k)}));
const handTo=(x,at)=>(x.hand||{})[at===x.a?'a':'b']||{};
const handTxt=(x,at)=>{const h=handTo(x,at);return h.who?`${esc(h.who)} henter${h.where?' på '+esc(h.where.toLowerCase()):''}${h.time?' kl. '+esc(h.time):''}`:''};
const takeList=x=>x.take||TAKE_TPL;
const hName=(x,s)=>s==='b'?x.b:x.a;
const dm=k=>{const d=parseYmd(k);return d.getDate()+'.'+(d.getMonth()+1)};
const rangeShort=(f,t)=>f===t?dayName(f)+' '+dm(f):dm(f)+'–'+dm(t);
function takeBox(x,sw){const t=x.tick&&x.tick.for===sw?x.tick.d:[],l=takeList(x);if(!l.length)return '';
  return `<div class="takel">${l.map((s,i)=>`<label class="tk"><input type="checkbox" data-tk="${x.id}|${sw}|${i}" ${t.includes(i)?'checked':''}><span>${esc(s)}</span></label>`).join('')}</div>
  <p class="muted small" style="margin:2px 0 0">${t.length} av ${l.length} pakket</p>`}
function bindTake(el){el.querySelectorAll('[data-tk]').forEach(c=>c.onchange=()=>{const [id,sw,i]=c.dataset.tk.split('|'),x=findItem(id);if(!x)return;
  const t=x.tick&&x.tick.for===sw?x.tick.d.slice():[],j=+i,p=t.indexOf(j);if(c.checked&&p<0)t.push(j);if(!c.checked&&p>=0)t.splice(p,1);
  safe(saveItem(x.id,Object.assign({},x,{tick:{for:sw,d:t},at:Date.now()})))})}

/* ---------- bytte-forespørsler ---------- */
const reqMine=r=>!r.byLink&&r.byUser===(USER&&USER.id);
const reqsToAnswer=x=>(x.req||[]).filter(r=>r.st==='wait'&&!reqMine(r));
const reqsWaiting=x=>(x.req||[]).filter(r=>r.st==='wait'&&reqMine(r));
function reqLine(x,r){return `${esc(r.why||'Bytte')} ${rangeShort(r.from,r.to)} · hos ${esc(hName(x,r.at))}`}
function reqBox(x,small){const l=reqsToAnswer(x);if(!l.length)return '';
  return l.map(r=>`<div class="hreq"><div><b>🔁 ${esc(r.byName||'Den andre forelderen')} ber om bytte</b><div class="small">${reqLine(x,r)}</div></div>
    <div class="row" style="gap:6px"><button class="btn sm" data-rq="${x.id}|${r.id}|1">Ja</button><button class="btn sm ghost" data-rq="${x.id}|${r.id}|0">Nei</button></div></div>`).join('')}
async function answerReq(id,rid,yes){const x=findItem(id);if(!x)return;const r=(x.req||[]).find(q=>q.id===rid&&q.st==='wait');if(!r)return;const me=member(S.mid);
  const req=(x.req||[]).map(q=>q.id===rid?Object.assign({},q,{st:yes?'yes':'no',ansBy:me?me.name:''}):q);
  const ex=yes?(x.ex||[]).concat({from:r.from,to:r.to,at:r.at,why:r.why||'Bytte'}):x.ex;
  try{await saveItem(x.id,Object.assign({},x,{req,ex,at:Date.now()}));postCmsg(x.who,`${yes?'✅ Ja':'❌ Nei'} til bytte ${rangeShort(r.from,r.to)}`,true);
    act(`${yes?'sa ja':'sa nei'} til bytte for ${mname(x.who)} ${rangeShort(r.from,r.to)}`);toast(yes?'Byttet er lagt inn i kalenderen':'Du sa nei')}catch(e){toast('Ble ikke lagret. Prøv igjen.')}}
function bindReq(el){el.querySelectorAll('[data-rq]').forEach(b=>b.onclick=()=>{const [id,rid,y]=b.dataset.rq.split('|');b.disabled=true;answerReq(id,rid,y==='1')})}
function reqSheet(x){const k=ymd(new Date()),other=homeAt(x,k)===x.a?'b':'a';
  sheet(`<h2>Be om bytte</h2><p class="muted small" style="margin:0 0 10px">Den andre forelderen får varsel og svarer Ja eller Nei. Sier de ja, endres kalenderen av seg selv.</p><form class="stack" id="rqf">
  <div class="chips">${['Bytte helg','Ferie','Bursdag','Jobb','Reise'].map(t=>`<button type="button" class="fchip" data-rqt="${t}">${t}</button>`).join('')}</div>
  <div class="field"><label for="rqw">Hvorfor? (valgfritt)</label><input class="input" id="rqw" maxlength="40" placeholder="F.eks. Bytte helg"></div>
  <div class="grid2"><div class="field"><label for="rqa">Fra</label><input class="input" type="date" id="rqa" value="${addDays(k,1)}" required></div><div class="field"><label for="rqb">Til og med</label><input class="input" type="date" id="rqb" value="${addDays(k,2)}" required></div></div>
  <div class="field"><label for="rqt">Hvor skal ${esc(mname(x.who))} være da?</label><select class="select" id="rqt"><option value="a"${other==='a'?' selected':''}>${esc(x.a)}</option><option value="b"${other==='b'?' selected':''}>${esc(x.b)}</option></select></div>
  <button class="btn block">Send forespørsel</button></form>`,()=>{
    document.querySelectorAll('[data-rqt]').forEach(b=>b.onclick=()=>{$('#rqw').value=b.dataset.rqt});
    $('#rqa').onchange=()=>{if($('#rqb').value<$('#rqa').value)$('#rqb').value=$('#rqa').value};
    $('#rqf').onsubmit=async e=>{e.preventDefault();const f=$('#rqa').value,t=$('#rqb').value;if(!f||!t||t<f){toast('Sjekk datoene.');return}const me=member(S.mid);
      const r={id:uid(),from:f,to:t,at:$('#rqt').value,why:$('#rqw').value.trim().slice(0,40),byName:me?me.name:'',byLink:false,byUser:USER&&USER.id,st:'wait',ts:Date.now()};
      try{await saveItem(x.id,Object.assign({},x,{req:(x.req||[]).slice(-29).concat(r),at:Date.now()}));closeSheet();
        postCmsg(x.who,`🔁 Ber om bytte${r.why?': '+r.why:''} ${rangeShort(f,t)}, hos ${hName(x,r.at)}. Svar Ja eller Nei i lenken.`,true);toast('Forespørselen er sendt')}catch(er){toast('Ble ikke lagret. Prøv igjen.')}}})}

/* ---------- delte utgifter ---------- */
const cexps=who=>items('note').filter(e=>e.kind==='cexp'&&e.who===who).sort((a,b)=>(b.date||'').localeCompare(a.date||''));
// Hvor mye hjem b skylder hjem a (negativt = a skylder b).
function cbalance(who){let n=0;cexps(who).filter(e=>!e.settled).forEach(e=>{const s=(e.share==null?50:+e.share)/100,amt=+e.amount||0;if(e.paid==='a')n+=amt*(1-s);else n-=amt*s});return Math.round(n)}
function balTxt(x){const n=cbalance(x.who);return n===0?'Dere er skuls':n>0?`${esc(x.b)} skylder ${esc(x.a)} <b>${n} kr</b>`:`${esc(x.a)} skylder ${esc(x.b)} <b>${-n} kr</b>`}
function expBox(x){const l=cexps(x.who),open=l.filter(e=>!e.settled);
  return `<div class="card" style="gap:6px"><div class="row between"><b>🧾 Utgifter</b><button class="lnk" data-cxn="${x.id}">+ Ny utgift</button></div>
    <span>${open.length?balTxt(x):'Ingen utgifter som ikke er gjort opp.'}</span>
    ${open.slice(0,4).map(e=>`<button class="plain row between small" data-cxv="${e.id}" style="text-align:left;gap:8px"><span>${e.img?'📎 ':''}${esc(e.text)} · ${dm(e.date)} · betalt av ${esc(hName(x,e.paid))}</span><b>${e.amount} kr</b></button>`).join('')}
    ${open.length>4?`<span class="muted small">… og ${open.length-4} til</span>`:''}
    ${open.length?`<button class="btn sm ghost" data-cxs="${x.id}">🤝 Vi har gjort opp</button>`:''}</div>`}
function expSheet(x,e){const k=ymd(new Date());let img=e?e.img||'':'';
  sheet(`<h2>${e?'Utgift':'Ny utgift'}</h2><p class="muted small" style="margin:0 0 10px">For ting dere deler på, som kontingent, klær, utstyr og tannlege.</p><form class="stack" id="cxf">
  ${e?'':`<div class="chips">${['Fotball','Vinterklær','Sko','Tannlege','Bursdagsgave','SFO','Telefon'].map(t=>`<button type="button" class="fchip" data-cxq="${t}">${t}</button>`).join('')}</div>`}
  <div class="field"><label for="cxt">Hva?</label><input class="input" id="cxt" maxlength="60" required value="${e?esc(e.text):''}" placeholder="F.eks. Vinterdress"></div>
  <div class="grid2"><div class="field"><label for="cxa">Beløp (kr)</label><input class="input" id="cxa" inputmode="numeric" maxlength="7" required value="${e?e.amount:''}"></div><div class="field"><label for="cxd">Dato</label><input class="input" type="date" id="cxd" value="${e?e.date:k}"></div></div>
  <div class="grid2"><div class="field"><label for="cxp">Hvem betalte?</label><select class="select" id="cxp"><option value="a"${e&&e.paid==='b'?'':' selected'}>${esc(x.a)}</option><option value="b"${e&&e.paid==='b'?' selected':''}>${esc(x.b)}</option></select></div>
  <div class="field"><label for="cxs">Deling</label><select class="select" id="cxs">${[[50,'Halvparten hver'],[100,'Bare '+x.a],[0,'Bare '+x.b],[60,'60/40'],[40,'40/60']].map(([v,t])=>`<option value="${v}"${(e?+e.share:50)===v?' selected':''}>${esc(t)}</option>`).join('')}</select></div></div>
  <div id="cximg">${img?`<img src="${img}" class="thumb" alt="Kvittering" style="max-width:120px">`:''}</div>
  <button type="button" class="btn line block" id="cxph">📷 ${img?'Bytt bilde av kvitteringen':'Ta bilde av kvitteringen'}</button>
  <button class="btn block">${e?'Lagre':'Legg til'}</button>${e?`<button type="button" class="btn ghost block" id="cxx">Slett</button>`:''}</form>`,()=>{
    document.querySelectorAll('[data-cxq]').forEach(b=>b.onclick=()=>{$('#cxt').value=b.dataset.cxq});
    $('#cxph').onclick=async()=>{const d=await pickPhoto();if(!d)return;img=d;$('#cximg').innerHTML=`<img src="${d}" class="thumb" alt="Kvittering" style="max-width:120px">`};
    $('#cxf').onsubmit=async ev=>{ev.preventDefault();const a=parseInt(String($('#cxa').value).replace(/\D/g,''),10);if(!(a>0)){toast('Skriv beløpet.');return}const me=member(S.mid);
      const d=Object.assign({},e||{type:'note',kind:'cexp',who:x.who,byName:me?me.name:'',byUser:USER&&USER.id,settled:false},{text:$('#cxt').value.trim().slice(0,60),amount:a,date:$('#cxd').value||k,paid:$('#cxp').value,share:+$('#cxs').value,img:img||null,at:Date.now()});
      try{await saveItem(e?e.id:uid(),d);closeSheet();if(!e)postCmsg(x.who,`🧾 Ny utgift: ${d.text}, ${a} kr`,true)}catch(er){toast('Ble ikke lagret. Prøv igjen.')}};
    const dx=$('#cxx');if(dx)dx.onclick=()=>{closeSheet();safe(removeItem(e.id))}})}
async function settleExp(x){const l=cexps(x.who).filter(e=>!e.settled);if(!l.length)return;
  try{for(const e of l)await saveItem(e.id,Object.assign({},e,{settled:true,settledAt:Date.now()}));postCmsg(x.who,'🤝 Utgiftene er gjort opp',true);toast('Gjort opp')}catch(er){toast('Ble ikke lagret. Prøv igjen.')}}

/* ---------- ferieplan: lager unntak (hol:true) for to skoleår fram ---------- */
const HOL_K=[['jul','🎄 Juleferie',/jul/i],['vinter','⛷️ Vinterferie',/vinter/i],['paske','🐣 Påskeferie',/påske|paske/i],['host','🍂 Høstferie',/høst|haust/i],['sommer','☀️ Sommerferie',null]];
const HOL_R=[['','Som vanlig'],['a','Hos hjem 1'],['b','Hos hjem 2'],['ea','Partallsår hos hjem 1'],['eb','Partallsår hos hjem 2']];
function holRanges(){const c=schoolCfg(),kd=c&&SR[c.kommune],y0=new Date().getFullYear(),out=[];
  if(kd){kd.years.forEach((yr,i)=>{yr.off.forEach(o=>{const h=HOL_K.find(h=>h[2]&&h[2].test(o[2]));if(h&&o[1]>=o[0]&&(parseYmd(o[1])-parseYmd(o[0]))/864e5>=2)out.push([h[0],o[0],o[1]])});
    const nx=kd.years[i+1];out.push(['sommer',addDays(yr.end,1),nx?addDays(nx.start,-1):yr.end.slice(0,4)+'-08-15'])})}
  else for(const y of [y0,y0+1]){const e=easter(y);out.push(['jul',y+'-12-21',(y+1)+'-01-01'],['paske',addDays(ymd(e),-8),addDays(ymd(e),1)],['sommer',y+'-06-20',y+'-08-15'])}
  const today=ymd(new Date());return out.filter(r=>r[2]>=today)}
function holEx(x,hol){const out=[];holRanges().forEach(([k,f,t])=>{const r=hol[k];if(!r)return;const yr=+f.slice(0,4),even=yr%2===0,name=HOL_K.find(h=>h[0]===k)[1].slice(3);
  if(r==='half'){const n=Math.round((parseYmd(t)-parseYmd(f))/864e5),mid=addDays(f,Math.floor(n/2));const first=even?'a':'b';
    out.push({from:f,to:mid,at:first,why:name+' (første del)',hol:1},{from:addDays(mid,1),to:t,at:first==='a'?'b':'a',why:name+' (andre del)',hol:1});return}
  const at=r==='a'||r==='b'?r:(r==='ea'?(even?'a':'b'):(even?'b':'a'));out.push({from:f,to:t,at,why:name,hol:1})});return out}
function holSheet(x){const hol=x.hol||{},c=schoolCfg(),kd=c&&SR[c.kommune];
  sheet(`<h2>Ferieplan</h2><p class="muted small" style="margin:0 0 10px">Velg hvor ${esc(mname(x.who))} er i feriene. Det går foran den vanlige ordningen. ${kd?'Datoene kommer fra skoleruta i '+esc(kd.name)+'.':'Velg kommune under Skoleruta for riktige datoer og vinter- og høstferie.'}</p><form class="stack" id="hlf">
  ${HOL_K.filter(h=>kd||!['vinter','host'].includes(h[0])).map(([k,t])=>`<div class="field"><label for="hl_${k}">${t}</label><select class="select" id="hl_${k}">${HOL_R.concat(k==='sommer'?[['half','Halvparten hver (bytter hvem som har første del)']]:[]).map(([v,l])=>`<option value="${v}"${(hol[k]||'')===v?' selected':''}>${esc(l.replace('hjem 1',x.a).replace('hjem 2',x.b))}</option>`).join('')}</select></div>`).join('')}
  <button class="btn block">Lagre ferieplanen</button></form>`,()=>{
    $('#hlf').onsubmit=async e=>{e.preventDefault();const h={};HOL_K.forEach(([k])=>{const s=$('#hl_'+k);if(s&&s.value)h[k]=s.value});
      const ex=(x.ex||[]).filter(e=>!e.hol).concat(holEx(x,h));
      try{await saveItem(x.id,Object.assign({},x,{hol:h,ex,by:S.mid,at:Date.now()}));act(`oppdaterte ferieplanen til ${mname(x.who)}`);closeSheet();toast('Ferieplanen er lagret')}catch(er){toast('Ble ikke lagret. Prøv igjen.')}}})}

/* ---------- netter per år ---------- */
function nights(x,y){let a=0,b=0;for(let d=new Date(y,0,1);d.getFullYear()===y;d.setDate(d.getDate()+1)){if(homeAt(x,ymd(d))===x.a)a++;else b++}return {a,b}}

/* ---------- I dag ---------- */
function homesToday(k){const l=homesOn(k);if(!l.length)return '';
  l.forEach(({x})=>{if(!S.cmsgs[x.who]&&!(S.cmsgReq||{})[x.who]){(S.cmsgReq=S.cmsgReq||{})[x.who]=1;setTimeout(()=>loadCmsgs(x.who),0)}});
  const lm=l.map(({x})=>[x.who,latestCmsg(x.who)]).filter(a=>a[1]);
  return `<section class="sec"><div class="card" style="gap:8px">${l.map(({x})=>reqBox(x)).join('')}${lm.map(([w,c])=>`<button class="plain" data-goc="${w}" style="text-align:left">💬 <b>${esc(c.by_name)} om ${esc(mname(w))}:</b> ${esc(c.text.slice(0,90))}</button>`).join('')}${l.map(({x,h})=>{const n=esc(mname(x.who)),tom=addDays(k,1);
    if(h.swapToday)return `<div><b>🔁 ${n} flytter til ${esc(h.at)} i dag</b>${handTxt(x,h.at)?`<div class="small">${handTxt(x,h.at)}</div>`:''}${h.ex&&h.ex.why?`<div class="small muted">${esc(h.ex.why)}</div>`:''}${takeBox(x,k)}</div>`;
    if(h.next===tom){const to=homeAt(x,tom);return `<div><b>🎒 I morgen flytter ${n} til ${esc(to)}</b><div class="small">Pakk i kveld:</div>${takeBox(x,tom)}${handTxt(x,to)?`<div class="small muted">${handTxt(x,to)}</div>`:''}</div>`}
    return `<span>🏠 <b>${n}</b> er hos ${esc(h.at)}${h.ex&&h.ex.why?` (${esc(h.ex.why)})`:''} · bytter ${dayName(h.next)} ${parseYmd(h.next).getDate()}.</span>`}).join('')}</div></section>`}

/* ---------- oppsett: ordning, navn, henting og ta med ---------- */
function homesSheet(x,who){const mon=ymd(weekDays(0)[0]);
  const d0=x?Object.assign({},x):{a:'Mamma',b:'Pappa',start:mon,pat:HPATS[0][2],pk:'uke',who};
  if(!d0.pat){const len=d0.len||7;d0.pat='a'.repeat(len)+'b'.repeat(len);d0.pk=len===7?'uke':len===14?'2uker':'egen'}
  let pat=d0.pat,pk=d0.pk||(HPATS.find(p=>p[2]===pat)||['egen'])[0],start=d0.start;const H=d0.hand||{};
  const hand=(key,lab)=>{const h=H[key]||{};return `<div class="eyebrow" style="margin-top:6px">Når ${esc(lab)} henter</div><div class="grid2"><div class="field"><label for="hw${key}">Hvem henter</label><input class="input" id="hw${key}" maxlength="20" value="${esc(h.who||'')}" placeholder="F.eks. Pappa"></div>
    <div class="field"><label for="hp${key}">Hvor</label><select class="select" id="hp${key}">${['','Skolen','Barnehagen','SFO','Hjemme','Trening'].map(v=>`<option${v===(h.where||'')?' selected':''}>${v}</option>`).join('')}</select></div></div>
    <div class="field"><label for="ht${key}">Klokka</label><input class="input" type="time" id="ht${key}" value="${esc(h.time||'')}"></div>`};
  sheet(`<h2>${x?'Endre ordningen':'Sett opp to hjem'}</h2><form class="stack" id="hf">
  <div class="field"><label for="hw">Barn</label><select class="select" id="hw">${S.fam.members.map(m=>`<option value="${m.id}"${m.id===d0.who?' selected':''}>${esc(m.name)}</option>`).join('')}</select></div>
  <div class="grid2"><div class="field"><label for="ha">Hjem 1</label><input class="input" id="ha" maxlength="20" value="${esc(d0.a)}"></div><div class="field"><label for="hb">Hjem 2</label><input class="input" id="hb" maxlength="20" value="${esc(d0.b)}"></div></div>
  <div class="field"><label for="hpk">Ordning</label><select class="select" id="hpk">${HPATS.map(([k,t])=>`<option value="${k}"${k===pk?' selected':''}>${t}</option>`).join('')}</select></div>
  <div id="hgrid"></div>
  <div class="card" style="padding:10px 12px;gap:6px"><b class="small">Slik blir de neste fire ukene</b><div id="hprev"></div>
    <div class="row" style="gap:6px;flex-wrap:wrap"><button type="button" class="btn sm ghost" id="hsh">↔ Bytt om ukene</button><button type="button" class="btn sm ghost" id="hsw">Bytt hjem 1 og 2</button></div></div>
  <details class="help"><summary>Henting og «ta med» på byttedagen</summary><div class="stack" style="margin-top:8px">
  <div class="field"><label for="htk">Ta med (én ting per linje)</label><textarea class="input" id="htk" rows="5">${esc(takeList(d0).join('\n'))}</textarea></div>
  ${hand('a',d0.a)}${hand('b',d0.b)}</div></details>
  <button class="btn block">Lagre</button>${x?'<button type="button" class="btn line block" id="hdel">Slett to hjem for ${esc(mname(x.who))}</button>':''}</form>`,()=>{
    const cur=()=>({a:$('#ha').value.trim()||'Hjem 1',b:$('#hb').value.trim()||'Hjem 2',start,pat,ex:x?x.ex:[]});
    const prev=()=>{const c=cur(),k=ymd(new Date());$('#hprev').innerHTML=`<span class="hstrip" aria-hidden="true">${[...Array(28)].map((_,i)=>`<i class="${homeAt(c,addDays(k,i))===c.a?'a':'b'}"></i>`).join('')}</span>
      <span class="small"><i class="hkey a"></i> ${esc(c.a)} &nbsp; <i class="hkey b"></i> ${esc(c.b)} · i dag er ${esc(mname($('#hw').value))} hos <b>${esc(homeAt(c,k))}</b></span>`};
    const grid=()=>{if(pk!=='egen'){$('#hgrid').innerHTML='';return}const w=Math.max(1,Math.ceil(pat.length/7));
      $('#hgrid').innerHTML=`<p class="muted small" style="margin:0 0 6px">Trykk på dagene for å velge hvor barnet sover. Mørk = ${esc(cur().a)}, lys = ${esc(cur().b)}.</p>
      <div class="field"><label for="hwk">Antall uker før det gjentas</label><select class="select" id="hwk">${[1,2,3,4].map(n=>`<option${n===w?' selected':''}>${n}</option>`).join('')}</select></div>
      <div class="card" style="padding:10px"><div class="rrow head"><span class="rw"></span>${'MTOTFLS'.split('').map(c=>`<span>${c}</span>`).join('')}</div>${[...Array(w)].map((_,i)=>`<div class="rrow"><span class="rw">Uke ${i+1}</span>${[...Array(7)].map((_,d)=>{const j=i*7+d;return `<button type="button" class="rc ${pat[j]==='b'?'':'on'}" data-hd="${j}" aria-label="Uke ${i+1} ${DAYS[d]}"><span>${pat[j]==='b'?'2':'1'}</span></button>`}).join('')}</div>`).join('')}</div>`;
      $('#hwk').onchange=()=>{const n=+$('#hwk').value*7;pat=(pat+pat+pat+pat).slice(0,n).padEnd(n,'a');grid();prev()};
      document.querySelectorAll('[data-hd]').forEach(b=>b.onclick=()=>{const j=+b.dataset.hd;pat=pat.slice(0,j)+(pat[j]==='b'?'a':'b')+pat.slice(j+1);grid();prev()})};
    $('#hpk').onchange=()=>{pk=$('#hpk').value;const p=HPATS.find(q=>q[0]===pk);if(p[2])pat=p[2];else if(!pat)pat='aaaaaaabbbbbbb';if(!x||!x.pat)start=mon;grid();prev()};
    $('#hsh').onclick=()=>{start=addDays(start,7);prev();if(pk==='egen')grid()};
    $('#hsw').onclick=()=>{const a=$('#ha').value;$('#ha').value=$('#hb').value;$('#hb').value=a;prev();grid()};
    ['#ha','#hb','#hw'].forEach(s=>$(s).oninput=$(s).onchange=prev);grid();prev();
    $('#hf').onsubmit=async e=>{e.preventDefault();const hd=k=>({who:$('#hw'+k).value.trim(),where:$('#hp'+k).value,time:$('#ht'+k).value});
      const d=Object.assign({},x||{},{type:'note',kind:'homes',text:'To hjem',who:$('#hw').value,a:$('#ha').value.trim()||'Hjem 1',b:$('#hb').value.trim()||'Hjem 2',start,pat,pk,
        take:$('#htk').value.split('\n').map(s=>s.trim().slice(0,40)).filter(Boolean).slice(0,20),hand:{a:hd('a'),b:hd('b')},by:S.mid,at:Date.now()});delete d.len;
      try{await saveItem(x?x.id:'hjem-'+d.who,d);closeSheet()}catch(er){toast('Ble ikke lagret. Prøv igjen.')}};
    const dl=$('#hdel');if(dl)dl.onclick=()=>{safe(removeItem(x.id));closeSheet()}})}
function exSheet(x){const k=ymd(new Date());
  sheet(`<h2>Endre selv</h2><p class="muted small" style="margin:0 0 10px">Når dere allerede er enige og ikke trenger å spørre. Vil du spørre den andre forelderen først, bruk «Be om bytte».</p>${(()=>{const l=(x.ex||[]).map((e,i)=>({e,i})).filter(o=>!o.e.hol&&o.e.to>=k);return l.length?`<div class="lab"><span>Endringer som gjelder nå</span></div><div class="card" style="padding:4px 14px;margin-bottom:12px"><div class="list">${l.map(({e,i})=>`<div class="item"><div class="txt"><div class="main">${esc(e.why||'Bytte')}: hos ${esc(e.at==='b'?x.b:x.a)}</div><div class="meta">${rangeTxt(e.from,e.to)}</div></div><button class="btn sm ghost" data-exd="${i}">Slett</button></div>`).join('')}</div></div>`:''})()}<form class="stack" id="xf">
  <div class="field"><label for="xw">Hva gjelder det?</label><input class="input" id="xw" maxlength="30" placeholder="F.eks. Bytter helg" list="xwl"><datalist id="xwl"><option>Bytter helg</option><option>Julaften</option><option>Nyttår</option><option>Bursdag</option><option>Ferie</option></datalist></div>
  <div class="grid2"><div class="field"><label for="xa">Fra</label><input class="input" type="date" id="xa" value="${k}"></div><div class="field"><label for="xb">Til og med</label><input class="input" type="date" id="xb" value="${k}"></div></div>
  <div class="field"><label for="xt">Hvor er barnet da?</label><select class="select" id="xt"><option value="a">${esc(x.a)}</option><option value="b">${esc(x.b)}</option></select></div>
  <button class="btn block">Lagre</button></form>`,()=>{
  document.querySelectorAll('[data-exd]').forEach(b=>b.onclick=async()=>{const y=findItem(x.id)||x,ex=(y.ex||[]).slice();ex.splice(+b.dataset.exd,1);closeSheet();await safe(saveItem(y.id,Object.assign({},y,{ex,by:S.mid,at:Date.now()})));toast('Endringen er slettet')});
  $('#xf').onsubmit=e=>{e.preventDefault();const f=$('#xa').value,t=$('#xb').value;if(!f||!t||t<f){toast('Sjekk datoene.');return}
    const ex=(x.ex||[]).filter(e=>e.hol||e.to>=addDays(k,-60)).concat({from:f,to:t,at:$('#xt').value,why:$('#xw').value.trim()}).slice(-80);
    safe(saveItem(x.id,Object.assign({},x,{ex,by:S.mid,at:Date.now()})));act(`endret hvor ${mname(x.who)} er: ${$('#xw').value.trim()||'bytte'}`);closeSheet()}})}

/* ---------- siden To hjem: alt på ett sted ---------- */
function homesPage(el,back){const l=homesAll(),k=ymd(new Date());
  if(!l.length){el.innerHTML=back+`<div class="sechead"><div><div class="eyebrow">Barna</div><h2>To hjem</h2></div></div>
    <p class="muted" style="margin:-4px 0 12px">For barn som bor to steder. Dere ser hvor barnet er hver dag, kan be om bytte, dele utgifter og skrive sammen.</p>
    <button class="btn block" id="hadd">Sett opp for et barn</button>`;$('#hadd').onclick=()=>homesSheet(null,(kidsOf()[0]||S.fam.members[0]).id);return}
  if(!S.hchild||!l.some(x=>x.who===S.hchild))S.hchild=l[0].who;
  childPage(el,back,S.hchild)}
S.cmsgs=S.cmsgs||{};
async function loadCmsgs(mid){try{const r=await q(SB.from('child_msgs').select('id,by_name,by_user,by_link,text,at').eq('member_id',mid).order('at',{ascending:false}).limit(60));
  S.cmsgs[mid]=(r||[]).slice().reverse();S.cmsgsOk=true}catch(e){S.cmsgsOk=false;S.cmsgs[mid]=S.cmsgs[mid]||[]}if(S.tab==='hjem'||S.tab==='idag')paint()}
function pingNotify(b){try{fetch('/api/notify',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(b)}).catch(()=>{})}catch(e){}}
async function postCmsg(mid,text,quiet){const me=member(S.mid);
  try{const r=await q(SB.from('child_msgs').insert({family_id:S.fid,member_id:mid,by_name:(me&&me.name||'Meg').slice(0,40),by_user:USER.id,text:text.slice(0,500)}).select('id'));
    const id=r&&r[0]&&r[0].id;if(id)pingNotify({kind:'msg',id});await loadCmsgs(mid);return true}
  catch(e){if(!quiet)toast('Meldingen ble ikke sendt. Meldinger må kanskje slås på i lagringen først.');return false}}
const cwhen=s=>{const d=new Date(s),k=ymd(d),hm=pad(d.getHours())+':'+pad(d.getMinutes()),t=ymd(new Date());return k===t?'i dag '+hm:k===addDays(t,-1)?'i går '+hm:d.getDate()+'. '+MONTHS[d.getMonth()].slice(0,3)+' '+hm};
// Meldinger du har rapportert, er skjult for deg
const cHidden=()=>ls.get('sogni_cm_skjult',[]);
const cShown=mid=>(S.cmsgs[mid]||[]).filter(c=>!cHidden().includes(c.id));
function cmsgSheet(mid,id){const c=(S.cmsgs[mid]||[]).find(y=>y.id===id);if(!c)return;
  sheet(`<h2>Melding fra ${esc(c.by_name)}</h2><p class="muted small" style="overflow-wrap:anywhere">${esc(c.text)}</p><div class="stack" style="gap:8px"><button class="btn line block" id="cmr">Rapporter til SOGNI</button>
    ${c.by_link?`<button class="btn ghost block" id="cmb">Blokker ${esc(c.by_name)}</button><p class="muted small" style="margin:0">Da stopper delingen av planen. Lenken slutter å virke, så den andre forelderen ser ikke planen lenger og kan ikke skrive. Meldingene som er skrevet, blir liggende hos dere.</p>`:''}</div>`,()=>{
    $('#cmr').onclick=async()=>{try{await q(SB.rpc('child_report',{mid:c.id}))}catch(e){toast('Ble ikke sendt. Prøv igjen.');return}
      ls.set('sogni_cm_skjult',cHidden().concat(c.id).slice(-300));paint();
      sheet(`<h2>Takk, meldingen er rapportert</h2><p class="muted small">Den er skjult for deg, og SOGNI ser på den. Vil du fortelle mer eller få svar, kan du skrive til oss.</p><div class="stack" style="gap:8px"><a class="btn line block" href="${esc(reportMail(c))}">Skriv til post@sogni.no</a><button class="btn block" id="cmk">Ferdig</button></div>`,()=>{$('#cmk').onclick=closeSheet})};
    const b=$('#cmb');if(b)b.onclick=()=>sheet(`<h2>Blokkere ${esc(c.by_name)}?</h2><p class="muted small">Alle som bruker lenken til planen, mister tilgangen med en gang. Du kan lage en ny lenke senere.</p><div class="stack" style="gap:8px"><button class="btn block" id="cmy">Ja, blokker</button><button class="btn ghost block" id="cmn">Avbryt</button></div>`,()=>{$('#cmn').onclick=closeSheet;
      $('#cmy').onclick=async()=>{try{await q(SB.from('child_links').delete().eq('family_id',S.fid).eq('member_id',mid));closeSheet();toast(esc(c.by_name)+' er blokkert, og delingen er stoppet')}catch(e){toast('Ble ikke lagret. Prøv igjen.')}}})})}
function latestCmsg(mid){const l=cShown(mid),m=l[l.length-1];return m&&Date.now()-Date.parse(m.at)<2*864e5?m:null}
function childPage(el,back,mid){const x=homesAll().find(h=>h.who===mid),m=member(mid),k=ymd(new Date());if(!m||!x){S.hchild=null;homesPage(el,back);return}
  if(!S.cmsgs[mid]&&!S.cmsgLoading){S.cmsgLoading=1;loadCmsgs(mid).finally(()=>S.cmsgLoading=0)}
  const h=homeOf(x,k),nx=homeAt(x,h.next),msgs=cShown(mid),keep=$('#cmt')&&$('#cmt').value,all=S.cmsgAll;
  const shown=all?msgs:msgs.slice(-4),wait=reqsWaiting(x),ny=nights(x,new Date().getFullYear()),info=findItem('info-'+mid);
  const others=homesAll().filter(o=>o.who!==mid);
  el.innerHTML=back+`<div class="sechead"><div><div class="eyebrow">${esc(m.name)}</div><h2>To hjem</h2></div><button class="btn sm ghost" data-hm="${x.id}">Endre eller slett</button></div>
  ${others.length?`<div class="chips" style="margin-bottom:10px">${homesAll().map(o=>{const mm=member(o.who);return `<button class="fchip" data-hch="${o.who}" aria-pressed="${o.who===mid}"><span class="dot" style="background:${mm.color}"></span>${esc(mm.name)}${reqsToAnswer(o).length?' •':''}</button>`}).join('')}</div>`:''}
  ${reqBox(x)?`<div class="card hneed" style="gap:8px">${reqBox(x)}</div>`:''}
  <div class="card" style="gap:6px"><b style="color:var(--head)">🏠 ${esc(m.name)} er hos ${esc(h.at)} nå${h.ex&&h.ex.why?` <span class="muted small">(${esc(h.ex.why)})</span>`:''}</b>
    <span class="small">Flytter til ${esc(nx)} ${dayName(h.next)} ${parseYmd(h.next).getDate()}. ${MONTHS[parseYmd(h.next).getMonth()]}${handTxt(x,nx)?' · '+handTxt(x,nx):''}</span>
    <span class="hstrip" aria-hidden="true">${[...Array(28)].map((_,i)=>`<i class="${homeAt(x,addDays(k,i))===x.a?'a':'b'}"></i>`).join('')}</span><span class="small muted"><i class="hkey a"></i> ${esc(x.a)} &nbsp; <i class="hkey b"></i> ${esc(x.b)} · de neste fire ukene</span>
    <details><summary class="small"><b>Ta med neste bytte</b></summary>${takeBox(x,h.next)}</details>
    ${wait.map(r=>`<span class="small muted">⏳ Venter på svar: ${reqLine(x,r)}</span>`).join('')}
    <div class="hacts"><button class="btn sm" data-rqn="${x.id}">🔁 Be om bytte</button><button class="btn sm ghost" data-cxn="${x.id}">🧾 Ny utgift</button></div></div>
  <section class="sec"><div class="lab"><span>💬 Meldinger</span>${msgs.length>4?`<button class="lnk" id="call">${all?'Vis færre':'Vis alle ('+msgs.length+')'}</button>`:''}</div>
    ${S.cmsgsOk===false?`<p class="muted small">Meldinger er ikke slått på i lagringen ennå.</p>`:''}
    <div class="cmsgs">${shown.length?shown.map(c=>`<div class="cmsg ${c.by_user===(USER&&USER.id)?'me':''}"${c.by_user===(USER&&USER.id)?'':` data-cm="${c.id}" role="button" tabindex="0"`}><small>${esc(c.by_name)}${c.by_link?' (via lenken)':''} · ${cwhen(c.at)}</small>${esc(c.text).replace(/\n/g,'<br>')}</div>`).join(''):'<p class="muted small" style="margin:0">Ingen meldinger ennå. Skriv for eksempel «Husk gymtøy i morgen».</p>'}</div>
    <p class="muted small" style="margin:0 0 8px">Trykk på en melding for å rapportere eller blokkere. Når du skriver, godtar du <a href="/vilkar.html#chat" target="_blank" rel="noopener">reglene for chat</a>.</p>
    <div class="chips" style="margin-bottom:6px">${['Husk gymtøy 👟','Henter i dag ✔️','Blir litt sen ⏰','Takk! 🙏'].map(t=>`<button type="button" class="fchip" data-cq="${esc(t)}">${esc(t)}</button>`).join('')}</div>
    <form id="cmf" class="row" style="gap:8px;align-items:flex-end"><textarea class="input" id="cmt" rows="2" maxlength="500" placeholder="Skriv til den andre forelderen …" style="min-height:48px"></textarea><button class="btn">Send</button></form></section>
  <section class="sec">${expBox(x)}</section>
  <section class="sec"><div class="card" style="gap:4px"><b>🌙 Netter i ${new Date().getFullYear()}</b><span class="small">${esc(x.a)}: ${ny.a} · ${esc(x.b)}: ${ny.b}</span><span class="muted small">Regnet ut fra ordningen, ferieplanen og byttene.</span></div></section>
  <section class="sec"><div class="lab"><span>Innstillinger</span></div><div class="card" style="padding:4px 14px"><div class="list">
    <button class="item infor" data-hm="${x.id}"><div class="txt"><div class="main">Ordning, henting og ta med</div><div class="meta">${esc((HPATS.find(p=>p[0]===(x.pk||(x.pat?'egen':'uke')))||HPATS[0])[1])}</div></div><span class="go">›</span></button>
    <button class="item infor" data-hol="${x.id}"><div class="txt"><div class="main">Ferieplan</div><div class="meta">${Object.keys(x.hol||{}).length?Object.keys(x.hol).map(k=>HOL_K.find(h=>h[0]===k)[1].slice(3)).join(', '):'Jul, påske, vinter, høst og sommer'}</div></div><span class="go">›</span></button>
    <button class="item infor" data-hx="${x.id}"><div class="txt"><div class="main">Endre selv uten å spørre</div><div class="meta">${(x.ex||[]).filter(e=>!e.hol&&e.to>=k).length?(x.ex||[]).filter(e=>!e.hol&&e.to>=k).map(e=>esc(e.why||'Bytte')+' '+rangeShort(e.from,e.to)).join(', '):'Når dere allerede er enige'}</div></div><span class="go">›</span></button>
    <button class="item infor" data-hsh="${mid}"><div class="txt"><div class="main">🔗 Lenke til den andre forelderen</div><div class="meta">De ser ${esc(m.name)}s plan${info?', familiekortet':''}, meldinger og utgifter. Ingen app trengs.</div></div><span class="go">›</span></button>
  </div></div></section>
  <button class="btn ghost block" id="hadd" style="margin-top:12px">+ Sett opp for et annet barn</button>`;
  if(keep)$('#cmt').value=keep;
  el.querySelectorAll('[data-hch]').forEach(b=>b.onclick=()=>{S.hchild=b.dataset.hch;paint()});
  el.querySelectorAll('[data-hm]').forEach(b=>b.onclick=()=>homesSheet(findItem(b.dataset.hm)));
  el.querySelectorAll('[data-hx]').forEach(b=>b.onclick=()=>exSheet(findItem(b.dataset.hx)));
  el.querySelectorAll('[data-hol]').forEach(b=>b.onclick=()=>holSheet(findItem(b.dataset.hol)));
  el.querySelectorAll('[data-hsh]').forEach(b=>b.onclick=()=>shareChild(b.dataset.hsh));
  el.querySelectorAll('[data-rqn]').forEach(b=>b.onclick=()=>reqSheet(findItem(b.dataset.rqn)));
  el.querySelectorAll('[data-cxn]').forEach(b=>b.onclick=()=>expSheet(findItem(b.dataset.cxn)));
  el.querySelectorAll('[data-cxv]').forEach(b=>b.onclick=()=>expSheet(x,findItem(b.dataset.cxv)));
  el.querySelectorAll('[data-cxs]').forEach(b=>b.onclick=()=>settleExp(findItem(b.dataset.cxs)));
  el.querySelectorAll('[data-cq]').forEach(b=>b.onclick=()=>{$('#cmt').value=b.dataset.cq;$('#cmt').focus()});
  el.querySelectorAll('[data-cm]').forEach(b=>b.onclick=()=>cmsgSheet(mid,+b.dataset.cm));
  {const c=$('#call');if(c)c.onclick=()=>{S.cmsgAll=!S.cmsgAll;paint()}}
  $('#hadd').onclick=()=>homesSheet(null,(kidsOf().find(m=>!homesAll().some(h=>h.who===m.id))||S.fam.members[0]).id);
  $('#cmf').onsubmit=async e=>{e.preventDefault();const t=$('#cmt').value.trim();if(!t)return;const b=$('#cmf button');b.disabled=true;if(await postCmsg(mid,t))$('#cmt').value='';b.disabled=false};
  bindTake(el);bindReq(el)}
setInterval(()=>{if(S.tab==='hjem'&&S.hub==='tohjem'&&S.hchild&&document.visibilityState==='visible'&&!(document.activeElement&&document.activeElement.id==='cmt'))loadCmsgs(S.hchild)},30000);
/* ---------- del barnets plan med den andre forelderen (tabell child_links, side /barn.html) ---------- */
async function shareChild(mid){const m=member(mid);if(!m)return;let tok=null;
  try{const r=await q(SB.from('child_links').select('token').eq('member_id',mid));tok=r&&r[0]&&r[0].token}catch(e){toast('Deling må slås på i lagringen først.');return}
  const link=()=>location.origin+'/barn.html?t='+tok;
  sheet(`<h2>Del ${esc(m.name)}s plan</h2><p class="muted small" style="margin:0 0 12px">Den andre forelderen får en lenke som viser <b>bare</b> ${esc(m.name)}: avtaler, hvor ${esc(m.name)} bor, familiekortet (uten pass), meldinger, bytter og utgifter. Ingenting annet fra familien. De trenger ikke appen.</p>
    <div id="shb" class="stack"></div>`,()=>{const draw=()=>{$('#shb').innerHTML=tok?`<button class="btn block" id="shs">📨 Send lenken</button><button class="btn line block" id="shc">Kopier lenken</button><button class="btn ghost block" id="shx">Stopp deling</button><p class="muted small" style="margin:0">Stopper du delingen, virker ikke lenken lenger.</p>`
      :`<button class="btn block" id="shn">Lag lenke</button><p class="muted small" style="margin:0">Avtaler for hele familien («Alle») og private ting vises aldri.</p>`;
    const n=$('#shn');if(n)n.onclick=async()=>{const a=new Uint8Array(16);crypto.getRandomValues(a);const t=[...a].map(b=>b.toString(16).padStart(2,'0')).join('');
      try{await q(SB.from('child_links').insert({token:t,family_id:S.fid,member_id:mid}));tok=t;act(`delte planen til ${m.name} med en lenke`);draw()}catch(e){toast('Klarte ikke å lage lenken. Deling må kanskje slås på i lagringen først.')}};
    const s=$('#shs');if(s)s.onclick=async()=>{const txt=`Her er planen til ${m.name}: avtaler og hvor ${m.name} bor. `;try{if(navigator.share){await navigator.share({title:'Planen til '+m.name,text:txt,url:link()});return}}catch(e){if(e&&e.name==='AbortError')return}
      try{await navigator.clipboard.writeText(link());toast('Lenken er kopiert. Lim den inn i SMS eller Messenger.')}catch(e){toast(esc(link()))}};
    const c=$('#shc');if(c)c.onclick=async()=>{try{await navigator.clipboard.writeText(link());toast('Lenken er kopiert')}catch(e){toast(esc(link()))}};
    const x=$('#shx');if(x)x.onclick=async()=>{try{await q(SB.from('child_links').delete().eq('token',tok));tok=null;toast('Delingen er stoppet');draw()}catch(e){toast('Klarte ikke å stoppe delingen. Prøv igjen.')}}};draw()})}
