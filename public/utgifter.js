/* Utgifter på en tur: samme kode i appen (turer.js) og på vennens side (tur.html).
   Alle beløp er i øre. Personer: 'm:<medlem-id>' (familien) og 'g:<navn>' (venner via lenken).
   Utgift: {id, kind:'exp', payer, split:[personer], amt, text, at, img:bool, mine}. Oppgjør: {id, kind:'pay', payer, to, amt, at, mine}.
   Pengene går rett mellom vennene i Vipps, aldri via SOGNI. Vipps har ingen offisiell lenke for å fylle ut mottaker og beløp
   mellom privatpersoner, så vi kopierer nummeret og åpner appen. */
const UTG=(()=>{
const st={form:false,pay:null,open:0,img:'',draft:{},phone:false,skip:false};
const reset=()=>{st.form=false;st.pay=null;st.open=0;st.img='';st.draft={};st.phone=false;st.skip=false};
const parse=s=>{s=String(s||'').replace(/kr|\s|\u00a0/gi,'').replace(/,-$/,'');if(/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(s))s=s.replace(/\./g,'');s=s.replace(',','.');return /^\d{1,6}(\.\d{1,2})?$/.test(s)?Math.round(parseFloat(s)*100):0};
const kr=o=>{const a=Math.abs(o),h=Math.floor(a/100),r=a%100;return String(h).replace(/\B(?=(\d{3})+$)/g,'\u00a0')+(r?','+String(r).padStart(2,'0'):'')+' kr'};
// Hvor mye hver har til gode (+) eller skylder (-). Ører som ikke går opp, fordeles, så summen alltid er null.
function balance(ex){const b={};const add=(k,n)=>{b[k]=(b[k]||0)+n};
  ex.forEach(e=>{if(e.kind==='pay'){add(e.payer,e.amt);add(e.to,-e.amt);return}
    const s=[...new Set(e.split||[])].sort();if(!s.length)return;add(e.payer,e.amt);const q=Math.floor(e.amt/s.length),r=e.amt-q*s.length;s.forEach((k,i)=>add(k,-(q+(i<r?1:0))))});return b}
// Færrest mulig betalinger, i hele kroner. Under én krone regnes som skuls.
function transfers(ex){const l=Object.entries(balance(ex)).map(([k,n])=>({k,n})),out=[];
  const by=(a,b)=>b.n-a.n||a.k.localeCompare(b.k),plus=l.filter(x=>x.n>0).sort(by),minus=l.filter(x=>x.n<0).map(x=>({k:x.k,n:-x.n})).sort(by);
  let i=0,j=0;while(i<plus.length&&j<minus.length){const n=Math.min(plus[i].n,minus[j].n),r=Math.round(n/100)*100;if(r>=100)out.push({from:minus[j].k,to:plus[i].k,amt:r});plus[i].n-=n;minus[j].n-=n;if(!plus[i].n)i++;if(!minus[j].n)j++}return out}
const phoneOk=p=>{p=String(p||'').replace(/[\s-]/g,'').replace(/^(\+47|0047)/,'');return /^[49]\d{7}$/.test(p)?p:''};
const phoneTxt=p=>p.replace(/^(\d{3})(\d{2})(\d{3})$/,'$1 $2 $3');
const vippsUrl=()=>'vipps://';
const nm=(c,k)=>{const p=c.people.find(x=>x.k===k);return p?p.n:k.startsWith('g:')?k.slice(2):'Ukjent'};
function status(c){const t=transfers(c.exps),a=t.filter(x=>x.from===c.me),b=t.filter(x=>x.to===c.me);
  if(a.length)return `Du skylder ${kr(a.reduce((s,x)=>s+x.amt,0))}`;if(b.length)return `Du har ${kr(b.reduce((s,x)=>s+x.amt,0))} til gode`;return c.exps.some(e=>e.kind!=='pay')?'Dere er skuls':'Del utgiftene likt'}

function html(c){const e=c.esc,t=transfers(c.exps),ex=c.exps.slice().sort((a,b)=>b.id-a.id),sum=ex.filter(x=>x.kind!=='pay').reduce((s,x)=>s+x.amt,0),my=c.me&&c.phones[c.me];
  const card=x=>{const k=x.from+'|'+x.to,ph=c.phones[x.to],me=x.from===c.me,to=x.to===c.me;
    return `<div class="card" style="gap:8px;margin-bottom:8px"><span>${me?`Du skylder <b>${e(nm(c,x.to))}</b>`:to?`<b>${e(nm(c,x.from))}</b> skylder deg`:`<b>${e(nm(c,x.from))}</b> skylder <b>${e(nm(c,x.to))}</b>`}</span><span class="uamt">${kr(x.amt)}</span>
      ${me?st.pay===k?`<div class="stack small" style="gap:8px"><b>Slik gjør du det i Vipps</b>
          <span>Åpner ikke Vipps seg selv? Åpne appen som vanlig.<br>1. Trykk <b>Send</b> og ${ph?`lim inn nummeret <b>${e(phoneTxt(ph))}</b>`:`velg <b>${e(nm(c,x.to))}</b>. Nummeret er ikke lagt inn her ennå`}.<br>2. Skriv <b>${kr(x.amt)}</b>, og sjekk at navnet stemmer før du sender.<br>3. Kom tilbake hit og trykk «Jeg har betalt».</span>
          <div class="row" style="gap:8px;flex-wrap:wrap">${ph?`<button class="btn sm line" data-ucp="${e(ph)}">Kopier nummer</button>`:''}<button class="btn sm line" data-ucp="${x.amt/100}">Kopier beløp</button><button class="btn sm line" data-uvo="${e(k)}">Åpne Vipps</button></div>
          <button class="btn block" data-upd="${e(k)}|${x.amt}">✓ Jeg har betalt</button></div>`
        :`<button class="btn block" data-uvp="${e(k)}">Betal med Vipps</button><button class="lnk small" data-upd="${e(k)}|${x.amt}" style="align-self:flex-start">Jeg har allerede betalt</button>`
      :to?`<button class="btn sm line" data-upd="${e(k)}|${x.amt}" style="align-self:flex-start">✓ Jeg har fått pengene</button>`:''}</div>`};
  const d=st.draft,sel=d.split||c.people.filter(p=>(p.ja&&p.adult!==false)||p.k===c.me).map(p=>p.k);
  const form=()=>`<form id="uform" class="card stack" style="gap:10px;margin-bottom:10px"><b>Ny utgift</b>
    <div class="field"><label for="uw">Hva?</label><input class="input" id="uw" maxlength="60" required value="${e(d.text||'')}" placeholder="F.eks. Mat på Rema"></div>
    <div class="field"><label for="ua">Beløp (kr)</label><input class="input" id="ua" inputmode="decimal" maxlength="12" required value="${e(d.amt||'')}" placeholder="F.eks. 449,90"></div>
    ${c.guest?'':`<div class="field"><label for="up">Hvem betalte?</label><select class="select" id="up">${c.people.map(p=>`<option value="${e(p.k)}"${(d.payer||c.me)===p.k?' selected':''}>${e(p.n)}</option>`).join('')}</select></div>`}
    <div class="field"><span class="flabel">Del likt på</span><div class="stack" style="gap:8px;margin-top:6px">${c.people.map(p=>`<label class="row" style="gap:10px"><input type="checkbox" class="check" data-us="${e(p.k)}" ${sel.includes(p.k)?'checked':''}> ${e(p.n)}${p.k===c.me?' (deg)':''}</label>`).join('')}</div></div>
    ${st.img?`<img src="${st.img}" alt="Kvittering" style="max-width:120px;border-radius:10px">`:''}
    <label class="btn line block" style="text-align:center;cursor:pointer">📷 ${st.img?'Bytt bilde av kvitteringen':'Legg ved kvittering (valgfritt)'}<input type="file" accept="image/*" id="uf" style="position:absolute;opacity:0;width:1px;height:1px"></label>
    <button class="btn block">Legg til</button><button type="button" class="btn ghost block" id="uc">Avbryt</button></form>`;
  return `${st.form?form():`<button class="btn block" id="un" style="margin:4px 0 12px">+ Legg til utgift</button>`}
    ${t.length?t.slice().sort((a,b)=>(b.from===c.me||b.to===c.me)-(a.from===c.me||a.to===c.me)).map(card).join(''):ex.length?'<div class="card" style="margin-bottom:8px"><b>Dere er skuls 🎉</b></div>':'<p class="muted small">Legg inn det du har betalt for turen, så regner vi ut hvem som skylder hvem.</p>'}
    ${ex.length?`<div class="lab" style="margin-top:14px"><span>Lagt inn</span><span class="muted small">${kr(sum)} totalt</span></div><div class="card" style="padding:4px 14px"><div class="list">${ex.map(x=>`<button type="button" class="item infor" data-uo="${x.id}"><div class="txt"><div class="main">${x.kind==='pay'?`✓ ${e(nm(c,x.payer))} betalte ${e(nm(c,x.to))}`:(x.img?'📎 ':'')+e(x.text)}</div>${x.kind==='pay'?'':`<div class="meta">${e(nm(c,x.payer))} betalte · delt på ${x.split.length}</div>`}</div><b>${kr(x.amt)}</b></button>${st.open===x.id?`<div class="small stack" style="gap:8px;padding:8px 0 12px">${x.kind==='pay'?'':`<span>Delt på ${x.split.map(k=>e(nm(c,k))).join(', ')}</span>`}<div id="uimg"></div>${!c.guest||x.mine?`<button class="lnk small" data-ux="${x.id}" style="align-self:flex-start">Slett</button>`:''}</div>`:''}`).join('')}</div></div>`:''}
    ${c.me?`<div class="card" style="gap:8px;margin-top:14px">${my&&!st.phone?`<div class="row between"><span class="small">Ditt Vipps-nummer: <b>${e(phoneTxt(my))}</b></span><button class="lnk small" id="upe">Endre</button></div>`:`<form id="upf" class="stack" style="gap:8px"><label for="uph" class="small"><b>Ditt Vipps-nummer (valgfritt)</b><br><span class="muted">Så kan de andre betale deg. Alle som har lenken til turen, ser nummeret.</span></label><div class="addrow"><input class="input" id="uph" inputmode="tel" maxlength="16" value="${e(d.phone!=null?d.phone:my||'')}" placeholder="8 siffer"><button class="btn">Lagre</button></div>${my?'<button type="button" class="lnk small" id="upx" style="align-self:flex-start">Fjern nummeret mitt</button>':''}</form>`}</div>`:''}
    ${c.guest?'':Object.keys(c.phones).filter(k=>k.startsWith('g:')).map(k=>`<div class="row between small" style="margin-top:8px"><span>${e(k.slice(2))}: ${e(phoneTxt(c.phones[k]))}</span><button class="lnk small" data-upr="${e(k)}">Fjern nummeret</button></div>`).join('')}
    <p class="muted small" style="margin:12px 0 0">Pengene går rett mellom dere i Vipps. SOGNI ser ikke om betalingen er sendt, så trykk selv når du har betalt.</p>`}

const shrink=f=>new Promise((ok,no)=>{const im=new Image(),u=URL.createObjectURL(f);im.onload=()=>{let w=1000,q=.6,d;do{const s=Math.min(1,w/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(im.width*s));c.height=Math.max(1,Math.round(im.height*s));const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(im,0,0,c.width,c.height);d=c.toDataURL('image/jpeg',q);w*=.8}while(d.length>290000&&w>200);URL.revokeObjectURL(u);ok(d)};im.onerror=no;im.src=u});
const copy=async s=>{try{await navigator.clipboard.writeText(s);return true}catch(e){return false}};
// Ta vare på det som er skrevet når siden tegnes på nytt
function keep(root){if(!root)return;if(st.skip){st.skip=false;return}const q=s=>root.querySelector(s);if(q('#uform')){st.draft.text=q('#uw').value;st.draft.amt=q('#ua').value;if(q('#up'))st.draft.payer=q('#up').value;st.draft.split=[...root.querySelectorAll('[data-us]')].filter(x=>x.checked).map(x=>x.dataset.us)}if(q('#uph'))st.draft.phone=q('#uph').value}
function bind(root,c){const q=s=>root.querySelector(s),all=(s,f)=>root.querySelectorAll(s).forEach(f),re=()=>{keep(root);c.redraw()};let busy=false;
  const run=async(f,msg)=>{if(busy)return false;busy=true;try{await f();if(msg)c.toast(msg);return true}catch(e){c.toast(/taken/.test(e&&e.message||'')?'Nummeret for dette navnet er lagt inn fra en annen telefon.':/full|too_many/.test(e&&e.message||'')?'Det er lagt inn for mange utgifter.':'Ble ikke lagret. Prøv igjen.');return false}finally{busy=false}};
  const openV=k=>{const ph=c.phones[k.split('|')[1]],go=()=>{location.href=vippsUrl()};if(ph)copy(ph).then(ok=>{c.toast(ok?'Nummeret er kopiert. Lim det inn i Vipps.':'Nummeret er '+phoneTxt(ph));setTimeout(go,900)});else go()};
  if(q('#un'))q('#un').onclick=()=>{if(!c.need())return;st.form=true;c.redraw()};
  if(q('#uc'))q('#uc').onclick=()=>{st.skip=true;st.form=false;st.img='';st.draft={};c.redraw()};
  if(q('#uf'))q('#uf').onchange=async()=>{const f=q('#uf').files[0];if(!f)return;try{const d=await shrink(f);st.img=d;re()}catch(e){c.toast('Bildet kunne ikke åpnes.')}};
  if(q('#uform'))q('#uform').onsubmit=async ev=>{ev.preventDefault();keep(root);const d=st.draft,amt=parse(d.amt),text=(d.text||'').trim();if(!text)return;if(!amt){c.toast('Sjekk beløpet, for eksempel 449,90.');return}if(!d.split.length){c.toast('Velg hvem utgiften skal deles på.');return}
    if(await run(()=>c.api.add({kind:'exp',payer:c.guest?c.me:d.payer||c.me,split:d.split,amt,text:text.slice(0,60),img:st.img||null}),'Utgiften er lagt inn')){st.skip=true;st.form=false;st.img='';st.draft={};c.reload()}};
  all('[data-uvp]',b=>b.onclick=()=>{keep(root);st.pay=b.dataset.uvp;c.redraw();openV(st.pay)});
  all('[data-uvo]',b=>b.onclick=()=>openV(b.dataset.uvo));
  all('[data-ucp]',b=>b.onclick=async()=>c.toast(await copy(b.dataset.ucp.replace('.',','))?'Kopiert':b.dataset.ucp));
  all('[data-upd]',b=>b.onclick=async()=>{const [from,to,a]=b.dataset.upd.split('|');if(await run(()=>c.api.add({kind:'pay',payer:from,to,amt:+a,split:[],text:'',img:null}),'Notert som betalt')){st.pay=null;c.reload()}});
  all('[data-uo]',b=>b.onclick=()=>{keep(root);st.open=st.open===+b.dataset.uo?0:+b.dataset.uo;c.redraw()});
  all('[data-ux]',b=>b.onclick=async()=>{if(await run(()=>c.api.del(+b.dataset.ux),'Slettet')){st.open=0;c.reload()}});
  const o=c.exps.find(x=>x.id===st.open);if(o&&o.img&&q('#uimg'))c.api.img(o.id).then(d=>{const x=q('#uimg');if(x&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(d||''))x.innerHTML=`<img src="${d}" alt="Kvittering" style="max-width:100%;border-radius:10px">`}).catch(()=>{});
  if(q('#upe'))q('#upe').onclick=()=>{st.phone=true;c.redraw()};
  if(q('#upx'))q('#upx').onclick=async()=>{if(await run(()=>c.api.phone(''),'Nummeret er fjernet')){st.skip=true;st.phone=false;delete st.draft.phone;c.reload()}};
  all('[data-upr]',b=>b.onclick=async()=>{if(await run(()=>c.api.phone('',b.dataset.upr),'Nummeret er fjernet'))c.reload()});
  if(q('#upf'))q('#upf').onsubmit=async ev=>{ev.preventDefault();const p=phoneOk(q('#uph').value);if(!p){c.toast('Skriv et norsk mobilnummer med 8 siffer.');return}if(await run(()=>c.api.phone(p),'Nummeret er lagret')){st.skip=true;st.phone=false;delete st.draft.phone;c.reload()}}}
return {st,reset,parse,kr,balance,transfers,phoneOk,vippsUrl,status,html,bind,keep}})();
if(typeof module!=='undefined')module.exports=UTG;
