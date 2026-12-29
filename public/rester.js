/* SOGNI · Bruk opp restene.
   Finner ut hva som blir til overs av varer som selges i faste pakninger (crème fraîche, rømme, brokkoli …),
   lager ukens sju tips slik at rettene deler på pakkene, og foreslår middager som bruker opp resten av det
   familien har planlagt eller skrevet på handlelisten. Lastes etter app.js og bruker funksjonene derfra. */

// p = vanlig pakning i enheten u, d = mengde når oppskriften ikke sier noe, min = mindre rest enn dette teller ikke,
// g = gram per enhet for varer som ikke måles i gram, o = åpnet eller ferskvare det er verdt å tipse om når bare navnet står på listen
const RV=[
  {k:'cf',l:'Crème fraîche',re:/cr[eèé]me? ?fra[iî]che/,p:3,u:'dl',pk:'beger',d:1,min:.75,g:100,o:1},
  {k:'romme',l:'Rømme',re:/rømme(?!grøt|dressing)/,p:3,u:'dl',pk:'beger',d:1,min:.75,g:100,o:1},
  {k:'flote',l:'Matfløte',re:/fløte(?!ost|gratin|saus|is)/,p:3,u:'dl',pk:'kartong',d:1,min:.75,g:100,o:1},
  {k:'kokos',l:'Kokosmelk',re:/kokosmelk/,p:4,u:'dl',pk:'boks',d:4,min:1,g:100,o:1},
  {k:'yoghurt',l:'Yoghurt naturell',re:/yoghurt/,p:5,u:'dl',pk:'beger',d:1,min:1.5,g:100,o:1},
  {k:'spinat',l:'Spinat',re:/spinat/,p:200,u:'g',pk:'pose',d:50,min:60,o:1},
  {k:'feta',l:'Fetaost',re:/feta(?!-?dressing)/,p:200,u:'g',pk:'pakke',d:100,min:60,o:1},
  {k:'ost',l:'Revet ost',re:/revet (ost|hvitost|mozzarella)/,p:300,u:'g',pk:'pose',d:100,min:90,dl:40},
  {k:'skinke',l:'Kokt skinke',re:/(^|[^a-zæøå])(kokt )?skinke(?!stek|kjøtt)/,p:200,u:'g',pk:'pakke',d:100,min:60,o:1},
  {k:'sopp',l:'Sjampinjong',re:/sjampinjong|(^| )sopp/,p:250,u:'g',pk:'beger',d:125,min:75,o:1},
  {k:'pesto',l:'Pesto',re:/pesto/,p:1,u:'stk',pk:'glass',d:.5,min:.3,g:190,dl:1/1.9,o:1},
  {k:'mais',l:'Mais',re:/(^|[^a-zæøå])mais(?![a-zæøå])/,p:1,u:'stk',pk:'boks',d:.5,min:.3,g:340,dl:.5,o:1},
  {k:'tortilla',l:'Tortillalefser',re:/tortilla|tacolefse/,x:/chips/,p:8,u:'stk',pk:'pakke',d:8,min:3},
  {k:'agurk',l:'Agurk',re:/(^|[^a-zæøå])agurk/,p:1,u:'stk',d:.5,min:.3,g:350},
  {k:'brokkoli',l:'Brokkoli',re:/brokkoli/,p:1,u:'stk',d:.5,min:.3,g:350,o:1},
  {k:'purre',l:'Purre',re:/purre/,p:1,u:'stk',d:.5,min:.3,g:250,o:1},
  {k:'kalrot',l:'Kålrot',re:/kålrot/,p:1,u:'stk',d:.5,min:.3,g:900},
  {k:'selleri',l:'Sellerirot',re:/sellerirot/,p:1,u:'stk',d:.25,min:.2,g:700}
];
const rvOf=k=>RV.find(v=>v.k===k);
const RBR={'½':.5,'¼':.25,'¾':.75,'⅓':1/3,'⅔':2/3};
const RTALL=/^(?:ca\.? *)?(\d+(?:[.,]\d+)?)?(?: ?(\d)\/(\d)| ?([½¼¾⅓⅔]))?(?: ?[-–] ?\d+(?:[.,]\d+)?)? *(kg|gram|g|dl|ml|l|ss|ts|stk|pk|pakker?|pose|poser|boks|bokser|beger|begre|kartong|glass|cm)?(?![a-zæøå])\.? */;
// «1 ½ dl crème fraîche» → {n:1.5,u:'dl',navn:'crème fraîche'}; n er null når det ikke står noen mengde
function restMengde(s){s=String(s||'').trim();const m=s.toLowerCase().match(RTALL);
  if(!m||(!m[1]&&!m[2]&&!m[4]))return {n:null,u:'',navn:s};
  let n=0,har=m[1]!=null;if(har)n=parseFloat(m[1].replace(',','.'));
  if(m[2]&&+m[3]){n+=+m[2]/+m[3]}else if(m[4])n+=RBR[m[4]];
  return {n,u:m[5]||'',navn:s.slice(m[0].length).trim()}}
