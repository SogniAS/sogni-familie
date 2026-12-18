#!/usr/bin/env bash
# Sjekker at alle adressene appene bruker faktisk virker. Brukes av GitHub Actions.
# Feiler (exit 1) hvis noe viktig er galt.
set -u
BASE="${1:-https://sogni-familie.pages.dev}"
FP="E6:7A:0D:ED:60:37:F9:16:7E:B2:4A:4C:E6:43:3A:4D:61:CE:2D:4D:42:92:59:C0:23:13:04:83:B3:D5:90:8B"
feil=0
ok(){ echo "OK    $*"; }
bad(){ echo "::error::FEIL  $*"; feil=1; }
side(){ # sti forventet-kode
  local k; k=$(curl -s -o /tmp/svar -w '%{http_code}' -L --max-time 20 "$BASE$1")
  if [ "$k" = "$2" ]; then ok "$1 ($k)"; else bad "$1 ga $k, ventet $2"; fi
}
for s in / /?kilde=android /?kilde=ios /manifest.webmanifest /sw.js /app.js /config.js \
         /icons/icon-192.png /icons/icon-512.png /icons/icon-maskable-512.png \
         /personvern.html /vilkar.html /slett-konto.html /salgsvilkar.html /familieapp.html \
         /barn.html /meg.html /kjoring.html /tur.html; do side "$s" 200; done
# Digital Asset Links (Android må finne denne for å åpne uten adresselinje)
k=$(curl -s -o /tmp/al.json -w '%{http_code} %{content_type}' --max-time 20 "$BASE/.well-known/assetlinks.json")
case "$k" in 200\ application/json*) ok "assetlinks.json ($k)";; *) bad "assetlinks.json ga '$k' (må være 200 application/json, uten omdirigering)";; esac
grep -q "$FP" /tmp/al.json && grep -q '"no.sogni.familie"' /tmp/al.json && ok "assetlinks har Play-nøkkelen og no.sogni.familie" || bad "assetlinks mangler Play-nøkkelen eller pakkenavnet"
# Googles egen sjekk av koblingen mellom app og nettside
g=$(curl -s --max-time 20 "https://digitalassetlinks.googleapis.com/v1/assets:check?source.web.site=$BASE&relation=delegate_permission/common.handle_all_urls&target.android_app.package_name=no.sogni.familie&target.android_app.certificate.sha256_fingerprint=$FP")
echo "$g" | grep -q '"linked": true' && ok "Google bekrefter koblingen app <-> $BASE" || bad "Google finner ikke koblingen: $g"
# API-ene skal svare (ikke 404). De krever innlogging, så 400/401/405 er riktig her.
for a in /api/brev /api/kalender /api/ical /api/notify /api/recipe /api/manifest; do
  k=$(curl -s -o /dev/null -w '%{http_code}' --max-time 20 "$BASE$a")
  case "$k" in 404|5??|000) bad "$a ga $k";; *) ok "$a svarer ($k)";; esac
done
# Startsiden skal ikke peke til en adresse som ikke finnes
if curl -s --max-time 20 "$BASE/" | grep -q "app\.sogni\.no"; then echo "::warning::Startsiden nevner app.sogni.no"; fi
# app.sogni.no (bare informasjon, er ikke satt opp ennå)
if getent hosts app.sogni.no >/dev/null; then echo "INFO  app.sogni.no finnes i DNS"; else echo "INFO  app.sogni.no finnes ikke i DNS ennå (appene bruker $BASE)"; fi
exit $feil
