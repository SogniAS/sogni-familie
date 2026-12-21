/* SOGNI · Tilbud under Middag: ukens tilbud fra tilbudsavisene i butikkene familien handler i,
   og middagstips laget ut fra det som er på tilbud. Tilbudene kommer fra /api/tilbud (server/tilbud.mjs).
   Lastes etter app.js og bruker funksjonene derfra. */

const TB_KJEDER=[['KIWI','Kiwi'],['REMA_1000','Rema 1000'],['COOP_EXTRA','Extra'],['COOP_PRIX','Coop Prix'],['COOP_MEGA','Coop Mega'],['COOP_OBS','Obs'],['MENY','Meny'],['SPAR','Spar'],['JOKER','Joker'],['BUNNPRIS','Bunnpris']];

// Middagsvarer: k = nøkkel, l = navn, m = ord som betyr denne varen (i tilbudet og i oppskriften),
// x = ord i tilbudet som betyr at det er noe annet, v = hvor mye varen betyr for en middag (kjøtt og fisk teller mest).
const TB_VARER=[
  {k:'kjottdeig',l:'Kjøttdeig',m:['kjøttdeig','karbonadedeig'],x:['krydder','saus','mix'],v:3},
  {k:'kylling',l:'Kylling',m:['kylling'],x:['pålegg','skivet','krydder','buljong'],v:3},
  {k:'laks',l:'Laks',m:['laks'],x:['røkt','gravet','pålegg','kaviar'],v:3},
  {k:'torsk',l:'Torsk',m:['torsk',' sei ','seifilet','hvit fisk'],x:['lever','rogn'],v:3},
  {k:'fiskeboller',l:'Fiskeboller',m:['fiskeboller'],x:[],v:3},
  {k:'fiskekaker',l:'Fiskekaker',m:['fiskekake'],x:[],v:3},
  {k:'fiskepinner',l:'Fiskepinner',m:['fiskepinne'],x:[],v:3},
  {k:'polser',l:'Pølser',m:['pølse'],x:['brød','lompe','sennep'],v:3},
  {k:'bacon',l:'Bacon',m:['bacon'],x:['chips','krydder'],v:2},
  {k:'svin',l:'Svinekjøtt',m:['svinekjøtt','svinefilet','kotelett','svinenakke','ribbe'],x:[],v:3},
  {k:'storfe',l:'Storfekjøtt',m:['storfe','biff','entrecote','grytekjøtt','høyrygg'],x:['buljong','kraft','pålegg'],v:3},
  {k:'kjottboller',l:'Kjøttboller',m:['kjøttbolle','kjøttkake'],x:[],v:3},
  {k:'reker',l:'Reker',m:['reker','scampi'],x:['salat','chips'],v:3},
  {k:'pasta',l:'Pasta',m:[' pasta','spaghetti','spagetti','makaroni','penne','tagliatelle','lasagneplater'],x:['saus'],v:1},
  {k:'ris',l:'Ris',m:['jasminris','basmatiris','ris ','risotto'],x:['kake','krem','grøt','melk'],v:1},
  {k:'tortilla',l:'Tortilla',m:['tortilla','wraps','taco'],x:['chips'],v:1},
  {k:'poteter',l:'Poteter',m:['potet'],x:['chips','mos','gull','salat'],v:1},
  {k:'brokkoli',l:'Brokkoli',m:['brokkoli'],x:[],v:1},
  {k:'gulrot',l:'Gulrøtter',m:['gulrot','gulrøtter'],x:['juice','kake'],v:1},
  {k:'paprika',l:'Paprika',m:['paprika'],x:['krydder','chips','pulver'],v:1},
  {k:'tomater',l:'Tomater på boks',m:['hakkede tomater','knuste tomater','tomatsaus'],x:[],v:1},
  {k:'flote',l:'Fløte',m:['fløte'],x:['is','saus'],v:1},
  {k:'romme',l:'Rømme',m:['rømme'],x:['dressing','chips','dip'],v:1},
  {k:'ost',l:'Ost',m:['revet ost','norvegia','mozzarella','parmesan'],x:[],v:1},
  {k:'egg',l:'Egg',m:['egg'],x:['nudler','pasta','sjokolade','påske'],v:1},
  {k:'kokosmelk',l:'Kokosmelk',m:['kokosmelk'],x:[],v:1}
];