// Del «1 løk, 2 gulrøtter» i to, men la «2 ss dill, hakket» være én vare.
const restDeler=linje=>String(linje||'').split(/(?:, | \+ | og )(?=(?:ca\.? *)?[\d½¼¾⅓⅔])/).map(s=>s.trim()).filter(Boolean);
function restTilEnhet(v,q){if(q.n==null)return null;const n=q.n,u=q.u;
  if(/^(pk|pakke|pose|boks|beger|begre|kartong|glass)/.test(u))return n*v.p;
  const dl={dl:1,l:10,ml:.01,ss:.15,ts:.05}[u],g={g:1,gram:1,kg:1000}[u];
  if(dl!=null){const x=n*dl;return v.u==='dl'?x:v.dl?x*v.dl:x*50/(v.g||50)*(v.u==='g'?(v.g||50):1)}
  if(g!=null){const x=n*g;return v.u==='g'?x:x/(v.g||100)}
  return u!=='cm'&&v.u==='stk'?n:v.d}
// Hva en oppskrift trenger av disse varene: {cf:1, brokkoli:.5}
function restBehov(linjer){const ut={};(linjer||[]).forEach(l=>restDeler(l).forEach(del=>{const q=restMengde(del);
    // «rømme, salsa og guacamole» har flere varer, «rømme eller matfløte» betyr bare den første
    const biter=q.n==null?q.navn.split(/, | og |: /):[q.navn];
    biter.forEach(b=>{const s=b.toLowerCase().split(' eller ')[0];const v=RV.find(x=>x.re.test(s)&&!(x.x&&x.x.test(s)));if(!v)return;
      const n=restTilEnhet(v,q.n==null?restMengde(b):q);ut[v.k]=(ut[v.k]||0)+(n==null?v.d:n)})}));
  return ut}
const _rb=new Map();
const behovAv=r=>{let b=_rb.get(r);if(!b){b=restBehov(r.i);_rb.set(r,b)}return b};
const restSum=liste=>{const s={};liste.forEach(b=>{for(const k in b)s[k]=(s[k]||0)+b[k]});return s};
const restPakker=(v,n)=>Math.max(1,Math.ceil(n/v.p-.08));
const restAv=(v,n)=>{const r=restPakker(v,n)*v.p-n;return r>=v.min?r:0};
// Hvor mye som går til spille, målt i hele pakninger
const restSvinn=sum=>{let t=0;for(const k in sum){const v=rvOf(k);t+=restAv(v,sum[k])/v.p}return t};
const BROK=n=>{const h=Math.floor(n+.04),d=n-h,b=d<.12?'':d<.29?'¼':d<.42?'⅓':d<.6?'½':d<.71?'⅔':d<.9?'¾':null;return b===null?String(h+1):(h||!b?String(h):'')+(b&&h?' ':'')+b};
const restTxt=(v,n)=>v.u==='g'?`${Math.round(n/10)*10} g`:v.u==='dl'?`${BROK(n)} dl`:v.pk&&v.p===1?`${BROK(n)} ${v.pk}`:BROK(n);
const restNavn=v=>v.l.charAt(0).toLowerCase()+v.l.slice(1);

/* ---------- hovedråvare, så uka blir variert ---------- */
function restType(r){const s=(r.n+' '+r.i.join(' ')).toLowerCase();
  return /laks|torsk|fisk|reke|makrell|ørret|\bsei\b/.test(s.replace(/fiskesaus|fiskekraft/g,''))?'fisk':/kylling(?!kraft)/.test(s)?'kylling':/kjøttdeig|karbonadedeig|kjøttkaker/.test(s)?'deig':/pølse/.test(s)?'pølse':/storfekjøtt|svine|medister/.test(s)?'kjøtt':'annet'}
