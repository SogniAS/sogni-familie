// /api/tilbud: ukens tilbud fra tilbudsavisene til dagligvarekjedene, til «Tilbud» under Middag.
//
// Kilden er tilbudsavisene (Tjek / eTilbudsavis / Mattilbud). Den kobles på når avtalen med Tjek er på plass.
// Til da svarer denne no_source, og appen viser «kommer snart».
//
// Svaret appen forventer:
//   { ok: true, t: <ms>, kilde: 'Tilbudsavisene',
//     tilbud: [{ navn, pris, for, kjede, butikk, til, bilde }] }
//   navn  = varen slik den står i avisen, f.eks. «Kjøttdeig 14 % 400 g»
//   pris  = tilbudsprisen i kroner (tall)
//   for   = vanlig pris i kroner hvis avisen viser den, ellers null
//   kjede = navn som vises, f.eks. «Kiwi»; butikk = kode fra KJEDER
//   til   = siste dag tilbudet gjelder (YYYY-MM-DD) eller ''
//   bilde = https-adresse til bilde av varen eller ''
// Svaret lagres i 6 timer, så nye tilbudsaviser kommer inn av seg selv uten at noen gjør noe.

const json = (o, status = 200, extra = {}) => new Response(JSON.stringify(o), {
  status, headers: Object.assign({ 'content-type': 'application/json; charset=utf-8' }, extra)
});
const TTL = 6 * 3600e3;

export const KJEDER = {
  KIWI: 'Kiwi', REMA_1000: 'Rema 1000', COOP_EXTRA: 'Extra', COOP_PRIX: 'Coop Prix', COOP_MEGA: 'Coop Mega',
  COOP_OBS: 'Obs', MENY: 'Meny', SPAR: 'Spar', JOKER: 'Joker', BUNNPRIS: 'Bunnpris'
};

// Gjør et tilbud fra kilden om til formatet over, eller null hvis noe viktig mangler.
export function rens(t) {
  const pris = Number(t && t.pris);
  const butikk = String(t && t.butikk || '');
  const navn = String(t && t.navn || '').trim().slice(0, 80);
  if (!navn || !KJEDER[butikk] || !(pris > 0)) return null;
  const for_ = Number(t.for);
  return {
    navn, pris: Math.round(pris * 100) / 100, for: for_ > pris ? Math.round(for_ * 100) / 100 : null,
    kjede: KJEDER[butikk], butikk,
    til: /^\d{4}-\d{2}-\d{2}$/.test(t.til || '') ? t.til : '',
    bilde: typeof t.bilde === 'string' && t.bilde.startsWith('https://') ? t.bilde : ''
  };
}

let mem = null;

// hent(env, fetch) skal gi en liste med rå tilbud fra kilden. Settes når Tjek-avtalen er klar.
export default async function tilbud(request, env = {}, deps = {}) {
  const hent = deps.hent || null;
  if (!hent) return json({ ok: false, error: 'no_source' });
  const now = deps.now || Date.now();
  if (mem && now - mem.t < TTL) return json(mem.data, 200, { 'cache-control': 'public, max-age=1800' });
  let raa;
  try { raa = await hent(env, deps.fetch || fetch); } catch (e) { return json({ ok: false, error: 'fetch' }, 502); }
  const liste = (Array.isArray(raa) ? raa : []).map(rens).filter(Boolean).slice(0, 2000);
  const data = { ok: true, t: now, kilde: 'Tilbudsavisene', tilbud: liste };
  mem = { t: now, data };
  return json(data, 200, { 'cache-control': 'public, max-age=1800' });
}

export function _reset() { mem = null; }