const tbLow=s=>' '+String(s||'').toLowerCase()+' ';
// Hvilken middagsvare er dette tilbudet? (null = ikke en middagsvare, f.eks. brus eller vaskemiddel)
function tbVare(navn){const s=tbLow(navn);return TB_VARER.find(v=>v.m.some(w=>s.includes(w))&&!v.x.some(w=>s.includes(w)))||null}
// Hvilke middagsvarer trengs i en oppskrift (navn, ingredienser og ev. kort tekst)?
function tbRecVarer(tekst){const s=tbLow(tekst);return TB_VARER.filter(v=>v.m.some(w=>s.includes(w))).map(v=>v.k)}

const tbKr=n=>(Math.round(n*100)/100).toFixed(2).replace('.',',').replace(',00',',-');
const tbButikker=()=>{const l=ls.get('sogni_butikker',null);return Array.isArray(l)&&l.length?l:TB_KJEDER.map(x=>x[0])};

let TB={t:0,data:null,err:'',loading:false};
async function tbLoad(force){
  if(window.SOGNI_TILBUD_DEMO){TB.data={ok:true,t:Date.now(),tilbud:window.SOGNI_TILBUD_DEMO};TB.err='';return}
  if(TB.loading||(!force&&TB.data&&Date.now()-TB.t<30*6e4))return;
  TB.loading=true;
  try{const r=await fetch('/api/tilbud');const d=await r.json().catch(()=>({}));
    if(d&&d.ok){TB.data=d;TB.err='';ls.set('sogni_tilbud',d)}else{TB.err=(d&&d.error)||'fetch';TB.data=null}}
  catch(e){const old=ls.get('sogni_tilbud',null);if(old&&old.ok&&Date.now()-old.t<7*864e5){TB.data=old;TB.err=''}else TB.err='offline'}
  TB.t=Date.now();TB.loading=false}

// Tilbudene i butikkene familien har valgt, med middagsvare koblet på.
function tbAktuelle(){const valgt=tbButikker(),idag=ymd(new Date());
  return ((TB.data&&TB.data.tilbud)||[]).filter(t=>valgt.includes(t.butikk)&&(!t.til||t.til>=idag)).map(t=>Object.assign({v:tbVare(t.navn)},t))}

// Middagstips: oppskrifter (SOGNI, familiens egne og hverdagsretter) som bruker flest varer på tilbud.
function tbTips(tilbud){
  const best={};tilbud.forEach(t=>{if(t.v&&(!best[t.v.k]||t.pris<best[t.v.k].pris))best[t.v.k]=t});
  const kandidater=[].concat(
    R.map((r,i)=>({key:i,n:r.n,txt:r.n+' '+(r.i||[]).join(' ')})),
    (S.fr||[]).map(r=>({key:'f:'+r.id,n:r.n,txt:r.n+' '+(r.i||[]).join(' ')})),
    QUICK.map(([n,h])=>({key:null,n,txt:n+' '+h})));
  const sett=new Set();
  return kandidater.map(c=>{const ks=[...new Set(tbRecVarer(c.txt))].filter(k=>best[k]);
      const vekt=ks.reduce((s,k)=>s+TB_VARER.find(v=>v.k===k).v,0);
      return Object.assign(c,{treff:ks.map(k=>best[k]).sort((a,b)=>b.v.v-a.v.v),vekt})})
    .filter(c=>c.vekt>=3&&!sett.has(c.n)&&sett.add(c.n))
    .sort((a,b)=>b.vekt-a.vekt||b.treff.length-a.treff.length).slice(0,8)}

function tbFirstEmpty(){const dn=items('dinner'),W=weekDays(S.week),d=W.find(x=>!dn.find(y=>y.date===ymd(x))&&ymd(x)>=ymd(new Date()));return ymd(d||W[0])}