const restBase=r=>{const s=(r.n+' '+r.i.join(' ')).toLowerCase();return /pasta|spaghetti|makaroni|tagliatelle|lasagne|nudler/.test(s.replace(/karripasta|misopasta/g,''))?'pasta':/pizza/.test(s)?'pizza':/tortilla/.test(s)?'lefse':/suppe/.test(s)?'suppe':/(^| )(jasmin)?ris( |$|,)/.test(s)?'ris':/potet/.test(s)?'potet':'annet'};

/* ---------- ukens sju tips: tilfeldige, men like for alle i samme uke, og valgt så pakkene går opp ---------- */
const restRnd=a=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const _uke={};
function restUkeNr(d){return Math.round(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/864e5/7)}
function velgUke(nr,mnd,brukt){const rnd=restRnd(nr*7919+13);
  const naer=r=>r.m===0||[0,1,11].includes((r.m-mnd+12)%12);
  const alle=R.map((r,i)=>({r,i,b:behovAv(r),ty:restType(r),ba:restBase(r)})).filter(x=>naer(x.r)&&!brukt.has(x.i));
  const fre=alle.filter(x=>x.r.f||/pizza|burger|fajitas|taco/i.test(x.r.n)),son=alle.filter(x=>x.r.t>=45),
    hver=alle.filter(x=>x.r.t<=40&&!fre.includes(x)),mine=hver.filter(x=>x.r.m===mnd);
  const pick=l=>l[Math.floor(rnd()*l.length)];
  const poeng=D=>{if(new Set(D).size<7)return 1e9;const t={},b={},sum={},ant={};
    D.forEach(x=>{t[x.ty]=(t[x.ty]||0)+1;b[x.ba]=(b[x.ba]||0)+1;for(const k in x.b){sum[k]=(sum[k]||0)+x.b[k];ant[k]=(ant[k]||0)+1}});
    let p=0,del=0;for(const k in sum){const v=rvOf(k),r=restAv(v,sum[k]);p+=r/v.p*3;if(ant[k]>1&&!r)del++}
    p+=Math.abs((t.fisk||0)-2)*1.5;for(const k in t)if(k!=='fisk'&&t[k]>2)p+=(t[k]-2)*2;for(const k in b)if(k!=='annet'&&b[k]>2)p+=(b[k]-2)*1.2;
    for(let i=1;i<7;i++){if(D[i].ty===D[i-1].ty&&D[i].ty!=='annet')p+=.8;if(D[i].ba===D[i-1].ba&&D[i].ba!=='annet')p+=.4}
    return p+Math.max(0,3-del)*1.2};  // helst tre varer som deles mellom to retter
  // én dag er alltid en av månedens SOGNI-retter
  const valg=[hver,hver,hver,hver,fre.length?fre:hver,hver,son.length?son:hver];if(mine.length)valg[Math.floor(rnd()*4)]=mine;
  let best=null,bs=1e9;if(valg.some(l=>!l.length))return [];
  for(let n=0;n<6;n++){let D=valg.map(pick),p=poeng(D);
    for(let j=0;j<130;j++){const d=Math.floor(rnd()*7),N=D.slice();N[d]=pick(valg[d]);const q=poeng(N);if(q<=p){D=N;p=q}}
    if(p<bs){bs=p;best=D}}
  return (best||[]).map(x=>x.i)}
// Regner fra starten av en bolk på tolv uker, så samme rett ikke kommer to uker på rad innenfor bolken.
function ukensRetter(W){const nr=restUkeNr(W[0]);if(_uke[nr])return _uke[nr];const s=nr-nr%12,to=[];
  for(let n=s;n<=nr;n++){if(!_uke[n]){const t=new Date(W[3]);t.setDate(t.getDate()-(nr-n)*7);_uke[n]=velgUke(n,t.getMonth()+1,new Set(to.slice(-2).flat()))}to.push(_uke[n])}
  return _uke[nr]}
// Hvilke dager som deler på hva: [{v,dager:[0,3],n,rest}]
function ukensDeling(retter){return RV.map(v=>{const dager=retter.map((i,d)=>R[i]&&behovAv(R[i])[v.k]?d:-1).filter(d=>d>=0),n=dager.reduce((s,d)=>s+behovAv(R[retter[d]])[v.k],0);return {v,dager,n,rest:n?restAv(v,n):0}}).filter(x=>x.dager.length)}

