# SOGNI Familieplanlegger

Hele familiens uke på ett sted. Kalender med faste avtaler og årsoversikt, Spond og andre kalenderlenker, skoleruta for kommunen, felles handleliste, gjøremål for hver person, middagsplan med 48 SOGNI-oppskrifter og 25 hverdagsretter som bruker opp hverandres rester (`public/rester.js`), egne oppskrifter fra nettsider og varsler når noen endrer noe. Private avtaler er sperret i databasen, så bare eieren kan se dem.

Appen er en nettside som kan legges på hjemskjermen (PWA). Den virker på Android/Samsung og iPhone.

## Slik setter du den opp (én gang)

### 1. Supabase (databasen)
1. Gå til supabase.com og lag et nytt prosjekt. Velg region **Stockholm (eu-north-1)**. Skriv ned database-passordet et trygt sted.
2. Åpne **SQL Editor**, trykk **New query**, lim inn alt fra `supabase/schema.sql` og trykk **Run**.
3. Åpne **Authentication → Sign In / Providers → Email**. Sjekk at **Email** er på.
4. Innlogging skjer med en lenke i e-posten («Sign in»). Standard-e-posten fra Supabase virker uten endringer.
   Senere (anbefalt før lansering): sett opp egen e-post (SMTP, f.eks. Resend med sogni.no) under **Authentication → Emails → Set up SMTP**.
   Da kan e-posten skrives på norsk med SOGNI-navnet, og vise en kode i tillegg: `<p>Eller skriv inn koden: <b>{{ .Token }}</b></p>`.
   Koden trengs på iPhone når appen er lagt på Hjem-skjermen, fordi lenken åpnes i Safari og ikke i appen.
5. Åpne **Project Settings → API Keys**. Kopier **Publishable key** (eller den gamle **anon public**) og lim den inn i `public/config.js` sammen med prosjektadressen.

### 2. Netlify (legger appen ut på nett)
1. Gå til netlify.com, velg **Add new site → Import an existing project → GitHub** og velg `sogni-familie`.
2. La **Build command** stå tom. **Publish directory** er `public`. Trykk **Deploy**.
3. Under **Domain management** legger du til `app.sogni.no`. Netlify viser én DNS-linje (CNAME) som legges inn hos den som har domenet.
4. Gå tilbake til Supabase: **Authentication → URL Configuration**. Sett **Site URL** til `https://app.sogni.no`, og legg til disse under **Redirect URLs**: `https://app.sogni.no/**` og adressen Netlify ga dere, f.eks. `https://sogni-familie.netlify.app/**`.

5. Under **Site configuration → Environment variables** legger du inn to verdier, så Spond og andre kalendere oppdateres automatisk hver 3. time:
   - `SUPABASE_URL`: samme Project URL som i `config.js`
   - `SUPABASE_SERVICE_ROLE_KEY`: fra Supabase **Project Settings → API Keys**, nøkkelen **secret** (eller den gamle **service_role**). Denne er hemmelig og skal bare ligge i Netlify, aldri i koden.

### 3. Prøv
Åpne app.sogni.no på mobilen, skriv e-posten din og trykk på lenken i e-posten. Lag familien, og send invitasjonslenken under «Familien» til de andre. Legg appen på hjemskjermen: Android/Samsung: menyen ⋮ → «Legg til på startskjermen». iPhone: Del-knappen → «Legg til på Hjem-skjerm».

## Egen e-post (anbefalt før lansering)
Supabase sin innebygde e-post sender bare noen få e-poster i timen. Den er laget for testing.
1. Lag konto på resend.com og legg til domenet `sogni.no`. Legg inn DNS-linjene Resend viser hos den som har domenet.
2. Lag en API-nøkkel i Resend.
3. I Supabase: **Authentication → Emails → SMTP Settings**: slå på **Enable custom SMTP**. Host `smtp.resend.com`, port `465`, brukernavn `resend`, passord = API-nøkkelen, avsender `post@sogni.no`, navn `SOGNI`.
4. **Authentication → Rate Limits**: sett e-poster per time til f.eks. 100.
5. **Authentication → Emails**: i **Magic Link** og **Confirm signup**, legg til koden: `<p>Eller skriv inn denne koden i appen: <b>{{ .Token }}</b></p>`.