async function paintTilbud(el){
  if(!el)return;
  if(!TB.data&&!TB.err)el.innerHTML='<p class="muted small" style="margin:12px 0">Henter ukens tilbud …</p>';
  await tbLoad();
  if(!TB.data){
    el.innerHTML=`<div class="box" style="margin-top:12px"><b>Ukens tilbud kommer snart</b><p class="muted small" style="margin:6px 0 0">${TB.err==='offline'?'Du er uten nett. Tilbudene vises når du er på nett igjen.':'Her kommer tilbudene fra tilbudsavisene til butikkene dere handler i, og middagstips laget ut fra det som er billig denne uka.'}</p></div>`;return}
  const valgt=tbButikker(),alle=tbAktuelle(),mat=alle.filter(t=>t.v),tips=tbTips(alle);
  const chips=TB_KJEDER.map(([k,n])=>`<button class="fchip" data-bt="${k}" aria-pressed="${valgt.includes(k)}">${esc(n)}</button>`).join('');
  const treffTxt=c=>c.treff.slice(0,3).map(t=>`${esc(t.v.l)} ${tbKr(t.pris)} på ${esc(t.kjede)}`).join(' · ');
  const perButikk={};mat.forEach(t=>{(perButikk[t.kjede]=perButikk[t.kjede]||[]).push(t)});
  el.innerHTML=`<p class="muted small" style="margin:12px 0 6px">Butikkene dere handler i</p>
    <div class="chips tbchips" style="margin-bottom:14px">${chips}</div>
    <h3 class="tbh">Middagstips fra tilbudene</h3>
    ${tips.length?`<div class="box" style="padding:0">${tips.map((c,i)=>`<div class="tiprow"><button class="t" data-tbr="${i}"><b>${esc(c.n)}</b><span class="muted small">${treffTxt(c)}</span></button><button class="btn sm ghost" data-tba="${i}">Legg til</button></div>`).join('')}</div>`
      :'<p class="empty" style="margin:0">Ingen middager passer med tilbudene i butikkene du har valgt. Prøv å velge flere butikker.</p>'}
    <h3 class="tbh">Ukens tilbud på middagsvarer</h3>
    ${Object.keys(perButikk).length?Object.entries(perButikk).map(([kj,l])=>`<div class="tbstore">${esc(kj)}</div><div class="box" style="padding:0">${l.sort((a,b)=>a.v.l.localeCompare(b.v.l,'no')).map(t=>{const i=mat.indexOf(t);return `<div class="tbrow"><div class="txt"><div class="main">${esc(t.navn)}</div><div class="meta">${t.for?`<s>${tbKr(t.for)}</s> · `:''}${t.til?'til '+dayName(t.til):''}</div></div><b class="tbp">${tbKr(t.pris)}</b><button class="x" data-tbs="${i}" aria-label="Legg ${esc(t.navn)} i handlelisten">+</button></div>`}).join('')}</div>`).join('')
      :'<p class="empty" style="margin:0">Ingen middagsvarer på tilbud i butikkene du har valgt akkurat nå.</p>'}
    <p class="muted small" style="margin:14px 0 0">Fra tilbudsavisene. Oppdateres av seg selv når nye aviser kommer ut. Sist hentet ${new Date(TB.data.t).toLocaleString('no-NO',{weekday:'long',hour:'2-digit',minute:'2-digit'})}.</p>`;
  el.querySelectorAll('[data-bt]').forEach(b=>b.onclick=()=>{let l=tbButikker().slice();const k=b.dataset.bt;l=l.includes(k)?l.filter(x=>x!==k):l.concat(k);if(!l.length)return toast('Velg minst én butikk');ls.set('sogni_butikker',l);paintTilbud(el)});
  el.querySelectorAll('[data-tbr]').forEach(b=>b.onclick=()=>{const c=tips[+b.dataset.tbr];if(c.key!=null)recipeSheet(c.key);else dinDaySheet(c.n,tbFirstEmpty(),k=>setDinner(k,{text:c.n}))});
  el.querySelectorAll('[data-tba]').forEach(b=>b.onclick=()=>{const c=tips[+b.dataset.tba];dinDaySheet(c.n,tbFirstEmpty(),k=>setDinner(k,c.key==null?{text:c.n}:typeof c.key==='number'?{recipe:c.key}:{fr:String(c.key).slice(2)}))});
  el.querySelectorAll('[data-tbs]').forEach(b=>b.onclick=()=>{const t=mat[+b.dataset.tbs],txt=`${t.v.l} (tilbud ${t.kjede})`;
    if(items('shop').some(x=>!x.done&&x.text===txt))return toast('Står allerede i handlelisten');
    safe(saveItem(uid(),{type:'shop',text:txt,done:false,by:S.mid,at:Date.now()}));act(`la til «${txt}» i handlelisten`);toast(`${esc(t.v.l)} er lagt i handlelisten`)});
}