/* ---------- det familien selv har planlagt ---------- */
const dinRec=d=>{const k=keyOf(d);if(k!=null)return rec(k)||null;const t=String(d.text||'').trim().toLowerCase();return R.find(r=>r.n.toLowerCase()===t)||null};
function restPlan(off){const W=weekDays(off).map(ymd),l=items('dinner').filter(d=>W.includes(d.date)).map(d=>({d,r:dinRec(d)})).filter(x=>x.r).sort((a,b)=>a.d.date.localeCompare(b.d.date));
  const sum=restSum(l.map(x=>behovAv(x.r))),rester=[];
  for(const k in sum){const v=rvOf(k),n=restAv(v,sum[k]);if(n)rester.push({v,n,fra:l.filter(x=>behovAv(x.r)[k])})}
  return {W,l,sum,rester}}
// Rett fra handlelisten: varer som ikke hører til en planlagt middag
function restListe(sum){const s={};items('shop').forEach(x=>{const t=String(x.text||'');restDeler(t).forEach(del=>{const b=restBehov([del]),q=restMengde(del);
    for(const k in b){if(sum[k])continue;const v=rvOf(k);if(q.n==null||/^(pk|pakke|pose|boks|beger|begre|kartong|glass)/.test(q.u)||(v.u==='stk'&&v.p===1&&q.n>=1)){if(v.o)(s[k]=s[k]||{n:0,hel:1}).hel=1}else{s[k]=s[k]||{n:0};s[k].n+=b[k]}}})});
  return Object.keys(s).map(k=>{const v=rvOf(k),x=s[k];return x.hel?{v,n:v.p,liste:1,hel:1,fra:[]}:{v,n:restAv(v,x.n),liste:1,fra:[]}}).filter(x=>x.n)}
// Middager som bruker opp mest mulig av restene uten å lage nye
function restForslag(rester,ctx){if(!rester.length)return [];const har={};rester.forEach(x=>har[x.v.k]=x.n);const navn=new Set(ctx.l.map(x=>x.r.n));const typ={};ctx.l.forEach(x=>{const t=restType(x.r);typ[t]=(typ[t]||0)+1});
  const mnd=new Date().getMonth()+1;
  return R.map((r,i)=>({r,key:i})).concat(S.fr.map(r=>({r,key:'f:'+r.id}))).filter(c=>c.r.i&&c.r.i.length&&!navn.has(c.r.n)).map(c=>{const b=behovAv(c.r);let p=0;c.bruker=[];
      for(const k in b){const v=rvOf(k);if(har[k]){const br=Math.min(b[k],har[k]);if(b[k]>har[k]*1.35)p-=restAv(v,b[k]-har[k])/v.p;c.bruker.push({v,n:br,rest:Math.max(0,har[k]-b[k])>=v.min});p+=br/v.p}
        else p-=restAv(v,b[k])/v.p*.35}
      const m=c.r.m;p-=Math.max(0,(typ[restType(c.r)]||0)-1)*.12;if(m&&![0,1,11].includes((m-mnd+12)%12))p-=.08;if(c.r.t>45)p-=.08;if(typeof c.key!=='number')p+=.08;c.p=p;return c})
    .filter(c=>c.bruker.length&&c.p>=.15).sort((a,b)=>b.p-a.p||a.r.t-b.r.t)}
// Tre tips, og helst ett for hver vare før vi tar to for samme
function restTre(alle){const ut=[],sett=new Set();alle.forEach(c=>{if(ut.length<3&&c.bruker.some(x=>!sett.has(x.v.k))){ut.push(c);c.bruker.forEach(x=>sett.add(x.v.k))}});alle.forEach(c=>{if(ut.length<3&&!ut.includes(c))ut.push(c)});return ut}

