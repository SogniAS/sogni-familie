const R = window.SOGNI_RECIPES || [];
const MONTHS=['januar','februar','mars','april','mai','juni','juli','august','september','oktober','november','desember'];
const DAYS=['mandag','tirsdag','onsdag','torsdag','fredag','lørdag','søndag'];
const COLORS=['#9c8775','#c4877f','#8a9a7b','#c9a46a','#7d8fa3','#a8879b','#6f8f8a','#b5856a'];
/* Pricing (example): base price covers 2 people, each extra person costs a little more per month. */
// Pris: 49 kr dekker 2 voksne (full app, egen innlogging) og 3 barn (barnas app / uten egen innlogging). Ekstra voksen 10 kr, ekstra barn 5 kr.
const PRICE={base:49,adults:2,kids:3,extraAdult:10,extraKid:5,max:10};
// Voksen eller barn: valgt i «Endre person» (notat 'roles' {map:{mid:'voksen'|'barn'}}), ellers: egen innlogging = voksen
const roleOf=m=>{const r=typeof findItem==='function'&&S.fid?findItem('roles'):null;return r&&r.map&&r.map[m.id]||(m.user_id?'voksen':'barn')};
const isAdult=m=>roleOf(m)==='voksen',isKid=m=>!isAdult(m);
const bornOf=m=>{const r=typeof findItem==='function'&&S.fid?findItem('roles'):null;if(r&&r.born&&r.born[m.id])return r.born[m.id];const b=typeof findItem==='function'&&S.fid?findItem('baby-'+m.id):null;return b&&b.birth||''};
const ageOf=m=>{const b=bornOf(m);if(!b)return '';const d=parseYmd(b),n=new Date();let y=n.getFullYear()-d.getFullYear();if(n.getMonth()<d.getMonth()||(n.getMonth()===d.getMonth()&&n.getDate()<d.getDate()))y--;return y<2&&typeof ageTxt==='function'?ageTxt(b):y+' år'};
const famCount=(ms=S.fam.members)=>{const a=ms.filter(isAdult).length;return {a,k:ms.length-a}};
const priceAK=(a,k)=>PRICE.base+Math.max(0,a-PRICE.adults)*PRICE.extraAdult+Math.max(0,k-PRICE.kids)*PRICE.extraKid;
const priceFor=()=>{const c=famCount();return priceAK(c.a,c.k)};
const priceText=`${PRICE.base} kr i måneden dekker ${PRICE.adults} voksne med full app og ${PRICE.kids} barn med barnas app. Ekstra barn koster ${PRICE.extraKid} kr og ekstra voksen ${PRICE.extraAdult} kr i måneden.`;
const extraNote=()=>{if(window.KJOP&&KJOP.on())return KJOP.note();const c=famCount(),now=priceAK(c.a,c.k),nx=priceAK(c.a,c.k+1);return nx>now?`Barn nummer ${c.k+1} koster ${PRICE.extraKid} kr ekstra i måneden. Ny pris for familien: ${nx} kr/mnd (nå ${now} kr).`:`${PRICE.base} kr/mnd dekker ${PRICE.adults} voksne og ${PRICE.kids} barn, så dette barnet er inkludert.`};
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Math.random().toString(36).slice(2,9)+Date.now().toString(36).slice(-5);
const ls={get(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}},del(k){try{localStorage.removeItem(k)}catch(e){}}};

/* ---------- dates ---------- */
const pad=n=>String(n).padStart(2,'0');
const ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const parseYmd=s=>{const [y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)};
function weekDays(offset){const t=new Date();t.setHours(12,0,0,0);const dow=(t.getDay()+6)%7;const mon=new Date(t);mon.setDate(t.getDate()-dow+offset*7);return [...Array(7)].map((_,i)=>{const d=new Date(mon);d.setDate(mon.getDate()+i);return d})}
function isoWeek(d){const t=new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate()));const n=(t.getUTCDay()+6)%7;t.setUTCDate(t.getUTCDate()-n+3);const f=new Date(Date.UTC(t.getUTCFullYear(),0,4));return 1+Math.round(((t-f)/864e5-3+((f.getUTCDay()+6)%7))/7)}
const dayName=s=>DAYS[(parseYmd(s).getDay()+6)%7];
function easter(y){const a=y%19,b=Math.floor(y/100),c=y%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),mo=Math.floor((h+l-7*m+114)/31),da=((h+l-7*m+114)%31)+1;return new Date(y,mo-1,da)}
const HOLI={};function holidays(y){if(HOLI[y])return HOLI[y];const o={},e=easter(y),add=(d,n)=>o[ymd(d)]=n,rel=(n,off)=>{const d=new Date(e);d.setDate(e.getDate()+off);add(d,n)};
  add(new Date(y,0,1),'Første nyttårsdag');rel('Skjærtorsdag',-3);rel('Langfredag',-2);rel('Første påskedag',0);rel('Andre påskedag',1);add(new Date(y,4,1),'Arbeidernes dag');add(new Date(y,4,17),'Grunnlovsdag');rel('Kristi himmelfartsdag',39);rel('Første pinsedag',49);rel('Andre pinsedag',50);add(new Date(y,11,25),'Første juledag');add(new Date(y,11,26),'Andre juledag');return HOLI[y]=o}
const longDate=k=>{const d=parseYmd(k);return dayName(k)+' '+d.getDate()+'. '+MONTHS[d.getMonth()]+(d.getFullYear()!==new Date().getFullYear()?' '+d.getFullYear():'')};
function weekOffsetOf(k){const mon=weekDays(0)[0];mon.setHours(0,0,0,0);const d=parseYmd(k);const dm=new Date(d);dm.setDate(d.getDate()-((d.getDay()+6)%7));return Math.round((dm-mon)/(7*864e5))}
/* ---------- skoleruta ---------- */
const SR=window.SOGNI_SKOLERUTE||{};
const schoolCfg=()=>{const x=S.items.find(i=>i.type==='school');return x&&x.kommune?x:null};
const addDays=(k,n)=>{const d=parseYmd(k);d.setDate(d.getDate()+n);return ymd(d)};
// Navnet på fridagen (eller første/siste skoledag) for dato k, ellers null
function schoolDay(k){const c=schoolCfg();if(!c)return null;const dow=(parseYmd(k).getDay()+6)%7;
  for(const e of c.extra||[])if(k>=e.from&&k<=e.to)return dow<5?{name:e.name,off:true}:null;
  const kd=SR[c.kommune];if(!kd)return null;
  for(const y of kd.years)for(const o of y.off)if(k>=o[0]&&k<=o[1]&&!(c.hide||[]).includes(o[0]))return dow<5?{name:o[2],off:true}:null;
  for(const y of kd.years){if(k===y.start)return {name:'Første skoledag',off:false};if(k===y.end)return {name:'Siste skoledag',off:false};
    if(k>y.end&&k<=y.end.slice(0,4)+'-07-31')return dow<5?{name:'Sommerferie',off:true}:null}
  return null}
// Fri-perioder som starter i en gitt måned (for årsoversikten)
function schoolPeriods(y,m){const c=schoolCfg();if(!c)return [];const pre=y+'-'+pad(m+1),out=[];
  const kd=SR[c.kommune];if(kd)kd.years.forEach(yr=>{yr.off.forEach(o=>{if(o[0].startsWith(pre)&&!(c.hide||[]).includes(o[0]))out.push(o)});
    if(yr.start.startsWith(pre))out.push([yr.start,yr.start,'Første skoledag']);if(yr.end.startsWith(pre))out.push([yr.end,yr.end,'Siste skoledag'])});
  (c.extra||[]).forEach(e=>{if(e.from.startsWith(pre))out.push([e.from,e.to,e.name])});
  return out.sort((a,b)=>a[0].localeCompare(b[0]))}
const rangeTxt=(a,b)=>{const A=parseYmd(a),B=parseYmd(b);return a===b?A.getDate()+'.':A.getMonth()===B.getMonth()?A.getDate()+'.–'+B.getDate()+'.':A.getDate()+'. '+MONTHS[A.getMonth()].slice(0,3)+'–'+B.getDate()+'. '+MONTHS[B.getMonth()].slice(0,3)};
const REPEAT={'':'Gjentas ikke',daily:'Hver dag',weekdays:'Hver ukedag (man–fre)',weekly:'Hver uke',biweekly:'Annenhver uke'};
const REMIND={0:'Ingen påminnelse',15:'15 min før',30:'30 min før',60:'1 time før',120:'2 timer før',1440:'Dagen før'};
function occurs(x,k){if(x.skip&&x.skip.includes(k))return false;if(!x.repeat)return x.date===k;if(k<x.date)return false;
  const diff=Math.round((parseYmd(k)-parseYmd(x.date))/864e5),dow=(parseYmd(k).getDay()+6)%7;
  return x.repeat==='daily'||(x.repeat==='weekdays'&&dow<5)||(x.repeat==='weekly'&&diff%7===0)||(x.repeat==='biweekly'&&diff%14===0)}
const repeatLabel=x=>x.repeat==='weekly'?'hver '+dayName(x.date):x.repeat==='biweekly'?'annenhver '+dayName(x.date):x.repeat==='daily'?'hver dag':x.repeat==='weekdays'?'hver ukedag':'';
const shortDate=d=>d.getDate()+'. '+MONTHS[d.getMonth()].slice(0,3);
function ago(t){const s=(Date.now()-t)/1000;if(s<60)return 'nå nettopp';if(s<3600)return Math.floor(s/60)+' min siden';const d=new Date(t);const hm=pad(d.getHours())+':'+pad(d.getMinutes());if(ymd(d)===ymd(new Date()))return 'i dag '+hm;const y=new Date();y.setDate(y.getDate()-1);if(ymd(d)===ymd(y))return 'i går '+hm;return d.getDate()+'. '+MONTHS[d.getMonth()]+' '+hm}

/* ---------- storage: Supabase (database + realtime) ---------- */
let SB=null,USER=null,SAMPLE=null,IMGOK=false;const DB=true,UID=true;
// Åpnet fra appen i Google Play (TWA) eller App Store? Da må betaling gå gjennom appbutikken.
const IN_STORE_APP=(()=>{try{const sp=new URLSearchParams(location.search).get('kilde');if(sp==='android'||sp==='ios'||document.referrer.startsWith('android-app://'))localStorage.setItem('sogni-kilde',sp||'android');const av=new URLSearchParams(location.search).get('app');if(/^\d{1,5}$/.test(av||''))localStorage.setItem('sogni-app',av);return !!localStorage.getItem('sogni-kilde')}catch(e){return false}})();
const q=async p=>{const {data,error}=await p;if(error)throw error;return data};
const RELOAD=new Set();
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')RELOAD.forEach(f=>f())});
function live(table,filter,load,onChange){let alive=true;const run=()=>alive&&load();
  const ch=SB.channel(table+'-'+uid()).on('postgres_changes',{event:'*',schema:'public',table,filter},p=>alive&&onChange(p)).subscribe(st=>{if(st==='SUBSCRIBED')run()});
  RELOAD.add(run);run();return()=>{alive=false;RELOAD.delete(run);SB.removeChannel(ch)}}
const Back={
  watchFamily(f,cb,err){const load=async()=>{try{const [fam,mem]=await Promise.all([q(SB.from('families').select('id,name,code,owner_user,created_at').eq('id',f).maybeSingle()),q(SB.from('members').select('id,name,color,user_id').eq('family_id',f).order('created_at'))]);
      cb(fam?{name:fam.name,code:fam.code,owner:fam.owner_user,created:fam.created_at,members:mem}:null,{fromCache:false})}catch(e){err&&err(e)}};
    const a=live('members','family_id=eq.'+f,load,load),b=live('families','id=eq.'+f,()=>{},load);return()=>{a();b()}},
  watchItems(f,cb,err){const map=new Map(),emit=()=>cb([...map.values()],{fromCache:false});
    const row=r=>Object.assign({},r.data,{id:r.id,private:r.private});
    return live('items','family_id=eq.'+f,async()=>{try{const rows=await q(SB.from('items').select('id,private,data').eq('family_id',f));map.clear();rows.forEach(r=>map.set(r.id,row(r)));emit()}catch(e){err&&err(e)}},
      p=>{if(p.eventType==='DELETE')map.delete(p.old.id);else map.set(p.new.id,row(p.new));emit()})},
  watchRecipes(f,cb,err){const map=new Map(),emit=()=>cb([...map.values()]);
    return live('recipes','family_id=eq.'+f,async()=>{try{const rows=await q(SB.from('recipes').select('id,data').eq('family_id',f));map.clear();rows.forEach(r=>map.set(r.id,Object.assign({},r.data,{id:r.id})));emit()}catch(e){err&&err(e)}},
      p=>{if(p.eventType==='DELETE')map.delete(p.old.id);else map.set(p.new.id,Object.assign({},p.new.data,{id:p.new.id}));emit()})},
  watchActs(f,cb,err){let list=[];const conv=r=>({id:String(r.id),by:r.by_member,text:r.text,at:+r.at});
    return live('activity','family_id=eq.'+f,async()=>{try{list=(await q(SB.from('activity').select('id,by_member,text,at').eq('family_id',f).order('at',{ascending:false}).limit(40))).map(conv);cb(list,{fromCache:false})}catch(e){err&&err(e)}},
      p=>{if(p.eventType==='INSERT'){list=[conv(p.new)].concat(list).slice(0,40);cb(list,{fromCache:false})}})},
  watchPrivate(f,cb){cb([]);return()=>{}},
  async putItem(f,id,data){const d=Object.assign({},data);delete d.id;return q(SB.from('items').upsert({family_id:f,id,type:d.type,private:!!d.private,owner_user:d.private?USER.id:null,data:d,updated_at:new Date().toISOString()}))},
  async delItem(f,id){return q(SB.from('items').delete().eq('family_id',f).eq('id',id))},
  async putRecipe(f,id,data){return q(SB.from('recipes').upsert({family_id:f,id,data}))},
  async delRecipe(f,id){return q(SB.from('recipes').delete().eq('family_id',f).eq('id',id))},
  async addAct(f,data){return q(SB.from('activity').insert({family_id:f,by_member:data.by,text:data.text.slice(0,200),at:data.at}))},
  async addMember(f,m){return q(SB.from('members').insert({family_id:f,name:m.name,color:m.color}))},
  async removeMember(id){return q(SB.from('members').delete().eq('id',id))},
  async updateMember(id,m){return q(SB.from('members').update({name:m.name,color:m.color}).eq('id',id))},
  async renameFamily(f,name){return q(SB.from('families').update({name}).eq('id',f))},
  async putItems(f,rows){if(!rows.length)return;return q(SB.from('items').upsert(rows.map(r=>({family_id:f,id:r.id,type:r.data.type,private:!!r.data.private,owner_user:r.data.private?USER.id:null,data:r.data,updated_at:new Date().toISOString()}))))},
  async delItems(f,ids){if(!ids.length)return;return q(SB.from('items').delete().eq('family_id',f).in('id',ids))},
  async listFeeds(f){return q(SB.from('feeds').select('id,member_id,name,url,private,last_sync,last_status').eq('family_id',f).order('created_at'))},
  async addFeed(f,d){return q(SB.from('feeds').insert(Object.assign({family_id:f},d)))},
  async delFeed(id){return q(SB.from('feeds').delete().eq('id',id))},
  async touchFeed(id,status){return q(SB.from('feeds').update({last_sync:new Date().toISOString(),last_status:status}).eq('id',id))}
};

/* ---------- state ---------- */
const S={tw:null,wwho:null,iwho:null,rwho:null,dev:null,selDay:null,listSeg:'handle',hub:null,pack:null,gift:null,cal:(()=>{try{const v=JSON.parse(localStorage.getItem('sogni_cal'));return ['dag','uke','mnd','ar'].includes(v)?v:'ar'}catch(e){return 'ar'}})(),month:null,year:new Date().getFullYear(),fid:null,mid:null,fam:null,items:[],priv:[],fr:[],acts:[],feeds:[],tab:'idag',week:0,todoWho:'alle',dinMonth:new Date().getMonth()+1,seen:null,unsubs:[],loaded:{fam:false,items:false,acts:false}};
const me=()=>S.fam&&S.fam.members.find(m=>m.id===S.mid);
const member=id=>S.fam&&S.fam.members.find(m=>m.id===id);
const mname=id=>{const m=member(id);return m?m.name:'Noen'};
const initials=n=>(n||'?').trim().slice(0,1).toUpperCase();
const chip=id=>{if(!id||id==='alle')return '<span class="chip all">Alle</span>';const m=member(id);if(!m)return '';return `<span class="chip"><i style="background:${m.color}"></i>${esc(m.name)}</span>`};
const visible=()=>S.items.filter(i=>(!i.private||i.owner===S.mid)&&!(i.busy&&i.owner===S.mid)).concat(S.priv.filter(i=>i.owner===S.mid));
const items=t=>visible().filter(i=>i.type===t);
const findItem=id=>visible().find(i=>i.id===id);
const canPrivate=()=>true;
function saveItem(id,data){const d=Object.assign({},data);delete d.id;return Back.putItem(S.fid,id,d)}
function removeItem(id){return Back.delItem(S.fid,id)}
const workChip='<span class="chip all" title="De andre ser bare Opptatt">💼 Jobb</span>';const privChip='<span class="chip all" title="Bare du ser denne">🔒 Privat</span>';
const privBox=id=>canPrivate()?`<label class="row small" style="gap:8px;font-weight:600;color:var(--head)"><input type="checkbox" class="check" id="${id}" style="width:22px;height:22px"> Privat, bare jeg ser dette</label>`:'';
async function act(text){try{await Back.addAct(S.fid,{by:S.mid,text,at:Date.now()})}catch(e){}}
async function safe(p){try{await p}catch(e){toast('Det ble ikke lagret. Sjekk nettet og prøv igjen.')}}

/* ---------- ui helpers ---------- */
let toastT;
function toast(html,color){const t=$('#toast');t.innerHTML=(color?`<span class="dot" style="background:${color};width:12px;height:12px"></span>`:'')+`<span>${html}</span>`;t.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>t.hidden=true,4200);try{navigator.vibrate&&navigator.vibrate(30)}catch(e){}}
function sheet(html,onMount){const was=!$('#sheetWrap').hidden;$('#sheetBody').innerHTML=html;$('#sheetWrap').hidden=false;if(!was)navSheet();onMount&&onMount($('#sheetBody'))}
function closeSheet(){$('#sheetWrap').hidden=true;$('#sheetBody').innerHTML=''}
$('#backdrop').onclick=closeSheet;
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeSheet()});
function banner(text){$('#banner').hidden=!text;$('#bannerText').textContent=text||''}

/* ---------- login ---------- */
const LOGO='<svg class="logo" viewBox="110 90 1697 423" role="img" aria-label="SOGNI"><path fill="currentColor" fill-rule="evenodd" d="M379 222L381 140C348 112 302 95 252 95C180 95 127 140 127 200C127 262 178 290 237 320C300 352 334 374 334 425C334 470 303 498 255 498C200 498 150 450 119 364L117 458C155 490 205 507 256 507C340 507 393 455 393 388C393 322 340 292 275 258C215 227 180 205 180 165C180 126 210 104 252 104C310 104 345 150 379 222ZM428 302A200 207 0 1 1 828 302A200 207 0 1 1 428 302ZM492 302C492 420 545 499 628 499C711 499 764 420 764 302C764 184 711 104 628 104C545 104 492 184 492 302ZM1207 222L1212 139C1175 112 1125 95 1068 95C950 95 862 185 862 302C862 420 950 508 1068 508C1122 508 1172 494 1214 462V352C1214 334 1230 327 1250 326V320H1108V326C1138 327 1153 335 1153 354V437C1153 474 1115 499 1068 499C975 499 929 405 929 302C929 199 975 104 1068 104C1130 104 1170 150 1207 222ZM1680 98H1800V104C1780 106 1772 116 1772 140V461C1772 485 1780 495 1800 497V503H1680V497C1698 495 1706 485 1706 461V140C1706 116 1698 106 1680 104Z"/><path fill="currentColor" d="M1276 98H1366L1592 411V140C1592 116 1575 105 1558 104V98H1650V104C1622 105 1601 116 1601 140V503H1581L1325 149V460C1325 484 1343 496 1362 497V503H1276V497C1298 496 1316 484 1316 460V137C1306 116 1295 105 1276 104Z"/></svg>';
function logoBlock(){return `<div class="cover">${LOGO}<div class="tagline">dream it, plan it, live it</div><div class="eyebrow">Familieplanlegger</div></div>`}
function showAuth(html){$('#app').hidden=true;const a=$('#auth');a.hidden=false;a.innerHTML=`<div class="auth">${logoBlock()}${html}</div>`;return a}
// Invitasjonskoden huskes en uke, så den ikke forsvinner om innloggingen åpner appen på nytt.
const inviteCode=()=>{try{const u=(new URLSearchParams(location.search).get('kode')||'').toUpperCase().slice(0,6);if(u){localStorage.setItem('sogni_inv',JSON.stringify({c:u,t:Date.now()}));return u}
  const s=JSON.parse(localStorage.getItem('sogni_inv')||'null');return s&&Date.now()-s.t<7*864e5?s.c:''}catch(e){return ''}};
// Åpnet fra Messenger, Facebook, Instagram, Snapchat eller e-postappen? Da glemmes innloggingen fort. Be om å åpne i vanlig nettleser.
const inAppBrowser=()=>{const u=navigator.userAgent||'';return /FBAN|FBAV|FB_IAB|Messenger|Instagram|Snapchat|Line\/|GSA\/|; wv\)/i.test(u)};
function inAppBox(){if(!inAppBrowser()||isStandalone())return '';const ios=/iPhone|iPad|iPod/.test(navigator.userAgent);
  return `<div class="box small" style="border-color:var(--accent)"><b>Åpne SOGNI i ${ios?'Safari':'Chrome'}</b><br>Du har åpnet lenken inne i en annen app. Da blir du logget ut når du lukker den. Trykk på ⋯ eller ⋮ øverst og velg <b>«Åpne i ${ios?'Safari':'nettleser'}»</b>, eller kopier lenken:
    <button type="button" class="btn sm line" id="iacp" style="margin-top:8px">Kopier lenken</button></div>`}
function bindInApp(){const b=$('#iacp');if(b)b.onclick=async()=>{const l=location.origin+'/'+(inviteCode()?'?kode='+inviteCode():'');try{await navigator.clipboard.writeText(l);toast('Lenken er kopiert. Lim den inn i Chrome eller Safari.')}catch(e){toast(esc(l))}}}
function welcome(){
  showAuth(`<form class="stack" id="f">${inAppBox()}
    <p style="margin:0 0 4px;max-width:34ch">Hele familiens uke på ett sted. Kalender, handleliste, gjøremål og middager, og alle ser endringene med en gang.</p>
    ${inviteCode()?`<div class="box small">Du er invitert til en familie 🎉 Du trenger ikke laste ned noe. Skriv e-posten din under, så får du en kode på e-post. Etterpå er du med i familien.</div>`:''}
    <div class="field"><label for="em">Din e-post</label><input class="input" id="em" type="email" inputmode="email" autocomplete="email" required placeholder="navn@epost.no" value="${esc(ls.get('sogni_email','')||'')}"></div>
    <div id="err" class="err" hidden></div>
    <button class="btn block" id="go">Send meg en kode</button>
    <p class="muted small" style="margin:0">Vi sender en e-post med en kode. Du trenger ikke passord. Er du logget ut, gjør du det samme igjen.</p>
    <p style="margin:6px 0 0"><button type="button" class="link small" id="pwl">Har du fått et passord? Logg inn med passord</button></p></form>`);
  $('#pwl').onclick=pwLogin;bindInApp();
  const le=linkError();if(le){$('#err').hidden=false;$('#err').textContent=le}
  $('#f').onsubmit=async e=>{e.preventDefault();const email=$('#em').value.trim();const b=$('#go');b.disabled=true;b.textContent='Sender …';
    ls.set('sogni_email',email);try{await q(SB.auth.signInWithOtp({email,options:{shouldCreateUser:true,emailRedirectTo:location.origin+'/'+(inviteCode()?'?kode='+encodeURIComponent(inviteCode()):'')}}));codeScreen(email)}
    catch(er){b.disabled=false;b.textContent='Send meg en kode';$('#err').hidden=false;$('#err').textContent=/rate|seconds/i.test(er.message||'')?'Vent litt før du ber om en ny kode.':'Klarte ikke å sende koden. Sjekk e-postadressen og prøv igjen.'}};
}
// Passord brukes bare for testkontoer (f.eks. for Google og Apple når de sjekker appen). Vanlige kunder logger inn med e-postlenke.
function pwLogin(){const email=($('#em')&&$('#em').value||'').trim();
  showAuth(`<form class="stack" id="pf"><p style="margin:0 0 4px">Logg inn med e-post og passord.</p>
    <div class="field"><label for="pe">E-post</label><input class="input" id="pe" type="email" autocomplete="username" required value="${esc(email)}"></div>
    <div class="field"><label for="pp">Passord</label><input class="input" id="pp" type="password" autocomplete="current-password" required></div>
    <div id="err" class="err" hidden></div><button class="btn block" id="go">Logg inn</button>
    <button type="button" class="link small" id="back">Tilbake</button></form>`);
  $('#back').onclick=()=>welcome();
  $('#pf').onsubmit=async e=>{e.preventDefault();const b=$('#go');b.disabled=true;b.textContent='Logger inn …';
    try{await q(SB.auth.signInWithPassword({email:$('#pe').value.trim(),password:$('#pp').value}));await loginOnce()}
    catch(er){b.disabled=false;b.textContent='Logg inn';$('#err').hidden=false;$('#err').textContent='Feil e-post eller passord.'}}}
const isStandalone=()=>{try{return navigator.standalone===true||matchMedia('(display-mode: standalone)').matches}catch(e){return false}};
// Lenken i e-posten (…/auth/v1/verify?token=…&type=…) kan limes inn i appen. Da logges man inn her, ikke i Safari.
function linkToken(v){try{const u=new URL(v.trim());const t=u.searchParams.get('token')||u.searchParams.get('token_hash');if(!t)return null;
  const ty=(u.searchParams.get('type')||'email').toLowerCase();return {token_hash:t,type:ty==='magiclink'?'email':ty}}catch(e){return null}}
function codeScreen(email){const app=isStandalone();
  showAuth(`<form class="stack" id="f">
    <h2 style="font-size:30px">Sjekk e-posten</h2>
    <p style="margin:0">Vi har sendt en e-post til <b>${esc(email)}</b>. Den kan ligge i søppelpost.</p>
    <div class="box stack" style="gap:8px"><b>Skriv koden fra e-posten her</b>
      <p class="small" style="margin:0">Bli på denne siden mens du henter koden. Står det bare en lenke i e-posten: hold fingeren på lenken, velg <b>Kopier lenke</b> og lim den inn her.</p>
      <div class="field"><label for="cd">Koden fra e-posten</label><input class="input" id="cd" autocomplete="one-time-code" autocapitalize="off" spellcheck="false" placeholder="123456" inputmode="text" style="font-size:22px;letter-spacing:3px;text-align:center"></div>
      ${navigator.clipboard&&navigator.clipboard.readText?'<button type="button" class="btn line block" id="paste">Lim inn fra utklippstavlen</button>':''}</div>
    <div id="err" class="err" hidden></div>
    <button class="btn block" id="go">Logg inn</button><button type="button" class="link" id="back">Bruk en annen e-post</button></form>`);
  $('#back').onclick=welcome;
  const pb=$('#paste');if(pb)pb.onclick=async()=>{try{$('#cd').value=(await navigator.clipboard.readText()).trim();$('#f').requestSubmit()}catch(e){$('#cd').focus()}};
  $('#f').onsubmit=async e=>{e.preventDefault();const v=$('#cd').value.trim(),b=$('#go'),er=$('#err');er.hidden=true;
    if(!v){er.hidden=false;er.textContent='Skriv koden fra e-posten først.';return}
    const lt=linkToken(v);if(!lt&&/^https?:/i.test(v)){er.hidden=false;er.textContent='Det ser ikke ut som lenken fra innloggings-e-posten. Kopier lenken «Sign in».';return}
    b.disabled=true;b.textContent='Logger inn …';
    try{await q(SB.auth.verifyOtp(lt?lt:{email,token:v.replace(/\s/g,''),type:'email'}));await loginOnce()}
    catch(x){b.disabled=false;b.textContent='Logg inn';er.hidden=false;er.textContent=lt?'Lenken er for gammel eller allerede brukt. Be om en ny e-post.':'Koden stemmer ikke, eller den er for gammel. Prøv igjen eller be om en ny.'}};
}
// Feil fra en utløpt eller brukt innloggingslenke (står i adressen etter #)
function linkError(){const h=new URLSearchParams(location.hash.slice(1));const code=h.get('error_code')||h.get('error');if(!code)return '';
  try{history.replaceState(null,'',location.pathname+location.search)}catch(e){}
  return /expired|otp/i.test(code)?'Lenken er for gammel eller allerede brukt. Be om en ny.':'Innloggingen virket ikke. Be om en ny lenke.'}
let started=false;async function loginOnce(){if(started)return;started=true;await afterLogin()}
async function afterLogin(){
  USER=(await SB.auth.getUser()).data.user;if(!USER){welcome();return}
  let mine=[];try{mine=await q(SB.from('members').select('id,family_id,created_at').eq('user_id',USER.id).order('created_at',{ascending:false}))}catch(e){}
  const inv=inviteCode();
  if(inv&&mine.length){let fams=[];try{fams=await q(SB.from('families').select('id,code'))}catch(e){}
    const f=fams.find(x=>x.code===inv),hit=f&&mine.find(m=>m.family_id===f.id);if(hit){clearInvite();goFam(hit);return}}
  if(mine.length&&!inv){const pref=ls.get('sogni_fid',null);goFam(mine.find(m=>m.family_id===pref)||mine[0]);return}
  onboarding(mine)}
function goFam(m){ls.set('sogni_fid',m.family_id);enter(m.family_id,m.id)}
function clearInvite(){try{history.replaceState(null,'',location.pathname);localStorage.removeItem('sogni_inv')}catch(e){}}
// Familiekoden kan limes inn som kode (ABC123) eller som hele invitasjonslenken.
const codeFrom=v=>{v=String(v||'').trim();const m=v.match(/[?&]kode=([A-Za-z0-9]{6})/);return (m?m[1]:v.replace(/[^A-Za-z0-9]/g,'')).toUpperCase().slice(0,6)};
async function joinFamily(code,n){const r=await q(SB.rpc('join_family',{fcode:code,myname:n}));clearInvite();S.mid=r.member_id;S.fid=r.family_id;ls.set('sogni_fid',r.family_id);await act('ble med i familien');enter(r.family_id,r.member_id)}
function joinOtherSheet(){sheet(`<h2>Bli med i en annen familie</h2><p class="muted small" style="margin:0 0 12px">${WHERE_CODE}</p>
  <form class="stack" id="jof"><div class="field"><label for="joc">Familiekode eller lenke</label><input class="input code" id="joc" maxlength="200" autocapitalize="characters" autocomplete="off" placeholder="ABC123"></div><div id="joe" class="err" hidden></div><button class="btn block">Bli med</button></form>
  <p class="muted small" style="margin:10px 0 0">Familien du har nå blir liggende. Det du har lagt inn der, flyttes ikke over.</p>`,()=>{
  $('#jof').onsubmit=async e=>{e.preventDefault();const c=codeFrom($('#joc').value),bad=t=>{$('#joe').hidden=false;$('#joe').textContent=t};
    if(c.length<6){bad('Familiekoden har 6 tegn.');return}if(S.fam&&c===S.fam.code){bad('Det er koden til familien du allerede er i.');return}
    const n=(me()&&me().name)||ls.get('sogni_myname','')||'Meg';try{closeSheet();await joinFamily(c,n);toast('Du er med i den nye familien 🎉')}catch(x){toast(joinErr(x))}}})}
const joinErr=e=>/full/.test(e.message)?'Familien er full (maks '+PRICE.max+' personer).':/not_found/.test(e.message)?'Fant ingen familie med den koden. Sjekk at den er riktig.':'Det gikk ikke. Prøv igjen.';
const WHERE_CODE='Be den som har laget familien åpne SOGNI og trykke <b>Hjem → Familien</b>. Der står familiekoden (6 tegn), og en knapp for å sende deg en invitasjon på SMS eller Messenger.';
function onboarding(mine,view){mine=mine||[];const inv=inviteCode();
  const nameF=`<div class="field"><label for="nm">Hva heter du?</label><input class="input" id="nm" required maxlength="24" placeholder="Fornavn" autocomplete="given-name" value="${esc(ls.get('sogni_myname',''))}"></div>`;
  const tail=`${mine.length?'<button class="link" id="mine">Gå til familien jeg allerede er med i</button>':''}<button class="link" id="lo">Logg ut</button>`;
  if(inv)view='inv';else if(!view)view='velg';
  if(view==='velg')showAuth(`<div class="stack">
    <div><h2 style="margin:0 0 4px">Velkommen til SOGNI!</h2><p class="muted" style="margin:0">Hele familien skal være i <b>samme</b> familie i appen. Da ser alle den samme kalenderen og handlelisten.</p></div>
    <b style="margin-top:6px">Bruker noen i familien din SOGNI allerede?</b>
    <button class="card choice" id="chJ"><b>👋 Ja, noen har laget familien vår</b><span class="muted small">Da skal du bli med i den. Ikke lag en ny.</span></button>
    <button class="card choice" id="chN"><b>✨ Nei, jeg er den første</b><span class="muted small">Du lager familien og inviterer de andre etterpå.</span></button>
    ${tail}</div>`);
  if(view==='bli')showAuth(`<div class="stack"><button class="back" id="ob" style="align-self:flex-start">‹ Tilbake</button>
    <div><h2 style="margin:0 0 4px">Bli med i familien</h2><p class="muted small" style="margin:0">${WHERE_CODE} Har du fått en lenke, kan du trykke på den eller lime den inn her.</p></div>
    <form class="stack" id="jf">${nameF}<div class="field"><label for="jc">Familiekode</label><input class="input code" id="jc" maxlength="200" autocapitalize="characters" autocomplete="off" placeholder="ABC123"></div>
    <div id="err" class="err" hidden></div><button class="btn block">Bli med</button></form>${tail}</div>`);
  if(view==='ny')showAuth(`<div class="stack"><button class="back" id="ob" style="align-self:flex-start">‹ Tilbake</button>
    <div><h2 style="margin:0 0 4px">Start familien</h2><p class="muted small" style="margin:0">Etterpå legger du til barna og sender en invitasjon til den andre voksne, så havner dere i samme familie.</p></div>
    <form class="stack" id="cf">${nameF}<div class="field"><label for="fn2">Navn på familien</label><input class="input" id="fn2" maxlength="40" placeholder="Familien Berg"></div>
    <div id="err" class="err" hidden></div><button class="btn block">Start familien</button></form>
    <p class="muted small" style="margin:0">Har noen andre allerede laget familien? <button class="link" id="toJ" style="display:inline;padding:0">Bli med i deres i stedet</button></p>${tail}</div>`);
  if(view==='inv')showAuth(`<div class="stack"><div class="box small">🎉 Du er invitert til en familie i SOGNI. Skriv navnet ditt og trykk på knappen, så er du med.</div>
    ${nameF}<div id="err" class="err" hidden></div><button class="btn block" id="join">Bli med i familien</button>
    <button class="link" id="noinv">Det er ikke min familie</button>${tail}</div>`);
  const err=t=>{$('#err').hidden=false;$('#err').textContent=t};
  const name=()=>{const el=$('#nm'),v=el?el.value.trim():'';if(!v){err('Skriv navnet ditt først.');el&&el.focus()}else ls.set('sogni_myname',v);return v};
  const go=v=>onboarding(mine,v);
  $('#lo').onclick=logout;if($('#mine'))$('#mine').onclick=()=>{clearInvite();const pref=ls.get('sogni_fid',null);goFam(mine.find(m=>m.family_id===pref)||mine[0])};
  if($('#ob'))$('#ob').onclick=()=>go('velg');
  if(view==='velg'){$('#chJ').onclick=()=>go('bli');$('#chN').onclick=()=>go('ny');return}
  if(view==='inv'){$('#noinv').onclick=()=>{clearInvite();go('velg')};$('#join').onclick=async()=>{const n=name();if(!n)return;try{await joinFamily(inv,n)}catch(e){err(joinErr(e))}};return}
  if(view==='bli'){$('#jf').onsubmit=async e=>{e.preventDefault();const n=name();if(!n)return;const c=codeFrom($('#jc').value);if(c.length<6){err('Familiekoden har 6 tegn. '+'Spør den som laget familien.');return}
    try{await joinFamily(c,n)}catch(x){err(joinErr(x))}};return}
  $('#toJ').onclick=()=>go('bli');
  $('#cf').onsubmit=async e=>{e.preventDefault();const n=name();if(!n)return;const fn=$('#fn2').value.trim()||('Familien '+n);
    try{const r=await q(SB.rpc('create_family',{fname:fn,myname:n}));S.fid=r.family_id;S.mid=r.member_id;ls.set('sogni_fid',r.family_id);await act('startet familien');S.wizard=true;enter(r.family_id,r.member_id)}catch(x){err('Klarte ikke å lage familien. Prøv igjen. ('+(x&&x.message||'ukjent feil')+')')}};
}

/* ---------- enter the app ---------- */
/* ---------- legg appen på hjemskjermen (vises én gang for nye i familien) ---------- */
let installEv=null;window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEv=e});
function homeScreenSheet(){const ios=/iPhone|iPad|iPod/.test(navigator.userAgent),sam=/SamsungBrowser/.test(navigator.userAgent);
  sheet(`<h2>Legg SOGNI på hjemskjermen</h2><p class="muted small" style="margin:0 0 12px">Da ligger appen ved siden av de andre appene dine, og du åpner den med ett trykk. Den er ikke i App Store eller Google Play ennå.</p>
  ${installEv?'<button class="btn block" id="hsi">Legg til på hjemskjermen</button>':ios?`<ol class="small" style="margin:0;padding-left:18px"><li>Åpne denne siden i <b>Safari</b>.</li><li>Trykk på Del-knappen (firkant med pil opp) nederst.</li><li>Bla ned og velg <b>«Legg til på Hjem-skjerm»</b>.</li><li>Trykk <b>Legg til</b> øverst til høyre.</li></ol>`
   :sam?`<ol class="small" style="margin:0;padding-left:18px"><li>Trykk på menyen ☰ nederst til høyre.</li><li>Velg <b>«Legg til side på»</b>.</li><li>Velg <b>«Startskjerm»</b>.</li></ol>`
   :`<ol class="small" style="margin:0;padding-left:18px"><li>Trykk på de tre prikkene ⋮ øverst til høyre i Chrome.</li><li>Velg <b>«Legg til på startskjermen»</b> eller <b>«Installer app»</b>.</li><li>Trykk <b>Installer</b> eller <b>Legg til</b>.</li></ol>`}
  <button class="btn ghost block" id="hsx" style="margin-top:12px">Ikke nå</button>`,()=>{const i=$('#hsi');if(i)i.onclick=async()=>{try{installEv.prompt();await installEv.userChoice}catch(e){}installEv=null;closeSheet()};$('#hsx').onclick=closeSheet})}
function enter(fid,mid){
  S.unsubs.forEach(u=>{try{u()}catch(e){}});S.unsubs=[];
  S.fid=fid;S.mid=mid;S.seen=null;S.mounted=null;S.fam=null;S.loaded={fam:false,items:false,acts:false};
  $('#auth').hidden=true;$('#auth').innerHTML='';$('#app').hidden=false;
  $('#view').innerHTML='<p class="muted">Henter familien …</p>';
  const slow=setTimeout(()=>{if(!S.loaded.items&&!failed)banner('Får ikke kontakt med lagringen akkurat nå. Det du ser kan være utdatert.')},10000);
  let failed=false;const fail=e=>{failed=true;banner('Mistet kontakten med lagringen. Last inn siden på nytt.'+(e&&e.message?' ('+e.message+')':''))};
  S.unsubs.push(Back.watchFamily(fid,(fam,meta)=>{
    if(!fam){onboarding();toast('Du er ikke lenger med i familien.');return}
    S.fam=fam;S.loaded.fam=true;
    if(!me()){onboarding();toast('Du er ikke lenger med i familien.');return}
    header();if(S.mounted!==S.tab)setTab(S.tab);else paint();
    if(window.KJOP&&KJOP.gate)KJOP.gate();
  },fail));
  S.unsubs.push(Back.watchItems(fid,(arr,meta)=>{S.items=arr;setTimeout(checkReminders,1500);if(!meta.fromCache){S.loaded.items=true;clearTimeout(slow);banner('')}paint();if(S.wizard&&S.loaded.items&&S.fam){S.wizard=false;setTimeout(()=>wizard(1),400)}},fail));
  S.unsubs.push(Back.watchRecipes(fid,arr=>{S.fr=arr.sort((a,b)=>b.at-a.at);paint()},()=>{}));
  S.unsubs.push(Back.watchPrivate(fid,arr=>{S.priv=arr;paint()},()=>{}));
  S.unsubs.push(Back.watchActs(fid,(arr,meta)=>{
    if(S.seen===null){S.seen=new Set(arr.map(a=>a.id))}
    else arr.forEach(a=>{if(!S.seen.has(a.id)){S.seen.add(a.id);if(a.by!==S.mid&&Date.now()-a.at<120000){const m=member(a.by);toast(`<b>${esc(mname(a.by))}</b> ${esc(a.text)}`,m&&m.color)}}});
    S.acts=arr;S.loaded.acts=true;badge();
  },fail));
  S.feeds=[];setTimeout(()=>loadFeeds(true),2500);
  setTab(S.tab);
}
function header(){const m=me();$('#famName').textContent=S.fam.name;const b=$('#meBtn');b.textContent=initials(m.name);b.style.background=m.color;b.setAttribute('aria-label','Du er '+m.name)}
const seenKey=()=>'sogni_seen_'+S.fid+'_'+S.mid;
function badge(){const last=ls.get(seenKey(),0);const n=S.acts.filter(a=>a.by!==S.mid&&a.at>last).length;const b=$('#badge');b.hidden=!n;b.textContent=n>9?'9+':n}
$('#bell').onclick=()=>{const last=ls.get(seenKey(),0);
  sheet(`<h2>Siste nytt</h2><p class="muted small" style="margin:0 0 8px">Her ser du hva familien har lagt til og endret.</p>
  ${S.acts.length?S.acts.map(a=>{const m=member(a.by);return `<div class="actrow ${a.by!==S.mid&&a.at>last?'new':''}"><span class="avatar av-sm" style="background:${m?m.color:'var(--soft)'}">${esc(initials(mname(a.by)))}</span><div style="min-width:0"><div><b>${a.by===S.mid?'Du':esc(mname(a.by))}</b> ${esc(a.text)}</div><div class="muted small">${ago(a.at)}</div></div></div>`}).join(''):'<p class="empty">Ingen varsler ennå.</p>'}`);
  ls.set(seenKey(),Date.now());badge()};
$('#meBtn').onclick=()=>{const m=me();sheet(`<h2>${esc(m.name)}</h2><p class="muted" style="margin:0 0 14px">Du er logget inn i ${esc(S.fam.name)}.</p>
  <p class="muted small" style="margin:-8px 0 14px">${esc(USER&&USER.email||'')}</p><div class="stack"><button class="btn line block" id="lo">Logg ut</button></div>
  <p class="small" style="margin:16px 0 0;text-align:center"><a href="/personvern.html" target="_blank" rel="noopener">Personvern</a> · <a href="/vilkar.html" target="_blank" rel="noopener">Vilkår</a> · <a href="mailto:post@sogni.no">Kontakt oss</a></p>
  <p style="margin:10px 0 0;text-align:center"><button class="link small" id="del">Slett kontoen min</button></p>`,()=>{$('#lo').onclick=logout;$('#del').onclick=deleteAccountSheet})};
function deleteAccountSheet(){const owner=S.fam&&S.fam.owner===(USER&&USER.id);const others=S.fam?S.fam.members.filter(x=>x.user_id&&x.user_id!==(USER&&USER.id)).length:0;
  sheet(`<h2>Slette kontoen din?</h2><p class="muted" style="margin:0 0 10px">Kontoen din og e-postadressen din slettes for godt. Det kan ikke angres.</p>
  <ul class="muted small" style="margin:0 0 12px;padding-left:18px"><li>Dine private avtaler og kalenderlenker slettes.</li>
  ${owner&&!others?'<li><b>Du er den eneste som logger inn i familien, så hele familien slettes med alt innhold.</b></li>':'<li>Det du har delt med familien, blir liggende hos dem. Navnet ditt blir stående til familien fjerner det.</li>'}
  ${owner&&others?'<li>Den som ble med i familien først etter deg, blir ny eier av familien.</li>':''}
  <li>Har du abonnement gjennom Google Play eller App Store, må du også si det opp der.</li></ul>
  <div class="field"><label for="delc">Skriv SLETT for å bekrefte</label><input class="input" id="delc" autocomplete="off" autocapitalize="characters"></div>
  <p class="err small" id="delerr" hidden></p>
  <div class="stack"><button class="btn block" id="delok" style="background:#b3261e;border-color:#b3261e">Slett kontoen min</button><button class="btn line block" id="delno">Avbryt</button></div>`,()=>{
    $('#delno').onclick=closeSheet;
    $('#delok').onclick=async()=>{if(($('#delc').value||'').trim().toUpperCase()!=='SLETT'){$('#delerr').hidden=false;$('#delerr').textContent='Skriv SLETT i feltet først.';return}
      const b=$('#delok');b.disabled=true;b.textContent='Sletter …';
      try{await q(SB.rpc('delete_my_account'));closeSheet();S.unsubs.forEach(u=>{try{u()}catch(e){}});S.unsubs=[];S.fam=null;try{await SB.auth.signOut({scope:'local'})}catch(e){}try{localStorage.clear()}catch(e){}welcome();toast('Kontoen din er slettet. Takk for at du brukte SOGNI.')}
      catch(e){b.disabled=false;b.textContent='Slett kontoen min';$('#delerr').hidden=false;$('#delerr').textContent='Klarte ikke å slette kontoen. Prøv igjen, eller skriv til post@sogni.no.'}}})}
async function logout(){closeSheet();const w=S.fam&&myWidget();if(w)try{await Promise.race([Back.delItem(S.fid,w.id),new Promise(r=>setTimeout(r,3000))])}catch(e){}S.unsubs.forEach(u=>{try{u()}catch(e){}});S.unsubs=[];S.fam=null;try{await SB.auth.signOut()}catch(e){}welcome()}

/* ---------- tabs ---------- */
// Kalenderen husker visningen (dag/uke/måned/år), men åpner alltid på dagen i dag.
document.querySelectorAll('.tab').forEach(b=>b.onclick=()=>{if(b.dataset.tab==='hjem'&&S.tab==='hjem'){S.hub=null;S.hchild=null}if(b.dataset.tab==='uke'){S.month=null;S.selDay=ymd(new Date());S.week=0;S.year=new Date().getFullYear();S.yScroll=true}setTab(b.dataset.tab)});
function setTab(t){S.tab=t;document.querySelectorAll('.tab').forEach(b=>b.toggleAttribute('aria-current',b.dataset.tab===t)||b.dataset.tab===t&&b.setAttribute('aria-current','page'));
  document.querySelectorAll('.tab').forEach(b=>{if(b.dataset.tab===t)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});
  if(!S.fam){S.mounted=null;return}VIEWS[t].mount($('#view'));S.mounted=t;paint();window.scrollTo(0,0)}
function paint(){if(S.cmtDraw)try{S.cmtDraw()}catch(e){}if(!S.fam||$('#app').hidden||S.mounted!==S.tab)return;const v=VIEWS[S.tab];v.paint&&v.paint();navRecord()}
/* ---------- tilbakeknappen (Android, nettleser) ----------
   Hver side i appen (fane, side under Hjem, liste) og hvert åpne vindu får sin egen plass i historikken.
   Da går telefonens tilbakeknapp ett steg tilbake i appen i stedet for å lukke den. */
let navLast=null,navBusy=false;
const navSnap=()=>({tab:S.tab,hub:S.hub||null,hchild:S.hchild||null,listSeg:S.listSeg||null});
const navKey=o=>JSON.stringify([o.tab,o.hub,o.hchild,o.listSeg]);
function navRecord(){if(navBusy)return;try{const v=navSnap(),k=navKey(v);
  if(navLast===null){history.replaceState({sogni:1,v},'');navLast=k}else if(k!==navLast){history.pushState({sogni:1,v},'');navLast=k}}catch(e){}}
function navSheet(){if(navBusy||navLast===null)return;try{history.pushState({sogni:1,v:navSnap(),s:1},'')}catch(e){}}
addEventListener('popstate',e=>{const st=e.state;if(!st||!st.sogni||!S.fam)return;
  const hadSheet=!$('#sheetWrap').hidden;if(hadSheet)closeSheet();
  const k=navKey(st.v);
  if(k!==navLast){navBusy=true;try{S.hub=st.v.hub;S.hchild=st.v.hchild;if(st.v.listSeg)S.listSeg=st.v.listSeg;setTab(st.v.tab)}finally{navBusy=false}navLast=k}
  else if(!hadSheet){try{history.back()}catch(x){}}});
const whoOptions=(sel,withAll)=>(withAll?`<option value="alle"${sel==='alle'?' selected':''}>Alle</option>`:'')+S.fam.members.map(m=>`<option value="${m.id}"${sel===m.id?' selected':''}>${esc(m.name)}</option>`).join('');
function weekNav(){const w=weekDays(S.week);const a=w[0],b=w[6];
  return `<div class="sechead"><div><div class="eyebrow">Uke ${isoWeek(a)} · ${a.getFullYear()}</div><h2>${a.getDate()}.${a.getMonth()!==b.getMonth()?' '+MONTHS[a.getMonth()].slice(0,3)+'.':''}–${b.getDate()}. ${MONTHS[b.getMonth()]}</h2></div>
  <div class="weeknav"><button class="navbtn" id="wp" aria-label="Forrige uke">‹</button>${S.week?'<button class="btn sm ghost" id="w0">I dag</button>':''}<button class="navbtn" id="wn" aria-label="Neste uke">›</button></div></div>`}
function bindWeekNav(){$('#wp').onclick=()=>{S.week--;setTab(S.tab)};$('#wn').onclick=()=>{S.week++;setTab(S.tab)};const z=$('#w0');if(z)z.onclick=()=>{S.week=0;setTab(S.tab)}}
const rec=k=>typeof k==='number'?R[k]:S.fr.find(r=>'f:'+r.id===k);
const keyOf=d=>d.recipe!=null?d.recipe:(d.fr?'f:'+d.fr:null);
const parseKey=s=>/^\d+$/.test(s)?+s:s;
const hostOf=u=>{try{return new URL(u).hostname.replace(/^www\./,'')}catch(e){return ''}};
const recMeta=(r,k)=>typeof k==='number'?`${r.t} min · ${esc(r.o)}`:[r.t?r.t+' min':'',r.src?esc(hostOf(r.src)):'Familiens egen'].filter(Boolean).join(' · ');
const dinnerTitle=d=>{const k=keyOf(d),r=k!=null&&rec(k);return r?r.n:(d.text||(k!=null?'Oppskrift':''))};

const VIEWS={
uke:{
  mount(el){const seg=`<div class="seg" role="tablist">${[['dag','Dag'],['uke','Uke'],['mnd','Måned'],['ar','År']].map(([k,t])=>`<button data-cal="${k}" aria-pressed="${S.cal===k}">${t}</button>`).join('')}</div>`;
    if(S.cal==='dag'){if(!S.selDay)S.selDay=ymd(new Date());S.week=weekOffsetOf(S.selDay);const d=parseYmd(S.selDay),isT=S.selDay===ymd(new Date());
      el.innerHTML=seg+`<div class="sechead"><div><div class="eyebrow">${isT?'I dag · ':''}Uke ${isoWeek(d)}</div><h2>${DAYS[(d.getDay()+6)%7][0].toUpperCase()+DAYS[(d.getDay()+6)%7].slice(1)} ${d.getDate()}. ${MONTHS[d.getMonth()]}</h2></div>
        <div class="weeknav"><button class="navbtn" id="dp" aria-label="Forrige dag">‹</button>${isT?'':'<button class="btn sm ghost" id="d0">I dag</button>'}<button class="navbtn" id="dn" aria-label="Neste dag">›</button></div></div>
        <div id="wstrip" hidden></div><div id="calm" hidden></div><div class="stack" id="days"></div>`;
      const go=k=>{S.selDay=k;setTab('uke')};$('#dp').onclick=()=>go(addDays(S.selDay,-1));$('#dn').onclick=()=>go(addDays(S.selDay,1));const z=$('#d0');if(z)z.onclick=()=>go(ymd(new Date()))}
    else if(S.cal==='mnd'){const now=new Date();if(!S.month)S.month=[now.getFullYear(),now.getMonth()];const [my,mm]=S.month,isNow=my===now.getFullYear()&&mm===now.getMonth();
      el.innerHTML=seg+`<div class="sechead"><div><div class="eyebrow">${my}</div><h2 style="text-transform:capitalize">${MONTHS[mm]}</h2></div>
        <div class="weeknav"><button class="navbtn" id="mp" aria-label="Forrige måned">‹</button>${isNow?'':'<button class="btn sm ghost" id="m0">I dag</button>'}<button class="navbtn" id="mn" aria-label="Neste måned">›</button></div></div>
        <div class="mbig" id="mbig"></div><p class="muted small" style="margin:10px 0 0">Trykk på en dag eller et ukenummer for å åpne det.</p>`;
      const mv=n=>{let y=S.month[0],m=S.month[1]+n;if(m<0){m=11;y--}if(m>11){m=0;y++}S.month=[y,m];setTab('uke')};
      $('#mp').onclick=()=>mv(-1);$('#mn').onclick=()=>mv(1);const z=$('#m0');if(z)z.onclick=()=>{S.month=null;setTab('uke')}}
    else
    if(S.cal==='ar'){el.innerHTML=seg+`<div class="sechead"><div><div class="eyebrow">Hele året</div><h2>${S.year}</h2></div><div class="weeknav"><button class="navbtn" id="yp" aria-label="Forrige år">‹</button>${S.year!==new Date().getFullYear()?'<button class="btn sm ghost" id="y0">I år</button>':''}<button class="navbtn" id="yn" aria-label="Neste år">›</button></div></div>
      <div class="field" style="margin-bottom:12px"><label for="wpick">Gå til uke</label><select class="input" id="wpick">${weekOptions(S.year)}</select></div>
      <p class="muted small" style="margin:-4px 0 12px">Trykk på en dato for å skrive inn noe, eller på ukenummeret til venstre for å se hele uka. Prikk betyr at noe skjer den dagen. Røde datoer er søndager og helligdager. Grønne dager er fri fra skolen.</p><div class="months" id="months"></div>`;
      S.yScroll=true;$('#wpick').onchange=e=>{if(e.target.value)goWeek(e.target.value)};
      $('#yp').onclick=()=>{S.year--;setTab('uke')};$('#yn').onclick=()=>{S.year++;setTab('uke')};const y0=$('#y0');if(y0)y0.onclick=()=>{S.year=new Date().getFullYear();setTab('uke')};}
    else{el.innerHTML=seg+weekNav()+`<div class="wstrip" id="wstrip" role="tablist" aria-label="Dager i uka"></div><div id="calm"></div><div class="stack" id="days"></div><button class="btn line block" id="wprint" style="margin-top:14px">🖨️ Skriv ut uka</button>`;bindWeekNav();$('#wprint').onclick=printSheet}
    el.querySelectorAll('[data-cal]').forEach(b=>b.onclick=()=>{S.cal=b.dataset.cal;ls.set('sogni_cal',S.cal);const t=ymd(new Date());S.selDay=t;S.week=0;S.month=null;S.year=new Date().getFullYear();setTab('uke');window.scrollTo(0,0)})},
  paint(){if(S.cal==='ar')return paintYear();if(S.cal==='mnd')return paintMonth();const today=ymd(new Date());const ev=items('event'),td=items('todo'),dn=items('dinner');
    const W=weekDays(S.week),WK=W.map(ymd);if(!WK.includes(S.selDay))S.selDay=WK.includes(today)?today:WK[0];
    $('#wstrip').innerHTML=W.map((d,i)=>{const k=WK[i],h=holidays(d.getFullYear())[k],sd=schoolDay(k),n=ev.filter(x=>occurs(x,k)).length+td.filter(x=>x.date===k).length;
      return `<button class="wd7${k===S.selDay?' sel':''}${k===today?' today':''}${i===6||h?' red':''}${sd&&sd.off?' fri':''}" data-sel="${k}" role="tab" aria-selected="${k===S.selDay}" aria-label="${longDate(k)}${n?', '+n+' ting':''}"><span class="l">${'MTOTFLS'[i]}</span><span class="n">${d.getDate()}</span><span class="dots">${n?'<i></i>'.repeat(Math.min(n,3)):''}</span></button>`}).join('');
    $('#calm').innerHTML=calmBox(W);
    $('#wstrip').querySelectorAll('[data-sel]').forEach(b=>b.onclick=()=>{S.selDay=b.dataset.sel;VIEWS.uke.paint();const s=$('#dd-'+S.selDay);if(s)window.scrollTo({top:s.getBoundingClientRect().top+window.scrollY-120,behavior:'smooth'})});if(S.cal==='dag'){$('#wstrip').innerHTML='';$('#calm').innerHTML=''}
    $('#days').innerHTML=W.map((d,i)=>{const k=ymd(d);if(S.cal==='dag'&&k!==S.selDay)return '';const e=ev.filter(x=>occurs(x,k)).sort((a,b)=>(a.time||'99').localeCompare(b.time||'99'));const t=td.filter(x=>x.date===k);const din=dn.find(x=>x.date===k);
      return `<section class="day ${k===today?'today':''}" id="dd-${k}"><button class="dayhead" data-add="${k}" aria-label="Legg til på ${DAYS[i]} ${d.getDate()}."><span><h3 style="${holidays(d.getFullYear())[k]?'color:var(--rose)':''}">${DAYS[i]}</h3>${holidays(d.getFullYear())[k]?`<span class="small" style="color:var(--rose);font-weight:700">${holidays(d.getFullYear())[k]}</span>`:''}${(()=>{const sd=schoolDay(k);return sd&&!holidays(d.getFullYear())[k]?`<span class="small sklabel">🎒 ${esc(sd.name)}</span>`:''})()}</span><span class="row" style="gap:10px"><span class="daydate ${i===6||holidays(d.getFullYear())[k]?'red':''}">${k===today?'I dag · ':''}${shortDate(d)}</span><span class="plus" aria-hidden="true">+</span></span></button><div class="daybody">
      ${jobLines(k).concat(leaveLines(k),turLines(k)).map(t=>`<div class="dinnerline">${t}</div>`).join('')}${homesOn(k).map(o=>`<div class="dinnerline">🏠 ${esc(mname(o.x.who))} hos <b>${esc(o.h.at)}</b></div>`).join('')}${bdayOn(k).map(b=>`<div class="dinnerline bdl">${bdayTxt(b,k)}</div>`).join('')}${din?`<div class="dinnerline">Middag <b>${esc(dinnerTitle(din))}</b></div>`:''}
      ${e.map(x=>`<div class="ev evcol" ${evStyle(x)}><span class="time">${esc(x.time||'')}</span><span class="txt">${evName(x,k)}${cmtBadge(x)}${x.repeat||x.remind||x.src?`<span class="muted small" style="display:block">${[x.src?'⇣ '+esc(x.srcName||'Kalender'):'',x.place?esc(x.place):'',x.repeat?'↻ '+repeatLabel(x):'',x.remind?'🔔 '+REMIND[x.remind]:''].filter(Boolean).join(' · ')}</span>`:''}</span>${(x.private?(x.vis==='opptatt'?workChip:privChip):chip(x.who))}<button class="x" data-ev="${x.id}" data-k="${k}" aria-label="Endre ${esc(x.text)}">⋯</button></div>`).join('')}
      ${t.map(x=>`<div class="ev ${x.done?'done':''}"><input type="checkbox" class="check" data-todo="${x.id}" ${x.done?'checked':''} aria-label="${esc(x.text)}" style="width:22px;height:22px"><span class="txt" style="${x.done?'text-decoration:line-through;color:var(--soft)':''}">${esc(x.text)}</span>${(x.private?(x.vis==='opptatt'?workChip:privChip):chip(x.who))}</div>`).join('')}
      <button class="addday" data-add="${k}">+ Legg til</button></div></section>`}).join('');
    $('#days').querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>eventSheet(b.dataset.add));
    $('#days').querySelectorAll('[data-ev]').forEach(b=>b.onclick=()=>eventActions(b.dataset.ev,b.dataset.k));
    $('#days').querySelectorAll('[data-todo]').forEach(c=>c.onchange=()=>toggleTodo(c.dataset.todo,c.checked));
  }},
handle:{
  mount(el){el.innerHTML=`<div class="sechead"><div><div class="eyebrow">Felles for hele familien</div><h2>Handleliste</h2></div></div>
    <form class="addrow" id="sf" style="margin-bottom:14px"><input class="input" id="si" placeholder="Hva trenger vi?" maxlength="60" aria-label="Ny vare" autocomplete="off"><button class="btn">Legg til</button></form>
    <div class="chips" id="sstap" style="margin:-4px 0 12px"></div><div id="slist"></div><div id="srest"></div><div id="sfoot" style="margin-top:12px"></div>`;
    $('#sf').onsubmit=e=>{e.preventDefault();const v=$('#si').value.trim();if(!v)return;$('#si').value='';safe(saveItem(uid(),{type:'shop',text:v,done:false,by:S.mid,at:Date.now()}));act(`la til «${v}» i handlelisten`)}},
  paint(){const all=items('shop').sort((a,b)=>(a.done-b.done)||(b.at-a.at));const done=all.filter(x=>x.done),open=all.filter(x=>!x.done),st=staples(),isSt=t=>st.some(y=>y.toLowerCase()===String(t).toLowerCase());
    const onList=t=>open.some(y=>y.text.toLowerCase()===t.toLowerCase()),miss=st.filter(t=>!onList(t));
    $('#sstap').innerHTML=st.length?`<span class="muted small" style="align-self:center">Faste varer:</span>${miss.map(t=>`<button class="fchip add" data-st="${esc(t)}">+ ${esc(t)}</button>`).join('')||'<span class="muted small" style="align-self:center">alle er på listen ✓</span>'}${miss.length>1?'<button class="fchip" id="stall">+ Alle</button>':''}`:open.length?'<span class="muted small">Tips: trykk ☆ på en vare dere kjøper ofte, så kan dere legge den til med ett trykk senere.</span>':'';
    const row=x=>{const m=member(x.by);return `<div class="item ${x.done?'done':''}"><input type="checkbox" class="check" data-id="${x.id}" ${x.done?'checked':''} aria-label="${esc(x.text)}"><div class="txt"><div class="main">${esc(x.text)}</div><div class="meta"><span class="dot" style="background:${m?m.color:'var(--soft)'};width:7px;height:7px"></span> ${esc(mname(x.by))}</div></div><button class="x" data-star="${esc(x.text)}" aria-label="${isSt(x.text)?'Ikke fast vare':'Gjør til fast vare'}" title="Fast vare">${isSt(x.text)?'★':'☆'}</button><button class="x" data-del="${x.id}" aria-label="Slett ${esc(x.text)}">×</button></div>`};
    const secs={};open.forEach(x=>{const n=shopSec(x.text);(secs[n]=secs[n]||[]).push(x)});const order=SHOP_SEC.map(s=>s[0]).concat('🛒 Annet');
    $('#slist').innerHTML=all.length?order.filter(n=>secs[n]).map(n=>`<div class="eyebrow" style="margin:10px 0 4px">${n}</div><div class="box" style="padding:4px 14px"><div class="list">${secs[n].map(row).join('')}</div></div>`).join('')+(done.length?`<div class="eyebrow" style="margin:14px 0 4px">Kjøpt</div><div class="box" style="padding:4px 14px"><div class="list">${done.map(row).join('')}</div></div>`:'')
      :'<div class="box"><p class="empty" style="padding:12px 0;margin:0">Listen er tom. Skriv inn det dere trenger over.</p></div>';
    const addShop=t=>{if(!onList(t))safe(saveItem(uid(),{type:'shop',text:t,done:false,by:S.mid,at:Date.now()}))};
    $('#sstap').querySelectorAll('[data-st]').forEach(b=>b.onclick=()=>addShop(b.dataset.st));{const a=$('#stall');if(a)a.onclick=()=>{miss.forEach(addShop);act(`la faste varer i handlelisten`)}}
    $('#slist').querySelectorAll('[data-star]').forEach(b=>b.onclick=()=>toggleStaple(b.dataset.star));
    $('#sfoot').innerHTML=done.length?`<button class="btn line block" id="clr">Fjern avkryssede (${done.length})</button>`:'';
    $('#slist').querySelectorAll('[data-id]').forEach(c=>c.onchange=()=>{const x=findItem(c.dataset.id);safe(saveItem(x.id,Object.assign({},x,{done:c.checked,doneBy:S.mid})));if(c.checked)act(`har kjøpt «${x.text}»`)});
    $('#slist').querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>{const x=findItem(b.dataset.del);safe(removeItem(x.id))});
    restKort($('#srest'),'liste');const c=$('#clr');if(c)c.onclick=()=>{done.forEach(x=>safe(removeItem(x.id)));act(`ryddet ${done.length} ${done.length===1?'vare':'varer'} fra handlelisten`)};
  }},
gjore:{
  mount(el){const w=weekDays(0);
    el.innerHTML=`<div class="sechead"><div><div class="eyebrow">Hver sin liste</div><h2>Gjøremål</h2></div></div>
    <div class="chips" id="tchips" style="margin-bottom:12px"></div>
    <form class="box stack" id="tf" style="margin-bottom:14px"><div class="field"><label for="tt">Nytt gjøremål</label><input class="input" id="tt" placeholder="F.eks. Rydde rommet" maxlength="80" autocomplete="off"></div>
    <div class="grid2"><div class="field"><label for="tw">For hvem</label><select class="select" id="tw">${whoOptions(S.todoWho==='alle'?S.mid:S.todoWho)}</select></div>
    <div class="field"><label for="td">Når</label><select class="select" id="td"><option value="">Ingen dag</option>${w.map(d=>`<option value="${ymd(d)}">${DAYS[(d.getDay()+6)%7]} ${d.getDate()}.</option>`).join('')}</select></div></div>
    ${photoField('tph')}${privBox('tp')}<button class="btn">Legg til</button></form>
    <div class="box" style="padding:4px 14px"><div class="list" id="tlist"></div></div>`;
    let tImg=null;bindPhotoField('tph',u=>tImg=u);
    $('#tf').onsubmit=e=>{e.preventDefault();const v=$('#tt').value.trim();if(!v)return;const pv=!!($('#tp')&&$('#tp').checked),who=pv?S.mid:$('#tw').value,date=$('#td').value;$('#tt').value='';if($('#tp'))$('#tp').checked=false;
      const d={type:'todo',text:v,who,date,done:false,by:S.mid,at:Date.now(),private:pv,owner:S.mid};if(tImg)d.img=tImg;tImg=null;$('#tphv').innerHTML='';$('#tph').textContent='📷 Legg til bilde';
      safe(saveItem(uid(),d));if(!pv)act(who===S.mid?`la til gjøremål: «${v}»`:`ga ${mname(who)} et gjøremål: «${v}»`)}},
  paint(){$('#tchips').innerHTML=[['alle','Alle']].concat(S.fam.members.map(m=>[m.id,m.name])).map(([id,n])=>{const m=member(id);return `<button class="fchip" data-w="${id}" aria-pressed="${S.todoWho===id}">${m?`<span class="dot" style="background:${m.color}"></span>`:''}${esc(n)}</button>`}).join('');
    $('#tchips').querySelectorAll('[data-w]').forEach(b=>b.onclick=()=>{S.todoWho=b.dataset.w;if(b.dataset.w!=='alle')$('#tw').value=b.dataset.w;VIEWS.gjore.paint()});
    const all=items('todo').filter(x=>S.todoWho==='alle'||x.who===S.todoWho).sort((a,b)=>(a.done-b.done)||((a.date||'9')).localeCompare(b.date||'9')||(b.at-a.at));
    $('#tlist').innerHTML=all.length?all.map(x=>`<div class="item ${x.done?'done':''}"><input type="checkbox" class="check" data-id="${x.id}" ${x.done?'checked':''} aria-label="${esc(x.text)}"><div class="txt"><div class="main">${esc(x.text)}</div><div class="meta">${x.private?'🔒 Privat · ':''}${S.todoWho==='alle'?esc(mname(x.who))+(x.date?' · ':''):''}${x.date?dayName(x.date)+' '+parseYmd(x.date).getDate()+'.':''}</div></div>${imgOk(x.img)?thumb(x):`<button class="x" data-addimg="${x.id}" aria-label="Legg til bilde">📷</button>`}<button class="x" data-del="${x.id}" aria-label="Slett ${esc(x.text)}">×</button></div>`).join(''):'<p class="empty" style="padding:12px 0">Ingen gjøremål her ennå.</p>';
    $('#tlist').querySelectorAll('[data-id]').forEach(c=>c.onchange=()=>toggleTodo(c.dataset.id,c.checked));
    $('#tlist').querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>safe(removeItem(b.dataset.del)));bindImgs($('#tlist'));
  }},
middag:{
  mount(el){const mo=new Date().getMonth();
    const mt=S.mtab||'tips';
    el.innerHTML=weekNav()+`<div class="box" style="padding:0" id="dlist"></div><button class="btn ghost block" id="ukeh" style="margin-top:10px" hidden>🛒 Lag handleliste for uka</button><div id="drest"></div>
    <div class="seg" role="tablist" style="margin-top:22px">${[['tips','Ukens tips'],['egne','Egne oppskrifter'],['mnd','Månedens']].map(([k,t])=>`<button data-mt="${k}" aria-pressed="${mt===k}">${t}</button>`).join('')}</div>
    <div data-mtp="tips" ${mt==='tips'?'':'hidden'}><p class="muted small" style="margin:12px 0 8px">Sju middager som deler på varene, så dere bruker opp det dere kjøper. Oppskriftene er til 4 personer.</p><div id="tipsdel"></div>
    <div class="box" style="padding:0" id="tips"></div><button class="btn block" id="tipsall" style="margin-top:10px">Legg tipsene inn på dagene som er tomme</button></div>
    <div data-mtp="egne" ${mt==='egne'?'':'hidden'}><p class="muted small" style="margin:12px 0 8px">Oppskrifter dere har lagret.</p>
    <button class="btn ghost block" id="imp" style="margin-bottom:10px">+ Hent oppskrift fra en nettside</button>
    <div class="rgrid" id="frec"></div></div>
    <div data-mtp="mnd" ${mt==='mnd'?'':'hidden'}><p class="muted small" style="margin:12px 0 8px">Fra SOGNI-planleggeren · ${MONTHS[mo]}</p>
    <div class="rgrid" id="mrec"></div><button class="link" id="allrec" style="margin-top:10px">Se alle 48 middager</button></div>`;
    el.querySelectorAll('[data-mt]').forEach(b=>b.onclick=()=>{S.mtab=b.dataset.mt;el.querySelectorAll('[data-mt]').forEach(x=>x.setAttribute('aria-pressed',x===b));el.querySelectorAll('[data-mtp]').forEach(p=>p.hidden=p.dataset.mtp!==S.mtab)});
    bindWeekNav();
    $('#mrec').innerHTML=R.map((r,i)=>[r,i]).filter(([r])=>r.m===mo+1).map(([r,i])=>recCard(r,i)).join('');
    $('#mrec').querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>recipeSheet(parseKey(b.dataset.r)));
    $('#imp').onclick=()=>importSheet();
    $('#allrec').onclick=()=>pickDinner(null)},
  paint(){const dn=items('dinner');const today=ymd(new Date());
    $('#dlist').innerHTML=weekDays(S.week).map((d,i)=>{const k=ymd(d),x=dn.find(y=>y.date===k);const rk=x?keyOf(x):null,r=rk!=null&&rec(rk);return `<button class="dinrow" data-k="${k}"><span class="d"><b>${DAYS[i]}</b><span>${k===today?'i dag':shortDate(d)}</span></span><span class="t">${x?`<b>${esc(dinnerTitle(x))}</b>${r?`<div class="muted small">${recMeta(r,rk)}</div>`:''}`:'<span class="none">+ Velg middag</span>'}</span></button>`}).join('');
    $('#dlist').querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>{const x=items('dinner').find(y=>y.date===b.dataset.k);const rk=x?keyOf(x):null;if(rk!=null&&rec(rk))recipeSheet(rk,b.dataset.k);else if(x)customDinnerSheet(x);else pickDinner(b.dataset.k)});
    {const u=$('#ukeh'),n=restPlan(S.week).l.filter(x=>x.d.date>=today).length;u.hidden=n<1;u.onclick=ukeHandle}restKort($('#drest'),'plan');
    const W=weekDays(S.week),T=ukensRetter(W),del=ukensDeling(T),dag=i=>DAYS[i].slice(0,3).toLowerCase();
    const felles=del.filter(x=>x.dager.length>1&&!x.rest);
    $('#tipsdel').innerHTML=felles.length?`<div class="box restbox" style="margin:0 0 10px"><div class="eyebrow">Dette bruker dere opp</div><ul class="restl">${felles.map(x=>`<li><b>${esc(x.v.l)}</b> <span class="muted small">${x.dager.map(d=>`${restTxt(x.v,behovAv(R[T[d]])[x.v.k])} ${DAYS[d].toLowerCase()}`).join(' + ')}</span></li>`).join('')}</ul></div>`:'';
    $('#tips').innerHTML=T.map((t,i)=>{const r=R[t],m=felles.filter(x=>x.dager.includes(i)).map(x=>`${restNavn(x.v)} (${x.dager.filter(d=>d!==i).map(dag).join(', ')})`);
      return `<div class="tiprow"><span class="d"><b>${DAYS[i].slice(0,3)}</b></span><button class="t" data-tr="${t}"><b>${esc(r.n)}</b><span class="muted small">${r.t} min${m.length?' · deler '+esc(m.length>1?m.slice(0,-1).join(', ')+' og '+m[m.length-1]:m[0]):''}</span></button><button class="btn sm ghost" data-tadd="${i}">Legg til</button></div>`}).join('');
    $('#tips').querySelectorAll('[data-tr]').forEach(b=>b.onclick=()=>recipeSheet(+b.dataset.tr));
    $('#tips').querySelectorAll('[data-tadd]').forEach(b=>b.onclick=()=>{const i=+b.dataset.tadd;dinDaySheet(R[T[i]].n,ymd(W[i]),k=>setDinner(k,{recipe:T[i]}))});
    const empty=W.map((d,i)=>i).filter(i=>ymd(W[i])>=today&&!dn.find(y=>y.date===ymd(W[i])));const ta=$('#tipsall');ta.hidden=!empty.length;
    ta.onclick=()=>{empty.forEach(i=>setDinner(ymd(W[i]),{recipe:T[i]}));toast(`${empty.length} ${empty.length===1?'middag':'middager'} er lagt inn`)};
    $('#frec').innerHTML=S.fr.length?S.fr.map(r=>recCard(r,'f:'+r.id)).join(''):'<p class="empty" style="margin:0">Ingen egne oppskrifter ennå. Hent en fra en nettside du liker.</p>';
    $('#frec').querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>recipeSheet(parseKey(b.dataset.r)))}
  },
idag:{
  mount(el){el.innerHTML='<div id="idag"></div>'},
  paint(){const now=new Date(),k=ymd(now),m=me(),h=now.getHours();
    const hi=h<10?'God morgen':h<17?'God dag':'God kveld';
    const ev=items('event').filter(x=>occurs(x,k)).sort((a,b)=>(a.time||'99').localeCompare(b.time||'99'));
    const din=items('dinner').find(x=>x.date===k);const rk=din?keyOf(din):null,r=rk!=null&&rec(rk);
    const shop=items('shop').filter(x=>!x.done).length;
    const mine=items('todo').filter(x=>!x.done&&x.who===S.mid).sort((a,b)=>(a.date||'9').localeCompare(b.date||'9')||(b.at-a.at)).slice(0,4);
    const hwOpen=featOn('lekser')?homework().filter(x=>!x.done):[],hwSoon=hwOpen.filter(x=>x.due&&x.due<=addDays(k,1));
    const sc=schoolCfg();let skole='',skoleSub='';
    if(sc&&SR[sc.kommune]){const sd=schoolDay(k),dow=(now.getDay()+6)%7;skole=sd?sd.name:dow>4?'Helg':'Vanlig skoledag';
      for(let i=1;i<200;i++){const d=addDays(k,i),x=schoolDay(d);if(x&&x.off&&!(sd&&sd.off&&x.name===sd.name)){skoleSub='Neste fri: '+x.name.toLowerCase()+' '+shortDate(parseYmd(d));break}}}
    else{skole='Ikke valgt';skoleSub='Velg kommune'}
    {const sn=schoolEvOn(k);if(sn.length){skoleSub=sn.map(x=>schoolWho(x)).filter(Boolean).join(', ')||skole;skole=sn.map(x=>'🏫 '+x.text).join(', ')}else if(skole==='Ikke valgt'){skole='Vanlig dag';skoleSub='Trykk for å legge til'}}
    const soon=[];for(let i=1;i<=7&&soon.length<5;i++){const d=addDays(k,i);items('event').filter(x=>occurs(x,d)).sort((a,b)=>(a.time||'99').localeCompare(b.time||'99')).forEach(x=>{if(soon.length<5)soon.push([d,x])})}
    const evRow=(x,d)=>`<button class="card evc evcol" ${evStyle(x)} data-ev="${x.id}" data-k="${d}"><span class="t">${x.time?esc(x.time):'Hele<small>dagen</small>'}</span><span class="b"><b>${evName(x,d)}${cmtBadge(x)}</b><span class="meta">${(x.private?(x.vis==='opptatt'?workChip:privChip):chip(x.who))}${x.src?`<span class="tag">fra ${esc(x.srcName||'kalender')}</span>`:''}${x.place?`<span>${esc(x.place)}</span>`:''}</span></span></button>`;
    $('#idag').innerHTML=`
    <div class="greet"><div style="min-width:0"><div class="eyebrow">${dayName(k)} ${now.getDate()}. ${MONTHS[now.getMonth()]} · uke ${isoWeek(now)}</div><h2 class="big">${hi}, ${esc((m&&m.name||'').split(' ')[0])}</h2></div>
      <div class="fam">${S.fam.members.slice(0,6).map(x=>`<span class="avatar av-sm" style="background:${x.color}" title="${esc(x.name)}">${esc(initials(x.name))}</span>`).join('')}</div></div>
    <section class="sec"><div class="lab"><span>Dette skjer i dag</span><button class="lnk" id="tnew">+ Ny avtale</button></div>
      <div class="stack">${ev.length?ev.map(x=>evRow(x,k)).join(''):'<div class="card muted">Ingen avtaler i dag.</div>'}</div></section>
    <button class="card hero" id="tdin" style="margin-top:12px"><span class="eyebrow">Middag i dag</span>${din?`<span class="ttl">${esc(dinnerTitle(din))}</span>${r?`<span class="muted small">${recMeta(r,rk)}</span>`:''}`:`<span class="ttl">Ingen middag valgt ennå</span><span class="small cta">Trykk for å velge</span>`}</button>
    ${turCards(true)}
    ${babyCard()}
    ${featOn('tohjem')?homesToday(k):''}
    ${remindCard()}
    ${pushCard()}
    ${featOn('utstyr')?gearCard():''}
    ${featOn('lekser')&&hwSoon.length?`<section class="sec"><div class="lab"><span>Lekser til i morgen</span><button class="lnk" id="thw2">Alle</button></div><div class="card" style="padding:4px 14px"><div class="list">${hwSoon.map(x=>`<div class="item"><input type="checkbox" class="check" data-thw="${x.id}" aria-label="${esc(x.text)}"><div class="txt"><div class="main">${x.subj?`<b>${esc(x.subj)}:</b> `:''}${esc(x.text)}</div><div class="meta">${esc(mname(x.who))}</div></div></div>`).join('')}</div></div></section>`:''}
    ${pushAskOk()?'':tipCard()}
    ${jobLines(k).length?`<section class="sec"><div class="lab"><span>Jobb og reiser</span><button class="lnk" id="tjob">Endre</button></div><div class="card" style="gap:4px">${jobLines(k).map(t=>`<span>${t}</span>`).join('')}</div></section>`:''}
    ${featOn('bursdager')?(()=>{const l=bdays().map(x=>[x,nextBday(x,k)]).filter(([,n])=>n.days<=14).sort((a,b)=>a[1].days-b[1].days);return l.length?`<section class="sec"><div class="lab"><span>Bursdager</span></div><div class="stack">${l.map(([x,n])=>`<button class="card bday" data-hb="1"><span class="cd"><b>${n.days===0?'🎉':n.days}</b><small>${n.days===0?'i dag':n.days===1?'dag':'dager'}</small></span><span class="tx"><b>${esc(x.text)}${n.age!=null?` fyller ${n.age}`:''}</b><small>${parseYmd(n.k).getDate()}. ${MONTHS[parseYmd(n.k).getMonth()]} · ${daysTxt(n.days)}</small></span></button>`).join('')}</div></section>`:''})():''}
    ${!featOn('aarshjul')?'':seasonNow(k).map(se=>`<button class="card hub" data-sea="${se[0]}" style="margin-top:12px"><span class="hi emo">${se[4]}</span><span class="tx"><b>Snart tid for ${se[1].toLowerCase()}</b><small>Trykk for en ferdig huskeliste</small></span><span class="go">›</span></button>`).join('')}
    <section class="sec mini">
      ${featOn('skole')||!featOn('lekser')?`<button class="card" id="tsk"><span class="k">Skolen</span><span class="v">${esc(skole)}</span><span class="muted small">${esc(skoleSub)}</span></button>`:`<button class="card" id="thw"><span class="k">Lekser</span><span class="v">${hwOpen.length?hwOpen.length+(hwOpen.length===1?' lekse':' lekser'):'Ingen'}</span><span class="muted small">${hwOpen.length?'Trykk for å se':'Alt er gjort'}</span></button>`}
      <button class="card" id="tshop"><span class="k">Handleliste</span><span class="v">${shop?shop+(shop===1?' vare':' varer'):'Tom'}</span><span class="muted small">${shop?'Trykk for å se listen':'Ingenting å kjøpe'}</span></button>
    </section>
    ${soon.length?`<section class="sec"><div class="lab"><span>Kommende dager</span><button class="lnk" id="tcal">Kalender</button></div><div class="stack">${soon.map(([d,x])=>`<button class="card evc evcol" ${evStyle(x)} data-ev="${x.id}" data-k="${d}"><span class="t">${dayName(d).slice(0,3)}<small>${parseYmd(d).getDate()}.</small></span><span class="b"><b>${evName(x,d)}${cmtBadge(x)}</b><span class="meta">${x.time?esc(x.time)+' · ':''}${(x.private?(x.vis==='opptatt'?workChip:privChip):chip(x.who))}</span></span></button>`).join('')}</div></section>`:''}
    <section class="sec"><div class="lab"><span>Dine gjøremål</span><button class="lnk" id="tall">Alle</button></div>
      <div class="card" style="padding:4px 14px"><div class="list">${mine.length?mine.map(x=>`<div class="item"><input type="checkbox" class="check" data-todo="${x.id}" aria-label="${esc(x.text)}"><div class="txt"><div class="main">${esc(x.text)}</div>${x.date?`<div class="meta">${dayName(x.date)} ${parseYmd(x.date).getDate()}.</div>`:''}</div></div>`).join(''):'<p class="empty" style="padding:10px 0;margin:0">Ingen gjøremål på deg nå.</p>'}</div></div></section>
    ${!appCfg()&&!ls.get('sogni_simp_off',false)?`<div class="card hub" style="margin-top:12px"><button class="plain row" id="tsimp" style="gap:12px;align-items:center;flex:1;text-align:left"><span class="hi emo">✨</span><span class="tx"><b>Gjør appen enklere</b><small>Velg hva dere bruker, så skjules resten</small></span></button><button class="x" id="tsimpx" aria-label="Skjul">×</button></div>`:''}
    ${!isStandalone()&&!ls.get('sogni_hs_off',false)?`<div class="card hub" style="margin-top:12px"><button class="plain row" id="ths" style="gap:12px;align-items:center;flex:1;text-align:left"><span class="hi emo">📱</span><span class="tx"><b>Legg SOGNI på hjemskjermen</b><small>Så åpner du appen med ett trykk</small></span></button><button class="x" id="thsx" aria-label="Skjul">×</button></div>`:''}
    ${S.fam.members.filter(x=>x.user_id).length<2?`<button class="card hub" id="tinv" style="margin-top:12px"><span class="hi">${HI.people}</span><span class="tx"><b>Få med familien</b><small>Send en invitasjon på SMS eller Messenger</small></span><span class="go" aria-hidden="true">›</span></button>`:''}`;
    const el=$('#idag');
    // Kortere I dag: maks 5 kort, resten bak «Vis mer». Bare ett tips-/forslagskort om gangen, nederst.
    {const bl=[...el.children].slice(1),isPromo=b=>b.matches('.tip')||!!b.querySelector('#tsimp,#ths')||b.id==='tinv';
      const promos=bl.filter(isPromo),main=bl.filter(b=>!isPromo(b));promos.slice(1).forEach(b=>b.remove());
      if(main.length>5){const rest=main.slice(5);if(!S.tmore)rest.forEach(b=>b.hidden=true);
        const mb=document.createElement('button');mb.className='btn ghost block';mb.id='tmore';mb.style.marginTop='12px';
        mb.textContent=S.tmore?'Vis mindre':`Vis mer (${rest.length})`;mb.onclick=()=>{S.tmore=!S.tmore;paint()};(S.tmore?rest[rest.length-1]:main[4]).after(mb)}
      if(promos[0])el.appendChild(promos[0])}
    el.querySelectorAll('[data-ev]').forEach(b=>b.onclick=()=>eventActions(b.dataset.ev,b.dataset.k));
    el.querySelectorAll('[data-todo]').forEach(c=>c.onchange=()=>toggleTodo(c.dataset.todo,c.checked));
    $('#tdin').onclick=()=>{if(!din)pickDinner(k);else if(rk!=null&&r)recipeSheet(rk,k);else customDinnerSheet(din)};
    $('#tnew').onclick=()=>eventSheet(k);{const a=$('#ths');if(a)a.onclick=homeScreenSheet;const x=$('#thsx');if(x)x.onclick=()=>{ls.set('sogni_hs_off',true);paint()}}const ti=$('#tinv');if(ti)ti.onclick=shareInvite;bindTake(el);bindReq(el);bindBabyCard(el);bindTurCards(el);el.querySelectorAll('[data-goc]').forEach(b=>b.onclick=()=>{S.hub='tohjem';S.hchild=b.dataset.goc;setTab('hjem')});el.querySelectorAll('[data-sea]').forEach(b=>b.onclick=()=>useSeason(b.dataset.sea));el.querySelectorAll('[data-hb]').forEach(b=>b.onclick=()=>{S.hub='bursdager';setTab('hjem')});
    {const a=$('#tsk');if(a)a.onclick=()=>schoolSheet(k)}[$('#thw'),$('#thw2')].forEach(b=>{if(b)b.onclick=()=>{S.hub='lekser';setTab('hjem')}});{const j=$('#tjob');if(j)j.onclick=()=>{S.hub='turnus';setTab('hjem')}}
    el.querySelectorAll('[data-thw]').forEach(c=>c.onchange=()=>{const x=findItem(c.dataset.thw);if(x){safe(saveItem(x.id,Object.assign({},x,{done:true,at:Date.now()})));act(`krysset av leksen «${x.text}»`)}});
    bindTip(el);bindPushCard();bindRemind(el);{const a=$('#tsimp');if(a)a.onclick=()=>wizard(3);const x=$('#tsimpx');if(x)x.onclick=()=>{ls.set('sogni_simp_off',true);paint()}}
    $('#tshop').onclick=()=>{S.listSeg='handle';setTab('lister')};
    $('#tall').onclick=()=>{S.listSeg='gjore';setTab('lister')};
    const tc=$('#tcal');if(tc)tc.onclick=()=>{S.cal='uke';S.week=0;setTab('uke')};
  }},
lister:{
  mount(el){const n=items('shop').filter(x=>!x.done).length,t=items('todo').filter(x=>!x.done).length;
    el.innerHTML=`<div class="sechead"><div><div class="eyebrow">Lister</div><h2>Familiens lister</h2></div></div>
    <div class="seg seg3" role="tablist">${[['handle','Handleliste'],['gjore','Gjøremål'],['pakk','Pakkeliste'],['notater','Notater'],['gaver','Gaver']].filter(([k])=>k!=='pakk'||featOn('pakk')||featOn('aarshjul')||S.listSeg==='pakk').map(([k,l])=>`<button data-ls="${k}" aria-pressed="${S.listSeg===k}">${l}</button>`).join('')}</div><div id="lsub"></div>`;
    el.querySelectorAll('[data-ls]').forEach(b=>b.onclick=()=>{S.listSeg=b.dataset.ls;setTab('lister')});
    VIEWS[S.listSeg].mount($('#lsub'))},
  paint(){VIEWS[S.listSeg].paint()}},
pakk:{
  mount(el){el.innerHTML=`<div id="paar"></div><div class="chips" id="pchips" style="margin-bottom:12px"></div><div id="pbody"></div>`},
  paint(){aarBox($('#paar'));const lists=packLists();if(!lists.find(l=>l.id===S.pack))S.pack=lists.length?lists[0].id:null;
    const sugg=Object.keys(PACK_TPL).filter(n=>!lists.some(l=>l.text.toLowerCase()===n.toLowerCase()));
    $('#pchips').innerHTML=lists.map(l=>`<button class="fchip" data-pl="${l.id}" aria-pressed="${l.id===S.pack}">${l.private?'🔒 ':''}${esc(l.text)}</button>`).join('')
      +sugg.map(n=>`<button class="fchip add" data-pt="${esc(n)}">+ ${esc(n)}</button>`).join('')+`<button class="fchip add" id="pnew">+ Ny pakkeliste</button>`;
    $('#pchips').querySelectorAll('[data-pl]').forEach(b=>b.onclick=()=>{S.pack=b.dataset.pl;VIEWS.pakk.paint()});
    $('#pchips').querySelectorAll('[data-pt]').forEach(b=>b.onclick=()=>newPack(b.dataset.pt,PACK_TPL[b.dataset.pt]));
    $('#pnew').onclick=()=>sheet(`<h2>Ny pakkeliste</h2><form class="stack" id="pnf" style="margin-top:10px"><div class="field"><label for="pnn">Hva skal dere pakke til?</label><input class="input" id="pnn" required maxlength="40" placeholder="F.eks. Skitur eller Syden"></div><button class="btn block">Lag listen</button></form>`,()=>{$('#pnf').onsubmit=e=>{e.preventDefault();const n=$('#pnn').value.trim();if(n){closeSheet();newPack(n,[])}}});
    const l=lists.find(x=>x.id===S.pack);
    if(!l){$('#pbody').innerHTML=`<div class="card muted">Lag en pakkeliste én gang, og bruk den hver gang dere skal på tur. Trykk på et av forslagene over for å starte med en ferdig liste du kan endre.</div>`;return}
    const its=l.list||[],done=its.filter(x=>x.d).length;
    $('#pbody').innerHTML=`<div class="row between" style="margin:0 0 10px;gap:8px"><span class="muted small">${done} av ${its.length} krysset av${l.private?' · 🔒 bare du ser denne':''}</span>${canVis(l)?`<button class="btn sm ghost" id="pvis">${l.private?'👨‍👩‍👧 Del med familien':'🔒 Gjør privat'}</button>`:''}</div>
      <form class="addrow" id="paf" style="margin-bottom:12px"><input class="input" id="pai" placeholder="Legg til i ${esc(l.text.toLowerCase())}-listen" maxlength="60" autocomplete="off" aria-label="Ny ting å pakke"><button class="btn">Legg til</button></form>
      <div class="card" style="padding:4px 14px"><div class="list">${its.length?its.map((x,i)=>`<div class="item ${x.d?'done':''}"><input type="checkbox" class="check" data-pi="${i}" ${x.d?'checked':''} aria-label="${esc(x.t)}"><div class="txt"><div class="main">${esc(x.t)}</div></div><button class="x" data-px="${i}" aria-label="Fjern ${esc(x.t)}">×</button></div>`).join(''):'<p class="empty" style="padding:10px 0;margin:0">Listen er tom. Skriv inn det dere pleier å ta med.</p>'}</div></div>
      <div class="stack" style="margin-top:12px">${done?'<button class="btn line block" id="preset">Start på nytt (fjern alle kryss)</button>':''}<button class="link" id="pdel" style="align-self:center">Slett pakkelisten</button></div>`;
    const put=list=>savePack(l,list);
    const pv=$('#pvis');if(pv)pv.onclick=async()=>{const priv=!l.private;try{const nid=await saveVis(l,Object.assign({},l,priv?{private:true,owner:S.mid}:{private:false,owner:null},{at:Date.now()}));if(nid)S.pack=nid;toast(priv?'Nå er det bare du som ser denne listen.':'Nå ser hele familien listen.')}catch(e){toast('Ble ikke lagret. Prøv igjen.')}};
    $('#paf').onsubmit=e=>{e.preventDefault();const v=$('#pai').value.trim();if(!v)return;put(its.concat({t:v.slice(0,60),d:false}))};
    $('#pbody').querySelectorAll('[data-pi]').forEach(c=>c.onchange=()=>put(its.map((x,i)=>i===+c.dataset.pi?{t:x.t,d:c.checked}:x)));
    $('#pbody').querySelectorAll('[data-px]').forEach(b=>b.onclick=()=>put(its.filter((x,i)=>i!==+b.dataset.px)));
    const r=$('#preset');if(r)r.onclick=()=>{put(its.map(x=>({t:x.t,d:false})));act(`startet pakkelisten «${l.text}» på nytt`)};
    $('#pdel').onclick=()=>sheet(`<h2>Slette «${esc(l.text)}»?</h2><p class="muted">Listen blir borte for hele familien.</p><div class="stack"><button class="btn block" id="pdy">Ja, slett</button><button class="btn line block" id="pdn">Avbryt</button></div>`,()=>{$('#pdn').onclick=closeSheet;$('#pdy').onclick=()=>{safe(removeItem(l.id));S.pack=null;closeSheet()}});
  }},
notater:{
  mount(el){el.innerHTML=`<div class="addrow" style="margin-bottom:12px"><input class="input" id="nq" type="search" placeholder="Søk i notater" aria-label="Søk i notater" autocomplete="off"><button class="btn" id="nnew">+ Nytt</button></div><div class="stack" id="nlist"></div>`;
    $('#nq').oninput=()=>VIEWS.notater.paint();$('#nnew').onclick=()=>noteSheet()},
  paint(){const q=($('#nq').value||'').trim().toLowerCase();const all=items('note').filter(x=>!x.kind).filter(x=>!q||(x.text+' '+(x.body||'')).toLowerCase().includes(q)).sort((a,b)=>(b.at||0)-(a.at||0));
    $('#nlist').innerHTML=all.length?all.map(x=>`<button class="card note" data-n="${x.id}"><b>${x.private?'🔒 ':''}${esc(x.text)}</b>${x.body?`<span>${esc(x.body)}</span>`:''}<span class="muted small">${esc(mname(x.by))} · ${ago(x.at)}</span></button>`).join(''):`<div class="card muted">${q?'Fant ingen notater.':'Ingen notater ennå. Her kan dere samle julegaveønsker, koder, størrelser og annet dere vil huske.'}</div>`;
    $('#nlist').querySelectorAll('[data-n]').forEach(b=>b.onclick=()=>noteSheet(findItem(b.dataset.n)))}},
gaver:{
  mount(el){el.innerHTML=`<div class="chips" id="gchips" style="margin-bottom:12px"></div><div id="gbody"></div>`},
  paint(){const lists=giftLists();if(!lists.find(l=>l.id===S.gift))S.gift=lists.length?lists[0].id:null;
    const jul='Julegaver '+giftYear(),src=giftNote();
    $('#gchips').innerHTML=lists.map(l=>`<button class="fchip" data-gl="${l.id}" aria-pressed="${l.id===S.gift}">${l.private?'🔒 ':''}${esc(l.text)}</button>`).join('')
      +(lists.some(l=>l.text.toLowerCase()===jul.toLowerCase())?'':`<button class="fchip add" data-gt="${esc(jul)}">+ ${esc(jul)}</button>`)+`<button class="fchip add" id="gnew">+ Ny gaveliste</button>`;
    $('#gchips').querySelectorAll('[data-gl]').forEach(b=>b.onclick=()=>{S.gift=b.dataset.gl;VIEWS.gaver.paint()});
    $('#gchips').querySelectorAll('[data-gt]').forEach(b=>b.onclick=()=>newGift(b.dataset.gt,[]));
    $('#gnew').onclick=()=>sheet(`<h2>Ny gaveliste</h2><form class="stack" id="gnf" style="margin-top:10px"><div class="field"><label for="gnn">Hva er gavene til?</label><input class="input" id="gnn" required maxlength="40" placeholder="F.eks. Bursdag til Emma eller Bryllup"></div><button class="btn block">Lag listen</button></form>`,()=>{$('#gnf').onsubmit=e=>{e.preventDefault();const n=$('#gnn').value.trim();if(n){closeSheet();newGift(n,[])}}});
    const l=lists.find(x=>x.id===S.gift);
    const imp=src&&!lists.some(x=>x.from===src.id)?`<div class="card" style="margin-bottom:12px"><p style="margin:0 0 10px">Du har notatet <b>«${esc(src.text)}»</b>. Vil du gjøre det om til en gaveliste med avkrysning? Notatet blir liggende som det er.</p><button class="btn block" id="gimp">Lag gaveliste fra notatet</button></div>`:'';
    if(!l){$('#gbody').innerHTML=imp+`<div class="card muted">Skriv hvem gaven er til og hva du skal kjøpe. Kryss av når den er kjøpt. Gavelistene er bare synlige for deg, så ingen i familien ser hva de får.</div>`;bindGiftImp(src);return}
    const its=l.list||[],done=its.filter(x=>x.d).length,names=[...new Set(S.fam.members.map(m=>m.name).concat(giftLists().flatMap(x=>(x.list||[]).map(y=>y.n))).filter(Boolean))];
    $('#gbody').innerHTML=imp+`<div class="row between" style="margin:0 0 10px;gap:8px"><span class="muted small">${done} av ${its.length} kjøpt${l.private?' · 🔒 bare du ser denne':''}</span>${canVis(l)?`<button class="btn sm ghost" id="gvis">${l.private?'👨‍👩‍👧 Del med familien':'🔒 Gjør privat'}</button>`:''}</div>
      <form class="stack" id="gaf" style="margin-bottom:12px;gap:8px"><div class="row" style="gap:8px"><input class="input" id="gan" style="flex:2;min-width:0" placeholder="Til hvem?" maxlength="40" autocomplete="off" list="gnames" aria-label="Til hvem"><input class="input" id="gag" style="flex:3;min-width:0" placeholder="Hva skal du kjøpe?" maxlength="80" autocomplete="off" aria-label="Gave"></div><datalist id="gnames">${names.map(n=>`<option value="${esc(n)}">`).join('')}</datalist><button class="btn block">Legg til</button></form>
      <div class="card" style="padding:4px 14px"><div class="list">${its.length?its.map((x,i)=>`<div class="item ${x.d?'done':''}"><input type="checkbox" class="check" data-gi="${i}" ${x.d?'checked':''} aria-label="${esc((x.n?x.n+': ':'')+x.t)}"><button class="txt gtxt" data-ge="${i}"><div class="main">${x.n?`<b>${esc(x.n)}</b>`:''}${x.n&&x.t?' – ':''}${esc(x.t)}</div></button><button class="x" data-gx="${i}" aria-label="Fjern ${esc(x.t||x.n)}">×</button></div>`).join(''):'<p class="empty" style="padding:10px 0;margin:0">Listen er tom. Skriv navnet og gaven over.</p>'}</div></div>
      <div class="stack" style="margin-top:12px"><button class="link" id="gdel" style="align-self:center">Slett gavelisten</button></div>`;
    const put=list=>saveGift(l,list);
    bindGiftImp(src);
    const gv=$('#gvis');if(gv)gv.onclick=async()=>{const priv=!l.private;try{const nid=await saveVis(l,Object.assign({},l,priv?{private:true,owner:S.mid}:{private:false,owner:null},{at:Date.now()}));if(nid)S.gift=nid;toast(priv?'Nå er det bare du som ser gavelisten.':'Nå ser hele familien gavelisten. Pass på at ingen ser sin egen gave!')}catch(e){toast('Ble ikke lagret. Prøv igjen.')}};
    $('#gaf').onsubmit=e=>{e.preventDefault();const n=$('#gan').value.trim(),t=$('#gag').value.trim();if(!n&&!t)return;put(its.concat({n:n.slice(0,40),t:t.slice(0,80),d:false}));setTimeout(()=>{const f=$('#gan');if(f)f.focus()},50)};
    $('#gbody').querySelectorAll('[data-gi]').forEach(c=>c.onchange=()=>put(its.map((x,i)=>i===+c.dataset.gi?Object.assign({},x,{d:c.checked}):x)));
    $('#gbody').querySelectorAll('[data-gx]').forEach(b=>b.onclick=()=>put(its.filter((x,i)=>i!==+b.dataset.gx)));
    $('#gbody').querySelectorAll('[data-ge]').forEach(b=>b.onclick=()=>{const i=+b.dataset.ge,x=its[i];sheet(`<h2>Endre gave</h2><form class="stack" id="gef" style="margin-top:10px"><div class="field"><label for="gen">Til hvem?</label><input class="input" id="gen" maxlength="40" value="${esc(x.n||'')}" list="gnames"></div><div class="field"><label for="geg">Gave</label><input class="input" id="geg" maxlength="80" value="${esc(x.t||'')}"></div><button class="btn block">Lagre</button></form>`,()=>{$('#gef').onsubmit=e=>{e.preventDefault();const n=$('#gen').value.trim(),t=$('#geg').value.trim();if(!n&&!t)return;closeSheet();put(its.map((y,j)=>j===i?Object.assign({},y,{n:n.slice(0,40),t:t.slice(0,80)}):y))}})});
    $('#gdel').onclick=()=>sheet(`<h2>Slette «${esc(l.text)}»?</h2><p class="muted">${l.private?'Listen blir borte.':'Listen blir borte for hele familien.'}</p><div class="stack"><button class="btn block" id="gdy">Ja, slett</button><button class="btn line block" id="gdn">Avbryt</button></div>`,()=>{$('#gdn').onclick=closeSheet;$('#gdy').onclick=()=>{safe(removeItem(l.id));S.gift=null;closeSheet()}});
  }},
hjem:{
  mount(el){el.innerHTML='<div id="hjem"></div>'},
  paint(){const el=$('#hjem');
    if(!S.hub||S.hub.startsWith('g:')){hjemGroups(el);return}
    const grp=HGROUPS.find(g=>g.items.includes(S.hub));
    const back=`<button class="back" id="hback">‹ ${grp?grp.name:'Hjem'}</button>`;
    if(S.hub==='familie'){const own=S.fam.owner===(USER&&USER.id);el.innerHTML=back+`<div class="sechead"><div><div class="eyebrow">Hjem</div><h2>${esc(S.fam.name||'Familien')}</h2></div>${own?'<button class="btn sm ghost" id="fren">Endre navn</button>':''}</div><div class="stack">
      <div class="box stack" style="gap:8px"><div class="eyebrow">Familiekode</div><div class="row between"><span class="code">${esc(S.fam.code)}</span><button class="btn sm ghost" id="cp">Kopier</button></div>
        <p class="muted small" style="margin:0">Trykk på knappen og velg SMS, Messenger eller WhatsApp. De andre trykker på lenken, logger inn med e-posten sin og er med i familien.</p><button class="btn block" id="inv">📨 Send invitasjon til familien</button></div>
      ${S.fam.members.filter(m=>m.user_id).length<=1?`<div class="box stack" style="gap:8px"><b>Skulle du egentlig være med i familien til noen andre?</b><p class="muted small" style="margin:0">Har mannen din, kona di eller en annen voksen allerede laget familien deres i SOGNI, bør dere være i samme familie. Da ser dere den samme kalenderen.</p><button class="btn ghost block" id="joinOther">Bli med i en annen familie</button></div>`:''}
      <div class="box" style="padding:4px 14px"><div class="list">${S.fam.members.map(m=>`<div class="item" data-me="${m.id}" style="cursor:pointer"><span class="avatar" style="background:${m.color};width:36px;height:36px">${esc(initials(m.name))}</span><div class="txt"><div><b>${esc(m.name)}</b>${m.id===S.mid?' <span class="muted small">(deg)</span>':''}${m.user_id?'':' <span class="muted small">· uten egen innlogging</span>'}</div><div class="meta">${isAdult(m)?'Voksen':'Barn'}${ageOf(m)?', '+ageOf(m):''} · ${items('todo').filter(t=>t.who===m.id&&!t.done).length} åpne gjøremål</div></div><button class="btn sm ghost" data-me="${m.id}" aria-label="Endre ${esc(m.name)}">Endre</button></div>`).join('')}</div></div>
      <button class="btn ghost block" id="addm">+ Legg til barn eller person uten mobil</button></div>`;
      $('#cp').onclick=async()=>{try{await navigator.clipboard.writeText(S.fam.code);toast('Koden er kopiert')}catch(e){toast('Koden er '+esc(S.fam.code))}};
      $('#inv').onclick=shareInvite;if($('#joinOther'))$('#joinOther').onclick=joinOtherSheet;
      {const fr=$('#fren');if(fr)fr.onclick=()=>famRenameSheet()}
      $('#addm').onclick=addMemberSheet;el.querySelectorAll('[data-me]').forEach(b=>b.onclick=e=>{e.stopPropagation();memberSheet(b.dataset.me)})}
    else if(S.hub==='skole'){el.innerHTML=back+`<div class="sechead"><div><div class="eyebrow">Hjem</div><h2>Skoleruta</h2></div></div>${schoolBox()}`;bindSchool()}
    else if(S.hub==='kalendere'){el.innerHTML=back+`<div class="sechead"><div><div class="eyebrow">Hjem</div><h2>Kalendere</h2></div></div><div class="stack">${calFeedBox()}${feedsBox()}
      <div class="box stack" style="gap:8px"><div class="eyebrow">Kalenderfil</div><b>Google, Samsung og iPhone</b>
      <p class="small" style="margin:0">Hent avtaler fra en kalenderfil, for eksempel fra skolen eller idrettslaget. For å sende en avtale til din egen kalender, trykker du ⋯ på avtalen og velger «Legg i Google-kalenderen».</p>
      <button class="btn line block" id="ics">Hent avtaler fra kalenderfil</button></div></div>`;bindFeeds();bindCalFeed();$('#ics').onclick=importCalSheet}
    else if(S.hub==='rutiner'||S.hub==='oppgaver'||S.hub==='barnapp'){S.bseg=S.hub;S.hub='barnas';paint();return}
    else if(S.hub==='barnas'){barnasPage(el,back)}
    else if(S.hub==='data'){dataPage(el,back)}
    else if(S.hub==='widget'){widgetPage(el,back)}
    else if(S.hub==='aarshjul'){S.hub=null;S.listSeg='pakk';setTab('lister');return}
    else if(S.hub==='varsler'){pushPage(el,back)}
    else if(S.hub==='turnus'){jobPage(el,back)}
    else if(S.hub==='onsker'){wishPage(el,back)}
    else if(S.hub==='info'){infoPage(el,back)}
    else if(S.hub==='tohjem'){homesPage(el,back)}
    else if(S.hub==='lekser'){hwPage(el,back)}
    else if(S.hub==='frister'){billPage(el,back)}
    else if(S.hub==='utstyr'){gearPage(el,back)}
    else if(S.hub==='kjoring'){carpoolPage(el,back)}
    else if(S.hub==='baby'){babyPage(el,back)}
    else if(S.hub==='turer'){turPage(el,back)}
    else if(S.hub==='endre'){editAllPage(el,back)}
    else if(S.hub==='bursdager'){const l=bdays().map(x=>[x,nextBday(x)]).sort((a,b)=>a[1].days-b[1].days);
      el.innerHTML=back+`<div class="sechead"><div><div class="eyebrow">Hjem</div><h2>Bursdager</h2></div></div>${partiesHtml()}<div class="eyebrow" style="margin:4px 0 8px">Bursdager å huske</div><button class="btn block" id="badd" style="margin-bottom:12px">+ Legg til bursdag</button>
      <div class="stack">${l.length?l.map(([x,n])=>`<button class="card bday" data-b="${x.id}"><span class="cd"><b>${n.days===0?'🎉':n.days}</b><small>${n.days===0?'i dag':n.days===1?'dag':'dager'}</small></span><span class="tx"><b>${esc(x.text)}</b><small>${parseYmd(n.k).getDate()}. ${MONTHS[parseYmd(n.k).getMonth()]}${n.age!=null?` · fyller ${n.age}`:''} · ${daysTxt(n.days)}</small></span></button>`).join(''):'<div class="card muted">Ingen bursdager ennå. Legg inn familie og venner, så ser dere hvem som har bursdag snart. Bursdagene vises også i kalenderen hvert år.</div>'}</div>`;
      $('#badd').onclick=()=>bdaySheet();$('#ivnew').onclick=inviteSheet;el.querySelectorAll('[data-party]').forEach(b=>b.onclick=()=>partySheet(findItem(b.dataset.party)));el.querySelectorAll('[data-b]').forEach(b=>b.onclick=()=>bdaySheet(findItem(b.dataset.b)))}
    else if(window.KJOP&&KJOP.on()){KJOP.page(el,back)}
    else{const c=famCount(),ea=Math.max(0,c.a-PRICE.adults),ek=Math.max(0,c.k-PRICE.kids);el.innerHTML=back+`<div class="sechead"><div><div class="eyebrow">Hjem</div><h2>Abonnement</h2></div></div>
      <div class="box stack" style="gap:10px"><div class="row between"><div><span class="price">${priceFor()} kr</span> <span class="muted">/ mnd</span></div><button class="btn sm ghost" id="up">Se prisen</button></div>
      <div class="small">${PRICE.base} kr for ${PRICE.adults} voksne og ${PRICE.kids} barn${ea?` + ${ea} ${ea===1?'ekstra voksen':'ekstra voksne'} à ${PRICE.extraAdult} kr`:''}${ek?` + ${ek} ekstra barn à ${PRICE.extraKid} kr`:''} · ${c.a} ${c.a===1?'voksen':'voksne'} og ${c.k} barn i familien</div></div>`;$('#up').onclick=()=>upgradeSheet()}
    $('#hback').onclick=()=>{const g=HGROUPS.find(g=>g.items.includes(S.hub));S.hub=g?'g:'+g.k:null;S.hchild=null;paint();window.scrollTo(0,0)}
  }}
};
const HI={bell:'<svg viewBox="0 0 24 24"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/></svg>',wheel:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="2"/><path d="M12 3.5V10M12 14v6.5M3.5 12H10M14 12h6.5M6 6l4.6 4.6M13.4 13.4 18 18M18 6l-4.6 4.6M10.6 13.4 6 18"/></svg>',clock:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',gift:'<svg viewBox="0 0 24 24"><rect x="3.5" y="9" width="17" height="11.5" rx="2"/><path d="M2.5 9h19v-3h-19zM12 6v14.5M12 6c-1.5-3-5-3-5-1s3.5 1 5 1zm0 0c1.5-3 5-3 5-1s-3.5 1-5 1z"/></svg>',idcard:'<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2.5"/><circle cx="9" cy="11" r="2.2"/><path d="M5.8 16c.6-1.6 1.8-2.4 3.2-2.4s2.6.8 3.2 2.4M14.5 10h4M14.5 13.5h3"/></svg>',home2:'<svg viewBox="0 0 24 24"><path d="M2.5 11 7 7.5l4.5 3.5v8h-9z"/><path d="M12.5 11 17 7.5l4.5 3.5v8h-9z"/></svg>',coin:'<svg viewBox="0 0 24 24"><ellipse cx="12" cy="7" rx="7" ry="3"/><path d="M5 7v5c0 1.7 3.1 3 7 3s7-1.3 7-3V7M5 12v5c0 1.7 3.1 3 7 3s7-1.3 7-3v-5"/></svg>',star:'<svg viewBox="0 0 24 24"><path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/></svg>',cake:'<svg viewBox="0 0 24 24"><path d="M4 20.5h16V14a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2z"/><path d="M4 16c2 1.5 4 1.5 6 0s4-1.5 6 0 3 1.2 4 .5M12 12V8.5M12 6.5c-1-.8-1-2 0-3 1 1 1 2.2 0 3z"/></svg>',boat:'<svg viewBox="0 0 24 24"><path d="M3 16.5h18l-2.5 3.5h-13z"/><path d="M12 3v13.5M12 4.5l6.5 9H12M12 6.5 7 13.5h5"/></svg>',people:'<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5"/><circle cx="17" cy="9" r="2.4"/><path d="M15.5 14.2c2.4-.3 4.4 1.2 5 4.3"/></svg>',
 card:'<svg viewBox="0 0 24 24"><rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="M3 10h18M7 15h4"/></svg>',
 car:'<svg viewBox="0 0 24 24"><path d="M5 16V12l2-5h10l2 5v4z"/><path d="M5 12h14"/><circle cx="8" cy="16.5" r="1.6"/><circle cx="16" cy="16.5" r="1.6"/></svg>',
 phone:'<svg viewBox="0 0 24 24"><rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/></svg>',
 book:'<svg viewBox="0 0 24 24"><path d="M4 5.5A2 2 0 0 1 6 3.5h13v15H6a2 2 0 0 0-2 2z"/><path d="M4 20.5a2 2 0 0 0 2 1h13v-3"/><path d="M8 8h7"/></svg>',
 bag:'<svg viewBox="0 0 24 24"><path d="M7 8V6a5 5 0 0 1 10 0v2"/><rect x="4" y="8" width="16" height="12.5" rx="3"/><path d="M9 13h6"/></svg>',
 link:'<svg viewBox="0 0 24 24"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>',
 heart:'<svg viewBox="0 0 24 24"><path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.6 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/></svg>'};
HI.down='<svg viewBox="0 0 24 24"><path d="M12 4v11M7.5 10.5 12 15l4.5-4.5"/><path d="M4.5 16.5v2a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-2"/></svg>';
/* ---------- pakkelister (lagres som notat med kind:'pack', én rad per liste) ---------- */
const PACK_TPL={
  Hytta:['Sengetøy og håndklær','Mat til første dag','Kaffe og melk','Toalettpapir og tørkerull','Ved og tennbriketter','Fyrstikker','Ladere og powerbank','Ullundertøy og varme klær','Innesko','Regntøy og støvler','Hodelykt','Spill og bøker','Førstehjelpsskrin og medisiner','Nøkkel til hytta','Søppelposer'],
  Båten:['Redningsvester til alle','Solkrem og solbriller','Vann og drikke','Mat og snacks','Badetøy og håndklær','Vindjakke og ekstra genser','Mobil i vanntett pose','Båtnøkkel og båtpapirer','Sjekke drivstoff','Øsekar og fendere','Fortøyningstau','Førstehjelpsskrin','Søppelpose'],
  'Åpne hytta':['Slå på strømmen','Sette på vannet og sjekke for lekkasjer','Lufte godt','Sjekke for mus og skadedyr','Fyre opp og sjekke pipa','Sjekke røykvarsler og brannslukker','Se over tak og takrenner','Sjekke at do og avløp virker'],
  'Stenge hytta':['Tømme kjøleskapet og la døren stå åpen','Ta med søppel','Skru av vannet og tømme rørene','Slå av varmtvannsberederen','Skru ned varmen','Sjekke at ovnen er slokket','Lukke og låse vinduer','Trekke ut ledninger','Låse dører og bod','Legge nøkkelen på plass'],
  'Båten ut (vår)':['Vaske og polere skroget','Bunnstoff','Sjekke offeranoder','Service på motoren','Bytte impeller og filter','Lade eller bytte batteri','Sjekke lanterner og lys','Sjekke redningsvester og brannslukker','Forsikring og båtregistrering','Fylle drivstoff'],
  'Båten opp (høst)':['Ta ut verdisaker og mat','Vinterlagre motoren','Skylle motoren med ferskvann','Tømme vann og septik','Ta batteriet hjem og lade det','Vaske båten','Sette på presenning','Sjekke at båten står støtt']};
const packLists=()=>items('note').filter(x=>x.kind==='pack').sort((a,b)=>a.text.localeCompare(b.text,'nb'));
async function savePack(l,list){try{await saveItem(l.id,Object.assign({},l,{list,at:Date.now()}))}catch(e){toast('Pakkelisten ble ikke lagret. Pakkelister må slås på i lagringen først.')}}
async function newPack(name,tpl){const id=uid();S.pack=id;
  try{await saveItem(id,{type:'note',kind:'pack',text:name.slice(0,40),list:tpl.map(t=>({t,d:false})),by:S.mid,at:Date.now()});act(`laget pakkelisten «${name}»`)}
  catch(e){toast('Pakkelisten ble ikke lagret. Pakkelister må slås på i lagringen først.')}}
/* ---------- gavelister: notat kind:'gift' {text, list:[{n: til hvem, t: gave, d: kjøpt}], from: id til notatet den ble laget fra}. Private som standard. ---------- */
const giftLists=()=>items('note').filter(x=>x.kind==='gift').sort((a,b)=>(b.at0||0)-(a.at0||0)||a.text.localeCompare(b.text,'nb'));
const giftYear=()=>{const d=new Date();return d.getMonth()===11&&d.getDate()>26?d.getFullYear()+1:d.getFullYear()};
// Et vanlig notat med «gave» i overskriften kan gjøres om til en gaveliste
const giftNote=()=>items('note').filter(x=>!x.kind&&/gave/i.test(x.text||'')&&(x.body||'').trim()).sort((a,b)=>(b.at||0)-(a.at||0))[0]||null;
// «Mamma - panne» → {n:'Mamma', t:'panne'}. Uten bindestrek: første ord er navnet.
function giftParse(body){return String(body||'').split(/\r?\n/).map(s=>s.replace(/^[\s•*\-–]+/,'').trim()).filter(Boolean).map(s=>{
  const m=s.match(/^(.+?)\s*[-–—:]\s+(.+)$/)||s.match(/^(.+?)[-–—:]\s*(.+)$/);if(m)return {n:m[1].trim().slice(0,40),t:m[2].trim().slice(0,80),d:false};
  const w=s.split(/\s+/);return w.length>1?{n:w[0].slice(0,40),t:w.slice(1).join(' ').slice(0,80),d:false}:{n:'',t:s.slice(0,80),d:false}})}
function bindGiftImp(src){const b=$('#gimp');if(b&&src)b.onclick=()=>newGift(src.text,giftParse(src.body),src.id)}
async function saveGift(l,list){try{await saveItem(l.id,Object.assign({},l,{list,at:Date.now()}))}catch(e){toast('Gavelisten ble ikke lagret. Prøv igjen.')}}
async function newGift(name,list,from){const id=uid();S.gift=id;
  try{await saveItem(id,{type:'note',kind:'gift',text:name.slice(0,40),list,from:from||null,by:S.mid,at:Date.now(),at0:Date.now(),private:true,owner:S.mid});if(from)toast('Gavelisten er laget. Kryss av når du har kjøpt noe.')}
  catch(e){toast('Gavelisten ble ikke lagret. Prøv igjen.')}}
/* ---------- bursdager: lagres som notat med kind:'bday' ({text: navn, md:'MM-DD', y: fødselsår eller null}) ---------- */
const bdays=()=>items('note').filter(x=>x.kind==='bday'&&/^\d\d-\d\d$/.test(x.md||''));
function nextBday(x,from){const f=from||ymd(new Date()),y=+f.slice(0,4);let k=y+'-'+x.md;
  if(x.md==='02-29'&&!(y%4===0&&(y%100!==0||y%400===0)))k=y+'-02-28';if(k<f){const y2=y+1;k=y2+'-'+(x.md==='02-29'&&!(y2%4===0&&(y2%100!==0||y2%400===0))?'02-28':x.md)}
  const days=Math.round((parseYmd(k)-parseYmd(f))/864e5);return {k,days,age:x.y?(+k.slice(0,4))-x.y:null}}
const bdayOn=k=>bdays().filter(x=>nextBday(x,k).k===k);
const bdayTxt=(x,k)=>{const n=nextBday(x,k);return `🎂 ${esc(x.text)}${n.age!=null?` fyller ${n.age}`:' har bursdag'}`};
const daysTxt=d=>d===0?'i dag!':d===1?'i morgen':`om ${d} dager`;
function bdaySheet(x){const [mm,dd]=(x&&x.md||'-').split('-');
  sheet(`<h2>${x?'Bursdag':'Ny bursdag'}</h2><form class="stack" id="bf" style="margin-top:10px">
  <div class="field"><label for="bn">Hvem?</label><input class="input" id="bn" required maxlength="40" value="${x?esc(x.text):''}" placeholder="F.eks. Mormor"></div>
  <div class="grid2"><div class="field"><label for="bd">Dag</label><select class="select" id="bd">${[...Array(31)].map((_,i)=>`<option value="${pad(i+1)}"${dd===pad(i+1)?' selected':''}>${i+1}.</option>`).join('')}</select></div>
  <div class="field"><label for="bm">Måned</label><select class="select" id="bm">${MONTHS.map((m,i)=>`<option value="${pad(i+1)}"${mm===pad(i+1)?' selected':''}>${m}</option>`).join('')}</select></div></div>
  <div class="field"><label for="by">Fødselsår (valgfritt, så ser dere hvor gammel)</label><input class="input" id="by" inputmode="numeric" maxlength="4" value="${x&&x.y?x.y:''}" placeholder="F.eks. 2016"></div>
  <button class="btn block">Lagre</button>${x?'<button type="button" class="btn line block" id="bdel">Slett</button>':''}</form>`,()=>{
  $('#bf').onsubmit=async e=>{e.preventDefault();const t=$('#bn').value.trim();if(!t)return;const yv=+$('#by').value;const d={type:'note',kind:'bday',text:t.slice(0,40),md:$('#bm').value+'-'+$('#bd').value,y:yv>1900&&yv<=new Date().getFullYear()?yv:null,by:x?x.by:S.mid,at:Date.now()};
    try{await saveItem(x?x.id:uid(),d);closeSheet();if(!x)act(`la inn bursdagen til ${d.text}`)}catch(er){toast('Bursdagen ble ikke lagret. Notater og lister må slås på i lagringen først.')}};
  const dl=$('#bdel');if(dl)dl.onclick=()=>{safe(removeItem(x.id));closeSheet()}})}
/* ---------- bilderutiner for barna: notat med kind:'routine' ({text, who, steps:[{t,i}], day:'YYYY-MM-DD', done:[indekser]}) ---------- */
const ROUT_TPL={'Morgen':[['🛏️','Re opp sengen'],['👕','Kle på deg'],['🥣','Spis frokost'],['🪥','Puss tennene'],['💇','Gre håret'],['🎒','Ta med sekken'],['🧥','Yttertøy på']],
  'Kveld':[['🛁','Dusj eller bad'],['🩲','Pysj på'],['🪥','Puss tennene'],['🎒','Pakk sekken til i morgen'],['📖','Les en bok'],['💡','Lys av og god natt']]};
const ROUT_ICONS=['🛏️','👕','🥣','🪥','💇','🎒','🧥','🛁','🩲','📖','💡','🧸','🍎','💧','🐶','🧹','🍽️','🎹','⚽','📚','🧦','👟','🧴','🙏'];
const routines=who=>items('note').filter(x=>x.kind==='routine'&&(!who||x.who===who)).sort((a,b)=>(a.text==='Morgen'?0:a.text==='Kveld'?1:2)-(b.text==='Morgen'?0:b.text==='Kveld'?1:2)||a.text.localeCompare(b.text,'nb'));
const routDone=x=>x.day===ymd(new Date())?(x.done||[]):[];
async function saveRout(x,patch){try{await saveItem(x.id,Object.assign({},x,patch,{at:Date.now()}))}catch(e){toast('Rutinen ble ikke lagret. Notater og lister må slås på i lagringen først.')}}
function tickRout(x,i){const d=routDone(x).slice(),j=d.indexOf(i);if(j<0)d.push(i);else d.splice(j,1);saveRout(x,{day:ymd(new Date()),done:d});
  if(j<0&&d.length===x.steps.length){addStars(x.who,1,x.text+'srutinen');toast(`⭐ Bra jobbet, ${esc(mname(x.who))}! ${esc(x.text)}-rutinen er ferdig. +1 stjerne.`);act(`fullførte ${x.text.toLowerCase()}srutinen`)}}
function routEditSheet(x,who){const steps=(x?x.steps:[]).map(s=>Object.assign({},s));let ic=ROUT_ICONS[0];
  const draw=()=>{$('#rsteps').innerHTML=steps.length?steps.map((s,i)=>`<div class="item"><span class="emo">${s.i}</span><div class="txt"><div class="main">${esc(s.t)}</div></div><button type="button" class="x" data-up="${i}" aria-label="Flytt opp">↑</button><button type="button" class="x" data-rx="${i}" aria-label="Fjern ${esc(s.t)}">×</button></div>`).join(''):'<p class="empty" style="margin:8px 0">Ingen steg ennå.</p>';
    $('#rsteps').querySelectorAll('[data-rx]').forEach(b=>b.onclick=()=>{steps.splice(+b.dataset.rx,1);draw()});
    $('#rsteps').querySelectorAll('[data-up]').forEach(b=>b.onclick=()=>{const i=+b.dataset.up;if(i>0){[steps[i-1],steps[i]]=[steps[i],steps[i-1]];draw()}})};
  sheet(`<h2>${x?'Endre rutine':'Ny rutine'}</h2><form class="stack" id="rf" style="margin-top:10px">
    <div class="field"><label for="rn">Navn</label><input class="input" id="rn" required maxlength="30" value="${x?esc(x.text):''}" placeholder="F.eks. Morgen, Kveld eller Etter skolen"></div>
    <div class="list" id="rsteps"></div>
    <div class="field"><span class="flabel">Nytt steg</span><div class="icpick" id="ric">${ROUT_ICONS.map((e,i)=>`<button type="button" data-ic="${e}" aria-pressed="${i===0}">${e}</button>`).join('')}</div>
    <div class="addrow"><input class="input" id="rt" maxlength="40" placeholder="F.eks. Puss tennene" aria-label="Hva skal gjøres"><button type="button" class="btn" id="radd">Legg til</button></div></div>
    <button class="btn block">Lagre rutinen</button>${x?'<button type="button" class="btn line block" id="rdel">Slett rutinen</button>':''}</form>`,()=>{
    draw();$('#ric').querySelectorAll('[data-ic]').forEach(b=>b.onclick=()=>{ic=b.dataset.ic;$('#ric').querySelectorAll('[data-ic]').forEach(y=>y.setAttribute('aria-pressed',y===b))});
    $('#radd').onclick=()=>{const t=$('#rt').value.trim();if(!t)return;steps.push({i:ic,t:t.slice(0,40)});$('#rt').value='';draw()};
    $('#rf').onsubmit=async e=>{e.preventDefault();const n=$('#rn').value.trim();if(!n||!steps.length){toast('Gi rutinen et navn og minst ett steg.');return}
      const d={type:'note',kind:'routine',text:n.slice(0,30),who:x?x.who:who,steps,day:x?x.day:'',done:x?x.done:[],by:x?x.by:S.mid,at:Date.now()};
      try{await saveItem(x?x.id:uid(),d);closeSheet()}catch(er){toast('Rutinen ble ikke lagret. Notater og lister må slås på i lagringen først.')}};
    const dl=$('#rdel');if(dl)dl.onclick=()=>{safe(removeItem(x.id));closeSheet()}})}
async function addRoutTpl(name,who){try{await saveItem(uid(),{type:'note',kind:'routine',text:name,who,steps:ROUT_TPL[name].map(([i,t])=>({i,t})),day:'',done:[],by:S.mid,at:Date.now()})}catch(e){toast('Rutinen ble ikke lagret. Notater og lister må slås på i lagringen først.')}}
function routPage(el,back){const kids=S.fam.members;if(!S.rwho||!member(S.rwho))S.rwho=(kids.find(isKid)||kids[0]).id;const who=S.rwho,list=routines(who);
  const sugg=Object.keys(ROUT_TPL).filter(n=>!list.some(r=>r.text===n));
  el.innerHTML=back+`<div class="sechead"><div><div class="eyebrow">Hjem</div><h2>Rutiner</h2></div></div>
  <p class="muted" style="margin:-4px 0 12px">Barna trykker på bildene når de er ferdige. Alt starter på nytt hver dag.</p>
  <div class="chips" style="margin-bottom:14px">${kids.map(m=>`<button class="fchip" data-rw="${m.id}" aria-pressed="${m.id===who}"><span class="dot" style="background:${m.color}"></span>${esc(m.name)}</button>`).join('')}</div>
  <div class="stack">${list.map(r=>{const d=routDone(r),all=d.length===r.steps.length;return `<section class="card rout"><div class="row between"><b class="rtitle">${esc(r.text)}${all?' ⭐':''}</b><span class="muted small">${d.length} av ${r.steps.length}</span></div>
    <div class="rgrid2">${r.steps.map((s,i)=>`<button class="rstep${d.includes(i)?' on':''}" data-rs="${r.id}" data-ri="${i}" aria-pressed="${d.includes(i)}"><span class="emo">${s.i}</span><span>${esc(s.t)}</span></button>`).join('')}</div>
    <button class="link" data-re="${r.id}" style="align-self:flex-start">Endre rutinen</button></section>`}).join('')}
  ${!list.length?'<div class="card muted">Ingen rutiner ennå. Start med en ferdig morgen- eller kveldsrutine under, og tilpass den.</div>':''}</div>
  <div class="chips" style="margin-top:14px">${sugg.map(n=>`<button class="fchip add" data-rt="${n}">+ ${n}srutine</button>`).join('')}<button class="fchip add" id="rnew">+ Egen rutine</button></div>`;
  el.querySelectorAll('[data-rw]').forEach(b=>b.onclick=()=>{S.rwho=b.dataset.rw;paint()});
  el.querySelectorAll('[data-rs]').forEach(b=>b.onclick=()=>tickRout(findItem(b.dataset.rs),+b.dataset.ri));
  el.querySelectorAll('[data-re]').forEach(b=>b.onclick=()=>routEditSheet(findItem(b.dataset.re)));
  el.querySelectorAll('[data-rt]').forEach(b=>b.onclick=()=>addRoutTpl(b.dataset.rt,who));
  $('#rnew').onclick=()=>routEditSheet(null,who)}
/* ---------- oppgaver med stjerner og ukepenger ---------- */
// Oppgave: notat kind:'chore' {text, n: stjerner, who, day, doneBy}. Lommebok per barn: notat id 'wal-<mid>' kind:'wallet' {who, rate, log:[{t,n,at}]}
const CHORE_TPL=[['Rydde rommet',2],['Dekke på bordet',1],['Rydde av bordet',1],['Tømme oppvaskmaskinen',2],['Støvsuge',3],['Bære ut søppel',1],['Mate dyret',1],['Brette klær',2]];
const chores=who=>items('note').filter(x=>x.kind==='chore'&&(x.who===who||x.who==='alle')).sort((a,b)=>a.text.localeCompare(b.text,'nb'));
const wallet=who=>findItem('wal-'+who)||{id:'wal-'+who,type:'note',kind:'wallet',text:'Stjerner',who,rate:5,log:[]};
const starSum=w=>(w.log||[]).reduce((a,l)=>a+l.n,0);
async function addStars(who,n,t){const w=wallet(who);const log=(w.log||[]).concat({t:String(t).slice(0,50),n,at:Date.now()}).slice(-200);
  try{await saveItem(w.id,Object.assign({},w,{log,by:S.mid,at:Date.now()}))}catch(e){toast('Stjernene ble ikke lagret. Notater og lister må slås på i lagringen først.')}}
function choreSheet(who,x){sheet(`<h2>${x?'Endre oppgave':'Ny oppgave'}</h2><form class="stack" id="chf" style="margin-top:10px">
  <div class="field"><label for="cht">Hva skal gjøres?</label><input class="input" id="cht" required maxlength="40" placeholder="F.eks. Rydde rommet" value="${x?esc(x.text):''}"></div>
  <div class="grid2"><div class="field"><label for="chn">Stjerner</label><select class="select" id="chn">${[1,2,3,4,5].map(n=>`<option value="${n}"${n===(x?x.n:2)?' selected':''}>${'⭐'.repeat(n)}</option>`).join('')}</select></div>
  <div class="field"><label for="chw">For hvem</label><select class="select" id="chw"><option value="alle">Alle barna</option>${S.fam.members.map(m=>`<option value="${m.id}"${m.id===(x?x.who:who)?' selected':''}>${esc(m.name)}</option>`).join('')}</select></div></div>
  ${x?'':`<div class="chips">${CHORE_TPL.map(([t,n])=>`<button type="button" class="fchip" data-ct="${t}" data-cn="${n}">${t}</button>`).join('')}</div>
  ${photoField('chph')}<p class="muted small" style="margin:-4px 0 0">Ta gjerne bilde av det som skal ryddes, for eksempel gangen eller vaskemaskinen.</p>`}
  <button class="btn block">Lagre</button>${x?'<button type="button" class="btn ghost block" id="chx">Slett oppgaven</button>':''}</form>`,b=>{let cImg=null;if(!x)bindPhotoField('chph',u=>cImg=u);const cx=$('#chx');if(cx)cx.onclick=()=>{closeSheet();safe(removeItem(x.id))};
  b.querySelectorAll('[data-ct]').forEach(x=>x.onclick=()=>{$('#cht').value=x.dataset.ct;$('#chn').value=x.dataset.cn});
  $('#chf').onsubmit=async e=>{e.preventDefault();const t=$('#cht').value.trim();if(!t)return;
    if(x){const v={text:t.slice(0,40),n:+$('#chn').value,who:$('#chw').value,at:Date.now()};closeSheet();await safe(saveItem(x.id,Object.assign({},findItem(x.id)||x,v)));return}
    try{const d={type:'note',kind:'chore',text:t.slice(0,40),n:+$('#chn').value,who:$('#chw').value,day:'',doneBy:[],by:S.mid,at:Date.now()};if(cImg)d.img=cImg;await saveItem(uid(),d);closeSheet()}catch(er){toast('Oppgaven ble ikke lagret. Notater og lister må slås på i lagringen først.')}}})}
function chorePage(el,back){const kids=S.fam.members;if(!S.rwho||!member(S.rwho))S.rwho=(kids.find(isKid)||kids[0]).id;const who=S.rwho,m=member(who),w=wallet(who),sum=starSum(w),today=ymd(new Date());
  const list=chores(who),isDone=x=>x.day===today&&(x.doneBy||[]).includes(who);
  el.innerHTML=back+`<div class="sechead"><div><div class="eyebrow">Hjem</div><h2>Oppgaver og ukepenger</h2></div></div>
  <div class="chips" style="margin-bottom:14px">${kids.map(k=>`<button class="fchip" data-rw="${k.id}" aria-pressed="${k.id===who}"><span class="dot" style="background:${k.color}"></span>${esc(k.name)}</button>`).join('')}</div>
  <div class="card hero" style="cursor:default"><span class="eyebrow">${esc(m.name)} har tjent</span><span class="ttl">⭐ ${sum} ${sum===1?'stjerne':'stjerner'}</span><span class="small">= ${sum*(w.rate||0)} kr · ${w.rate||0} kr per stjerne</span></div>
  <section class="sec"><div class="lab"><span>Oppgaver i dag</span><button class="lnk" id="chadd">+ Ny oppgave</button></div><div class="stack">
  ${list.length?list.map(x=>`<div class="card chore${isDone(x)?' on':''}">${thumb(x)}<span class="tx" data-ce="${x.id}" style="cursor:pointer"><b>${esc(x.text)}</b><small>${'⭐'.repeat(x.n)}${x.who==='alle'?' · alle barna':''}</small></span>${isDone(x)?'<span class="muted small">Gjort ✓</span>':`<button class="btn sm" data-cd="${x.id}">Gjort!</button>`}${imgOk(x.img)?'':`<button class="x" data-addimg="${x.id}" aria-label="Legg til bilde">📷</button>`}<button class="x" data-cx="${x.id}" aria-label="Slett ${esc(x.text)}">×</button></div>`).join(''):'<div class="card muted">Ingen oppgaver ennå. Legg inn det barna kan hjelpe til med, og hvor mange stjerner det gir.</div>'}</div></section>
  <section class="sec"><div class="lab"><span>Siste stjerner</span></div><div class="card" style="padding:4px 14px"><div class="list">${(w.log||[]).slice(-6).reverse().map(l=>`<div class="item"><div class="txt"><div class="main">${esc(l.t)}</div><div class="meta">${ago(l.at)}</div></div><b style="color:${l.n<0?'var(--muted)':'var(--accent)'}">${l.n>0?'+':''}${l.n} ⭐</b></div>`).join('')||'<p class="empty" style="margin:10px 0">Ingen stjerner ennå.</p>'}</div></div></section>
  <div class="stack" style="margin-top:14px">${sum>0?`<button class="btn line block" id="chpay">Betal ut ${sum*(w.rate||0)} kr og start på null</button>`:''}
  <div class="field"><label for="chr">Kroner per stjerne for ${esc(m.name)}</label><select class="select" id="chr">${[0,1,2,3,5,10,15,20].map(r=>`<option value="${r}"${r===(w.rate??5)?' selected':''}>${r} kr</option>`).join('')}</select></div></div>`;
  el.querySelectorAll('[data-rw]').forEach(b=>b.onclick=()=>{S.rwho=b.dataset.rw;paint()});
  $('#chadd').onclick=()=>choreSheet(who);el.querySelectorAll('[data-ce]').forEach(b=>b.onclick=()=>{const x=findItem(b.dataset.ce);if(x)choreSheet(who,x)});
  el.querySelectorAll('[data-cd]').forEach(b=>b.onclick=async()=>{const x=findItem(b.dataset.cd);b.disabled=true;
    try{await saveItem(x.id,Object.assign({},x,{day:today,doneBy:(x.day===today?(x.doneBy||[]):[]).concat(who)}))}catch(e){toast('Ble ikke lagret.');return}
    await addStars(who,x.n,x.text);toast(`⭐ ${'+'+x.n} til ${esc(m.name)}!`);act(`${m.name} fikk ${x.n} ${x.n===1?'stjerne':'stjerner'} for «${x.text}»`)});
  el.querySelectorAll('[data-cx]').forEach(b=>b.onclick=()=>safe(removeItem(b.dataset.cx)));bindImgs(el);
  const pay=$('#chpay');if(pay)pay.onclick=()=>{addStars(who,-sum,`Utbetalt ${sum*(w.rate||0)} kr`);act(`betalte ut ${sum*(w.rate||0)} kr i ukepenger til ${m.name}`)};
  $('#chr').onchange=()=>{safe(saveItem(w.id,Object.assign({},w,{rate:+$('#chr').value,by:S.mid,at:Date.now()})))}}
/* ---------- enklere app: familien velger hva de bruker (notat 'appcfg' {feats:{nøkkel:true/false}, at}) ---------- */
// [nøkkel, ikon, navn, forklaring, på som standard, spørsmål i tips]
const FEATS=[['frister','💳','Frister og datoer','SFO, regninger, pass og garantier med påminnelse',1,'Vil du få påminnelse om SFO, påmeldinger og regninger?'],
  ['utstyr','🎒','Hva trengs i morgen?','Huskeliste for gymtøy, badetøy og fotballsko kvelden før',1,'Vil du få en huskeliste kvelden før svømming og trening?'],
  ['skole','🎒','Skoleruta','Ferier og fridager i kalenderen',1,'Vil du se skoleferiene i kalenderen?'],
  ['lekser','📚','Lekser','Barna ser og krysser av leksene sine',1,'Vil du prøve å legge inn lekser?'],
  ['kalendere','🔗','Spond og andre kalendere','Treninger og kamper kommer inn av seg selv',1,'Vil du hente treninger fra Spond automatisk?'],
  ['bursdager','🎂','Bursdager','Se hvem som snart har bursdag',1,'Vil du huske bursdagene i familien?'],
  ['rutiner','🪥','Rutiner for barna','Morgen og kveld med bilder',0,'Vil du prøve bilderutiner for morgen og kveld?'],
  ['oppgaver','⭐','Oppgaver og ukepenger','Stjerner som blir til ukepenger',0,'Vil du prøve ukepenger?'],
  ['barnapp','📱','Barnas app','En enkel app på barnas egen mobil',0,'Vil du gi barna sin egen enkle app?'],
  ['tohjem','🏠','To hjem','For barn som bor hos begge foreldrene',0,'Bor barna i to hjem? Prøv «To hjem».'],
  ['onsker','🎁','Ønskelister','Hver sin liste, uten å røpe hvem som kjøper',0,'Vil du lage ønskelister til jul og bursdager?'],
  ['info','🪪','Familiekort','Lege, størrelser og allergier',0,'Vil du samle lege, størrelser og allergier på ett sted?'],
  ['turnus','🕐','Jobb og reiser','Arbeidstider, vakter og når noen er bortreist',0,'Jobber dere ulike tider, eller reiser noen mye i jobben? Legg det inn, så ser alle det.'],
  ['aarshjul','🗓️','Årshjulet','Huskelister for dekkskift, jul og 17. mai (øverst i pakkelister)',0,'Vil du få huskelister for dekkskift, jul og skolestart?'],
  ['pakk','🧳','Pakkelister','Til hytta, ferien, båten og turen',0,'Vil du prøve pakkelister til hytta eller ferien?'],
  ['kjoring','🚗','Kjøreliste','Del kjøringen til trening med andre familier',0,'Vil du dele kjøringen til trening med andre foreldre?'],
  ['baby','👶','Baby (0–2 år)','Amming, søvn, bleier, helsestasjon, vaksiner, ny mat, dagbok og permisjon',0,'Har dere en baby? Logg amming og søvn sammen.'],
  ['turer','🏔️','Turer og utflukter','Ønskeliste for turer, med lenker og hvem som blir med',1,'Hvor drømmer dere om å dra? Lag en ønskeliste for turer sammen.']];
const appCfg=()=>findItem('appcfg');
const FKIND={frister:'bill',utstyr:'gear',rutiner:'routine',oppgaver:'chore',tohjem:'homes',onsker:'wish',info:'info',turnus:['rota','work','trip'],baby:'baby',turer:'tur',pakk:'pack',lekser:'homework',barnapp:'kidapp',bursdager:'bday'};
const featUsed=k=>k==='kalendere'?S.feeds.length>0:k==='skole'?!!schoolCfg():FKIND[k]?items('note').some(x=>[].concat(FKIND[k]).includes(x.kind)):false;
// Standard for en funksjon familien ikke har valgt ennå: på hvis den er på som standard, eller hvis familien allerede har lagt inn noe der.
const featDef=k=>!!(FEATS.find(f=>f[0]===k)||[])[4]||featUsed(k);
// Skjermtid er tatt bort (appen kan ikke sperre skjermen). Nye funksjoner slås ikke lenger på av seg selv i familier som har valgt.
const featOn=k=>{if(k==='skjerm')return false;const c=appCfg();if(!c||!c.feats)return true;return k in c.feats?c.feats[k]!==false:featDef(k)};
async function saveFeats(feats){const c=appCfg()||{type:'note',kind:'appcfg',text:'Valgte funksjoner',feats:{},at:Date.now()};
  await saveItem('appcfg',Object.assign({},c,{feats:Object.assign({},c.feats||{},feats),by:S.mid,at:c.at||Date.now(),upd:Date.now()}))}
// Startveiviser: 1) hvem bor her, 2) hva vil dere ha hjelp med
function wizard(step){
  if(step===1){const draw=()=>{const ms=S.fam.members;sheet(`<div class="eyebrow">Steg 1 av 2</div><h2>Hvem bor i familien?</h2>
    <p class="muted small" style="margin:2px 0 12px">Legg til barna. Voksne med egen mobil inviterer du, så logger de inn selv.</p>
    <div class="box" style="padding:4px 14px;margin-bottom:10px"><div class="list">${ms.map(m=>`<div class="item"><span class="avatar av-sm" style="background:${m.color}">${esc(initials(m.name))}</span><div class="txt"><div class="main">${esc(m.name)}${m.id===S.mid?' <span class="muted small">(deg)</span>':''}</div><div class="meta">${m.user_id?'Voksen':'Barn'}</div></div></div>`).join('')}</div></div>
    <form class="addrow" id="wzk"><input class="input" id="wzn" maxlength="24" placeholder="Barnets navn" aria-label="Barnets navn"><button class="btn">Legg til</button></form>
    <button class="btn line block" id="wzi" style="margin-top:10px">📨 Inviter den andre voksne</button>
    <button class="btn block" id="wz2" style="margin-top:14px">Neste</button>`,()=>{
    $('#wzk').onsubmit=async e=>{e.preventDefault();const n=$('#wzn').value.trim();if(!n)return;if(S.fam.members.length>=PRICE.max){toast('Familien er full.');return}
      const used=S.fam.members.map(m=>m.color),color=COLORS.find(c=>!used.includes(c))||COLORS[S.fam.members.length%COLORS.length];
      await safe(Back.addMember(S.fid,{name:n.slice(0,24),color}));act(`la til ${n} i familien`);setTimeout(draw,600)};
    $('#wzi').onclick=shareInvite;$('#wz2').onclick=()=>wizard(2)})};draw();return}
  const c=appCfg(),pre=k=>c&&c.feats&&k in c.feats?c.feats[k]!==false:featDef(k);
  sheet(`${step===2?'<div class="eyebrow">Steg 2 av 2</div>':''}<h2>Hva vil dere ha hjelp med?</h2>
    <p class="muted small" style="margin:2px 0 12px">Kalender, middag, handleliste og gjøremål har dere alltid. Kryss av for det dere vil ha i tillegg. Resten skjules, og du kan slå det på igjen under Hjem.</p>
    <div class="box" style="padding:4px 14px"><div class="list">${FEATS.map(([k,ic,t,d])=>`<label class="item" style="cursor:pointer"><span class="emo">${ic}</span><div class="txt"><div class="main">${t}</div><div class="meta">${d}</div></div><input type="checkbox" class="check" data-wf="${k}" ${pre(k)?'checked':''} aria-label="${t}"></label>`).join('')}</div></div>
    <button class="btn block" id="wzf" style="margin-top:14px">${step===2?'Ferdig':'Lagre'}</button>`,()=>{
    $('#wzf').onclick=async()=>{const f={};document.querySelectorAll('[data-wf]').forEach(b=>f[b.dataset.wf]=b.checked);
      try{await saveFeats(f)}catch(e){toast('Ble ikke lagret. Prøv igjen.');return}closeSheet();S.hub=null;
      if(step===2){toast('Alt er klart! Her ser du dagen i dag.');setTab('idag')}else{toast('Lagret');paint()}}})}
// Ett tips om gangen: tidligst 2 dager etter oppsettet, så et nytt hver 3. dag.
function tipNow(){const c=appCfg();if(!c||!c.feats||Date.now()-(c.at||0)<2*864e5)return null;
  const no=ls.get('sogni_tip_no',[]),cur=ls.get('sogni_tip',null),today=ymd(new Date());
  if(cur&&cur.day===today&&!featOn(cur.k)&&!no.includes(cur.k))return FEATS.find(f=>f[0]===cur.k)||null;
  if(cur&&Date.now()-(cur.at||0)<3*864e5)return null;
  const f=FEATS.find(f=>!featOn(f[0])&&!no.includes(f[0]));if(!f)return null;ls.set('sogni_tip',{k:f[0],day:today,at:Date.now()});return f}
function tipCard(){const f=tipNow();return f?`<div class="card tip" style="margin-top:12px;gap:8px"><span class="eyebrow">💡 Tips</span><b>${f[5]}</b><span class="small muted">${f[3]}.</span>
  <div class="row" style="gap:8px"><button class="btn sm" data-tipy="${f[0]}">Ja, prøv</button><button class="btn sm ghost" data-tipn="${f[0]}">Nei takk</button></div></div>`:''}
function bindTip(el){el.querySelectorAll('[data-tipy]').forEach(b=>b.onclick=async()=>{const k=b.dataset.tipy;await safe(saveFeats({[k]:true}));if(k==='pakk'||k==='aarshjul'){S.listSeg='pakk';setTab('lister')}else{S.hub=k;setTab('hjem')}});
  el.querySelectorAll('[data-tipn]').forEach(b=>b.onclick=()=>{ls.set('sogni_tip_no',ls.get('sogni_tip_no',[]).concat(b.dataset.tipn));paint()})}
/* ---------- Hjem: samlet i grupper (Barna, Kalender og skole, Hverdagen, Familien, Innstillinger) ---------- */
const HGROUPS=[
  {k:'barna',name:'Barna',ic:'👧👦',desc:'Baby, rutiner, ukepenger, lekser, to hjem og barnas app',items:['baby','barnas','lekser','utstyr','tohjem']},
  {k:'kalender',name:'Kalender og skole',ic:'📅',desc:'Skoleruta, Spond, bursdager, kjøreliste, jobb og reiser',items:['widget','skole','kalendere','bursdager','kjoring','turnus']},
  {k:'hverdag',name:'Hverdagen',ic:'🧾',desc:'Frister, husk-datoer og ønskelister',items:['frister','onsker']},
  {k:'familien',name:'Familien',ic:'👨‍👩‍👧',desc:'Hvem som er med og familiekort',items:['familie','info']},
  {k:'innst',name:'Innstillinger',ic:'⚙️',desc:'Endre det dere har lagt inn, varsler og abonnement',items:['endre','varsler','abonnement','data']}];
const hubOn=k=>k==='widget'?widgetOk():['familie','varsler','abonnement','endre','data'].includes(k)||(k==='barnas'?BSEG.some(([x])=>featOn(x)):k==='frister'?featOn(k)||items('note').some(x=>x.kind==='info'&&(x.dates||[]).length):featOn(k));
/* Avtalene ut i mobilkalenderen: privat notat 'calfeed-<mid>' {token}. Serveren lager kalenderen på /api/kalender?t=token */
const calFeed=()=>findItem('calfeed-'+S.mid);
const calUrl=t=>location.origin+'/api/kalender?t='+t;
function calFeedBox(){const x=calFeed();return `<div class="box stack" style="gap:8px" id="cfbox"><div class="eyebrow">Ut til mobilen</div><b>Se familiens avtaler i mobilkalenderen</b>
  <p class="small" style="margin:0">Avtalene fra SOGNI vises i Google-, Samsung- eller iPhone-kalenderen din, og oppdateres av seg selv (det kan ta noen timer). Du legger inn og endrer avtaler her i SOGNI.</p>
  ${x?`<div class="row" style="gap:8px;flex-wrap:wrap"><a class="btn block" href="https://calendar.google.com/calendar/r?cid=${encodeURIComponent(calUrl(x.token).replace(/^https:/,'webcal:'))}" target="_blank" rel="noopener">Google og Samsung</a><a class="btn line block" href="${esc(calUrl(x.token).replace(/^https:/,'webcal:'))}">iPhone</a><button class="btn ghost block" id="cfcp">Kopier lenken</button></div>
  <details class="small"><summary>Slik gjør du det</summary><ol style="margin:6px 0 0;padding-left:18px"><li><b>Samsung:</b> Trykk «Google og Samsung» og legg til kalenderen. Åpne så Samsung-kalenderen → ☰ → tannhjulet → «Administrer kalendere», og sørg for at Google-kontoen din er på. Da vises SOGNI der også.</li><li><b>Google på PC:</b> Trykk «Google og Samsung» og velg «Legg til».</li><li><b>iPhone:</b> Trykk «iPhone» og velg «Abonner».</li></ol></details>
  <p class="muted small" style="margin:0">Lenken er personlig: den viser familiens avtaler og dine egne private. Del den ikke med andre. <button class="lnk" id="cfnew">Lag ny lenke</button> hvis noen har fått den ved en feil.</p>`
  :`<button class="btn block" id="cfmake">📅 Lag kalenderlenke</button>`}</div>`}
function bindCalFeed(){const make=async(old)=>{const b=crypto.getRandomValues(new Uint8Array(24)),t=btoa(String.fromCharCode(...b)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
    try{await saveItem('calfeed-'+S.mid,{type:'note',kind:'calfeed',text:'Kalenderlenke',who:S.mid,token:t,private:true,owner:S.mid,by:S.mid,at:Date.now()});toast(old?'Ny lenke er laget. Den gamle virker ikke lenger.':'Lenken er klar');paint()}catch(e){toast('Ble ikke lagret. Prøv igjen.')}};
  {const m=$('#cfmake');if(m)m.onclick=()=>make(false)}{const n=$('#cfnew');if(n)n.onclick=()=>make(true)}
  {const c=$('#cfcp');if(c)c.onclick=async()=>{const u=calUrl(calFeed().token);try{await navigator.clipboard.writeText(u);toast('Lenken er kopiert')}catch(e){sheet(`<h2>Kopier lenken</h2><input class="input" readonly value="${esc(u)}" onfocus="this.select()">`)}}}}
/* Kalenderen på hjemskjermen (Android-appen fra versjon 6): privat notat 'widget-<enhet>' {token, priv}. Android-appen henter dataene fra /api/widget. */
const widgetOk=()=>{try{return /Android/.test(navigator.userAgent)&&localStorage.getItem('sogni-kilde')==='android'&&+localStorage.getItem('sogni-app')>=6}catch(e){return false}};
const widgetId=()=>pushId().replace('push-','widget-');
const myWidget=()=>findItem(widgetId());
const widgetLink=t=>`intent://koble?t=${t}#Intent;scheme=sogni-widget;package=no.sogni.familie;S.browser_fallback_url=${encodeURIComponent(location.origin+'/?widget=feil')};end`;
const newToken=()=>btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(24)))).replace(/\+/g,'-').replace(/\//g,'_');
const saveWidget=(token,priv)=>saveItem(widgetId(),{type:'note',kind:'widget',text:'Kalender på hjemskjermen',private:true,owner:S.mid,mid:S.mid,by:S.mid,token,priv,at:Date.now()});
function widgetPage(el,back){const x=myWidget();el.innerHTML=back+`<div class="sechead"><div><div class="eyebrow">Hjem</div><h2>Kalender på hjemskjermen</h2></div></div>
  <div class="stack"><div class="box stack" style="gap:10px"><b>Se familiens dag uten å åpne appen</b><p class="small" style="margin:0">Du kan legge ut hele måneden, dagen i dag, eller begge. Vil du bare bruke appen, trenger du ikke gjøre noe her.</p>
  ${x?`<a class="btn block" id="wgo" href="${esc(widgetLink(x.token))}">Legg ut kalenderen</a>`:'<button class="btn block" id="wmake">Slå på kalender på hjemskjermen</button>'}</div>
  ${x?`<label class="box row between" style="gap:12px;align-items:center"><span><b>Vis mine private avtaler</b><br><small class="muted">Husk at andre som ser telefonen din, også kan se dem</small></span><input type="checkbox" id="wpriv" ${x.priv?'checked':''} style="width:24px;height:24px;accent-color:var(--accent)"></label>
  <button class="btn line block" id="woff">Slå av</button><p class="muted small" style="margin:0">Kalenderen oppdaterer seg når du lukker appen, og ellers omtrent hver halvtime når telefonen har nett. For å flytte den eller gjøre den større, holder du fingeren på den.</p>`:''}</div>`;
  const run=async(b,f)=>{b.disabled=true;try{await f();return true}catch(e){toast('Ble ikke lagret. Prøv igjen.');b.disabled=false;return false}};
  {const b=$('#wmake');if(b)b.onclick=()=>run(b,async()=>{await saveWidget(newToken(),false);toast('Slått på. Trykk «Legg ut kalenderen».')})}
  {const b=$('#wpriv');if(b)b.onchange=()=>run(b,()=>saveWidget(x.token,b.checked)).then(ok=>{if(!ok)b.checked=!b.checked})}
  {const b=$('#woff');if(b)b.onclick=()=>run(b,async()=>{await removeItem(x.id);toast('Slått av. Hold fingeren på kalenderen for å fjerne den fra hjemskjermen.')})}}
// Last ned familiens data (GDPR: rett til innsyn og dataportabilitet)
function dataPage(el,back){el.innerHTML=back+`<div class="sechead"><div><div class="eyebrow">Innstillinger</div><h2>Last ned familiens data</h2></div></div>
  <div class="box stack" style="gap:10px"><p class="small" style="margin:0">Her får du alt familien har lagt inn i appen som én fil: personer, avtaler, middager, lister, familiekort, baby og alt det andre. Det du har markert som privat, er med for deg, men ikke det andre har markert som privat.</p>
  <p class="small muted" style="margin:0">Filen er en JSON-fil. Den kan åpnes i et tekstprogram, eller tas med til en annen app.</p>
  <button class="btn block" id="dl">⬇️ Last ned filen</button></div>
  <p class="muted small" style="margin:14px 0 0">Vil du slette alt om deg? Gå til Innstillinger → Endre det dere har lagt inn, eller les <a href="/personvern.html" target="_blank" rel="noopener">personvernerklæringen</a>.</p>`;
  $('#dl').onclick=()=>{const data={laget:new Date().toISOString(),app:'SOGNI familieplanlegger',familie:{navn:S.fam.name,personer:S.fam.members.map(m=>({id:m.id,navn:m.name,farge:m.color,voksen:isAdult(m)}))},
      innhold:visible()};
    const b=new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),u=URL.createObjectURL(b),a=document.createElement('a');
    a.href=u;a.download=`sogni-${(S.fam.name||'familien').replace(/[^\wæøåÆØÅ-]+/g,'-')}-${ymd(new Date())}.json`;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),2000);toast('Filen er lastet ned')}}
// Rutiner, oppgaver/ukepenger og barnas app er samlet på én side med faner.
const BSEG=[['rutiner','Rutiner'],['oppgaver','Ukepenger'],['barnapp','Barnas app']];
function barnasPage(el,back){const on=BSEG.filter(([k])=>featOn(k));if(!on.some(([k])=>k===S.bseg))S.bseg=on[0][0];
  const seg=on.length>1?`<div class="seg" role="tablist" style="margin:0 0 14px">${on.map(([k,t])=>`<button data-bs="${k}" aria-pressed="${k===S.bseg}">${t}</button>`).join('')}</div>`:'';
  ({rutiner:routPage,oppgaver:chorePage,barnapp:kidAppPage})[S.bseg](el,back+seg);
  el.querySelectorAll('[data-bs]').forEach(b=>b.onclick=()=>{S.bseg=b.dataset.bs;paint();window.scrollTo(0,0)})}
function hubInfo(k){const c=schoolCfg(),kd=c&&SR[c.kommune],n=S.fam.members.length;
  const I={
    rutiner:['star','Rutiner','Morgen og kveld med bilder barna krysser av'],
    oppgaver:['coin','Oppgaver og ukepenger','Stjerner som blir til ukepenger'],
    lekser:['book','Lekser',(()=>{const n=homework().filter(x=>!x.done).length;return n?`${n} ${n===1?'lekse':'lekser'} som ikke er ferdig`:'Barna ser og krysser av leksene sine'})()],
    utstyr:['bag','Hva trengs i morgen?','Utstyr til svømming, gym og trening'],
    barnas:['star','Oppgaver og barnas app',BSEG.filter(([k])=>featOn(k)).map(([,t])=>t).join(', ')],
    data:['down','Last ned familiens data','Alt dere har lagt inn, som én fil'],
    baby:['baby','Baby (0–2 år)',babies().length?babies().map(x=>esc(mname(x.who))+' · '+esc(ageTxt(x.birth))).join(' · '):'Amming, søvn, bleier, helse, dagbok og permisjon'],
    tohjem:['home2','To hjem',homesAll().length?homesAll().map(x=>`${esc(mname(x.who))} hos ${esc(homeOf(x,ymd(new Date())).at)}`).join(' · '):'Hvilken uke barna bor hvor'],
    barnapp:['phone','Barnas app','En enkel app på barnas mobil. Dere velger hva de ser'],
    skole:['bag','Skoleruta',kd?esc(kd.name)+' · ferier og fridager':'Velg kommune, så vises skolefri i kalenderen'],
    widget:['phone','Kalender på hjemskjermen',myWidget()?'Slått på for denne telefonen':'Se måneden eller dagen uten å åpne appen'],
    kalendere:['link','Spond og mobilkalenderen',S.feeds.length?`${S.feeds.length} koblet til · oppdateres av seg selv`:'Hent fra Spond, og se avtalene i mobilkalenderen'],
    bursdager:['cake','Bursdager og invitasjoner',(()=>{const l=bdays().map(x=>[x,nextBday(x)]).sort((a,b)=>a[1].days-b[1].days);return l.length?`Neste: ${esc(l[0][0].text)} ${daysTxt(l[0][1].days)}`:'Bursdager å huske, og invitasjoner med svarfrist'})()],
    kjoring:['car','Kjøreliste','Del kjøringen med andre familier'],
    turnus:['clock','Jobb og reiser','Arbeidstider, reiser og turnus'],
    frister:['card','Frister og datoer',(()=>{const l=bills().filter(x=>!x.paid);return l.length?`${l.length} ${l.length===1?'frist':'frister'} · neste ${dueTxt(daysTo(l[0].due))}`:'SFO, regninger, pass og garantier'})()],
    aarshjul:['wheel','Årshjulet','Huskelister for dekkskift, jul, 17. mai og skolestart'],
    pakk:['boat','Pakkelister',(()=>{const n=packLists().length;return n?`${n} ${n===1?'pakkeliste':'pakkelister'}`:'Pakkelister dere krysser av før dere drar'})()],
    onsker:['gift','Ønskelister','Hver sin liste, uten å røpe hvem som kjøper hva'],
    familie:['people','Hvem er med',`${n} ${n===1?'person':'personer'} · invitere og legge til`],
    info:['idcard','Familiekort','Lege, tannlege, størrelser og allergier'],
    varsler:['bell','Varsler',pushOn()?'På for denne telefonen':'Av. Slå på med ett trykk'],
    turer:['mount','Turer og utflukter',(()=>{const l=turer().filter(x=>!x.been);return l.length?`${l.length} ${l.length===1?'tur':'turer'} på ønskelista`:'Ønskeliste med lenker og hvem som blir med'})()],
    endre:['people','Endre det dere har lagt inn','Navn, personer, baby, to hjem, jobb og mer'],
    abonnement:['heart','Abonnement',window.KJOP&&KJOP.on()?KJOP.label():`${priceFor()} kr i måneden`]};
  return I[k]}
// Kort oppsummering under hver gruppe, så man ser hva som skjer uten å åpne den.
function groupSum(g){const k=ymd(new Date()),out=[];
  if(g.k==='barna'){if(featOn('lekser')){const n=homework().filter(x=>!x.done).length;if(n)out.push(`📚 ${n} ${n===1?'lekse':'lekser'}`)}
    if(featOn('tohjem'))homesAll().forEach(x=>out.push(`🏠 ${esc(mname(x.who))} hos ${esc(homeOf(x,k).at)}`));
    if(featOn('utstyr')){const t=gearOn(addDays(k,1)).length;if(t)out.push(`🎒 ${t} å pakke til i morgen`)}}
  if(g.k==='kalender'){if(featOn('bursdager')){const l=bdays().map(x=>[x,nextBday(x)]).filter(([,n])=>n.days<=14).sort((a,b)=>a[1].days-b[1].days);if(l.length)out.push(`🎂 ${esc(l[0][0].text)} ${daysTxt(l[0][1].days)}`)}
    const sv=items('event').filter(x=>x.party&&!x.party.svar&&x.date>=k).length;if(sv)out.push(`🎈 ${sv} ${sv===1?'invitasjon':'invitasjoner'} å svare på`)}
  if(g.k==='kalender'&&featOn('turnus'))tripsOn(k).forEach(x=>out.push(`🧳 ${esc(mname(x.who))} i ${esc(x.place||'reise')}`));
  if(g.k==='hverdag'&&featOn('frister')){const l=bills().filter(x=>!x.paid&&x.due&&daysTo(x.due)<=7);if(l.length)out.push(`💳 ${l.length} ${l.length===1?'frist':'frister'} denne uka`)}
  if(g.k==='hverdag'){const r=remindDates().length;if(r)out.push(`📌 ${r} ${r===1?'dato':'datoer'} å huske`)}
  return out.slice(0,3)}
// Liten tekst under hver gruppe: hva som ligger inni (bare det dere har slått på)
const GSHORT={widget:'Hjemskjermen',baby:'Baby',rutiner:'Rutiner',oppgaver:'Ukepenger',lekser:'Lekser',utstyr:'Utstyr',barnas:'Oppgaver',tohjem:'To hjem',barnapp:'Barnas app',skole:'Skoleruta',kalendere:'Spond',bursdager:'Bursdager',kjoring:'Kjøreliste',turnus:'Jobb',frister:'Frister',onsker:'Ønskelister',familie:'Hvem er med',info:'Familiekort',turer:'Turer'};
const grpInside=g=>{const l=g.items.filter(hubOn).map(k=>GSHORT[k]||k).map((t,i)=>i&&t!=='Spond'?t.toLowerCase():t);return l.length>1?l.slice(0,-1).join(', ')+' og '+l[l.length-1]:l.join('')};
function hjemGroups(el){const gk=S.hub&&S.hub.slice(2),g=HGROUPS.find(x=>x.k===gk);
  const card=k=>{const i=hubInfo(k);return `<button class="card hub" data-hub="${k}"><span class="hi">${HI[i[0]]}</span><span class="tx"><b>${i[1]}</b><small>${i[2]}</small></span><span class="go" aria-hidden="true">›</span></button>`};
  if(!g){const ms=S.fam.members;
    el.innerHTML=`<div class="sechead"><div><h2>Hjem</h2></div></div>
    ${turCards()}<div class="hgrid">${HGROUPS.filter(x=>x.k!=='innst'&&x.items.some(hubOn)).map(x=>{const sm=groupSum(x);return `<button class="card hgrp" data-grp="${x.k}"><span class="gi${[...x.ic].length>1?' two':''}" aria-hidden="true">${x.ic}</span><b>${x.name}</b><small class="gin">${grpInside(x)}</small>${sm.length?`<span class="gs">${sm.map(t=>`<span>${t}</span>`).join('')}</span>`:''}</button>`}).join('')}</div>
    <button class="card hub" data-grp="innst" style="margin-top:12px"><span class="hi emo">⚙️</span><span class="tx"><b>Innstillinger</b><small>Endre det dere har lagt inn, varsler og abonnement</small></span><span class="go" aria-hidden="true">›</span></button>`;
    el.querySelectorAll('[data-grp]').forEach(b=>b.onclick=()=>{S.hub='g:'+b.dataset.grp;paint();window.scrollTo(0,0)});bindTurCards(el);
    return}
  const list=g.items.filter(k=>k!=='pakk'&&hubOn(k));
  let top='';
  if(g.k==='barna'){const kids=S.fam.members.filter(isKid),k=ymd(new Date());
    top=kids.length?`<div class="kidrow">${kids.map(m=>{const w=wallet(m.id),st=starSum(w),hw=homework(m.id).filter(x=>!x.done).length,h=homesAll().find(x=>x.who===m.id);
      return `<button class="card kidc" data-me="${m.id}"><span class="avatar" style="background:${m.color}">${esc(initials(m.name))}</span><b>${esc(m.name)}</b><small>${[ageOf(m),`⭐ ${st}`,featOn('lekser')&&hw&&`📚 ${hw}`,featOn('tohjem')&&h&&`🏠 ${esc(homeOf(h,k).at)}`].filter(Boolean).join(' · ')||'&nbsp;'}</small></button>`}).join('')}</div><p class="muted small" style="margin:-4px 0 12px">Trykk på et barn for å endre navn, fødselsdato eller om det er voksen.</p>`
      :`<div class="card muted" style="margin-bottom:12px">Ingen barn i familien ennå. <button class="lnk" id="gkid">Legg til barn</button></div>`}
  el.innerHTML=`<button class="back" id="gback">‹ Hjem</button><div class="sechead"><div><div class="eyebrow">Hjem</div><h2>${g.ic} ${g.name}</h2></div></div>${top}
    <div class="stack">${list.map(card).join('')}
    ${g.k==='innst'?`<button class="card hub" id="hfeat"><span class="hi emo">🧩</span><span class="tx"><b>Velg hva dere bruker</b><small>Skjul det dere ikke trenger, eller slå på mer</small></span><span class="go" aria-hidden="true">›</span></button>`:''}</div>
    ${g.k==='innst'?`${isStandalone()?'':'<button class="btn ghost block" id="hsb" style="margin-top:18px">📱 Legg appen på hjemskjermen</button>'}`:''}`;
  $('#gback').onclick=()=>{S.hub=null;paint();window.scrollTo(0,0)};el.querySelectorAll('.kidc[data-me]').forEach(b=>b.onclick=()=>memberSheet(b.dataset.me));
  el.querySelectorAll('[data-hub]').forEach(b=>b.onclick=()=>{if(b.dataset.hub==='pakk'){S.listSeg='pakk';setTab('lister');return}S.hub=b.dataset.hub;paint();window.scrollTo(0,0)});
  [$('#hfeat'),$('#gmore')].forEach(b=>{if(b)b.onclick=()=>wizard(3)});{const a=$('#gkid');if(a)a.onclick=addMemberSheet}
  {const hb=$('#hsb');if(hb)hb.onclick=homeScreenSheet}}
/* ---------- lekser: notat kind:'homework' {who, text, subj, due, done, byKid} ---------- */
const homework=who=>items('note').filter(x=>x.kind==='homework'&&(!who||x.who===who)).sort((a,b)=>(a.done-b.done)||(a.due||'9').localeCompare(b.due||'9'));
const kidsOf=()=>S.fam.members.filter(isKid);
function hwPage(el,back){const kids=kidsOf().length?kidsOf():S.fam.members;if(!S.rwho||!kids.some(k=>k.id===S.rwho))S.rwho=kids[0].id;const who=S.rwho,today=ymd(new Date());
  const list=homework(who),open=list.filter(x=>!x.done),done=list.filter(x=>x.done).slice(-10).reverse();
  const row=x=>`<div class="item ${x.done?'done':''}"><input type="checkbox" class="check" data-hw="${x.id}" ${x.done?'checked':''} aria-label="${esc(x.text)}"><div class="txt"><div class="main">${x.subj?`<b>${esc(x.subj)}:</b> `:''}${esc(x.text)}</div><div class="meta">${x.due?(x.due<today&&!x.done?'⚠️ ':'')+'Til '+dayName(x.due)+' '+parseYmd(x.due).getDate()+'. '+MONTHS[parseYmd(x.due).getMonth()]:''}${x.byKid?' · lagt inn av '+esc(mname(x.who)):''}</div></div><button class="x" data-hwx="${x.id}" aria-label="Slett ${esc(x.text)}">×</button></div>`;
  el.innerHTML=back+`<div class="sechead"><div><div class="eyebrow">Hjem</div><h2>Lekser</h2></div></div>
  <p class="muted" style="margin:-4px 0 12px">Legg inn leksene, så ser barna dem i sin egen app og kan krysse av.</p>
  <div class="chips" style="margin-bottom:14px">${kids.map(m=>`<button class="fchip" data-rw="${m.id}" aria-pressed="${m.id===who}"><span class="dot" style="background:${m.color}"></span>${esc(m.name)}</button>`).join('')}</div>
  <form class="box stack" id="hwf" style="margin-bottom:14px"><div class="field"><label for="hwt">Ny lekse</label><input class="input" id="hwt" maxlength="80" placeholder="F.eks. Les side 12–15" required></div>
    <div class="grid2"><div class="field"><label for="hws">Fag</label><input class="input" id="hws" maxlength="30" placeholder="F.eks. Norsk" list="hwsl"><datalist id="hwsl">${['Norsk','Matte','Engelsk','Naturfag','Samfunnsfag','KRLE','Musikk','Gym','Kunst og håndverk'].map(f=>`<option value="${f}">`).join('')}</datalist></div>
    <div class="field"><label for="hwd">Til</label><input class="input" type="date" id="hwd" value="${addDays(today,1)}" required></div></div><button class="btn">Legg til</button></form>
  <div class="box" style="padding:4px 14px"><div class="list">${open.map(row).join('')||'<p class="empty" style="padding:12px 0">Ingen lekser nå. 🎉</p>'}</div></div>
  ${done.length?`<div class="eyebrow" style="margin:16px 0 6px">Ferdig</div><div class="box" style="padding:4px 14px"><div class="list">${done.map(row).join('')}</div></div>`:''}`;
  el.querySelectorAll('[data-rw]').forEach(b=>b.onclick=()=>{S.rwho=b.dataset.rw;paint()});
  $('#hwf').onsubmit=async e=>{e.preventDefault();const t=$('#hwt').value.trim();if(!t)return;
    try{await saveItem(uid(),{type:'note',kind:'homework',text:t.slice(0,80),subj:$('#hws').value.trim().slice(0,30),due:$('#hwd').value,who,done:false,by:S.mid,at:Date.now()});act(`la inn lekse til ${mname(who)}: «${t}»`)}catch(er){toast('Leksen ble ikke lagret. Prøv igjen.')}};
  el.querySelectorAll('[data-hw]').forEach(c=>c.onchange=()=>{const x=findItem(c.dataset.hw);if(x)safe(saveItem(x.id,Object.assign({},x,{done:c.checked,at:Date.now()})))});
  el.querySelectorAll('[data-hwx]').forEach(b=>b.onclick=()=>safe(removeItem(b.dataset.hwx)))}
/* ---------- barnas app: hemmelig lenke per barn (tabell kid_links) + valg i notat 'kid-<mid>' kind:'kidapp' {who, feats} ---------- */
const KID_FEATS=[['plan','📅','Min plan','Egne avtaler og familiens felles avtaler'],['rutiner','🪥','Rutiner','Morgen og kveld med bilder'],['oppgaver','⭐','Oppgaver og ukepenger','Gjøremål, oppgaver, stjerner og kroner'],
  ['lekser','📚','Lekser','Se og krysse av lekser, og legge inn nye'],['middag','🍽️','Middag','Hva dere skal spise denne uka'],['bursdager','🎂','Bursdager','Hvem som snart har bursdag'],
  ['tohjem','🏠','Hvor jeg bor','Hvilket hjem barnet er i (to hjem)'],['onsker','🎁','Ønskeliste','Barnet kan legge inn egne ønsker'],['utstyr','🎒','Hva trengs i morgen?','Huskeliste til trening og svømming']];
const kidCfg=mid=>findItem('kid-'+mid)||{type:'note',kind:'kidapp',text:'Barnas app',who:mid,feats:{}};
const kidOn=(c,k)=>(c.feats||{})[k]!==false;
function kidAppPage(el,back){const kids=kidsOf();
  if(!kids.length){el.innerHTML=back+`<div class="sechead"><div><div class="eyebrow">Hjem</div><h2>Barnas app</h2></div></div><div class="card muted">Legg til barna under Familien først. Så kan hvert barn få sin egen enkle app.</div>`;return}
  if(!S.rwho||!kids.some(k=>k.id===S.rwho))S.rwho=kids[0].id;const mid=S.rwho,m=member(mid),c=kidCfg(mid);
  el.innerHTML=back+`<div class="sechead"><div><div class="eyebrow">Hjem</div><h2>Barnas app</h2></div></div>
  <p class="muted" style="margin:-4px 0 12px">Barna får en enkel app på sin egen mobil eller nettbrett. Den viser bare det dere velger her, og ingen e-post trengs.</p>
  <div class="chips" style="margin-bottom:14px">${kids.map(k=>`<button class="fchip" data-rw="${k.id}" aria-pressed="${k.id===mid}"><span class="dot" style="background:${k.color}"></span>${esc(k.name)}</button>`).join('')}</div>
  <div class="box stack" style="gap:8px;margin-bottom:14px" id="kab"><p class="muted small" style="margin:0">Henter …</p></div>
  <div class="eyebrow" style="margin-bottom:6px">Dette får ${esc(m.name)} se</div>
  <div class="box" style="padding:4px 14px"><div class="list">${KID_FEATS.map(([k,ic,t,d])=>`<label class="item" style="cursor:pointer"><span class="emo">${ic}</span><div class="txt"><div class="main">${t}</div><div class="meta">${d}</div></div><input type="checkbox" class="check" data-kf="${k}" ${kidOn(c,k)?'checked':''} aria-label="${t}"></label>`).join('')}</div></div>
  <p class="muted small" style="margin:10px 0 0">Private ting og det de andre voksne gjør, vises aldri i barnas app.</p>`;
  el.querySelectorAll('[data-rw]').forEach(b=>b.onclick=()=>{S.rwho=b.dataset.rw;paint()});
  el.querySelectorAll('[data-kf]').forEach(b=>b.onchange=()=>{const cur=kidCfg(mid),f=Object.assign({},cur.feats||{},{[b.dataset.kf]:b.checked});safe(saveItem('kid-'+mid,Object.assign({},cur,{feats:f,by:S.mid,at:Date.now()})))});
  kidLinkBox(mid)}
async function kidLinkBox(mid){const m=member(mid),box=$('#kab');if(!box)return;let tok=null,err=false;
  try{const r=await q(SB.from('kid_links').select('token').eq('member_id',mid));tok=r&&r[0]&&r[0].token}catch(e){err=true}
  const link=()=>location.origin+'/meg.html?k='+tok;
  const draw=async()=>{if(!$('#kab'))return;
    if(err){$('#kab').innerHTML=`<b>📱 Slå på barnas app</b><p class="small" style="margin:0">Dette må slås på i lagringen én gang. Kjør filen <b>barnas-app.sql</b> i Supabase (SQL Editor), slik du har gjort før.</p>`;return}
    $('#kab').innerHTML=tok?`<b>📱 ${esc(m.name)}s app er klar</b><p class="small" style="margin:0">Åpne lenken på ${esc(m.name)}s mobil eller nettbrett og legg den på hjemskjermen. Eller la ${esc(m.name)} skanne koden.</p>
      <div id="kqr" style="width:150px;margin:4px auto"></div><button class="btn block" id="kas">📨 Send lenken</button><button class="btn line block" id="kac">Kopier lenken</button><button class="btn ghost block" id="kax">Stopp appen</button>`
      :`<b>📱 Lag app til ${esc(m.name)}</b><p class="small" style="margin:0">Du får en lenke som du åpner på ${esc(m.name)}s mobil eller nettbrett. Den virker til du stopper den.</p><button class="btn block" id="kan">Lag ${esc(m.name)}s app</button>`;
    const n=$('#kan');if(n)n.onclick=async()=>{const a=new Uint8Array(16);crypto.getRandomValues(a);const t=[...a].map(b=>b.toString(16).padStart(2,'0')).join('');
      try{await q(SB.from('kid_links').insert({token:t,family_id:S.fid,member_id:mid}));tok=t;act(`laget barnas app til ${m.name}`);draw()}catch(e){toast('Klarte ikke å lage appen. Prøv igjen.')}};
    const s=$('#kas');if(s)s.onclick=async()=>{try{if(navigator.share){await navigator.share({title:m.name+'s SOGNI',text:`Her er appen din, ${m.name}! Trykk på lenken og legg den på hjemskjermen.`,url:link()});return}}catch(e){if(e&&e.name==='AbortError')return}
      try{await navigator.clipboard.writeText(link());toast('Lenken er kopiert')}catch(e){toast(esc(link()))}};
    const cp=$('#kac');if(cp)cp.onclick=async()=>{try{await navigator.clipboard.writeText(link());toast('Lenken er kopiert')}catch(e){toast(esc(link()))}};
    const x=$('#kax');if(x)x.onclick=async()=>{try{await q(SB.from('kid_links').delete().eq('member_id',mid));tok=null;toast(`${esc(m.name)}s app er stoppet`);draw()}catch(e){toast('Ble ikke stoppet. Prøv igjen.')}};
    if(tok&&$('#kqr')){try{await loadQR();const qq=qrcode(0,'M');qq.addData(link());qq.make();$('#kqr').innerHTML=qq.createSvgTag({cellSize:4,margin:0,scalable:true})}catch(e){}}};
  draw()}
/* ---------- ønskelister: notat 'wish-<mid>' kind:'wish' {who, list:[{t,u,got}]}. Den som ønsker ser ikke hvem som kjøper. ---------- */
const wishOf=who=>findItem('wish-'+who)||{type:'note',kind:'wish',text:'Ønskeliste',who,list:[]};
async function saveWish(w,list){try{await saveItem('wish-'+w.who,Object.assign({},w,{list,by:S.mid,at:Date.now()}))}catch(e){toast('Ønskelisten ble ikke lagret. Notater og lister må slås på i lagringen først.')}}
function wishPage(el,back){const ms=S.fam.members;if(!S.wwho||!member(S.wwho))S.wwho=S.mid;const who=S.wwho,w=wishOf(who),mine=who===S.mid,l=w.list||[];
  el.innerHTML=back+`<div class="sechead"><div><div class="eyebrow">Hjem</div><h2>Ønskelister</h2></div></div>
  <div class="chips" style="margin-bottom:14px">${ms.map(m=>`<button class="fchip" data-ww="${m.id}" aria-pressed="${m.id===who}"><span class="dot" style="background:${m.color}"></span>${m.id===S.mid?'Min liste':esc(m.name)}</button>`).join('')}</div>
  <p class="muted small" style="margin:0 0 10px">${mine?'Skriv det du ønsker deg. Du ser ikke hvem som kjøper hva, så det blir en overraskelse.':`Trykk «Jeg kjøper» så vet de andre at den er tatt. ${esc(member(who).name)} ser det ikke.`}</p>
  ${mine||!member(who).user_id?`<form class="stack" id="wf" style="margin-bottom:12px"><input class="input" id="wt" maxlength="80" placeholder="Hva ønsker ${mine?'du':esc(member(who).name)} seg?" aria-label="Ønske" autocomplete="off"><input class="input" id="wu" maxlength="500" inputmode="url" placeholder="Lenke til butikken (valgfritt)" aria-label="Lenke"><button class="btn">Legg til ønske</button></form>`:''}
  <div class="card" style="padding:4px 14px"><div class="list">${l.length?l.map((x,i)=>`<div class="item"><div class="txt"><div class="main">${esc(x.t)}</div>${x.u?`<div class="meta"><a href="${esc(x.u)}" target="_blank" rel="noopener">Se i butikken ↗</a></div>`:''}${!mine&&x.got?`<div class="meta">✓ ${x.got===S.mid?'Du kjøper':esc(mname(x.got))+' kjøper'}</div>`:''}</div>
    ${mine?`<button class="x" data-wx="${i}" aria-label="Fjern ${esc(x.t)}">×</button>`:x.got&&x.got!==S.mid?'':`<button class="btn sm ${x.got?'ghost':''}" data-wg="${i}">${x.got?'Angre':'Jeg kjøper'}</button>`}${!mine&&!member(who).user_id?`<button class="x" data-wx="${i}" aria-label="Fjern">×</button>`:''}</div>`).join(''):'<p class="empty" style="margin:10px 0">Ingen ønsker ennå.</p>'}</div></div>`;
  el.querySelectorAll('[data-ww]').forEach(b=>b.onclick=()=>{S.wwho=b.dataset.ww;paint()});
  const f=$('#wf');if(f)f.onsubmit=e=>{e.preventDefault();const t=$('#wt').value.trim();if(!t)return;let u=$('#wu').value.trim();if(u&&!/^https?:\/\//i.test(u))u='https://'+u;saveWish(w,l.concat({t:t.slice(0,80),u:u.slice(0,500),got:null}))};
  el.querySelectorAll('[data-wx]').forEach(b=>b.onclick=()=>saveWish(w,l.filter((_,i)=>i!==+b.dataset.wx)));
  el.querySelectorAll('[data-wg]').forEach(b=>b.onclick=()=>{const i=+b.dataset.wg;saveWish(w,l.map((x,j)=>j===i?Object.assign({},x,{got:x.got?null:S.mid}):x))})}
/* ---------- familiekort: notat 'info-<mid>' kind:'info'. Bare familien kan lese det. ---------- */
const INFO_F=[['lege','Fastlege','Navn og telefon'],['tann','Tannlege','Navn og telefon'],['allergi','Allergier','F.eks. nøtter, pollen'],['med','Medisiner',''],['blod','Blodtype',''],['sko','Skostørrelse',''],['klaer','Klesstørrelse',''],['skole','Skole / barnehage','Navn, klasse og telefon'],['annet','Annet','Alt annet som er greit å ha']];
const infoOf=who=>findItem('info-'+who)||{type:'note',kind:'info',text:'Familiekort',who};
/* Samtykke før helseopplysninger (familiekort og babyens helse). Lagres per person: notat 'consent-<mid>' {health: tidspunkt} */
const healthOk=()=>{const c=findItem('consent-'+S.mid);return !!(c&&c.health)};
function healthConsent(el,back){el.innerHTML=(back||'')+`<div class="box stack" style="gap:10px"><div class="eyebrow">Før du begynner</div><h2 style="margin:0">Helseopplysninger</h2>
  <p class="small" style="margin:0">Her kan du lagre ting som allergier, medisiner, feber og vaksiner. Det er helseopplysninger, og de er ekstra beskyttet etter personvernreglene (GDPR).</p>
  <ul class="small" style="margin:0;padding-left:18px"><li>Bare dere i familien kan se det.</li><li>Det lagres kryptert på servere i EU, og brukes ikke til noe annet.</li><li>Du kan endre eller slette det når som helst, og laste ned alt under Innstillinger.</li><li>Lagre bare det du er komfortabel med.</li></ul>
  <p class="small" style="margin:0"><a href="/personvern.html" target="_blank" rel="noopener">Les personvernerklæringen</a></p>
  <button class="btn block" id="hcok">Jeg samtykker</button></div>`;
  $('#hcok').onclick=async()=>{try{await saveItem('consent-'+S.mid,{type:'note',kind:'consent',text:'Samtykke',who:S.mid,health:Date.now(),by:S.mid,at:Date.now()});toast('Takk!');paint()}catch(e){toast('Ble ikke lagret. Prøv igjen.')}}}
function infoPage(el,back){if(!healthOk())return healthConsent(el,back+`<div class="sechead"><div><div class="eyebrow">Hjem</div><h2>Familiekort</h2></div></div>`);const ms=S.fam.members;if(!S.iwho||!member(S.iwho))S.iwho=S.mid;const who=S.iwho,x=infoOf(who),m=member(who);
  el.innerHTML=back+`<div class="sechead"><div><div class="eyebrow">Hjem</div><h2>Familiekort</h2></div></div>
  <div class="chips" style="margin-bottom:12px">${ms.map(k=>`<button class="fchip" data-iw="${k.id}" aria-pressed="${k.id===who}"><span class="dot" style="background:${k.color}"></span>${esc(k.name)}</button>`).join('')}</div>
  <p class="muted small" style="margin:0 0 10px">Bare dere i familien kan se dette. Lagre bare det dere er komfortable med.</p>
  <div class="card" style="padding:4px 14px"><div class="list">${INFO_F.map(([k,l])=>`<button class="item infor" data-if="${k}"><div class="txt"><div class="meta">${l}</div><div class="main">${x[k]?esc(x[k]):'<span class="muted">Legg til</span>'}</div></div><span class="go" aria-hidden="true">›</span></button>`).join('')}</div></div>
  ${x.pass?`<div class="box stack" style="gap:8px;margin-top:12px"><b>Vi lagrer ikke passnummer lenger</b><p class="small" style="margin:0">Appen trenger det ikke, og det er tryggest å ikke ha det her. Legg heller inn «Pass går ut» som husk-dato.</p><button class="btn line block" id="passx">Slett passnummeret</button></div>`:''}
  <p class="muted small" style="margin:14px 0 0">Husk-datoer som pass og garantier ligger nå under <button class="lnk" id="tofr">Frister og datoer</button>.</p>`;
  {const px=$('#passx');if(px)px.onclick=async()=>{const cur=Object.assign({},infoOf(who));delete cur.pass;await safe(saveItem('info-'+who,Object.assign(cur,{by:S.mid,at:Date.now()})));toast('Passnummeret er slettet')}}
  $('#tofr').onclick=()=>{S.hub='frister';paint();window.scrollTo(0,0)};
  el.querySelectorAll('[data-iw]').forEach(b=>b.onclick=()=>{S.iwho=b.dataset.iw;paint()});
  el.querySelectorAll('[data-if]').forEach(b=>b.onclick=()=>{const [k,l,ph]=INFO_F.find(f=>f[0]===b.dataset.if);
    sheet(`<div class="eyebrow">${esc(m.name)}</div><h2>${l}</h2><form class="stack" id="inf" style="margin-top:10px"><textarea class="input" id="inv2" maxlength="300" rows="3" placeholder="${ph}">${esc(x[k]||'')}</textarea><button class="btn block">Lagre</button></form>`,()=>{
      $('#inf').onsubmit=async e=>{e.preventDefault();const cur=infoOf(who);try{await saveItem('info-'+who,Object.assign({},cur,{[k]:$('#inv2').value.trim(),by:S.mid,at:Date.now()}));closeSheet()}catch(er){toast('Ble ikke lagret. Notater og lister må slås på i lagringen først.')}}})})}
/* ---------- turnus: notat 'rota-<mid>' kind:'rota' {who, start: mandag i uke 1, weeks, days:[kode per dag], t:{D,K,N}} ---------- */
const SHIFT={'':['Fri',''],D:['Dag','☀️'],K:['Kveld','🌆'],N:['Natt','🌙'],L:['Lang','⏱️'],B:['Borte','🛢️']};
const SHIFT_T={D:'07–15',K:'15–23',N:'23–07',L:'08–20'};
const rotas=()=>items('note').filter(x=>x.kind==='rota'&&member(x.who)&&x.start);
function shiftOn(x,k){const d=Math.floor((parseYmd(k)-parseYmd(x.start))/864e5);if(d<0)return '';const n=x.len||x.weeks*7;return (x.days||[])[d%n]||''}
const shiftsOn=k=>rotas().map(x=>({x,c:shiftOn(x,k)})).filter(o=>o.c);
const shiftTxt=(o)=>o.c==='B'?`🛢️ ${esc(mname(o.x.who))} er borte på jobb${o.x.place?' ('+esc(o.x.place)+')':''}`:`${SHIFT[o.c][1]} ${esc(mname(o.x.who))}: ${SHIFT[o.c][0].toLowerCase()}vakt ${(o.x.t||SHIFT_T)[o.c]||''}`;
function rotaPage(el,back,head){const ms=S.fam.members;if(!S.tw||!member(S.tw))S.tw=S.mid;const who=S.tw;
  const cur=findItem('rota-'+who),x=cur?Object.assign({},cur,{days:(cur.days||[]).slice()}):{type:'note',kind:'rota',text:'Turnus',who,weeks:2,start:ymd(weekDays(0)[0]),days:[],t:Object.assign({},SHIFT_T)};
  while(x.days.length<x.weeks*7)x.days.push('');x.days=x.days.slice(0,x.weeks*7);
  const draw=()=>{const ws=[...Array(x.weeks)].map((_,w)=>`<div class="rrow"><span class="rw">Uke ${w+1}</span>${[...Array(7)].map((_,d)=>{const c=x.days[w*7+d];const i=w*7+d;if(x.len&&i>=x.len)return '<span class="rc off"></span>';return `<button type="button" class="rc ${c?'on':''}" data-rc="${w*7+d}" aria-label="Uke ${w+1} ${DAYS[d]}: ${SHIFT[c][0]}"><span>${c||'·'}</span></button>`}).join('')}</div>`).join('');
    $('#rgrid').innerHTML=`<div class="rrow head"><span class="rw"></span>${'MTOTFLS'.split('').map(c=>`<span>${c}</span>`).join('')}</div>`+ws;
    $('#rgrid').querySelectorAll('[data-rc]').forEach(b=>b.onclick=()=>{const i=+b.dataset.rc,keys=Object.keys(SHIFT);x.days[i]=keys[(keys.indexOf(x.days[i])+1)%keys.length];draw()})};
  el.innerHTML=back+(head||`<div class="sechead"><div><div class="eyebrow">Hjem</div><h2>Turnus</h2></div></div>`)+`
  <div class="chips" style="margin-bottom:12px">${ms.filter(isAdult).map(k=>`<button class="fchip" data-tw="${k.id}" aria-pressed="${k.id===who}"><span class="dot" style="background:${k.color}"></span>${esc(k.name)}</button>`).join('')}</div>
  <p class="muted small" style="margin:0 0 10px">For deg som har vakter som gjentar seg, for eksempel hver 2. eller 6. uke. Trykk på dagene for å bytte mellom D (dag), K (kveld), N (natt), L (lang), B (borte, f.eks. offshore) og fri. Turnusen gjentas av seg selv og vises i kalenderen.</p>
  <div class="grid2" style="margin-bottom:10px"><div class="field"><label for="rwk">Antall uker</label><select class="select" id="rwk">${[1,2,3,4,5,6,8,10,12].map(n=>`<option${n===x.weeks?' selected':''}>${n}</option>`).join('')}</select></div>
  <div class="field"><label for="rst">Uke 1 starter</label><input class="input" type="date" id="rst" value="${x.start}"></div></div>
  <details class="help" style="margin-bottom:10px"${x.len?' open':''}><summary>Lag din egen rotasjon (f.eks. Nordsjøen)</summary>
   <p class="muted small" style="margin:8px 0">Skriv hvor mange dager du er på jobb og hvor mange du har fri, så fyller appen ut turnusen. Du kan rette enkeltdager etterpå.</p>
   <div class="chips" style="margin-bottom:8px">${[[14,28,'B','2 på / 4 fri'],[14,21,'B','2 på / 3 fri'],[14,14,'B','2 på / 2 fri'],[7,7,'D','1 uke på / 1 fri']].map(([a,b,c,t])=>`<button type="button" class="fchip" data-rp="${a},${b},${c}">${t}</button>`).join('')}</div>
   <div class="grid2"><div class="field"><label for="ron">Dager på jobb</label><input class="input" id="ron" inputmode="numeric" maxlength="2" value="${x.on||14}"></div><div class="field"><label for="roff">Dager fri</label><input class="input" id="roff" inputmode="numeric" maxlength="2" value="${x.off||28}"></div></div>
   <div class="grid2"><div class="field"><label for="rcode">Hva slags dager</label><select class="select" id="rcode">${['B','D','N','L','K'].map(c=>`<option value="${c}"${c===(x.code||'B')?' selected':''}>${c==='B'?'Borte hele døgnet':SHIFT[c][0]+'vakt'}</option>`).join('')}</select></div><div class="field"><label for="rpl">Hvor (valgfritt)</label><input class="input" id="rpl" maxlength="30" value="${esc(x.place||'')}" placeholder="F.eks. Troll A"></div></div>
   <p class="muted small" style="margin:0 0 8px">Første arbeidsdag er datoen i «Uke 1 starter».</p>
   <button type="button" class="btn line block" id="rgen">Lag turnusen</button></details>
  <div class="card" style="padding:10px;overflow-x:auto"><div id="rgrid"></div></div>
  <details class="help" style="margin-top:10px"><summary>Endre klokkeslett for vaktene</summary><div class="grid2" style="margin-top:8px">${['D','K','N','L'].map(c=>`<div class="field"><label for="rt${c}">${SHIFT[c][0]}</label><input class="input" id="rt${c}" maxlength="11" value="${esc((x.t||SHIFT_T)[c]||'')}"></div>`).join('')}</div></details>
  <div class="stack" style="margin-top:12px"><button class="btn block" id="rsave">Lagre turnus</button>${cur?'<button class="btn line block" id="rdel2">Slett turnus</button>':''}</div>`;
  draw();
  el.querySelectorAll('[data-tw]').forEach(b=>b.onclick=()=>{S.tw=b.dataset.tw;paint()});
  $('#rwk').onchange=()=>{delete x.len;x.weeks=+$('#rwk').value;while(x.days.length<x.weeks*7)x.days.push('');x.days=x.days.slice(0,x.weeks*7);draw()};
  el.querySelectorAll('[data-rp]').forEach(b=>b.onclick=()=>{const [a,o,c]=b.dataset.rp.split(',');$('#ron').value=a;$('#roff').value=o;$('#rcode').value=c});
  $('#rgen').onclick=()=>{const on=Math.max(1,Math.min(84,parseInt($('#ron').value,10)||0)),off=Math.max(0,Math.min(84-on,parseInt($('#roff').value,10)||0)),c=$('#rcode').value;
    x.len=on+off;x.on=on;x.off=off;x.code=c;x.place=$('#rpl').value.trim().slice(0,30);x.weeks=Math.ceil(x.len/7);x.days=[...Array(x.weeks*7)].map((_,i)=>i<on?c:'');
    const sel=$('#rwk');if(![...sel.options].some(o=>+o.value===x.weeks))sel.insertAdjacentHTML('beforeend',`<option>${x.weeks}</option>`);sel.value=String(x.weeks);draw();toast(`${on} dager på, ${off} fri. Trykk «Lagre turnus».`)};
  $('#rsave').onclick=async()=>{x.start=$('#rst').value||x.start;x.t={};['D','K','N','L'].forEach(c=>x.t[c]=$('#rt'+c).value.trim());
    try{await saveItem('rota-'+who,Object.assign({},x,{by:S.mid,at:Date.now()}));toast('Turnusen er lagret');act('oppdaterte turnusen sin')}catch(e){toast('Ble ikke lagret. Notater og lister må slås på i lagringen først.')}};
  const dl=$('#rdel2');if(dl)dl.onclick=()=>safe(removeItem('rota-'+who))}
/* ---------- rolig uke: hvor full er uka? ---------- */
function weekLoad(W){const ev=items('event').filter(x=>!x.busy||x.owner!==S.mid),td=items('todo');
  const per=W.map(d=>{const k=ymd(d);return {k,e:ev.filter(x=>occurs(x,k)),t:td.filter(x=>x.date===k&&!x.done),s:shiftsOn(k)}});
  const n=per.map(p=>p.e.length+p.t.length+p.s.length),total=n.reduce((a,b)=>a+b,0);
  const who={};per.forEach(p=>p.e.concat(p.t).forEach(x=>{if(x.who&&x.who!=='alle')who[x.who]=(who[x.who]||0)+1}));
  const top=Object.entries(who).sort((a,b)=>b[1]-a[1])[0];
  const lvl=total<=8?0:total<=18?1:2;let free=-1,min=99;n.forEach((v,i)=>{if(i<5&&v<min){min=v;free=i}});
  return {n,total,lvl,top,free,min}}
function calmBox(W){const L=weekLoad(W),max=Math.max(3,...L.n);const lab=['Rolig uke 🌿','Passe travel uke','Travel uke'][L.lvl];
  const tip=L.lvl===0?'God plass til å puste denne uka.':L.min===0?`${DAYS[L.free][0].toUpperCase()+DAYS[L.free].slice(1)} er ledig. Hold den gjerne fri.`:`Prøv å holde ${DAYS[L.free]} så rolig som mulig. Den har minst (${L.min}).`;
  return `<div class="calm lvl${L.lvl}"><div class="row between"><b>${lab}</b><span class="muted small">${L.total} ting</span></div>
    <div class="cbars" aria-hidden="true">${L.n.map(v=>`<i style="height:${Math.max(8,Math.round(v/max*100))}%"></i>`).join('')}</div>
    <p class="small" style="margin:0">${tip}${L.top&&L.top[1]>2?` ${esc(mname(L.top[0]))} har mest denne uka (${L.top[1]}).`:''}</p></div>`}
/* ---------- skriv ut uka i SOGNI-stil med QR-kode ---------- */
function loadQR(){return window.qrcode?Promise.resolve():new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js';s.onload=ok;s.onerror=no;document.head.appendChild(s)})}
function printSheet(){sheet(`<h2>Skriv ut uka</h2><p class="muted small" style="margin:0 0 12px">Du får uka på ett ark i SOGNI-stil, med en QR-kode som åpner uka i appen. Fint på kjøleskapet.</p>
  <div class="seg" style="margin-bottom:12px"><button type="button" data-pf="A4" aria-pressed="true">A4</button><button type="button" data-pf="A5" aria-pressed="false">A5</button></div>
  <button class="btn block" id="pgo">Skriv ut</button><p class="muted small" style="margin:10px 0 0">På mobilen kan du velge «Lagre som PDF» i stedet for skriver.</p>`,b=>{let f='A4';
  b.querySelectorAll('[data-pf]').forEach(x=>x.onclick=()=>{f=x.dataset.pf;b.querySelectorAll('[data-pf]').forEach(y=>y.setAttribute('aria-pressed',y===x))});
  $('#pgo').onclick=async()=>{const W=weekDays(S.week),url=location.origin+'/?uke='+ymd(W[0]);let qr='';
    try{await loadQR();const q=qrcode(0,'M');q.addData(url);q.make();qr=q.createSvgTag({cellSize:3,margin:0,scalable:true})}catch(e){}
    const ev=items('event'),td=items('todo'),dn=items('dinner');
    const days=W.map((d,i)=>{const k=ymd(d),h=holidays(d.getFullYear())[k],e=ev.filter(x=>occurs(x,k)).sort((a,b)=>(a.time||'99').localeCompare(b.time||'99')),din=dn.find(x=>x.date===k),t=td.filter(x=>x.date===k);
      return `<section class="pday"><h3>${DAYS[i]} <span>${d.getDate()}.${d.getMonth()+1}</span></h3>${h?`<p class="ph">${h}</p>`:''}${bdayOn(k).map(b=>`<p class="ph">${bdayTxt(b,k)}</p>`).join('')}${homesOn(k).map(o=>`<p class="pm">🏠 ${esc(mname(o.x.who))} hos ${esc(o.h.at)}</p>`).join('')}
      <ul>${e.map(x=>`<li><b>${esc(x.time||'')}</b> ${esc(x.text)} <i style="background:${evColor(x)}"></i></li>`).join('')}${t.map(x=>`<li>☐ ${esc(x.text)}</li>`).join('')}</ul>${din?`<p class="pdin">Middag: ${esc(dinnerTitle(din))}</p>`:''}</section>`}).join('');
    let pw=$('#printWeek');if(!pw){pw=document.createElement('div');pw.id='printWeek';document.body.appendChild(pw)}
    pw.innerHTML=`<style>@page{size:${f} portrait;margin:${f==='A4'?'14mm':'9mm'}}</style><div class="pwrap ${f}"><header><div><div class="pe">SOGNI · Familieplanlegger</div><h1>Uke ${isoWeek(W[0])}</h1><div class="pr">${W[0].getDate()}. ${MONTHS[W[0].getMonth()]} – ${W[6].getDate()}. ${MONTHS[W[6].getMonth()]} ${W[6].getFullYear()} · ${esc(S.fam.name)}</div></div>${qr?`<div class="pqr">${qr}<span>Åpne uka i appen</span></div>`:''}</header>
      <div class="pgrid">${days}<section class="pday pnote"><h3>Notater</h3></section></div><footer>dream it · plan it · live it</footer></div>`;
    closeSheet();setTimeout(()=>window.print(),300)}})}
/* ---------- varsler: «God morgen» kl. 7 og «Uka som kommer» søndag kl. 18 ---------- */
const VAPID_PUBLIC='BOFZV7PF7s6UsuXiWz_crptZK4OkPnhlW1DLyHlPfaAAU536K6LSgsSoG3ASzFTmn8j_qoNJ4Vv5lGU9l0j5qEQ';
const pushOk=()=>'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
const isIOS=()=>/iPhone|iPad|iPod/.test(navigator.userAgent);
const pushId=()=>'push-'+(ls.get('sogni_push_dev',null)||(()=>{const v=uid().slice(0,12);ls.set('sogni_push_dev',v);return v})());
const myPush=()=>items('note').find(x=>x.kind==='push'&&x.id===pushId());
function b64key(s){const p='='.repeat((4-s.length%4)%4),b=atob((s+p).replace(/-/g,'+').replace(/_/g,'/'));return Uint8Array.from(b,c=>c.charCodeAt(0))}
// Hva man kan få varsel om. De tre første slås på med én knapp.
const PUSHK=[['remind','🔔 Før avtaler','Når avtalen har en påminnelse, for eksempel 30 min før',true],['morning','☀️ God morgen','Kl. 7: dagens avtaler, frister, bursdager og middag',true],['msgs','💬 Meldinger','Når den andre forelderen skriver om barna, eller noen skriver i chatten på en tur',true],
  ['evening','🎒 Husk til i morgen','Kl. 20: utstyr barna trenger, og D-vitamin til babyen hvis det ikke er gitt',false],['sunday','🗓️ Uka som kommer','Søndag kl. 18: hvor travel uka blir',false]];
const pushPref=(p,k)=>k==='remind'?p.remind!==false:!!p[k];
const pushOn=()=>{const p=myPush();return !!(p&&p.sub&&pushOk()&&Notification.permission==='granted')};
// Android-appen er installert, men siden er åpnet i et nettleservindu (for eksempel fra en lenke). Der kan ikke appen få varsler.
const pushWrongWindow=()=>/Android/.test(navigator.userAgent)&&!isStandalone()&&!S.pushHere&&ls0('sogni-kilde')==='android';
const ls0=k=>{try{return localStorage.getItem(k)}catch(e){return null}};
const appLink=()=>`intent://${location.host}/?kilde=android&varsler=1#Intent;scheme=https;package=no.sogni.familie;S.browser_fallback_url=${encodeURIComponent(location.origin+'/?varsler=1')};end`;
async function pushSub(){const r=await navigator.serviceWorker.ready;return await r.pushManager.getSubscription()||await r.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64key(VAPID_PUBLIC)})}
const savePush=(pref,sub)=>saveItem(pushId(),Object.assign({type:'note',kind:'push',private:true,owner:S.mid,mid:S.mid,sub:sub.toJSON(),dev:navigator.userAgent.slice(0,80),at:Date.now()},Object.fromEntries(PUSHK.map(([k])=>[k,!!pref[k]]))));
async function setPush(pref){
  if(Notification.permission!=='granted'){let p;try{p=await Notification.requestPermission()}catch(e){p='default'}if(p!=='granted'){if(p!=='denied')toast('Trykk på knappen igjen og velg «Tillat».');return false}}
  let sub;try{sub=await pushSub()}catch(e){toast('Klarte ikke å slå på varsler på denne telefonen.');return false}
  try{await savePush(pref,sub);ls.set('sogni_push_pref',{fid:S.fid,mid:S.mid,pref})}catch(e){toast('Det ble ikke lagret. Prøv igjen.');return false}
  return true}
async function enablePush(){const ok=await setPush(Object.fromEntries(PUSHK.map(([k,,,d])=>[k,d])));if(ok)await testPush();return ok}
async function disablePush(){const old=myPush();ls.set('sogni_push_pref',null);try{if(old)await Back.delItem(S.fid,old.id)}catch(e){toast('Det ble ikke lagret. Prøv igjen.');return}
  try{const r=await navigator.serviceWorker.ready,s=await r.pushManager.getSubscription();if(s)await s.unsubscribe()}catch(e){}toast('Varslene er slått av')}
async function testPush(){let d={};try{const ses=(await SB.auth.getSession()).data.session;const r=await fetch('/api/notify',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+(ses&&ses.access_token||'')},body:JSON.stringify({kind:'test',id:pushId()})});d=await r.json()}catch(e){}
  toast(d.ok?'Vi har sendt deg et prøvevarsel. Det kommer om noen sekunder.':d.error==='limit'?'Vent litt før du prøver igjen.':'Varslene er på, men prøvevarselet ble ikke sendt. Prøv igjen om litt.')}
// Telefonen kan bytte varseladresse av seg selv. Da lagres den nye, så varslene ikke stopper uten at noen merker det.
let pushChecked='';
async function pushKeep(){if(!S.fam||!S.loaded.items||pushChecked===S.fid)return;pushChecked=S.fid;const w=ls.get('sogni_push_pref',null),p=myPush();
  if(!pushOk()||Notification.permission!=='granted'||(!p&&!(w&&w.fid===S.fid&&w.mid===S.mid)))return;
  try{const sub=await pushSub();if(!p||!p.sub||p.sub.endpoint!==sub.endpoint)await savePush(p?Object.fromEntries(PUSHK.map(([k])=>[k,pushPref(p,k)])):w.pref,sub)}catch(e){}}
setInterval(pushKeep,5000);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&S.fam&&S.tab==='hjem'&&S.hub==='varsler')paint()});
// Ett trykk fra «I dag» eller fra en avtale. Trengs det mer enn ett trykk, åpnes siden som viser hvordan.
async function pushQuick(){if(!pushOk()||pushWrongWindow()||Notification.permission==='denied'||(isIOS()&&!isStandalone()))return pushOpen();
  if(!await enablePush()&&Notification.permission==='denied')return pushOpen();paint()}
function pushOpen(){closeSheet();S.hub='varsler';setTab('hjem')}
const pushCan=()=>!pushOn()&&(pushOk()||(isIOS()&&!isStandalone()));
const pushAskOk=()=>pushCan()&&Date.now()-ls.get('sogni_push_nei',0)>30*864e5;
function pushCard(){return pushAskOk()?`<div class="card tip" style="margin-top:12px;gap:8px"><b>🔔 Vil du ha beskjed før avtaler?</b><span class="small muted">Da får du også dagens plan om morgenen, selv om appen er lukket.</span>
  <div class="row" style="gap:8px"><button class="btn sm" id="pcy">Slå på varsler</button><button class="btn sm ghost" id="pcn">Ikke nå</button></div></div>`:''}
function bindPushCard(){const y=$('#pcy'),n=$('#pcn');if(y)y.onclick=async()=>{y.disabled=true;await pushQuick();y.disabled=false};if(n)n.onclick=()=>{ls.set('sogni_push_nei',Date.now());paint()}}
function pushAskSheet(){if(!pushAskOk())return;sheet(`<h2>Slå på varsler?</h2><p class="muted" style="margin:0 0 14px">Avtalen har en påminnelse. Slå på varsler, så får du den også når appen er lukket.</p>
  <div class="stack" style="gap:8px"><button class="btn block" id="pay">🔔 Slå på varsler</button><button class="btn ghost block" id="pan">Ikke nå</button></div>`,()=>{
  $('#pay').onclick=async()=>{const b=$('#pay');b.disabled=true;await pushQuick();closeSheet()};$('#pan').onclick=()=>{ls.set('sogni_push_nei',Date.now());closeSheet()}})}
function pushPage(el,back){const p=myPush()||{},head=back+`<div class="sechead"><div><div class="eyebrow">Innstillinger</div><h2>Varsler</h2></div></div>`,box=h=>`<div class="box stack" style="gap:10px">${h}</div>`,ol=l=>`<ol class="small" style="margin:0;padding-left:18px">${l.map(t=>`<li>${t}</li>`).join('')}</ol>`;
  if(isIOS()&&!isStandalone()){el.innerHTML=head+box(`<b>Legg SOGNI på hjemskjermen først</b><p class="small" style="margin:0">På iPhone kommer varsler bare når appen ligger på hjemskjermen.</p>`+ol(['Åpne appen i Safari.','Trykk på Del-knappen (firkant med pil opp).','Velg «Legg til på Hjem-skjerm».','Åpne SOGNI fra hjemskjermen og kom tilbake hit.']));return}
  if(pushWrongWindow()){el.innerHTML=head+box(`<b>Åpne SOGNI-appen</b><p class="small" style="margin:0">Du ser SOGNI i et nettleservindu nå. Varslene slås på i selve appen.</p><a class="btn block" href="${esc(appLink())}">Åpne appen</a><p class="muted small" style="margin:0">Skjer det ingenting? Lukk dette vinduet og trykk på SOGNI-ikonet på telefonen.</p><button class="lnk" id="phere" style="align-self:center">Jeg bruker nettleseren</button>`);$('#phere').onclick=()=>{S.pushHere=true;paint()};return}
  if(!pushOk()){el.innerHTML=head+box('<b>Denne nettleseren kan ikke vise varsler</b><p class="small" style="margin:0">Åpne appen i Chrome eller Samsung Internett, så går det.</p>');return}
  if(Notification.permission==='denied'){const app=isStandalone();el.innerHTML=head+box(`<b>Varsler er slått av på telefonen</b><p class="small" style="margin:0">Slik slår du dem på:</p>`+ol(app?['Gå til hjemskjermen og hold fingeren på SOGNI-ikonet.','Trykk på ⓘ, og så på «Varsler».','Slå på «Tillat varsler».','Lukk SOGNI helt, og åpne appen igjen. Hjelper ikke det, start telefonen på nytt.']:['Trykk på ikonet til venstre for adressen øverst.','Trykk på «Tillatelser», og så på «Varsler».','Velg «Tillat».'])+`<button class="btn block" id="pagain">Jeg har slått dem på</button>`);$('#pagain').onclick=()=>{const b=$('#pagain');b.disabled=true;b.textContent='Sjekker …';ls.set('sogni_push_again',Date.now());location.replace('/?varsler=1')};
    if(Date.now()-ls.get('sogni_push_again',0)<60000){ls.del('sogni_push_again');setTimeout(()=>toast('Telefonen sier fortsatt nei til varsler fra SOGNI.'),600)}return}
  if(!pushOn()){el.innerHTML=head+box(`<b>Få beskjed selv om appen er lukket</b><p class="small" style="margin:0">Du får påminnelser før avtaler, dagens plan om morgenen og beskjed om nye meldinger.</p><button class="btn block" id="pdef">🔔 Slå på varsler</button><p class="muted small" style="margin:0">Spør telefonen, velger du «Tillat». Hver i familien slår på varsler på sin egen telefon.</p>`);
    const d=$('#pdef');d.onclick=async()=>{d.disabled=true;d.textContent='Slår på …';await enablePush();paint()};return}
  const nOn=PUSHK.filter(([k])=>pushPref(p,k)).length;
  el.innerHTML=head+box(`<b>✅ Varsler er på</b><p class="small" style="margin:0">De kommer på denne telefonen, også når appen er lukket.</p><button class="btn block" id="ptest">Send meg et prøvevarsel</button><p class="muted small" style="margin:0">Kommer det ikke? Sjekk at «Ikke forstyrr» er av på telefonen.</p>`)
    +`<details style="margin-top:12px" id="pdet" ${S.pushDet?'open':''}><summary class="card" style="cursor:pointer;display:block"><b>Velg hva du vil ha varsel om</b><br><small class="muted">${nOn} av ${PUSHK.length} er på</small></summary><div class="stack" style="margin-top:8px">
    ${PUSHK.map(([k,t,s])=>`<label class="box row between" style="gap:12px;align-items:center"><span><b>${t}</b><br><small class="muted">${s}</small></span><input type="checkbox" data-pk="${k}" ${pushPref(p,k)?'checked':''} style="width:24px;height:24px;flex:none;accent-color:var(--accent)"></label>`).join('')}</div></details>
    <button class="btn line block" id="poff" style="margin-top:12px">Slå av alle varsler</button>`;
  $('#pdet').ontoggle=e=>{S.pushDet=e.target.open};
  $('#ptest').onclick=async()=>{const b=$('#ptest');b.disabled=true;await testPush();setTimeout(()=>{b.disabled=false},10000)};
  $('#poff').onclick=async()=>{$('#poff').disabled=true;await disablePush();paint()};
  const cb=[...el.querySelectorAll('[data-pk]')];cb.forEach(c=>c.onchange=async()=>{const pref=Object.fromEntries(cb.map(x=>[x.dataset.pk,x.checked]));if(!Object.values(pref).some(Boolean)){await disablePush();paint();return}
    cb.forEach(x=>x.disabled=true);if(await setPush(pref))toast('Lagret');else c.checked=!c.checked;cb.forEach(x=>x.disabled=false)})}
/* ---------- det norske årshjulet: ferdige lister til riktig tid ---------- */
const AARSHJUL=[
 ['dekkv','Vinterdekk',[10,1],[11,20],'🚗',['Bestille time for dekkskift','Sjekke mønsterdybde (minst 3 mm om vinteren)','Kjøpe piggdekk-oblat hvis kommunen krever det','Hente vinterdekkene fra lageret','Isskrape og spylervæske for vinter i bilen']],
 ['jul','Jul',[11,15],[12,23],'🎄',['Lage julegaveliste','Bestille julegaver i god tid','Sende julekort','Bake pepperkaker','Kjøpe juletre','Bestille julemat (ribbe, pinnekjøtt)','Adventskalender til barna','Planlegge hvem som er hvor i jula']],
 ['vinterferie','Vinterferie',[1,20],[2,28],'⛷️',['Sjekke uke for vinterferie i skoleruta','Smøre og sjekke ski','Sjekke at skisko og hjelm passer','Pakke ullundertøy og votter','Kvikklunsj og appelsin','Bestille hytte eller overnatting']],
 ['paske','Påske',[3,1],[4,10],'🐣',['Kjøpe påskeegg og godteri','Planlegge påskefjellet','Påskekrim','Pynte med påskeliljer','Handle mat før butikkene stenger']],
 ['dekks','Sommerdekk',[4,1],[5,15],'🚗',['Bestille time for dekkskift','Bytte før fristen for piggdekk','Sjekke sommerdekkene','Vaske bilen etter vinteren']],
 ['mai17','17. mai',[4,20],[5,16],'🇳🇴',['Lufte og sjekke bunad eller finklær','Pusse sko','Flagg og sløyfe','Bestille eller bake kake','Sjekke programmet for toget','Is-penger til barna','Avtale frokost og hvem som kommer']],
 ['sommer','Sommerferie',[6,1],[6,25],'☀️',['Sjekke at passene ikke har gått ut','Reiseforsikring','Bestille ferie','Solkrem og solhatt','Avtale hvem som passer huset og vanner blomstene']],
 ['skolestart','Skolestart',[8,1],[8,20],'🎒',['Ny sekk eller sjekke den gamle','Penal, blyanter og viskelær','Gymtøy og innesko','Navnelapper på klær','Matboks og drikkeflaske','Regntøy og støvler som passer','Fylle ut skjemaer fra skolen']],
 ['matpakke','Matpakke for uka',[1,1],[12,31],'🥪',['Brød','Pålegg','Grønnsaker til matpakken','Frukt','Matpapir eller bokser']]];
const inSeason=(a,b,k)=>{const md=k.slice(5);const f=pad(a[0])+'-'+pad(a[1]),t=pad(b[0])+'-'+pad(b[1]);return md>=f&&md<=t};
const seasonNow=k=>AARSHJUL.filter(s=>s[0]!=='matpakke'&&inSeason(s[2],s[3],k));
function useSeason(id){const s=AARSHJUL.find(x=>x[0]===id);const have=packLists().find(l=>l.text===s[1]);
  if(have){S.pack=have.id;S.listSeg='pakk';setTab('lister');return}
  newPack(s[1],s[5]).then(()=>{S.listSeg='pakk';setTab('lister')})}
function aarBox(el){if(!el)return;if(!featOn('aarshjul')){el.innerHTML='';return}const k=ymd(new Date());
  const l=AARSHJUL.slice().sort((a,b)=>(inSeason(b[2],b[3],k)&&b[0]!=='matpakke')-(inSeason(a[2],a[3],k)&&a[0]!=='matpakke'));
  el.innerHTML=`<div class="card" style="padding:10px 12px;margin-bottom:14px"><div class="lab" style="margin:0 0 6px"><span>🗓️ Årshjulet</span><button class="lnk" id="aarx" aria-label="Skjul årshjulet">Skjul</button></div>
  <p class="muted small" style="margin:0 0 8px">Ferdige huskelister for det som kommer hvert år. Trykk for å lage en liste.</p>
  <div class="chips">${l.map(s=>`<button class="fchip" data-sea="${s[0]}">${s[4]} ${s[1]}${inSeason(s[2],s[3],k)&&s[0]!=='matpakke'?' · nå':''}</button>`).join('')}</div></div>`;
  el.querySelectorAll('[data-sea]').forEach(b=>b.onclick=()=>useSeason(b.dataset.sea));
  $('#aarx').onclick=async()=>{await safe(saveFeats({aarshjul:false}));toast('Årshjulet er skjult. Du kan slå det på igjen under Hjem → Innstillinger.');aarBox(el)}}
function aarPage(el,back){const k=ymd(new Date());
  el.innerHTML=back+`<div class="sechead"><div><div class="eyebrow">Hjem</div><h2>Årshjulet</h2></div></div>
  <p class="muted" style="margin:-4px 0 12px">Ferdige huskelister for det som kommer hvert år i Norge. De dukker opp på I dag når det er tid for dem.</p>
  <div class="stack">${AARSHJUL.map(s=>`<button class="card hub" data-sea="${s[0]}"><span class="hi emo">${s[4]}</span><span class="tx"><b>${s[1]}${inSeason(s[2],s[3],k)&&s[0]!=='matpakke'?' <span class="cbadge">Nå</span>':''}</b><small>${s[0]==='matpakke'?'Hele året':`${s[2][1]}. ${MONTHS[s[2][0]-1]} – ${s[3][1]}. ${MONTHS[s[3][0]-1]}`} · ${s[5].length} punkter</small></span><span class="go">›</span></button>`).join('')}</div>`;
  el.querySelectorAll('[data-sea]').forEach(b=>b.onclick=()=>useSeason(b.dataset.sea))}
/* «Hvem ser dette?» for notater og lister. Bare den som laget den kan endre det. */
const canVis=x=>!x||x.by===S.mid||(x.private&&x.owner===S.mid);
const visPick=x=>canVis(x)?`<div class="field"><span class="lbl" style="font-weight:700;font-size:14px">Hvem ser dette?</span><div class="seg" id="vpick" style="margin:6px 0 0"><button type="button" data-vp="alle" aria-pressed="${!(x&&x.private)}">👨‍👩‍👧 Hele familien</button><button type="button" data-vp="meg" aria-pressed="${!!(x&&x.private)}">🔒 Bare meg</button></div></div>`:'';
// Blir noe privat, lages det på nytt med ny id, så det forsvinner med en gang hos de andre.
async function saveVis(x,d){if(x&&d.private&&!x.private){const id=uid();await saveItem(id,d);await removeItem(x.id).catch(()=>{});return id}await saveItem(x?x.id:uid(),d);return x&&x.id}
const visOf=x=>{const b=document.querySelector('#vpick [aria-pressed="true"]');const priv=b?b.dataset.vp==='meg':!!(x&&x.private);return priv?{private:true,owner:S.mid}:{private:false,owner:null}};
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('#vpick [data-vp]');if(!b)return;document.querySelectorAll('#vpick [data-vp]').forEach(y=>y.setAttribute('aria-pressed',y===b))});
function noteSheet(x){sheet(`<h2>${x?'Notat':'Nytt notat'}</h2><form class="stack" id="nf" style="margin-top:10px">
  <div class="field"><label for="nt">Overskrift</label><input class="input" id="nt" required maxlength="60" value="${x?esc(x.text):''}" placeholder="F.eks. Julegaver"></div>
  <div class="field"><label for="nb">Tekst</label><textarea class="input" id="nb" maxlength="2000" rows="6">${x?esc(x.body||''):''}</textarea></div>
  ${visPick(x)}
  <button class="btn block">Lagre</button>${x?'<button type="button" class="btn line block" id="ndel">Slett notatet</button>':''}</form>`,()=>{
  $('#nf').onsubmit=async e=>{e.preventDefault();const t=$('#nt').value.trim();if(!t)return;const d=Object.assign({type:'note',text:t.slice(0,60),body:$('#nb').value.trim().slice(0,2000),by:x?x.by:S.mid,at:Date.now()},visOf(x));
    try{await saveVis(x,d);closeSheet();if(!x&&!d.private)act(`la til notatet «${d.text}»`)}catch(er){toast('Notatet ble ikke lagret. Notater må slås på i lagringen først.')}};
  const dl=$('#ndel');if(dl)dl.onclick=()=>{safe(removeItem(x.id));closeSheet()}})}


/* ---------- actions & sheets ---------- */
function toggleTodo(id,on){const x=findItem(id);if(!x)return;const d=Object.assign({},x);delete d.id;d.done=on;safe(saveItem(id,d));if(on&&!x.private)act(`fullførte «${x.text}»`)}
function paintMonth(){const [y,m]=S.month,today=ymd(new Date()),hol=holidays(y),ev=items('event'),td=items('todo');
  const first=new Date(y,m,1),lead=(first.getDay()+6)%7,n=new Date(y,m+1,0).getDate();
  const wkBtn=i=>{const d=new Date(y,m,i),w=isoWeek(d);return `<button class="wk" data-wk="${ymd(d)}" aria-label="Vis uke ${w}">${w}</button>`};
  let cells='<span class="wd wk">uke</span>'+'MTOTFLS'.split('').map((c,i)=>`<span class="wd${i===6?' red':''}">${c}</span>`).join('')+wkBtn(1)+'<span></span>'.repeat(lead);
  for(let i=1;i<=n;i++){const k=y+'-'+pad(m+1)+'-'+pad(i),dow=(lead+i-1)%7;if(dow===0&&i>1)cells+=wkBtn(i);const e=ev.filter(x=>occurs(x,k)).sort((a,b)=>(a.time||'99').localeCompare(b.time||'99')),c=e.length+td.filter(x=>x.date===k&&!x.done).length,sd=schoolDay(k),bd=bdayOn(k).length;
    cells+=`<button class="mc${k===today?' today':''}${hol[k]||dow===6?' red':''}${sd&&sd.off?' ferie':''}" data-md="${k}" aria-label="${longDate(k)}${hol[k]?', '+hol[k]:''}${c?', '+c+' ting':''}"><span class="n">${i}</span>${bd?'<span class="mb">🎂</span>':''}${e.slice(0,2).map(x=>`<span class="me" style="border-color:${evColor(x)}">${esc(x.text)}</span>`).join('')}${c>2?`<span class="mm">+${c-2}</span>`:''}</button>`}
  $('#mbig').innerHTML=cells;
  {const hs=featOn('tohjem')?homesAll():[];let lg=$('#mhleg');if(!lg){$('#mbig').insertAdjacentHTML('afterend','<p id="mhleg" class="muted small" style="margin:8px 2px 0"></p>');lg=$('#mhleg')}
    lg.innerHTML=hs.map(x=>`${esc(mname(x.who))}: <i class="hkey a"></i> ${esc(x.a)} <i class="hkey b"></i> ${esc(x.b)}`).join(' &nbsp; ');
    if(hs.length)$('#mbig').querySelectorAll('[data-md]').forEach(b=>{const k=b.dataset.md;b.insertAdjacentHTML('beforeend',`<span class="mhs">${hs.map(x=>`<i class="${homeAt(x,k)===x.a?'a':'b'}"></i>`).join('')}</span>`)})}
  $('#mbig').querySelectorAll('[data-wk]').forEach(b=>b.onclick=()=>{ls.set('sogni_cal','uke');goWeek(b.dataset.wk);window.scrollTo(0,0)});
  $('#mbig').querySelectorAll('[data-md]').forEach(b=>b.onclick=()=>{S.cal='dag';ls.set('sogni_cal','dag');S.selDay=b.dataset.md;setTab('uke');window.scrollTo(0,0)})}
function paintYear(){const y=S.year,today=ymd(new Date()),hol=holidays(y),ev=items('event');
  const busy={},sk={};const start=new Date(y,0,1);for(let d=new Date(start);d.getFullYear()===y;d.setDate(d.getDate()+1)){const k=ymd(d);if(ev.some(x=>(!x.repeat||x.repeat==='weekly'||x.repeat==='biweekly'?occurs(x,k):false)))busy[k]=1;const sd=schoolDay(k);if(sd&&sd.off)sk[k]=sd.name}
  $('#months').innerHTML=MONTHS.map((mn,m)=>{const first=new Date(y,m,1),lead=(first.getDay()+6)%7,n=new Date(y,m+1,0).getDate();
    let cells='<span class="wd wk">uke</span><span class="wd">M</span><span class="wd">T</span><span class="wd">O</span><span class="wd">T</span><span class="wd">F</span><span class="wd">L</span><span class="wd red">S</span>'+`<button class="wk" data-wk="${ymd(first)}" aria-label="Vis uke ${isoWeek(first)}">${isoWeek(first)}</button>`+'<span></span>'.repeat(lead);
    for(let i=1;i<=n;i++){const k=y+'-'+pad(m+1)+'-'+pad(i),dow=(lead+i-1)%7;if(dow===0&&i>1)cells+=`<button class="wk" data-wk="${k}" aria-label="Vis uke ${isoWeek(new Date(y,m,i))}">${isoWeek(new Date(y,m,i))}</button>`;cells+=`<button class="dd${k===today?' today':''}${hol[k]||dow===6?' red':''}${busy[k]?' busy':''}${sk[k]?' ferie':''}" data-d="${k}" aria-label="${longDate(k)}${hol[k]?', '+hol[k]:''}${sk[k]?', '+sk[k]:''}${busy[k]?', har avtaler':''}">${i}</button>`}
    const hs=Object.keys(hol).filter(k=>+k.slice(5,7)===m+1).map(k=>[k,`<li><b>${+k.slice(8)}.</b> ${hol[k]}</li>`]).concat(schoolPeriods(y,m).map(o=>[o[0],`<li class="sk"><b>${rangeTxt(o[0],o[1])}</b> ${esc(o[2])}</li>`])).sort((a,b)=>a[0].localeCompare(b[0]));
    return `<section class="mon" id="mon${m}"><h3>${mn}</h3><div class="mgrid">${cells}</div>${hs.length?`<ul class="hlist">${hs.map(h=>h[1]).join('')}</ul>`:''}</section>`}).join('');
  $('#months').querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>daySheet(b.dataset.d));
  $('#months').querySelectorAll('[data-wk]').forEach(b=>b.onclick=()=>goWeek(b.dataset.wk));
  // Åpne på denne måneden, så man slipper å bla forbi januar–november.
  if(S.yScroll){S.yScroll=false;const now=new Date();if(y===now.getFullYear()&&now.getMonth()>0){const mo=$('#mon'+now.getMonth()),top=$('.top');
    if(mo)requestAnimationFrame(()=>window.scrollTo(0,mo.getBoundingClientRect().top+window.scrollY-(top?top.offsetHeight:0)-12))}}}
// Uke-velger i årsvisningen: hopp rett til en uke
function goWeek(k){S.cal='uke';S.week=weekOffsetOf(k);S.selDay=k;setTab('uke')}
function weekOptions(y){const j4=new Date(y,0,4,12);const mon=new Date(j4);mon.setDate(j4.getDate()-((j4.getDay()+6)%7));const n=isoWeek(new Date(y,11,28,12));const cur=isoWeek(new Date()),thisYear=new Date().getFullYear()===y;let o='<option value="">Velg uke …</option>';
  for(let w=1;w<=n;w++){const a=new Date(mon);a.setDate(mon.getDate()+(w-1)*7);const b=new Date(a);b.setDate(a.getDate()+6);o+=`<option value="${ymd(a)}">Uke ${w} · ${a.getDate()}. ${MONTHS[a.getMonth()].slice(0,3)} – ${b.getDate()}. ${MONTHS[b.getMonth()].slice(0,3)}${thisYear&&w===cur?' (denne uka)':''}</option>`}return o}
function daySheet(k){const e=items('event').filter(x=>occurs(x,k)).sort((a,b)=>(a.time||'99').localeCompare(b.time||'99'));const h=holidays(parseYmd(k).getFullYear())[k],sd=schoolDay(k);
  if(!e.length&&!h&&!sd){eventSheet(k);return}
  sheet(`<div class="eyebrow">${parseYmd(k).getFullYear()}</div><h2 style="text-transform:capitalize">${longDate(k)}</h2>${h?`<p class="small" style="margin:4px 0 0;color:var(--rose);font-weight:700">${h}</p>`:''}${sd?`<p class="small sklabel" style="margin:4px 0 0">🎒 ${esc(sd.name)}</p>`:''}
  <div class="stack" style="margin-top:12px">${e.length?`<div class="box" style="padding:4px 14px">${e.map(x=>`<div class="ev evcol" ${evStyle(x)} style="padding:8px 0 8px 10px"><span class="time">${esc(x.time||'')}</span><span class="txt">${evName(x,k)}${cmtBadge(x)}</span>${(x.private?(x.vis==='opptatt'?workChip:privChip):chip(x.who))}</div>`).join('')}</div>`:''}
  <button class="btn block" id="dnew">+ Ny avtale denne dagen</button><button class="btn line block" id="dweek">Vis uka</button></div>`,()=>{
    $('#dnew').onclick=()=>eventSheet(k);$('#dweek').onclick=()=>{closeSheet();S.cal='uke';S.week=weekOffsetOf(k);S.selDay=k;setTab('uke')}})}
const EV_COLORS=[['#c8283f','Kirsebær'],['#e07a2e','Oransje'],['#d4a017','Gul'],['#3f8a4f','Grønn'],['#0b7a75','Petrol'],['#3a6ea5','Blå'],['#7a4fa0','Lilla'],['#d16ba5','Rosa'],['#8a7f76','Grå']];
// «Opptatt»-kopi som de andre ser når avtalen er jobb/opptatt. Originalen er privat.
const busyOf=(d,id)=>({type:'event',busy:true,text:'Opptatt',date:d.date,time:d.time,who:d.who,by:d.by,owner:d.owner,at:d.at,done:false,private:false,repeat:d.repeat,remind:0,skip:d.skip||[],src:'',color:'#8a7f76',of:id});
const evColor=x=>x.busy?'#8a7f76':x.color||(member(x.who)||{}).color||'var(--soft)';
const evStyle=x=>`style="--evc:${evColor(x)}"`;
function eventSheet(pre){const w=weekDays(S.week);const sel=pre||ymd(new Date());
  sheet(`<h2>Ny avtale</h2>${pre?`<p class="muted" style="margin:2px 0 0;text-transform:capitalize">${longDate(pre)}</p>`:''}<div class="grid2" style="margin-top:10px;gap:8px"><button type="button" class="btn line" id="ebrev">📷 Bilde av brev</button><button type="button" class="btn line" id="epaste">📋 Lim inn melding</button></div><form class="stack" id="ef" style="margin-top:10px">
  <div class="field"><label for="et">Hva skjer?</label><input class="input" id="et" required maxlength="60" placeholder="F.eks. Fotballtrening"></div>
  <div class="grid2"><div class="field"><label for="ed">Dato</label><input class="input" type="date" id="ed" required value="${sel}"></div>
  <div class="field"><label for="eh">Klokka</label><input class="input" type="time" id="eh"></div></div>
  <div class="field"><label for="ew">Hvem gjelder det?</label><select class="select" id="ew">${whoOptions('alle',true)}</select></div>
  <div class="grid2"><div class="field"><label for="er">Gjentas</label><select class="select" id="er">${Object.entries(REPEAT).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></div>
  <div class="field"><label for="em">Påminnelse</label><select class="select" id="em">${Object.entries(REMIND).map(([k,v])=>`<option value="${k}" ${k==='60'?'selected':''}>${v}</option>`).join('')}</select></div></div>
  <div class="field"><span class="flabel">Farge</span><div class="swatches" id="ec" role="radiogroup" aria-label="Farge"><button type="button" class="swb auto" data-c="" aria-pressed="true" title="Personens farge">Auto</button>${EV_COLORS.map(([c,n])=>`<button type="button" class="swb" data-c="${c}" style="background:${c}" aria-pressed="false" title="${n}" aria-label="${n}"></button>`).join('')}</div></div>
  <div class="field"><span class="flabel">Hvem kan se den?</span><div class="vis" id="ev" role="radiogroup">
    <button type="button" data-v="alle" aria-pressed="true"><b>👨‍👩‍👧 Hele familien</b><small>Alle ser avtalen og får varsel</small></button>
    <button type="button" data-v="opptatt" aria-pressed="false"><b>💼 Jobb / opptatt</b><small>De andre ser bare «Opptatt», ikke hva det er</small></button>
    <button type="button" data-v="privat" aria-pressed="false"><b>🔒 Bare meg</b><small>De andre ser ingenting</small></button></div></div>
  <button class="btn block">Lagre</button></form>`,()=>{$('#ebrev').onclick=brevStart;$('#epaste').onclick=pasteSheet;let col='',vis='alle';
  const pick=(box,attr,fn)=>$(box).querySelectorAll('button').forEach(b=>b.onclick=()=>{$(box).querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b));fn(b.dataset[attr])});
  pick('#ec','c',v=>col=v);pick('#ev','v',v=>{vis=v;$('#ew').disabled=v!=='alle';if(v!=='alle')$('#ew').value=S.mid});
  $('#ef').onsubmit=e=>{e.preventDefault();const pv=vis!=='alle';const id=uid();const d={type:'event',text:$('#et').value.trim(),date:$('#ed').value,time:$('#eh').value,who:pv?S.mid:$('#ew').value,by:S.mid,at:Date.now(),done:false,private:pv,owner:S.mid,repeat:$('#er').value,remind:+$('#em').value,skip:[],color:col,vis};
    safe(saveItem(id,d));if(vis==='opptatt')safe(saveItem('opt-'+id,busyOf(d,id)));if(!pv)act(`la til «${d.text}» ${d.repeat?repeatLabel(d):longDate(d.date)}${d.time?' kl. '+d.time:''}`);closeSheet();if(d.remind&&pushAskOk())setTimeout(pushAskSheet,400)}})}
/* ---------- skolebrev / invitasjon -> avtaler (bildet leses av /api/brev) ---------- */
/* ---------- bilder på gjøremål og oppgaver: lite JPEG lagret i data.img ---------- */
const imgOk=s=>typeof s==='string'&&s.length<200000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(s);
const thumb=(x,cls='thumb')=>imgOk(x.img)?`<button type="button" class="${cls}" data-img="${x.id}" aria-label="Se bildet"><img src="${x.img}" alt=""></button>`:'';
function pickPhoto(){return new Promise(ok=>{const inp=document.createElement('input');inp.type='file';inp.accept='image/*';inp.style.display='none';document.body.appendChild(inp);
  inp.onchange=async()=>{const f=inp.files&&inp.files[0];inp.remove();if(!f)return ok(null);try{ok(await brevShrink(f,720,0.6,true))}catch(e){toast('Bildet kunne ikke åpnes.');ok(null)}};inp.click()})}
function showImg(x){if(!imgOk(x.img))return;sheet(`<h2>${esc(x.text)}</h2><img src="${x.img}" alt="Bilde til ${esc(x.text)}" style="width:100%;border-radius:14px;margin-top:8px">
  <div class="row" style="gap:8px;margin-top:12px"><button class="btn line" id="imnew" style="flex:1">Nytt bilde</button><button class="btn ghost" id="imdel" style="flex:1">Fjern bildet</button></div>`,()=>{
  $('#imnew').onclick=async()=>{const u=await pickPhoto();if(u){await safe(saveItem(x.id,Object.assign({},x,{img:u})));closeSheet()}};
  $('#imdel').onclick=async()=>{const d=Object.assign({},x);delete d.img;await safe(saveItem(x.id,d));closeSheet()}})}
async function addPhotoTo(id){const x=findItem(id);if(!x)return;const u=await pickPhoto();if(u)safe(saveItem(id,Object.assign({},x,{img:u})))}
function bindImgs(root){root.querySelectorAll('[data-img]').forEach(b=>b.onclick=()=>{const x=findItem(b.dataset.img);if(x)showImg(x)});root.querySelectorAll('[data-addimg]').forEach(b=>b.onclick=()=>addPhotoTo(b.dataset.addimg))}
function photoField(id){return `<div class="row" style="gap:10px;align-items:center"><button type="button" class="btn sm ghost" id="${id}">📷 Legg til bilde</button><span id="${id}v"></span></div>`}
function bindPhotoField(id,set){$('#'+id).onclick=async()=>{const u=await pickPhoto();if(!u)return;set(u);$('#'+id+'v').innerHTML=`<img src="${u}" alt="" class="thumbsm">`;$('#'+id).textContent='📷 Bytt bilde'}}
function brevStart(){const inp=document.createElement('input');inp.type='file';inp.accept='image/*';inp.style.display='none';document.body.appendChild(inp);
  inp.onchange=()=>{const f=inp.files&&inp.files[0];inp.remove();if(f)brevRead(f)};inp.click()}
function brevShrink(file,max=1568,qq=0.85,full){return new Promise((ok,bad)=>{const url=URL.createObjectURL(file),im=new Image();
  im.onload=()=>{const sc=Math.min(1,max/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.round(im.width*sc);c.height=Math.round(im.height*sc);
    const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(url);const u=c.toDataURL('image/jpeg',qq);ok(full?u:u.split(',')[1])};
  im.onerror=()=>{URL.revokeObjectURL(url);bad(new Error('bilde'))};im.src=url})}
async function brevRead(file){sheet(`<h2>Leser brevet …</h2><p class="muted">Det tar noen sekunder. Du får se datoene før noe legges inn.</p><div class="spin" aria-hidden="true" style="margin:18px auto"></div>`);
  const fail=t=>sheet(`<h2>Det gikk ikke</h2><p>${t}</p><button class="btn block" id="bragain">Prøv et nytt bilde</button>`,()=>{$('#bragain').onclick=brevStart});
  let img;try{img=await brevShrink(file)}catch(e){return fail('Bildet kunne ikke åpnes. Prøv å ta bildet på nytt.')}
  let r,d;try{const ses=(await SB.auth.getSession()).data.session;r=await fetch('/api/brev',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+(ses&&ses.access_token||'')},body:JSON.stringify({image:img,type:'image/jpeg'})});d=await r.json().catch(()=>({}))}
  catch(e){return fail('Fikk ikke kontakt. Sjekk at du er på nett, og prøv igjen.')}
  if(!r.ok||!d.ok)return fail(d.error==='no_key'?'Denne funksjonen er ikke slått på helt ennå. Prøv igjen litt senere.':d.error==='limit'?'Du har lest mange brev den siste timen. Vent litt og prøv igjen.':d.error==='login'?'Du må logge inn på nytt først.':'Noe gikk galt da brevet skulle leses. Prøv igjen, gjerne med et skarpere bilde.');
  if(!d.events.length)return fail(d.readable?'Jeg fant ingen datoer i dette brevet.':'Jeg klarte ikke å lese teksten. Ta bildet rett ovenfra, med godt lys.');
  brevPick(d.events)}
function brevPick(evs){const days=e=>{if(!e.end||e.end<=e.date)return [e.date];const out=[];let k=e.date;while(k<=e.end&&out.length<14){out.push(k);k=addDays(k,1)}return out};
  sheet(`<h2>Fant ${evs.length} ${evs.length===1?'avtale':'avtaler'}</h2><p class="muted small" style="margin:2px 0 12px">Ta bort krysset på det du ikke vil ha med. Du kan rette teksten.</p>
  <form class="stack" id="brf"><div class="list">${evs.map((e,i)=>`<div class="item" style="align-items:flex-start;gap:10px"><input type="checkbox" data-bi="${i}" checked aria-label="Ta med" style="width:22px;height:22px;margin-top:10px;accent-color:var(--accent)">
    <div class="txt" style="flex:1"><input class="input" data-bt="${i}" value="${esc(e.text)}" maxlength="60" aria-label="Tittel">
    <div class="meta" style="margin-top:4px">${longDate(e.date)}${e.end&&e.end>e.date?' – '+longDate(e.end):''}${e.time?' · kl. '+esc(e.time):''}${e.place?' · 📍 '+esc(e.place):''}</div>${e.note?`<div class="meta">📝 ${esc(e.note)}</div>`:''}</div></div>`).join('')}</div>
  <div class="field"><label for="brw">Hvem gjelder det?</label><select class="select" id="brw">${whoOptions('alle',true)}</select></div>
  <button class="btn block">Legg i kalenderen</button></form>`,()=>{
  $('#brf').onsubmit=async e=>{e.preventDefault();const who=$('#brw').value;let n=0;
    for(const[i,ev]of evs.entries()){if(!$(`[data-bi="${i}"]`).checked)continue;const text=$(`[data-bt="${i}"]`).value.trim().slice(0,60)||ev.text;
      for(const k of days(ev)){n++;await safe(saveItem(uid(),{type:'event',text,date:k,time:ev.time,who,by:S.mid,at:Date.now(),done:false,private:false,owner:S.mid,repeat:'',remind:60,skip:[],color:'',vis:'alle',place:ev.place,note:ev.note,fromLetter:true}))}}
    if(n){act(`la inn ${n} ${n===1?'avtale':'avtaler'} fra et brev`);toast(`${n} ${n===1?'avtale':'avtaler'} lagt i kalenderen`)}closeSheet()}})}
/* kommentarer på avtaler: notat 'cm-<avtale-id>' kind:'cmts' {of, list:[{by,t,at,k}]} */
const cmtsOf=id=>findItem('cm-'+id);
const cmtBadge=x=>{const c=cmtsOf(x.id);return c&&c.list&&c.list.length?` <span class="cbadge">💬 ${c.list.length}</span>`:''};
function bindComments(id,x,k){const draw=()=>{const c=cmtsOf(id),l=(c&&c.list||[]);$('#cmts').innerHTML=l.length?l.map(m=>{const mm=member(m.by);return `<div class="cmt"><span class="avatar av-sm" style="background:${mm?mm.color:'var(--soft)'}">${esc(initials(mname(m.by)))}</span><div><b>${m.by===S.mid?'Du':esc(mname(m.by))}</b> <span class="muted small">${ago(m.at)}</span><div>${esc(m.t)}</div></div></div>`}).join(''):'<p class="muted small" style="margin:0">Ingen kommentarer ennå. Spør for eksempel hvem som kjører.</p>'};
  draw();S.cmtDraw=()=>{if($('#cmts'))draw()};
  const send=async t=>{t=t.trim().slice(0,200);if(!t)return;const c=cmtsOf(id)||{type:'note',kind:'cmts',text:'Kommentarer',of:id,list:[]};
    try{await saveItem('cm-'+id,Object.assign({},c,{list:(c.list||[]).concat({by:S.mid,t,at:Date.now(),k}).slice(-50),by:S.mid,at:Date.now()}));if(!x.private)act(`skrev på «${x.text}»: ${t}`)}catch(e){toast('Kommentaren ble ikke sendt. Notater og lister må slås på i lagringen først.')}
    setTimeout(draw,300)};
  $('#cmf').onsubmit=e=>{e.preventDefault();send($('#cmi').value);$('#cmi').value=''};
  $('#sheetBody').querySelectorAll('[data-q]').forEach(b=>b.onclick=()=>send(b.dataset.q))}
/* ---------- hvem gjelder avtalene fra Spond og andre kalendere? (regler i notat 'fr-<feedId>' {rules:[{t,who}]}) ---------- */
const rulesOf=fid=>((findItem('fr-'+fid)||{}).rules||[]).filter(r=>r&&r.t&&member(r.who));
const ruleWho=(f,text)=>{const lt=String(text||'').toLowerCase(),r=rulesOf(f.id).find(r=>lt.includes(r.t.toLowerCase()));return r?r.who:f.member_id};
async function saveRules(f,rules){await saveItem('fr-'+f.id,{type:'note',kind:'feedrules',text:'Regler for '+(f.name||'kalender'),of:f.id,rules:rules.slice(0,40),by:S.mid,at:Date.now(),private:!!f.private,owner:f.private?S.mid:null})}
// Oppdaterer avtalene som allerede er hentet, uten å vente på neste henting.
async function applyFeedWho(f,rulesOverride){const rs=rulesOverride||rulesOf(f.id);const pick=t=>{const lt=String(t||'').toLowerCase(),r=rs.find(r=>lt.includes(r.t.toLowerCase()));return r?r.who:f.member_id};
  const rows=S.items.filter(x=>x.src===f.id&&!x.whoSet&&x.who!==pick(x.text)).map(x=>{const d=Object.assign({},x,{who:pick(x.text)});delete d.id;return {id:x.id,data:d}});
  if(rows.length)await Back.putItems(S.fid,rows);return rows.length}
function feedWhoSheet(f){const ms=S.fam.members,opt=sel=>ms.map(m=>`<option value="${m.id}"${m.id===sel?' selected':''}>${esc(m.name)}</option>`).join('');
  const draw=()=>{const rs=rulesOf(f.id);sheet(`<h2>Hvem gjelder ${esc(f.name)}?</h2>
    <div class="field"><label for="fwm">Avtalene vises på</label><select class="select" id="fwm">${opt(f.member_id)}</select></div>
    <p class="muted small" style="margin:4px 0 14px">Har flere barn aktiviteter i samme kalender? Lag en regel, så havner hver aktivitet hos riktig barn.</p>
    <div class="eyebrow">Regler</div>
    <div class="list" style="margin-bottom:8px">${rs.length?rs.map((r,i)=>`<div class="item"><div class="txt"><div class="main">Navnet inneholder «${esc(r.t)}»</div><div class="meta">→ ${esc(mname(r.who))}</div></div><button class="x" data-frx="${i}" aria-label="Fjern regel">×</button></div>`).join(''):'<p class="muted small" style="margin:6px 0">Ingen regler ennå.</p>'}</div>
    <form class="stack box" id="frf" style="gap:8px"><b>Ny regel</b><div class="field"><label for="frt">Når navnet inneholder</label><input class="input" id="frt" maxlength="40" placeholder="F.eks. G12, Fotball eller Emma" required></div>
      <div class="field"><label for="frw">… vis det på</label><select class="select" id="frw">${opt((ms.find(isKid)||ms[0]).id)}</select></div><button class="btn block">Legg til regel</button></form>
    <p class="muted small" style="margin:10px 0 0">Du kan også trykke på en enkelt aktivitet i kalenderen og velge hvem den gjelder.</p>`,()=>{
    $('#fwm').onchange=async()=>{const m=$('#fwm').value;try{await q(SB.from('feeds').update({member_id:m}).eq('id',f.id));f.member_id=m;const n=await applyFeedWho(f);toast(`Nå vises ${esc(f.name)} på ${esc(mname(m))}${n?` (${n} avtaler flyttet)`:''}`);loadFeeds()}catch(e){toast('Ble ikke lagret. Prøv igjen.')}};
    $('#frf').onsubmit=async e=>{e.preventDefault();const t=$('#frt').value.trim().slice(0,40);if(!t)return;const rs2=rulesOf(f.id).filter(r=>r.t.toLowerCase()!==t.toLowerCase()).concat({t,who:$('#frw').value});
      try{await saveRules(f,rs2);const n=await applyFeedWho(f,rs2);toast(n?`${n} avtaler er flyttet til ${esc(mname($('#frw').value))}`:'Regelen er lagret');setTimeout(draw,300)}catch(er){toast('Regelen ble ikke lagret. Prøv igjen.')}};
    $('#sheetBody').querySelectorAll('[data-frx]').forEach(b=>b.onclick=async()=>{const rs2=rulesOf(f.id).filter((_,i)=>i!==+b.dataset.frx);try{await saveRules(f,rs2);await applyFeedWho(f,rs2);setTimeout(draw,300)}catch(e){toast('Ble ikke lagret.')}})})};draw()}
// Velg hvem én hentet aktivitet gjelder. «Alle med dette navnet» lager en regel.
function srcWhoBox(x){return `<div class="field" style="margin-bottom:12px"><label for="asw">Hvem gjelder dette?</label><select class="select" id="asw">${S.fam.members.map(m=>`<option value="${m.id}"${m.id===x.who?' selected':''}>${esc(m.name)}</option>`).join('')}</select>
  <label class="row" style="gap:8px;margin-top:6px;font-size:14px"><input type="checkbox" id="asall" checked style="width:20px;height:20px;accent-color:var(--accent)"> Gjelder alle aktiviteter som heter «${esc(x.text)}»</label></div>`}
function bindSrcWho(id,x){const s=$('#asw');if(!s)return;s.onchange=async()=>{const who=s.value,f=S.feeds.find(y=>y.id===x.src)||{id:x.src,member_id:x.who,name:x.srcName,private:x.private};
  try{if($('#asall').checked){const rs2=rulesOf(f.id).filter(r=>r.t.toLowerCase()!==x.text.toLowerCase()).concat({t:x.text,who});await saveRules(f,rs2);
      const rows=S.items.filter(y=>y.src===f.id&&y.text.toLowerCase().includes(x.text.toLowerCase())).map(y=>{const d=Object.assign({},y,{who});delete d.whoSet;delete d.id;return {id:y.id,data:d}});await Back.putItems(S.fid,rows);toast(`Alle «${esc(x.text)}» vises nå på ${esc(mname(who))}`)}
    else{await saveItem(id,Object.assign({},x,{who,whoSet:true}));toast(`Vises nå på ${esc(mname(who))}`)}}catch(e){toast('Ble ikke lagret. Prøv igjen.')}}}
function eventActions(id,k){const x=findItem(id);if(!x)return;
  if(x.busy){sheet(`<div class="eyebrow">${dayName(k)} ${parseYmd(k).getDate()}. ${MONTHS[parseYmd(k).getMonth()]}${x.time?' · kl. '+esc(x.time):''}</div><h2>${esc(mname(x.who))} er opptatt</h2><p class="muted">Dette er jobb eller noe privat. Bare ${esc(mname(x.who))} ser hva det er.</p>`);return}
  const sh=x.vis==='opptatt'?'opt-'+id:null;
  sheet(`<div class="eyebrow">${dayName(k)} ${parseYmd(k).getDate()}. ${MONTHS[parseYmd(k).getMonth()]}${x.time?' · kl. '+esc(x.time):''}</div><h2>${esc(x.text)}</h2>
  <p class="muted small" style="margin:4px 0 14px">${x.place?'📍 '+esc(x.place)+'. ':''}${x.note?'📝 '+esc(x.note)+'. ':''}${x.repeat?'↻ Gjentas '+repeatLabel(x)+'. ':''}${x.remind?'🔔 Påminnelse '+REMIND[x.remind]+'. ':''}${x.src?`Hentet fra ${esc(x.srcName||'en kalenderlenke')}. Endringer gjøres der og kommer hit av seg selv.`:'Lagt inn av '+esc(mname(x.by))+'.'}</p>
  ${x.party?partyBox(x):''}${x.src&&!x.private?srcWhoBox(x):''}<div class="field" style="margin-bottom:12px"><label for="am">Påminnelse</label><select class="select" id="am">${Object.entries(REMIND).map(([v,t])=>`<option value="${v}" ${+v===(x.remind||0)?'selected':''}>${t}</option>`).join('')}</select></div>
  <a class="btn ghost block" href="${esc(googleLink(x,k))}" target="_blank" rel="noopener" style="display:block;text-align:center;text-decoration:none;margin-bottom:8px">Legg i Google-kalenderen</a>
  <p class="muted small" style="margin:0 0 12px">Virker for Google-kalender og Samsung-kalender som er koblet til Google-kontoen.</p>
  <div class="cmts" id="cmts"></div>
  <form class="addrow" id="cmf" style="margin:6px 0 4px"><input class="input" id="cmi" maxlength="200" placeholder="Skriv en kommentar" aria-label="Kommentar" autocomplete="off"><button class="btn">Send</button></form>
  <div class="chips" style="margin-bottom:14px"><button type="button" class="fchip" data-q="Hvem kjører?">🚗 Hvem kjører?</button><button type="button" class="fchip" data-q="Jeg kjører!">🙋 Jeg kjører</button><button type="button" class="fchip" data-q="Jeg kan hente.">Jeg kan hente</button></div>
  <div class="stack" style="gap:8px;margin-bottom:8px">${featOn('utstyr')?`<button class="btn ghost block" id="dgear">🎒 ${gearRule(x.text)?'Utstyr: '+esc(gearRule(x.text).items.slice(0,3).join(', '))+(gearRule(x.text).items.length>3?' …':''):'Legg til utstyr barnet trenger'}</button>`:''}${featOn('kjoring')?'<button class="btn ghost block" id="dcar">🚗 Lag kjøreliste med andre familier</button>':''}
    ${x.src?'':`<button class="btn line block" id="dcx">${isCx(x,k)?'Ikke avlyst likevel':'Merk som avlyst'+(x.repeat?' (denne gangen)':'')}</button>`}</div>
  <div class="stack" style="gap:8px">${x.src?`<button class="btn line block" id="d1">Skjul denne gangen</button>`:x.repeat?`<button class="btn line block" id="d1">Fjern bare denne gangen</button><button class="btn line block" id="da">Fjern alle gangene</button>`:`<button class="btn line block" id="da">Fjern avtalen</button>`}</div>`,()=>{
    $('#am').onchange=()=>{safe(saveItem(id,Object.assign({},x,{remind:+$('#am').value})));toast('Påminnelsen er endret');if(+$('#am').value&&pushAskOk())setTimeout(pushAskSheet,300)};
    bindComments(id,x,k);bindSrcWho(id,x);if(x.party)bindParty(x,()=>setTimeout(()=>eventActions(id,k),300));
    {const g=$('#dgear');if(g)g.onclick=()=>{const g2=gearNote(),r=gearRule(x.text),i=r?g2.list.indexOf(r):null;gearSheet(x.text,i)}}
    {const c=$('#dcar');if(c)c.onclick=()=>carpoolSheet(Object.assign({},x,{date:x.repeat?k:x.date}))}
    {const c=$('#dcx');if(c)c.onclick=()=>{toggleCx(id,k);if(sh){const y=findItem(id);setTimeout(()=>{const z=findItem(id);if(z)safe(saveItem(sh,busyOf(z,id)))},300)}closeSheet()}}
    const one=$('#d1');if(one)one.onclick=()=>{safe(saveItem(id,Object.assign({},x,{skip:(x.skip||[]).concat(k)})));if(sh)safe(saveItem(sh,busyOf(Object.assign({},x,{skip:(x.skip||[]).concat(k)}),id)));if(!x.private&&!x.src)act(`avlyste «${x.text}» ${dayName(k)} ${parseYmd(k).getDate()}.`);closeSheet()};
    const all=$('#da');if(all)all.onclick=()=>{safe(removeItem(id));if(sh)safe(removeItem(sh));if(!x.private)act(`fjernet «${x.text}»${x.repeat?' (alle gangene)':''}`);closeSheet()}})}

/* ---------- calendar: Google link + import from .ics ---------- */
function googleLink(x,k){const d=k.replace(/-/g,'');let dates;
  if(x.time){const [h,m]=x.time.split(':').map(Number);const st=parseYmd(k);st.setHours(h,m,0,0);const en=new Date(st.getTime()+3600e3);const f=t=>ymd(t).replace(/-/g,'')+'T'+pad(t.getHours())+pad(t.getMinutes())+'00';dates=f(st)+'/'+f(en)}
  else{const n=parseYmd(k);n.setDate(n.getDate()+1);dates=d+'/'+ymd(n).replace(/-/g,'')}
  const rr={daily:'RRULE:FREQ=DAILY',weekdays:'RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR',weekly:'RRULE:FREQ=WEEKLY',biweekly:'RRULE:FREQ=WEEKLY;INTERVAL=2'}[x.repeat||''];
  const q=new URLSearchParams({action:'TEMPLATE',text:x.text,dates,ctz:'Europe/Oslo',details:'Fra SOGNI familieplanlegger'});if(rr)q.set('recur',rr);
  return 'https://calendar.google.com/calendar/render?'+q.toString()}
const parseICS=txt=>SogniICS.parse(txt,{max:300});
function importCalSheet(){
  sheet(`<h2>Hent fra kalender</h2><p class="muted small" style="margin:0 0 12px">Velg en kalenderfil (.ics). Den kan komme fra Google-kalenderen (Innstillinger, Eksporter), fra skolen eller fra idrettslaget. Bare avtaler fra i dag og fremover tas med.</p>
  <div class="stack"><input class="input" type="file" id="icsf" accept=".ics,text/calendar"><div id="icsres"></div></div>`,()=>{
    $('#icsf').onchange=async()=>{const f=$('#icsf').files[0];if(!f)return;let ev=[];try{ev=parseICS(await f.text())}catch(e){}
      const r=$('#icsres');if(!ev.length){r.innerHTML='<p class="err">Fant ingen kommende avtaler i filen. Sjekk at det er en kalenderfil (.ics).</p>';return}
      r.innerHTML=`<div class="box" style="padding:4px 14px;max-height:220px;overflow:auto">${ev.slice(0,50).map(e=>`<div class="ev" style="padding:7px 0"><span class="time" style="width:auto;min-width:70px">${parseYmd(e.date).getDate()}. ${MONTHS[parseYmd(e.date).getMonth()].slice(0,3)}${e.time?' '+e.time:''}</span><span class="txt">${esc(e.text)}${e.repeat?` <span class="muted small">↻</span>`:''}</span></div>`).join('')}${ev.length>50?`<p class="muted small">… og ${ev.length-50} til</p>`:''}</div>
      <div class="field"><label for="icsw">Hvem gjelder de?</label><select class="select" id="icsw">${whoOptions('alle',true)}</select></div>${privBox('icsp')}
      <button class="btn block" id="icsgo">Legg inn ${ev.length} avtaler</button>`;
      $('#icsgo').onclick=async()=>{const pv=!!($('#icsp')&&$('#icsp').checked),who=pv?S.mid:$('#icsw').value;$('#icsgo').disabled=true;
        for(const e of ev){await saveItem(uid(),{type:'event',text:e.text,date:e.date,time:e.time||'',who,by:S.mid,at:Date.now(),done:false,private:pv,owner:S.mid,repeat:e.repeat||'',remind:0,skip:[]}).catch(()=>{})}
        if(!pv)act(`hentet ${ev.length} avtaler fra en kalender`);closeSheet();toast(`${ev.length} avtaler er lagt inn`)}}})}

/* ---------- skoleruta i «Familien» ---------- */
function schoolBox(){const c=schoolCfg(),kd=c&&SR[c.kommune];
  const fy=S.skFylke!=null?S.skFylke:kd?kd.fylke:'',by=(a,b)=>a.localeCompare(b,'nb');
  const fopts=[...new Set(Object.values(SR).map(v=>v.fylke))].sort(by).map(f=>`<option${f===fy?' selected':''}>${esc(f)}</option>`).join('');
  const opts=Object.entries(SR).filter(e=>e[1].fylke===fy).sort((a,b)=>by(a[1].name,b[1].name)).map(([k,v])=>`<option value="${k}"${c&&c.kommune===k?' selected':''}>${esc(v.name)}</option>`).join('');
  return `<div class="box stack" style="gap:8px"><div class="eyebrow">Skoleruta</div><b>Ferier og fridager fra skolen</b>
    <div class="field"><label for="skfy">Fylke</label><select class="select" id="skfy"><option value="">Ingen valgt</option>${fopts}</select></div>
    ${fy?`<div class="field"><label for="skk">Kommune</label><select class="select" id="skk"><option value="">Velg kommune</option>${opts}</select></div>`:''}
    ${kd?`<p class="small muted" style="margin:0">${kd.note?esc(kd.note)+' ':''}<a href="${esc(kd.src)}" target="_blank" rel="noopener">Se kommunens skolerute</a></p>`:`<p class="small muted" style="margin:0">Velg fylke og så kommune. Vi har ${Object.keys(SR).length} av landets 357 kommuner. Finner du ikke din? <button class="lnk" id="skwish">Si fra hvilken kommune</button>, så kommer den. Til da kan dere legge inn fridagene selv.</p>`}
    ${(c&&c.extra||[]).length?`<div class="list">${c.extra.map((e,i)=>`<div class="feedrow"><div class="txt"><b>${esc(e.name)}</b><div class="muted small">${rangeTxt(e.from,e.to)} ${MONTHS[parseYmd(e.to).getMonth()]} ${parseYmd(e.to).getFullYear()}</div></div><button class="x" data-skx="${i}" aria-label="Fjern ${esc(e.name)}">×</button></div>`).join('')}</div>`:''}
    <button class="btn line block" id="skadd">+ Legg til fridag (f.eks. planleggingsdag)</button></div>`}
function saveSchool(c,msg){safe(saveItem('skole',Object.assign({type:'school',kommune:'',extra:[],hide:[],by:S.mid,at:Date.now()},c)));if(msg)act(msg)}
function bindSchool(){const c=schoolCfg()||S.items.find(i=>i.type==='school')||{};
  $('#skfy').onchange=()=>{S.skFylke=$('#skfy').value;if(!S.skFylke&&c.kommune){S.skFylke=null;saveSchool(Object.assign({},c,{kommune:''}),'fjernet skoleruta')}paint()};
  if($('#skk'))$('#skk').onchange=()=>{S.skFylke=null;const k=$('#skk').value;saveSchool(Object.assign({},c,{kommune:k}),k?`valgte skoleruta for ${SR[k].name}`:'fjernet skoleruta')};
  document.querySelectorAll('[data-skx]').forEach(b=>b.onclick=()=>{const ex=(c.extra||[]).slice();ex.splice(+b.dataset.skx,1);saveSchool(Object.assign({},c,{extra:ex}))});
  {const w=$('#skwish');if(w)w.onclick=()=>sheet(`<h2>Hvilken kommune bor dere i?</h2><p class="muted small" style="margin:0 0 12px">Vi legger inn skoleruta for kommunen din så fort vi kan. Du får se den her når den er klar.</p><form class="stack" id="skwf"><input class="input" id="skwn" maxlength="40" placeholder="F.eks. Stavanger" aria-label="Kommune"><button class="btn block">Send</button></form>`,()=>{
    $('#skwf').onsubmit=e=>{e.preventDefault();const n=$('#skwn').value.trim();if(!n)return;closeSheet();location.href='mailto:post@sogni.no?subject='+encodeURIComponent('Skolerute for '+n)+'&body='+encodeURIComponent('Hei! Vi vil gjerne ha skoleruta for '+n+' i SOGNI-appen.');toast('Takk! E-posten er klar til å sendes.')}})}
  $('#skadd').onclick=()=>sheet(`<h2>Ny fridag</h2><p class="muted small" style="margin:0 0 12px">For dager skolen har fri som ikke står i kommunens rute, for eksempel planleggingsdager.</p><form class="stack" id="skf">
    <div class="field"><label for="skn">Hva heter den?</label><input class="input" id="skn" required maxlength="40" value="Planleggingsdag"></div>
    <div class="grid2"><div class="field"><label for="skf1">Fra</label><input class="input" type="date" id="skf1" required></div><div class="field"><label for="skf2">Til og med</label><input class="input" type="date" id="skf2"></div></div>
    <button class="btn block">Lagre</button></form>`,()=>{$('#skf').onsubmit=e=>{e.preventDefault();const from=$('#skf1').value,to=$('#skf2').value&&$('#skf2').value>=from?$('#skf2').value:from;
      const cur=S.items.find(i=>i.type==='school')||{};saveSchool(Object.assign({},cur,{extra:(cur.extra||[]).concat({from,to,name:$('#skn').value.trim()||'Fridag'})}),`la til fri fra skolen ${longDate(from)}`);closeSheet()}})}

/* ---------- kalenderlenker: Spond, skole, jobb ---------- */
const SYNC_EVERY=60*60e3;
function feedsBox(){const mine=S.feeds,ids=new Set(mine.map(f=>f.id));
  const others={};S.items.forEach(x=>{if(x.src&&!ids.has(x.src)){const o=others[x.src]||(others[x.src]={name:x.srcName,who:x.who,n:0});o.n++}});
  const row=(name,who,meta,btns)=>`<div class="feedrow"><div class="txt"><b>${esc(name)}</b> ${chip(who)}<div class="muted small">${meta}</div></div>${btns||''}</div>`;
  const status=f=>f.last_status&&f.last_status!=='ok'?'<span class="err">Fikk ikke hentet sist. Sjekk lenken.</span>':f.last_sync?'Oppdatert '+ago(Date.parse(f.last_sync)):'Ikke hentet ennå';
  const count=id=>S.items.filter(x=>x.src===id).length;
  return `<div class="box stack" style="gap:8px"><div class="eyebrow">Spond og andre kalendere</div><b>Hent aktiviteter automatisk</b>
    <p class="small" style="margin:0">Lim inn en kalenderlenke én gang, så kommer treninger, kamper og avtaler inn av seg selv og oppdateres flere ganger om dagen.</p>
    ${mine.length||Object.keys(others).length?`<div class="list">${mine.map(f=>row(f.name,f.member_id,`${count(f.id)} avtaler · ${status(f)}${f.private?' · 🔒 privat':''}`,`<button class="btn sm ghost" data-fwho="${f.id}">👤 Hvem</button><button class="btn sm ghost" data-fsync="${f.id}">Oppdater</button><button class="x" data-fdel="${f.id}" aria-label="Fjern ${esc(f.name)}">×</button>`)).join('')}
      ${Object.values(others).map(o=>row(o.name||'Kalender',o.who,`${o.n} avtaler · lagt inn av en annen i familien`)).join('')}</div>`:''}
    <button class="btn block" id="fadd">+ Legg til kalender (Spond, Google, Outlook, iPhone)</button></div>`}
function bindFeeds(){$('#fadd').onclick=()=>feedSheet();document.querySelectorAll('[data-fwho]').forEach(b=>b.onclick=()=>feedWhoSheet(S.feeds.find(x=>x.id===b.dataset.fwho)));
  document.querySelectorAll('[data-fsync]').forEach(b=>b.onclick=async()=>{const f=S.feeds.find(x=>x.id===b.dataset.fsync);b.disabled=true;b.textContent='Henter …';const r=await syncFeed(f);toast(r.ok?`${f.name} er oppdatert`:'Fikk ikke hentet kalenderen. Sjekk at lenken fortsatt virker.');loadFeeds()});
  document.querySelectorAll('[data-fdel]').forEach(b=>b.onclick=()=>{const f=S.feeds.find(x=>x.id===b.dataset.fdel);
    sheet(`<h2>Fjerne ${esc(f.name)}?</h2><p class="muted">Kommende avtaler fra denne kalenderen blir borte fra SOGNI. Ingenting endres i ${esc(f.name)}.</p><div class="stack"><button class="btn block" id="fdy">Ja, fjern</button><button class="btn line block" id="fdn">Avbryt</button></div>`,()=>{
      $('#fdn').onclick=closeSheet;$('#fdy').onclick=async()=>{const today=ymd(new Date());const ids=S.items.filter(x=>x.src===f.id&&(x.repeat||x.date>=today)).map(x=>x.id);
        try{await Back.delItems(S.fid,ids);await Back.delFeed(f.id)}catch(e){toast('Det ble ikke fjernet. Prøv igjen.');return}
        if(!f.private)act(`koblet fra ${f.name} for ${mname(f.member_id)}`);closeSheet();loadFeeds()}})})}
async function fetchCal(url){const r=await fetch('/api/ical?url='+encodeURIComponent(url));if(!r.ok){let e='fetch_failed';try{e=(await r.json()).error||e}catch(_){}throw new Error(e)}return r.text()}
async function syncFeed(f,txt,first){try{txt=txt||await fetchCal(f.url)}catch(e){try{await Back.touchFeed(f.id,e.message)}catch(_){}return {ok:false}}
  const until=ymd(new Date(Date.now()+400*864e5));const ev=SogniICS.parse(txt,{until});
  const existing=S.items.filter(x=>x.src===f.id).map(x=>{const d=Object.assign({},x);delete d.id;return {id:x.id,data:d}});
  const p=SogniICS.plan(Object.assign({},f,{rules:rulesOf(f.id)}),ev,existing);
  try{await Back.putItems(S.fid,p.upsert);await Back.delItems(S.fid,p.del);await Back.touchFeed(f.id,'ok')}catch(e){return {ok:false}}
  const parts=[p.added&&`${p.added} ${p.added===1?'ny':'nye'}`,p.changed&&`${p.changed} endret`,p.removed&&`${p.removed} fjernet`].filter(Boolean);
  if(!f.private&&(first||parts.length))act(first?`koblet til ${f.name} for ${mname(f.member_id)} (${ev.length} avtaler)`:`${f.name} ble oppdatert: ${parts.join(', ')}`);
  return {ok:true,count:ev.length}}
let feedBusy=false;
async function loadFeeds(autoSync){if(!S.fid)return;try{S.feeds=await Back.listFeeds(S.fid)}catch(e){S.feeds=[]}paint();
  if(!autoSync||feedBusy)return;feedBusy=true;
  try{for(const f of S.feeds)if(!f.last_sync||Date.now()-Date.parse(f.last_sync)>SYNC_EVERY)await syncFeed(f)}finally{feedBusy=false}
  try{S.feeds=await Back.listFeeds(S.fid)}catch(e){}paint()}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&S.fam)loadFeeds(true)});
/* ---------- legg til kalender: velg hvor kalenderen ligger, få stegene for din telefon, lim inn ---------- */
const myDevice=()=>{const u=navigator.userAgent||'';return /iPhone|iPad|iPod/i.test(u)||(/Macintosh/.test(u)&&navigator.maxTouchPoints>1)?'ios':/Android/i.test(u)?'android':'android'};
const ICLOUD_STEPS=['Åpne <b>Kalender</b>-appen og trykk <b>Kalendere</b> nederst.','Trykk på ⓘ ved kalenderen du vil dele.','Slå på <b>Offentlig kalender</b>, trykk <b>Del lenke</b> og så <b>Kopier</b>.','Kom tilbake hit og trykk <b>Lim inn lenken</b>.'];
const GOOGLE_STEPS={android:['<b>Enklest på PC:</b> Google lar deg ikke hente lenken i kalender-appen på telefonen. Gå til <b>calendar.google.com</b> på en PC, logg inn med samme Google-konto og følg stegene under. Lenken kan du sende til deg selv og lime inn her.','På telefonen: trykk på knappen under. Siden åpnes i nettleseren.','Ser siden liten eller rar ut: trykk på ⋮ øverst i Chrome og kryss av for <b>Datamaskinversjon</b>.','Trykk på navnet på kalenderen under <b>Innstillinger for mine kalendere</b> til venstre.','Bla ned til <b>Integrer kalender</b> og kopier <b>Hemmelig adresse i iCal-format</b>.','Kom tilbake hit og trykk <b>Lim inn lenken</b>.'],
  ios:['Trykk på knappen under. Siden åpnes i Safari. Logg inn med Google-kontoen hvis du blir spurt.','Ser siden liten eller rar ut: trykk på <b>aA</b> i adressefeltet og velg <b>Be om skrivebordsnettsted</b>.','Trykk på navnet på kalenderen under <b>Innstillinger for mine kalendere</b> til venstre.','Bla ned til <b>Integrer kalender</b> og kopier <b>Hemmelig adresse i iCal-format</b>.','Kom tilbake hit og trykk <b>Lim inn lenken</b>.']};
const GOOGLE_OPEN=['Åpne Google-kalenderens innstillinger','https://calendar.google.com/calendar/r/settings'];
const CAL_SRC={
  spond:{n:'Spond',name:'Spond',ic:'⚽',sub:'Treninger og kamper',
    steps:{android:['Spond gir ikke en lenke direkte, så vi går via Google-kalenderen. Det gjør du bare én gang.','Åpne <b>Spond</b>, trykk på profilbildet ditt og velg <b>Kalender</b>. Slå på synkronisering og velg Google-kontoen din.'].concat(GOOGLE_STEPS.android),
      ios:['Spond gir ikke en lenke direkte, så vi går via Kalender-appen på iPhonen. Det gjør du bare én gang.','Åpne <b>Spond</b>, trykk på profilbildet ditt og velg <b>Kalender</b>. Slå på synkronisering og gi full tilgang. Velg en iCloud-kalender, gjerne en ny som heter «Spond».'].concat(ICLOUD_STEPS)},
    open:{android:GOOGLE_OPEN}},
  google:{n:'Google- og Samsung-kalender',name:'Min kalender',ic:'📅',sub:{android:'Kalenderen på Samsung- og Android-telefonen',ios:'Hvis du bruker Google-kalender på iPhonen'},
    steps:GOOGLE_STEPS,open:{android:GOOGLE_OPEN,ios:GOOGLE_OPEN},
    tip:{android:'<b>Viktig for Samsung:</b> Avtaler som er lagret i selve Samsung-kalenderen (Samsung-kontoen eller «Min telefon») kan ikke deles med andre apper. Bare avtaler som ligger i Google-kontoen kan hentes. Vil du bruke det fremover: åpne Samsung-kalenderen, trykk ☰ og tannhjulet, og velg Google-kontoen som standardkalender. Eller skriv avtalene rett i SOGNI, så ser hele familien dem.'}},
  icloud:{n:'iPhone-kalender',name:'iPhone-kalender',ic:'🍎',sub:{ios:'Kalender-appen på iPhonen',android:'For de i familien som har iPhone'},
    steps:{ios:ICLOUD_STEPS,android:['Dette må gjøres på iPhonen til den som eier kalenderen.','Det enkleste er at personen åpner SOGNI på iPhonen sin og legger til kalenderen der. Da får de riktig veiledning for iPhone.','Har du fått lenken fra dem på SMS, kan du kopiere den og trykke <b>Lim inn lenken</b> her.']}},
  outlook:{n:'Outlook og Hotmail',name:'Outlook',ic:'✉️',sub:'Hotmail, Outlook.com og jobb',
    steps:{android:['Trykk på knappen under. Siden åpnes i nettleseren. Logg inn med Outlook- eller Hotmail-kontoen.','Under <b>Publiser en kalender</b>: velg kalenderen og <b>Kan vise alle detaljer</b>, og trykk <b>Publiser</b>.','Kopier lenken ved siden av <b>ICS</b> (ikke HTML).','Kom tilbake hit og trykk <b>Lim inn lenken</b>.'],
      ios:['Trykk på knappen under. Åpnes Outlook-appen, trykk og hold på knappen og velg <b>Åpne i Safari</b> i stedet. Logg inn med Outlook- eller Hotmail-kontoen.','Under <b>Publiser en kalender</b>: velg kalenderen og <b>Kan vise alle detaljer</b>, og trykk <b>Publiser</b>.','Kopier lenken ved siden av <b>ICS</b> (ikke HTML).','Kom tilbake hit og trykk <b>Lim inn lenken</b>.']},
    open:{android:['Åpne Outlook-innstillingene','https://outlook.live.com/calendar/0/options/calendar/SharedCalendars'],ios:['Åpne Outlook-innstillingene','https://outlook.live.com/calendar/0/options/calendar/SharedCalendars']},
    tip:{android:'Jobbkalender: bruk outlook.office.com i stedet. Noen arbeidsgivere har slått av publisering, og da går det dessverre ikke.',ios:'Jobbkalender: bruk outlook.office.com i stedet. Noen arbeidsgivere har slått av publisering, og da går det dessverre ikke.'}},
  annet:{n:'Skole, jobb og annet',name:'Kalender',ic:'🏫',sub:'Lenker fra skolen, idrettslaget o.l.',
    steps:{android:['Se etter <b>Abonner</b>, <b>iCal</b>, <b>webcal</b> eller <b>Legg til i kalender</b> på nettsiden eller i appen.','Trykk og hold på lenken og velg <b>Kopier lenkeadresse</b>.','Kom tilbake hit og trykk <b>Lim inn lenken</b>.'],
      ios:['Se etter <b>Abonner</b>, <b>iCal</b>, <b>webcal</b> eller <b>Legg til i kalender</b> på nettsiden eller i appen.','Trykk og hold på lenken og velg <b>Kopier lenke</b>.','Kom tilbake hit og trykk <b>Lim inn lenken</b>.']}}};
const byDev=(v,d)=>v==null?null:(typeof v==='string'||Array.isArray(v))?v:v[d]||null;
function calKind(u){u=String(u||'');
  if(/calendar\.google\.com/i.test(u)){if(/\/private-[a-f0-9]+\/basic\.ics/i.test(u))return ['ok','Google-kalender, hemmelig adresse. Riktig!','google'];
    if(/\.ics/i.test(u))return ['warn','Dette er den offentlige adressen. Den virker bare hvis kalenderen er offentlig. Bruk heller «Hemmelig adresse i iCal-format».','google'];
    return ['bad','Dette er ikke iCal-lenken. Kopier «Hemmelig adresse i iCal-format» under Integrer kalender.','google']}
  if(/outlook\.(live|office|office365)\.com|office365\.com/i.test(u)){if(/\.ics(\?|$)/i.test(u))return ['ok','Outlook-kalender. Riktig!','outlook'];
    if(/\.html(\?|$)/i.test(u))return ['bad','Du kopierte HTML-lenken. Kopier lenken ved siden av ICS i stedet.','outlook'];return ['warn','Outlook-lenke. Vi tester den når du trykker Koble til.','outlook']}
  if(/icloud\.com/i.test(u))return ['ok','iPhone-kalender (iCloud). Riktig!','icloud'];
  if(/spond/i.test(u))return ['ok','Spond-kalender.','spond'];
  if(/^webcals?:|\.ics(\?|$)|ical/i.test(u))return ['ok','Ser ut som en kalenderlenke.','annet'];
  if(/^https?:\/\//i.test(u)||/^[\w.-]+\.[a-z]{2,}\//i.test(u))return ['warn','Vi tester lenken når du trykker Koble til.',''];
  return ['','','']}
function feedSheet(src){
  const dev=S.dev||(S.dev=myDevice()),devSw=`<div class="seg" role="group" aria-label="Telefonen din" style="margin:0 0 12px"><button type="button" data-dev="android" aria-pressed="${dev==='android'}">Samsung / Android</button><button type="button" data-dev="ios" aria-pressed="${dev==='ios'}">iPhone</button></div>`;
  const bindDev=b=>b.querySelectorAll('[data-dev]').forEach(x=>x.onclick=()=>{S.dev=x.dataset.dev;feedSheet(src)});
  if(!src){const order=dev==='ios'?['icloud','spond','google','outlook','annet']:['google','spond','outlook','icloud','annet'];
    sheet(`<h2>Legg til kalender</h2><p class="muted small" style="margin:0 0 10px">Hvilken telefon har du? Da får du riktig veiledning.</p>${devSw}<p class="muted small" style="margin:0 0 10px">Hvor ligger kalenderen? Avtalene kommer inn av seg selv og oppdateres flere ganger om dagen.</p>
    <div class="stack">${order.map(k=>{const c=CAL_SRC[k];return `<button class="card hub srcpick" data-src="${k}"><span class="hi emo" aria-hidden="true">${c.ic}</span><span class="tx"><b>${c.n}</b><small>${byDev(c.sub,dev)}</small></span><span class="go" aria-hidden="true">›</span></button>`}).join('')}</div>`,
    b=>{bindDev(b);b.querySelectorAll('[data-src]').forEach(x=>x.onclick=()=>feedSheet(x.dataset.src))});return}
  const c=CAL_SRC[src],steps=byDev(c.steps,dev),open=byDev(c.open,dev),tip=byDev(c.tip,dev);
  sheet(`<button class="back" id="fback">‹ Velg en annen</button><h2>${c.ic} ${c.n}</h2>${devSw}
  <ol class="steps">${steps.map(s=>`<li>${s}</li>`).join('')}</ol>
  ${open?`<a class="btn line block" href="${open[1]}" target="_blank" rel="noopener">${open[0]} ↗</a>`:''}
  ${tip?`<p class="small muted" style="margin:10px 0 0">${tip}</p>`:''}
  <form class="stack" id="ff" style="margin-top:14px">
    <button type="button" class="btn block" id="fpaste">📋 Lim inn lenken</button>
    <div class="field"><label for="fu">Lenken</label><input class="input" id="fu" required inputmode="url" autocomplete="off" placeholder="Trykk og hold her og velg Lim inn"></div>
    <p id="fkind" class="small" hidden></p>
    <div class="grid2"><div class="field"><label for="fn3">Navn</label><input class="input" id="fn3" maxlength="40" value="${esc(c.name)}"></div>
    <div class="field"><label for="fw">Hvem gjelder det?</label><select class="select" id="fw">${whoOptions(S.mid)}</select></div></div>
    ${privBox('fp')}<p id="ferr" class="err" hidden></p>
    <button class="btn block" id="fgo">Test og koble til</button></form>`,()=>{
    $('#fback').onclick=()=>feedSheet();bindDev($('#sheetBody'));
    const show=()=>{const [k,t,s2]=calKind($('#fu').value),el=$('#fkind');el.hidden=!t;el.className='small kind '+k;el.textContent=(k==='ok'?'✓ ':k==='bad'?'✗ ':'')+t;
      if(s2&&CAL_SRC[s2]&&$('#fn3').value===c.name&&s2!==src)$('#fn3').value=CAL_SRC[s2].name};
    $('#fu').oninput=show;
    $('#fpaste').onclick=async()=>{try{const t=await navigator.clipboard.readText();if(t){$('#fu').value=t.trim();show();return}}catch(e){}
      $('#fu').focus();toast('Trykk og hold i feltet og velg Lim inn')};
    $('#ff').onsubmit=async e=>{e.preventDefault();const url=SogniICS.normUrl($('#fu').value),err=$('#ferr');err.hidden=true;
      if(!url){err.textContent='Det ser ikke ut som en lenke. Kopier hele lenken og prøv igjen.';err.hidden=false;return}
      if(calKind(url)[0]==='bad'){err.textContent=calKind(url)[1];err.hidden=false;return}
      const go=$('#fgo');go.disabled=true;go.textContent='Tester lenken …';let txt;
      try{txt=await fetchCal(url)}catch(x){err.textContent=x.message==='not_calendar'?'Lenken virker, men det er ikke en kalender. Sjekk at du kopierte iCal-lenken.':'Fikk ikke hentet kalenderen. Sjekk at lenken er riktig og prøv igjen.';err.hidden=false;go.disabled=false;go.textContent='Test og koble til';return}
      const f={id:(crypto.randomUUID?crypto.randomUUID():uuid4()),member_id:($('#fp')&&$('#fp').checked)?S.mid:$('#fw').value,name:$('#fn3').value.trim()||'Kalender',url,private:!!($('#fp')&&$('#fp').checked)};
      try{await Back.addFeed(S.fid,f)}catch(x){err.textContent='Det ble ikke lagret. Prøv igjen.';err.hidden=false;go.disabled=false;go.textContent='Test og koble til';return}
      const r=await syncFeed(f,txt,true);closeSheet();toast(r.ok?`${esc(f.name)} er koblet til. ${r.count} avtaler hentet.`:'Lenken er lagret, men avtalene kom ikke inn ennå. Vi prøver igjen snart.');loadFeeds()}})}
/* ---------- inviter familien: åpner delingsmenyen på telefonen (SMS, Messenger, WhatsApp) ---------- */
async function shareInvite(){const link=location.origin+'/?kode='+S.fam.code;const text=`Bli med i ${S.fam.name} i SOGNI familieplanlegger, så har vi felles kalender, handleliste og middager! Du trenger ikke laste ned noe fra App Store eller Google Play. 1) Trykk på lenken. 2) Skriv e-posten din og koden du får på e-post. 3) Skriv navnet ditt og trykk «Bli med i familien». Familiekoden er ${S.fam.code}.`;
  if(navigator.share){try{await navigator.share({title:'Bli med i '+S.fam.name,text,url:link});return}catch(e){if(e&&e.name==='AbortError')return}}
  try{await navigator.clipboard.writeText(text+' '+link);toast('Invitasjonen er kopiert. Lim den inn i en SMS eller på Messenger.')}catch(e){sheet(`<h2>Send denne til familien</h2><p class="small" style="user-select:all">${esc(text)} ${esc(link)}</p>`)}}
const uuid4=()=>'10000000-1000-4000-8000-100000000000'.replace(/[018]/g,c=>(c^Math.random()*16>>c/4).toString(16));

/* ---------- reminders (while the app is open) ---------- */
function checkReminders(){if(!S.fam||!S.mid)return;const now=Date.now(),key='sogni_rem_'+S.fid+'_'+S.mid;const fired=ls.get(key,{});let changed=false;
  const days=[0,1].map(o=>{const d=new Date();d.setDate(d.getDate()+o);return ymd(d)});
  items('event').filter(x=>x.remind&&(x.who==='alle'||x.who===S.mid||x.owner===S.mid&&x.private)).forEach(x=>days.forEach(k=>{if(!occurs(x,k))return;
    const [h,m]=(x.time||'08:00').split(':').map(Number);const st=parseYmd(k);st.setHours(h,m,0,0);const fire=st.getTime()-x.remind*60000,id=x.id+'@'+k;
    if(now>=fire&&now<st.getTime()&&!fired[id]){fired[id]=now;changed=true;const mins=Math.round((st.getTime()-now)/60000);
      const when=mins>=120?(k===days[0]?'i dag':'i morgen')+(x.time?' kl. '+x.time:''):'om '+(mins>=60?Math.round(mins/60)+' time':mins+' min');
      toast(`🔔 <b>${esc(x.text)}</b> ${esc(when)}`)}}));
  if(changed){Object.keys(fired).forEach(k=>{if(now-fired[k]>3*864e5)delete fired[k]});ls.set(key,fired)}}
setInterval(checkReminders,20000);
const recCard=(r,k)=>`<button class="rcard" data-r="${k}"><b>${esc(r.n)}</b><span class="muted small">${recMeta(r,k)}</span></button>`;
function pickDinner(date,month){const mo=month!=null?month:S.dinMonth;
  const list=mo===0?S.fr.map(r=>recCard(r,'f:'+r.id)).join('')||'<p class="empty">Ingen egne oppskrifter ennå.</p>':R.map((r,i)=>[r,i]).filter(([r])=>r.m===(mo===13?0:mo)).map(([r,i])=>recCard(r,i)).join('');
  sheet(`<h2>${date?'Middag '+dayName(date):'Alle middager'}</h2><p class="muted small" style="margin:0 0 10px">${mo===0?'Oppskrifter familien har lagret selv.':mo===13?'Enkle hverdagsretter som passer sammen, så restene blir brukt.':'48 familiemiddager fra SOGNI-planleggeren, fire per måned.'}</p>
  <div class="chips" style="margin-bottom:12px"><button class="fchip" data-m="0" aria-pressed="${mo===0}">Våre (${S.fr.length})</button><button class="fchip" data-m="13" aria-pressed="${mo===13}">Hverdag</button>${MONTHS.map((m,i)=>`<button class="fchip" data-m="${i+1}" aria-pressed="${mo===i+1}">${m.slice(0,3)}</button>`).join('')}</div>
  <div class="stack" style="gap:8px">${list}</div>
  ${mo===0?'<button class="btn ghost block" id="pimp" style="margin-top:10px">+ Hent oppskrift fra en nettside</button>':''}
  ${date?`<form class="addrow" id="cf" style="margin-top:16px"><input class="input" id="ci" placeholder="Eller skriv selv, f.eks. Taco" maxlength="50" aria-label="Egen middag"><button class="btn">Lagre</button></form>`:''}`,b=>{
    b.querySelectorAll('[data-m]').forEach(x=>x.onclick=()=>{S.dinMonth=+x.dataset.m;pickDinner(date,+x.dataset.m)});
    b.querySelectorAll('[data-r]').forEach(x=>x.onclick=()=>{const k=parseKey(x.dataset.r);if(date){setDinner(date,typeof k==='number'?{recipe:k}:{fr:k.slice(2)});closeSheet()}else recipeSheet(k)});
    const pi=b.querySelector('#pimp');if(pi)pi.onclick=()=>importSheet();
    const f=b.querySelector('#cf');if(f)f.onsubmit=e=>{e.preventDefault();const v=$('#ci').value.trim();if(v){setDinner(date,{text:v});closeSheet()}}})}
function setDinner(date,d){const id='din-'+date,old=findItem(id);const data=Object.assign({type:'dinner',date,by:S.mid,at:Date.now(),done:false},d);
  safe(saveItem(id,data));act(`${old?'byttet':'satte'} middag ${dayName(date)}: ${dinnerTitle(data)}`)}
function recipeSheet(k,date){const r=rec(k);if(!r)return;const w=weekDays(S.week);const own=typeof k!=='number';
  sheet(`<div class="eyebrow">${own?'Familiens oppskrift'+(r.t?' · '+r.t+' min':''):`${r.m?MONTHS[r.m-1]+' · ':''}${r.t} min · 4 pers · ${esc(r.o)}`}</div><h2 style="margin-top:4px">${esc(r.n)}</h2>
  ${own&&r.src?`<p class="small" style="margin:4px 0 0">Kilde: <a href="${esc(r.src)}" target="_blank" rel="noopener" style="color:var(--head);font-weight:700">${esc(hostOf(r.src))}</a> · lagt inn av ${esc(mname(r.by))}</p>`:own?`<p class="muted small" style="margin:4px 0 0">Lagt inn av ${esc(mname(r.by))}</p>`:''}
  <div class="stack" style="margin-top:12px">
    <div class="box"><b style="display:block;margin-bottom:6px">Ingredienser</b><ul class="ing">${r.i.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div>
    <button class="btn ghost block" id="toShop">Legg ingrediensene i handlelisten</button>
    <div class="box"><b style="display:block;margin-bottom:6px">Slik gjør du</b><ol class="steps">${r.s.map(x=>`<li>${esc(x)}</li>`).join('')}</ol></div>
    ${date?`<div class="row" style="gap:8px"><button class="btn line" id="chg" style="flex:1">Bytt middag</button><button class="btn line" id="rm" style="flex:1">Fjern fra ${dayName(date)}</button></div>`:
    `<div class="addrow"><select class="select" id="sd" aria-label="Velg dag">${w.map(d=>`<option value="${ymd(d)}">${DAYS[(d.getDay()+6)%7]} ${d.getDate()}.</option>`).join('')}</select><button class="btn" id="setd">Sett på dagen</button></div>`}
    ${own&&!date?'<button class="link" id="delr" style="color:var(--rose)">Slett oppskriften</button>':''}
  </div>`,()=>{
    $('#toShop').onclick=()=>{r.i.forEach((x,n)=>safe(saveItem(uid(),{type:'shop',text:x,done:false,by:S.mid,at:Date.now()-n})));act(`la ${r.i.length} varer fra «${r.n}» i handlelisten`);toast(`${r.i.length} varer er lagt i handlelisten`);closeSheet()};
    if(date){$('#chg').onclick=()=>pickDinner(date,own?0:r.m||13);$('#rm').onclick=()=>{safe(removeItem('din-'+date));act(`fjernet middagen ${dayName(date)}`);closeSheet()}}
    else $('#setd').onclick=()=>{setDinner($('#sd').value,own?{fr:k.slice(2)}:{recipe:k});toast('Middagen er lagt inn');closeSheet()};
    const dr=$('#delr');if(dr)dr.onclick=()=>{dr.outerHTML='<div class="row" style="gap:8px"><span class="small" style="flex:1">Slette oppskriften for hele familien?</span><button class="btn sm" id="delok">Slett</button></div>';$('#delok').onclick=()=>{safe(Back.delRecipe(S.fid,k.slice(2)));closeSheet();toast('Oppskriften er slettet')}}})}

/* ---------- import recipe from another website ---------- */
function importSheet(){
  sheet(`<h2>Hent oppskrift</h2><p class="muted small" style="margin:0 0 12px">Lim inn lenken til oppskriften. Virker det ikke på en side, kan du kopiere teksten fra oppskriften og lime den inn under.</p>
  <form class="stack" id="if">
    <div class="field"><label for="iu">Lenke til oppskriften</label><input class="input" id="iu" type="url" inputmode="url" placeholder="https://" autocomplete="off"></div>
    <div class="field"><label for="it">Eller lim inn teksten</label><textarea class="input" id="it" rows="7" placeholder="Lim inn ingredienser og fremgangsmåte her"></textarea></div>
    ${IMGOK?'<div class="field"><label for="ii">Eller last opp et skjermbilde eller bilde av en kokebok</label><input class="input" id="ii" type="file" accept="image/*"></div>':''}
    <div id="ierr" class="err" hidden></div>
    <button class="btn block" id="igo">Les oppskriften</button>
    <p class="muted small" style="margin:0">Oppskriften lagres bare for familien deres, med lenke til der den kom fra.</p>
  </form>`,()=>{$('#if').onsubmit=async e=>{e.preventDefault();
    const src=$('#iu').value.trim(),txt=$('#it').value.trim(),fi=$('#ii'),img=fi&&fi.files&&fi.files[0];const er=$('#ierr');er.hidden=true;
    if(!txt&&!img&&src){const btn=$('#igo');btn.disabled=true;btn.textContent='Henter oppskriften …';
      try{const r=await fetch('/api/recipe?url='+encodeURIComponent(src));const d=r.ok?await r.json():null;btn.disabled=false;btn.textContent='Les oppskriften';
        if(d&&d.i&&d.i.length){reviewSheet(d,src);return}}catch(e){btn.disabled=false;btn.textContent='Les oppskriften'}
      er.hidden=false;er.textContent='Fant ikke oppskriften på den siden. Kopier teksten fra oppskriften og lim den inn i feltet over.';return}
    if(!txt&&!img){er.hidden=false;er.textContent='Lim inn lenken eller teksten fra oppskriften først.';return}
    const btn=$('#igo');btn.disabled=true;btn.textContent='Leser oppskriften …';
    let data=null;
    if(SAMPLE){try{data=await SAMPLE.json(`Du får en matoppskrift som er kopiert fra en nettside${img?' eller vist på et bilde':''}. Hent ut oppskriften og svar KUN med JSON: {"n": navn på retten, "t": total tid i minutter som tall eller null, "i": [ingredienser, én per element, med mengde, f.eks. "400 g kjøttdeig"], "s": [fremgangsmåte som korte steg, ett per element, uten nummer]}. Skriv på norsk bokmål; oversett hvis oppskriften er på et annet språk. Ta bare med selve oppskriften, ikke reklame, kommentarer eller historier.${src?'\nKilde: '+src:''}\n\nOPPSKRIFT:\n${txt.slice(0,30000)}`,img?{images:[img]}:{})}catch(err){data=null}}
    if(!data||!Array.isArray(data.i)||!data.i.length){data=txt?roughParse(txt):null}
    btn.disabled=false;btn.textContent='Les oppskriften';
    if(!data||!data.i.length){er.hidden=false;er.textContent='Fant ingen ingredienser. Sjekk at du limte inn hele oppskriften, eller skriv den inn selv på neste side.';data=data||{n:'',t:null,i:[],s:[]}}
    reviewSheet(data,src)}})}
function roughParse(txt){const lines=txt.split(/\r?\n/).map(l=>l.replace(/^[\s•\-–*·▢□☐]+/,'').trim()).filter(Boolean);
  const iH=lines.findIndex(l=>/^(ingredienser|ingredients|du trenger|dette trenger du)\b/i.test(l));
  const sH=lines.findIndex(l=>/^(fremgangsm|framgangsm|slik gjør|slik lager|instruksjon|instructions|method|directions|steps|tilberedning)/i.test(l));
  let name=lines[0]||'',ing=[],st=[];
  if(iH>=0){ing=lines.slice(iH+1,sH>iH?sH:undefined);if(iH>0)name=lines[0]}
  if(sH>=0)st=lines.slice(sH+1,iH>sH?iH:undefined);
  if(iH<0&&sH<0){lines.slice(1).forEach(l=>(/^[\d½¼¾]/.test(l)&&l.length<60?ing:st).push(l))}
  st=st.map(l=>l.replace(/^(\d+[.)]|steg \d+:?)\s*/i,'')).filter(l=>l.length>2);
  const tm=txt.match(/(\d+)\s*(min|minutter)/i);
  return {n:name.slice(0,80),t:tm?+tm[1]:null,i:ing.slice(0,40),s:st.slice(0,30)}}
function reviewSheet(d,src){
  sheet(`<h2>Sjekk oppskriften</h2><p class="muted small" style="margin:0 0 12px">Rett opp hvis noe ble feil. Én ingrediens og ett steg per linje.</p>
  <form class="stack" id="rf">
    <div class="field"><label for="rn">Navn</label><input class="input" id="rn" required maxlength="80" value="${esc(d.n||'')}"></div>
    <div class="field"><label for="rt">Tid (minutter)</label><input class="input" id="rt" type="number" inputmode="numeric" min="0" max="600" value="${d.t?esc(d.t):''}"></div>
    <div class="field"><label for="ri">Ingredienser</label><textarea class="input" id="ri" rows="7" required>${esc((d.i||[]).join('\n'))}</textarea></div>
    <div class="field"><label for="rs">Slik gjør du</label><textarea class="input" id="rs" rows="7">${esc((d.s||[]).join('\n'))}</textarea></div>
    ${src?`<p class="small" style="margin:0">Kilde: <b>${esc(hostOf(src))}</b></p>`:''}
    <button class="btn block">Lagre i familiens oppskrifter</button>
  </form>`,()=>{$('#rf').onsubmit=e=>{e.preventDefault();const lines=id=>$(id).value.split('\n').map(x=>x.trim()).filter(Boolean);
    const r={n:$('#rn').value.trim(),t:+$('#rt').value||null,i:lines('#ri'),s:lines('#rs'),src:/^https?:\/\//.test(src)?src:'',by:S.mid,at:Date.now()};
    safe(Back.putRecipe(S.fid,uid(),r));act(`la til oppskriften «${r.n}»`);closeSheet();toast('Oppskriften er lagret under Familiens oppskrifter')}})}
function customDinnerSheet(x){sheet(`<div class="eyebrow">Middag ${dayName(x.date)}</div><h2>${esc(x.text)}</h2><div class="row" style="gap:8px;margin-top:14px"><button class="btn line" id="chg" style="flex:1">Bytt middag</button><button class="btn line" id="rm" style="flex:1">Fjern</button></div>`,()=>{
  $('#chg').onclick=()=>pickDinner(x.date);$('#rm').onclick=()=>{safe(removeItem(x.id));act(`fjernet middagen ${dayName(x.date)}`);closeSheet()}})}
function addMemberSheet(){const n=S.fam.members.length;if(n>=PRICE.max){upgradeSheet(true);return}
  sheet(`<h2>Legg til barn</h2><p class="box small" style="margin:0 0 12px">${esc(extraNote())}</p><form class="stack" id="mf">
  <div class="field"><label for="mn">Navn</label><input class="input" id="mn" required maxlength="24" placeholder="F.eks. Emma"></div>
  <p class="muted small" style="margin:0">For barn og andre uten egen mobil. De som har mobil, får heller invitasjonslenken.</p>
  <button class="btn block">${famCount().k>=PRICE.kids?`Legg til (+${PRICE.extraKid} kr/mnd)`:'Legg til'}</button></form>`,()=>{$('#mn').focus();$('#mf').onsubmit=async e=>{e.preventDefault();
    const f=JSON.parse(JSON.stringify(S.fam));if(f.members.length>=PRICE.max){upgradeSheet(true);return}
    const used=f.members.map(m=>m.color);const color=COLORS.find(c=>!used.includes(c))||COLORS[f.members.length%COLORS.length];
    const name=$('#mn').value.trim();f.members.push({name,color});await safe(Back.addMember(S.fid,{name,color}));
    {const c=famCount(f.members),pr=priceAK(c.a,c.k);act(c.k>PRICE.kids?`la til ${name} i familien (ny pris ${pr} kr/mnd)`:`la til ${name} i familien`)}closeSheet()}})}
function memberSheet(id){const m=member(id);if(!m)return;let col=m.color;const own=S.fam.owner===(USER&&USER.id),canRm=id!==S.mid&&own;
  sheet(`<h2>Endre ${esc(m.name)}</h2><form class="stack" id="mef" style="margin-top:10px">
  <div class="field"><label for="men">Navn</label><input class="input" id="men" required maxlength="24" value="${esc(m.name)}"></div>
  <div class="field"><span class="flabel">Farge</span><div class="swatches">${COLORS.map(c=>`<button type="button" class="swb" data-col="${c}" aria-label="Velg farge" aria-pressed="${c===col}" style="background:${c}"></button>`).join('')}</div></div>
  <div class="field"><label for="meb">Fødselsdato (valgfritt)</label><input class="input" type="date" id="meb" value="${bornOf(m)}"></div>
  <div class="field"><span class="flabel">Er ${esc(m.name)} voksen eller barn?</span><div class="seg" style="margin-top:6px">${[['voksen','Voksen'],['barn','Barn']].map(([k,t])=>`<button type="button" data-role="${k}" aria-pressed="${roleOf(m)===k}">${t}</button>`).join('')}</div><span class="muted small">Barn vises under Barna, i rutiner, lekser og barnas app. Voksne vises i jobb, permisjon og «bare de voksne».</span></div>
  <button class="btn block">Lagre</button>${typeof babyOf==='function'&&babyOf(id)?`<button type="button" class="btn line block" id="mebaby">Ta ${esc(m.name)} ut av babysiden</button>`:''}${canRm?`<button type="button" class="btn ghost block" id="merm">Fjern ${esc(m.name)} fra familien</button>`:id!==S.mid?'<p class="muted small" style="margin:0">Bare den som laget familien kan fjerne personer.</p>':''}</form>`,()=>{
    document.querySelectorAll('[data-col]').forEach(b=>b.onclick=()=>{col=b.dataset.col;document.querySelectorAll('[data-col]').forEach(x=>x.setAttribute('aria-pressed',x.dataset.col===col))});
    let role=roleOf(m);document.querySelectorAll('[data-role]').forEach(b=>b.onclick=()=>{role=b.dataset.role;document.querySelectorAll('[data-role]').forEach(y=>y.setAttribute('aria-pressed',y.dataset.role===role))});
    $('#mef').onsubmit=async e=>{e.preventDefault();const n=$('#men').value.trim().slice(0,24);if(!n)return;const born=$('#meb').value;closeSheet();
      if(role!==roleOf(m)||born!==bornOf(m)){const r=findItem('roles')||{type:'note',kind:'roles',text:'Roller',map:{},born:{}};const map=Object.assign({},r.map||{},{[id]:role}),bo=Object.assign({},r.born||{});if(born)bo[id]=born;else delete bo[id];await safe(saveItem('roles',Object.assign({},r,{map,born:bo,by:S.mid,at:Date.now()})))}
      if(n!==m.name||col!==m.color)await safe(Back.updateMember(id,{name:n,color:col}));if(n!==m.name)act(`endret navnet ${m.name} til ${n}`)};
    const r=$('#merm');if(r)r.onclick=()=>removeMemberSheet(id);const bb=$('#mebaby');if(bb)bb.onclick=()=>{babyEditSheet(babyOf(id));setTimeout(()=>{const q=$('#berm');if(q)q.click()},50)}})}
function removeMemberSheet(id){const m=member(id);if(!m)return;const n=S.fam.members.length;
  sheet(`<h2>Fjerne ${esc(m.name)}?</h2><p class="muted" style="margin:0 0 12px">${esc(m.name)} kan ikke lenger logge inn i familien. Det ${esc(m.name)} har lagt inn, blir liggende.${(()=>{const c=famCount(),a=c.a-(m.user_id?1:0),k=c.k-(m.user_id?0:1),p=priceAK(a,k);return p<priceFor()?` Prisen går ned til ${p} kr/mnd.`:''})()}</p>
  <div class="row" style="gap:8px"><button class="btn line" id="no" style="flex:1">Avbryt</button><button class="btn" id="yes" style="flex:1">Fjern</button></div>`,()=>{
    $('#no').onclick=closeSheet;$('#yes').onclick=async()=>{await safe(Back.removeMember(id));act(`fjernet ${m.name} fra familien`);closeSheet()}})}
function upgradeSheet(full){if(window.KJOP&&KJOP.on()){KJOP.sizeSheet(full);return}const c=famCount();
  const rows=[[2,3],[2,4],[2,5],[3,3],[3,4],[c.a,c.k]].filter((r,i,a)=>a.findIndex(y=>y[0]===r[0]&&y[1]===r[1])===i&&r[0]+r[1]<=PRICE.max).sort((x,y)=>priceAK(...x)-priceAK(...y)||x[0]-y[0]);
  sheet(`<h2>${full?'Familien er full':'Slik er prisen'}</h2><p class="muted" style="margin:0 0 12px">${full?`En familie kan ha opptil ${PRICE.max} personer.`:`${priceText} Voksne får hele appen. Barna får en enkel app med det de voksne velger, som egen plan, rutiner, lekser og ukepenger.`}</p>
  <div class="box" style="padding:4px 14px"><div class="list">${rows.map(([a,k])=>{const me=a===c.a&&k===c.k;return `<div class="item" style="${me?'font-weight:700;color:var(--head)':''}"><span class="txt">${a} ${a===1?'voksen':'voksne'} og ${k} barn${me?' (dere nå)':''}</span><span style="font-variant-numeric:tabular-nums">${priceAK(a,k)} kr/mnd</span></div>`}).join('')}</div></div>
  <p class="muted small" style="margin:12px 0 0">${IN_STORE_APP?'Abonnementet kjøpes og sies opp i appbutikken der du lastet ned appen.':'Betaling med kort og Vipps settes opp før lansering.'}</p>`)}

/* ---------- start ---------- */
// Aldri en tom skjerm: vis hva som skjer hvis appen ikke kommer i gang.
function stuck(why){if(!$('#app').hidden||($('#auth').innerHTML.trim()&&!$('#auth').querySelector('.booting')))return;
  showAuth(`<div class="box stack"><h2 style="font-size:24px">Appen fikk ikke startet</h2><p class="muted" style="margin:0">${why==='slow'?'Lagringen svarer ikke akkurat nå. Sjekk at du har nett, og prøv igjen om litt.':'Noe gikk galt da appen startet. Prøv igjen. Hjelper det ikke, ta et skjermbilde av denne siden og send til SOGNI.'}</p>${why&&why!=='slow'?`<p class="small muted" style="margin:0">${esc(String(why)).slice(0,160)}</p>`:''}<button class="btn block" id="retry">Prøv igjen</button></div>`);
  $('#retry').onclick=()=>location.reload()}
window.addEventListener('error',e=>stuck(e.message||'feil'));
window.addEventListener('unhandledrejection',e=>stuck((e.reason&&e.reason.message)||'feil'));
(async function boot(){
  if('serviceWorker' in navigator){try{navigator.serviceWorker.register('/sw.js')}catch(e){}}
  $('#auth').innerHTML='<div class="auth booting"><p class="muted" style="text-align:center;margin-top:40vh">Åpner SOGNI …</p></div>';
  setTimeout(()=>stuck('slow'),12000);
  const cfg=window.SOGNI_CONFIG||{};
  if(!cfg.supabaseUrl||!cfg.supabaseAnonKey||!window.supabase){showAuth('<div class="box">Appen er ikke satt opp ennå. Legg inn Supabase-adressen og nøkkelen i <b>config.js</b>.</div>');return}
  // Innlogging med lenke i e-posten: implicit flow virker selv om lenken åpnes i en annen nettleser enn der den ble bestilt.
  SB=window.supabase.createClient(cfg.supabaseUrl,cfg.supabaseAnonKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,flowType:'implicit'}});
  SB.auth.onAuthStateChange((ev,session)=>{if(ev==='SIGNED_OUT'){started=false;if(S.fam){S.unsubs.forEach(u=>{try{u()}catch(e){}});S.unsubs=[];S.fam=null;welcome()}}
    else if(ev==='SIGNED_IN'&&session&&!S.fam&&!$('#auth').hidden)setTimeout(loginOnce,0)});
  // Er innloggingen gammel, må den fornyes over nett. Henger det, viser vi en melding i stedet for en tom skjerm.
  let res;try{res=await Promise.race([SB.auth.getSession(),new Promise(r=>setTimeout(()=>r('slow'),10000))])}catch(e){res={}}
  if(res==='slow'){stuck('slow');return}
  const data=res&&res.data;
  // Fra kalenderen på hjemskjermen: ?widget=1 (oppsett), ?kal=mnd (måneden), ?kal=dag&ny=1 (ny avtale)
  try{const sp=new URLSearchParams(location.search),w=sp.get('widget'),kal=sp.get('kal');
    if(w){S.tab='hjem';S.hub=widgetOk()?'widget':null;if(w==='feil')setTimeout(()=>toast('Oppdater SOGNI i Google Play for å bruke kalenderen på hjemskjermen.'),2500)}
    else if(kal==='mnd'){S.tab='uke';S.cal='mnd'}
    if(sp.get('ny')){let n=0;const t=setInterval(()=>{if(S.fam&&S.loaded.items&&!$('#app').hidden){clearInterval(t);if(!S.wizard)eventSheet()}else if(++n>60)clearInterval(t)},250)}
    if(w||kal||sp.get('ny'))history.replaceState(null,'','/')}catch(e){}
  try{const u=new URLSearchParams(location.search).get('uke');if(/^\d{4}-\d\d-\d\d$/.test(u||'')){S.tab='uke';S.cal='uke';S.week=weekOffsetOf(u);S.selDay=u;history.replaceState(null,'','/')}if(new URLSearchParams(location.search).get('varsler')){S.tab='hjem';S.hub='varsler';history.replaceState(null,'','/')}if(new URLSearchParams(location.search).get('utstyr')){S.tab='idag';history.replaceState(null,'','/')}const bn=new URLSearchParams(location.search).get('barn');if(/^[\w-]{1,64}$/.test(bn||'')){S.tab='hjem';S.hub='tohjem';S.hchild=bn;history.replaceState(null,'','/')}const tn=new URLSearchParams(location.search).get('tur');if(/^[\w-]{1,64}$/.test(tn||'')){S.tab='hjem';S.hub='turer';S.tur=tn;S.tseg='chat';history.replaceState(null,'','/')}}catch(e){}
  if(data&&data.session)await loginOnce();else welcome();
})();

function famRenameSheet(){sheet(`<h2>Navn på familien</h2><form class="stack" id="frf" style="margin-top:10px"><input class="input" id="frn" required maxlength="40" value="${esc(S.fam.name||'')}"><button class="btn block">Lagre</button></form>`,()=>{$('#frf').onsubmit=async e=>{e.preventDefault();const n=$('#frn').value.trim().slice(0,40);if(!n)return;closeSheet();await safe(Back.renameFamily(S.fid,n));act(`endret navnet på familien til ${n}`)}})}
/* Innstillinger → Endre det dere har lagt inn: alt som er satt opp, samlet på ett sted */
function editAllPage(el,back){const own=S.fam.owner===(USER&&USER.id),row=(a,main,meta)=>`<button class="item infor" data-ea="${a}"><div class="txt"><div class="main">${main}</div>${meta?`<div class="meta">${meta}</div>`:''}</div><span class="go" aria-hidden="true">›</span></button>`;
  const sec=(t,rows)=>rows.length?`<div class="lab" style="margin-top:14px"><span>${t}</span></div><div class="card" style="padding:4px 14px"><div class="list">${rows.join('')}</div></div>`:'';
  const rotaW=S.fam.members.filter(m=>findItem('rota-'+m.id)||findItem('work-'+m.id));
  el.innerHTML=back+`<div class="sechead"><div><div class="eyebrow">Innstillinger</div><h2>Endre det dere har lagt inn</h2></div></div>
  <p class="muted" style="margin:-4px 0 6px">Trykk på noe for å endre eller slette det.</p>
  ${sec('Familien',[own?row('fam','Navn på familien',esc(S.fam.name||'')):''].concat(S.fam.members.map(m=>row('m:'+m.id,esc(m.name),(isAdult(m)?'Voksen':'Barn')+(ageOf(m)?', '+ageOf(m):'')+' · '+(m.user_id?(m.id===S.mid?'deg':'har egen innlogging'):'uten egen innlogging')))).filter(Boolean))}
  ${sec('Baby',babies().map(x=>row('b:'+x.who,esc(mname(x.who)),'Født '+longDate(x.birth))))}
  ${sec('To hjem',homesAll().map(x=>row('h:'+x.id,esc(mname(x.who)),esc(x.a)+' og '+esc(x.b))))}
  ${sec('Jobb og turnus',rotaW.map(m=>row('j:'+m.id,esc(m.name),'Arbeidstid og turnus')))}
  ${sec('Barna',[featOn('oppgaver')?row('hub:oppgaver','Oppgaver og ukepenger',''):'',featOn('rutiner')?row('hub:rutiner','Rutiner',''):'',featOn('barnapp')?row('hub:barnapp','Barnas app',''):''].filter(Boolean))}
  ${sec('Annet',[row('hub:info','Familiekort og husk-datoer',''),featOn('skole')?row('hub:skole','Skoleruta',''):'',featOn('kalendere')?row('hub:kalendere','Spond og andre kalendere',''):'',featOn('turer')?row('hub:turer','Turer og utflukter',''):'',row('feats','Hva dere bruker i appen','Slå funksjoner av og på')].filter(Boolean))}`;
  el.querySelectorAll('[data-ea]').forEach(b=>b.onclick=()=>{const [t,id]=b.dataset.ea.split(/:(.*)/s);
    if(t==='fam')famRenameSheet();else if(t==='m')memberSheet(id);else if(t==='b'){const x=babyOf(id);if(x)babyEditSheet(x)}
    else if(t==='h'){const x=findItem(id);if(x)homesSheet(x)}else if(t==='j'){S.tw=id;S.hub='turnus';paint()}
    else if(t==='feats')wizard(3);else if(t==='hub'){S.hub=id;paint();window.scrollTo(0,0)}})}

// Velg hvilken dag en middag skal legges på (tips og oppskrifter)
function dinDaySheet(name,def,cb){const W=weekDays(S.week),dn=items('dinner');
  sheet(`<h2>Hvilken dag?</h2><p class="muted" style="margin:0 0 10px">${esc(name)}</p><div class="list">${W.map((d,i)=>{const k=ymd(d),x=dn.find(y=>y.date===k);return `<button class="item infor" data-dd="${k}"${k===def?' aria-current="true"':''}><div class="txt"><div class="main">${DAYS[i]} ${shortDate(d)}${k===def?' <span class="muted small">(foreslått)</span>':''}</div><div class="meta">${x?'Bytter ut: '+esc(dinnerTitle(x)):'Ingen middag ennå'}</div></div><span class="go" aria-hidden="true">›</span></button>`}).join('')}</div>
  <div class="row" style="gap:8px;margin-top:12px;align-items:flex-end"><div class="field" style="flex:1"><label for="ddo">Annen dato</label><input class="input" type="date" id="ddo"></div><button class="btn" id="ddok">Legg til</button></div>`,()=>{
    document.querySelectorAll('[data-dd]').forEach(b=>b.onclick=()=>{closeSheet();cb(b.dataset.dd);toast('Lagt til '+dayName(b.dataset.dd))});
    $('#ddok').onclick=()=>{const k=$('#ddo').value;if(!k){toast('Velg en dato.');return}closeSheet();cb(k);toast('Lagt til '+longDate(k))}})}
