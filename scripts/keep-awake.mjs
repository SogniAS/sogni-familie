// Holder Supabase-prosjektet våkent: gratisprosjekter settes på pause etter en uke uten bruk.
// Bruker den offentlige nøkkelen fra public/config.js og gjør et lite oppslag i databasen.
import { readFileSync } from 'node:fs';
const cfg = readFileSync(new URL('../public/config.js', import.meta.url), 'utf8');
const url = (cfg.match(/supabaseUrl\s*:\s*['"]([^'"]+)/) || [])[1];
const key = (cfg.match(/supabaseAnonKey\s*:\s*['"]([^'"]+)/) || [])[1];
if (!url || !key) { console.log('keep-awake: fant ikke adresse/nøkkel i config.js'); process.exit(0); }
const r = await fetch(url.replace(/\/$/, '') + '/rest/v1/families?select=id&limit=1', { headers: { apikey: key } });
console.log('keep-awake: Supabase svarte', r.status, (await r.text()).slice(0, 120));
if (r.status >= 500) process.exitCode = 1;