const restSkjult=k=>(ls.get('sogni_rest_skjul',[])||[]).includes(k);
function restKort(el,mode){if(!el)return;const idag=ymd(new Date()),offs=mode==='liste'?[0,1]:[S.week];let P=null,rester=[],off=0;
  for(const o of offs){const p=restPlan(o);if(p.W[6]<idag)continue;let r=p.rester;if(mode==='liste'&&o===0){P=P||p;off=0}if(r.length){P=p;rester=r;off=o;break}}
  if(!P)P=restPlan(offs[0]);
  if(mode==='liste'){const alt=restSum([0,1].map(o=>restPlan(o).sum));rester=rester.concat(restListe(alt))}
  const nokkel=P.W[0]+':'+rester.map(x=>x.v.k).sort().join();
  const tips=P.W[6]<idag||restSkjult(nokkel)?[]:restTre(restForslag(rester,P));
  if(!tips.length){el.innerHTML='';return}
  const brukes=new Set(tips.flatMap(c=>c.bruker.map(b=>b.v.k)));
  el.innerHTML=`<div class="box restbox"><div class="row" style="justify-content:space-between;align-items:flex-start;gap:8px"><div><div class="eyebrow">Bruk opp restene</div><b class="resth">${rester.some(x=>!x.hel&&brukes.has(x.v.k))?'Dette får dere igjen':'Bruk hele pakken'}</b></div><button class="x" data-rskjul aria-label="Skjul tipsene">×</button></div>
    <ul class="restl">${rester.filter(x=>brukes.has(x.v.k)).map(x=>`<li><b>${x.hel?esc(x.v.l):`${restTxt(x.v,x.n)} ${esc(restNavn(x.v))}`}</b> <span class="muted small">${x.fra.length?'etter '+x.fra.map(f=>esc(f.r.n)).join(' og '):'står på handlelisten'}</span></li>`).join('')}</ul>
    <div class="small" style="font-weight:700;margin:10px 0 2px">Lag dette samme uke, så blir det brukt opp</div>
    ${tips.map((c,i)=>`<div class="tiprow"><button class="t" data-rvis="${i}"><b>${esc(c.r.n)}</b><span class="muted small">${c.r.t?c.r.t+' min · ':''}bruker ${c.bruker.map(b=>`${restTxt(b.v,b.n)} ${esc(restNavn(b.v))}`).join(' og ')}</span></button><button class="btn sm ghost" data-rvis="${i}" aria-label="Velg ${esc(c.r.n)}">Velg</button></div>`).join('')}
    <p class="muted small" style="margin:8px 0 0">Regnet ut fra vanlige pakninger, for eksempel 3 dl i et beger.</p></div>`;
  el.querySelectorAll('[data-rvis]').forEach(b=>b.onclick=()=>restSheet(tips[+b.dataset.rvis],off));
  el.querySelector('[data-rskjul]').onclick=()=>{ls.set('sogni_rest_skjul',(ls.get('sogni_rest_skjul',[])||[]).slice(-20).concat(nokkel));el.innerHTML='';toast('Tipsene er skjult til planen endrer seg')}}

/* ---------- handleliste ---------- */
const restTall=n=>String(Math.round(n*100)/100).replace('.',',');
const flere=(u,n)=>n>1?({boks:'bokser',pakke:'pakker',pose:'poser',beger:'begre',kartong:'kartonger'})[u]||u:u;
// Slår sammen varene fra flere middager. Pakkevarer blir hele pakninger, og «har» er det som er igjen fra før.
function restHandle(retter,har){har=har||{};const sum=restSum(retter.map(behovAv)),andre=new Map();
  retter.forEach(r=>r.i.forEach(l=>restDeler(l).forEach(del=>{const q=restMengde(del),b=restBehov([del]),kn=Object.keys(b);
    if(kn.length&&(q.n!=null||!/, | og |: /.test(del)))return;
    // Sammensatt linje uten mengde («rømme, salsa og guacamole»): ta ut pakkevarene, behold resten
    let navn=q.n==null&&kn.length?del.split(/, | og /).filter(x=>!Object.keys(restBehov([x])).length).join(', '):q.navn;
    if(!navn||/^(lunkent |kaldt )?vann$|^(litt )?salt( og (hvit |sort )?pepper)?$|^(sort )?pepper$/i.test(navn))return;
    if(q.u==='kg'){q.n*=1000;q.u='g'}else if(q.u==='l'){q.n*=10;q.u='dl'}else q.u=({bokser:'boks',pakker:'pakke',poser:'pose',begre:'beger'})[q.u]||q.u;
    const id=q.n==null?navn.toLowerCase():navn.toLowerCase()+'|'+q.u,o=andre.get(id);if(o){if(q.n!=null)o.n+=q.n}else andre.set(id,{n:q.n,u:q.u,navn})})));
  const ut=[];for(const k in sum){const v=rvOf(k),n=sum[k]-(har[k]||0);if(n<v.min*.5)continue;const p=restPakker(v,n);
    ut.push(v.pk?`${v.l}, ${p} ${flere(v.pk,p)}`:`${p} ${restNavn(v)}`)}
  andre.forEach(o=>{if(o.u==='g'&&o.n>=1000){o.n/=1000;o.u='kg'}else if(o.u==='dl'&&o.n>=10){o.n/=10;o.u='l'}ut.push(((o.n!=null?restTall(o.n)+' '+(o.u?flere(o.u,o.n)+' ':''):'')+o.navn).slice(0,60))});return ut}