På iPhone-appen (Hjem-skjerm) kan man også holde fingeren på «Sign in» i e-posten, kopiere lenken og lime den inn i appen.

## Cloudflare Pages (uten «Powered by Netlify»-merket)
1. Gå til dash.cloudflare.com → **Workers & Pages** → **Create** → **Pages** → **Connect to Git** og velg `sogni-familie`.
2. **Framework preset**: None. **Build command**: tom. **Build output directory**: `public`. Trykk **Save and Deploy**.
3. I Supabase: **Authentication → URL Configuration**. Sett **Site URL** til Cloudflare-adressen (`https://….pages.dev`) og legg den til under **Redirect URLs** med `/**` på slutten.
4. I GitHub: **Settings → Secrets and variables → Actions → New repository secret**. Legg inn `SUPABASE_URL` og `SUPABASE_SERVICE_ROLE_KEY` (secret-nøkkelen fra Supabase). Da oppdateres Spond og andre kalendere hver 3. time.

## Mapper
- `public/` – selve appen (HTML, CSS, JavaScript, ikoner, `sw.js` for bruk uten nett)
- `public/config.js` – adressen og den offentlige nøkkelen til Supabase
- `supabase/schema.sql` – tabeller, sperrer (Row Level Security) og sanntid
- `public/ics.js` – leser kalenderlenker (iCal) og finner hva som er nytt, endret eller borte
- `public/skolerute.js` – ferier og fridager per kommune. Lages av `scripts/skoleruter/`, ikke endre den for hånd. Oppdateres hvert år (juni)
- `server/` – serverkoden: oppskrifter fra matsider (`/api/recipe`), kalenderlenker (`/api/ical`) og oppdatering av kalenderlenker
- `functions/api/` – kobler serverkoden til Cloudflare Pages
- `netlify/functions/` – kobler serverkoden til Netlify (brukes til appen er flyttet)
- `.github/workflows/feeds-sync.yml` – oppdaterer alle kalenderlenker hver 3. time (GitHub Actions)

## Spond og skoleruta
- **Spond:** Spond legger aktivitetene inn i kalenderen på telefonen. Den kalenderen (Google eller iCloud) har en privat lenke. Lenken limes inn under «Familien → Spond og andre kalendere». Appen forklarer stegene.
- **Skoleruta:** Velg kommune under «Familien». Ferier vises i uka og årsoversikten. Familien kan legge til egne fridager. Velg først fylke, så kommune. Datoene for alle kommuner står i `scripts/skoleruter/2026-27.txt` med kilde for hver (Norsk Lovtidend eller kommunens egen side). `node scripts/skoleruter/bygg.mjs` kontrollerer antall skoledager og lager `public/skolerute.js`.

## Neste steg
- Privat kalenderlenke for Google-, Samsung- og iPhone-kalenderen
- Betaling med Stripe: 49 kr/mnd for 2 voksne (full app) og 3 barn (barnas app), +5 kr per ekstra barn, +10 kr per ekstra voksen, 30 dager gratis, årspris
- Personvernerklæring, vilkår og «Slett kontoen min»

## Varsler

Varslene sendes av `/api/varsler` (`server/varsler.mjs`). Databasen kaller den hvert 5. minutt (`supabase/varsler.sql`, kjøres én gang). `push_log` husker hva som er sendt. Workflowen «Varsler» sjekker én gang om dagen at utsendingen lever, og feiler hvis den har stoppet. Test: `node scripts/test-varsler.mjs`.