function restTilListe(varer,hva){const paa=new Set(items('shop').filter(x=>!x.done).map(x=>x.text.toLowerCase())),nye=varer.filter(v=>!paa.has(v.toLowerCase()));
  nye.forEach((t,n)=>safe(saveItem(uid(),{type:'shop',text:t,done:false,by:S.mid,at:Date.now()-n})));
  if(nye.length)act(`la ${nye.length} varer til ${hva} i handlelisten`);return nye.length}
function restSheet(c,off){const har={};c.bruker.forEach(b=>har[b.v.k]=b.n);
  sheet(`<div class="eyebrow">Bruk opp restene${c.r.t?' · '+c.r.t+' min':''}</div><h2 style="margin-top:4px">${esc(c.r.n)}</h2>
  <p style="margin:6px 0 12px">Bruker opp ${c.bruker.map(b=>`<b>${restTxt(b.v,b.n)} ${esc(restNavn(b.v))}</b>`).join(' og ')} som dere ellers får til overs.</p>
  <div class="stack"><div class="box"><b style="display:block;margin-bottom:6px">Ingredienser</b><ul class="ing">${c.r.i.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div>
  <label class="row" style="gap:10px;align-items:center"><input type="checkbox" class="check" id="rsl" checked><span>Legg varene i handlelisten, uten det dere har igjen</span></label>
  <button class="btn block" id="rsd">Velg dag</button>
  ${c.r.s&&c.r.s.length?`<div class="box"><b style="display:block;margin-bottom:6px">Slik gjør du</b><ol class="steps">${c.r.s.map(x=>`<li>${esc(x)}</li>`).join('')}</ol></div>`:''}</div>`,()=>{
    $('#rsd').onclick=()=>{const med=$('#rsl').checked,gml=S.week;S.week=off;const idag=ymd(new Date()),W=weekDays(off).map(ymd),opt=items('dinner').map(x=>x.date);
      const def=W.find(k=>k>=idag&&!opt.includes(k))||W.find(k=>k>=idag)||W[0];
      dinDaySheet(c.r.n,def,k=>{setDinner(k,typeof c.key==='number'?{recipe:c.key}:{fr:String(c.key).slice(2)});if(med)restTilListe(restHandle([c.r],har),`«${c.r.n}»`)});S.week=gml}})}
// Én samlet handleliste for middagene som gjenstår i uka
function ukeHandle(){const idag=ymd(new Date()),P=restPlan(S.week),l=P.l.filter(x=>x.d.date>=idag);if(!l.length)return toast('Velg middager med oppskrift først');
  const varer=restHandle(l.map(x=>x.r));
  sheet(`<h2>Handleliste for uka</h2><p class="muted small" style="margin:0 0 10px">Varene til ${l.length} ${l.length===1?'middag':'middager'}, slått sammen så dere ikke kjøper for mye. Ta bort krysset på det dere har hjemme.</p>
  <div class="box" style="padding:4px 14px"><div class="list">${varer.map((v,i)=>`<label class="item"><input type="checkbox" class="check" data-uv="${i}" checked><span class="txt">${esc(v)}</span></label>`).join('')}</div></div>
  <button class="btn block" id="uvok" style="margin-top:12px">Legg i handlelisten</button>`,b=>{$('#uvok').onclick=()=>{const v=varer.filter((_,i)=>b.querySelector(`[data-uv="${i}"]`).checked),n=restTilListe(v,'ukens middager');closeSheet();toast(n?`${n} varer er lagt i handlelisten`:'Alt sto på listen fra før')}})}
