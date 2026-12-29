// Bygger public/skolerute.js fra scripts/skoleruter/<år>.txt og kontrollerer hver rute.
// Kjør: node scripts/skoleruter/bygg.mjs   (feiler hvis en rute ikke har riktig antall skoledager)
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const DIR = path.dirname(fileURLToPath(import.meta.url));
const HOLIDAYS = {2026: ['2026-12-25'], 2027: ['2027-01-01', '2027-03-25', '2027-03-26', '2027-03-29', '2027-05-06', '2027-05-17']};
const WEEKS = {h40: ['0928', '1002'], h41: ['1005', '1009'], v7: ['0215', '0219'], v8: ['0222', '0226'], v9: ['0301', '0305']};
const PALM_MONDAY = '0322';
const day = 864e5, d = s => new Date(s + 'T00:00:00Z'), iso = x => x.toISOString().slice(0, 10);
const add = (s, n) => iso(new Date(+d(s) + n * day)), weekday = s => { const w = d(s).getUTCDay(); return w > 0 && w < 6; };
const y = md => { if (!/^\d{4}$/.test(md)) throw Error('ugyldig dato ' + md); return (md >= '0801' ? '2026-' : '2027-') + md.slice(0, 2) + '-' + md.slice(2); };
export const keyOf = n => n.toLowerCase().replace(/æ/g, 'ae').replace(/ø/g, 'o').replace(/å/g, 'a').replace(/[^a-z]/g, '');
export function parse(txt) {
  const tpl = {}, out = [], open = [];
  for (const line of txt.split('\n')) {
    if (!line.trim() || line.startsWith('#')) continue;
    if (line.startsWith('@')) { const [k, ...f] = line.split(' '); tpl[k] = f; continue; }
    const [name, fylke, src, spec, note] = line.split('|').map(s => s.trim());
    if (spec === '?') { open.push(name); continue; }
    const f = {t: 190}, set = tok => { if (tok === 'fylke') f.fylke = true; else f[tok[0]] = tok[0] === 'h' || tok[0] === 'v' ? tok : tok.slice(1); };
    for (const tok of spec.split(/\s+/)) if (tok[0] === '@') { if (!tpl[tok]) throw Error(name + ': ukjent mal ' + tok); tpl[tok].forEach(set); } else set(tok);
    out.push({name, region: fylke, src, note, f});
  }
  return {out, open};
}
export function build({name, region, src, note, f}) {
  const rng = v => WEEKS[v] || v.slice(1).split('-');
  const h = rng(f.h), v = rng(f.v);
  for (const k of 'shxnvpl') if (!f[k]) throw Error(name + ': mangler ' + k);
  // juleferien: fra første hverdag etter siste skoledag til dagen før skolestart, uten helg i enden
  let j0 = add(y(f.x), 1), j1 = add(y(f.n), -1);
  while (!weekday(j0)) j0 = add(j0, 1);
  while (!weekday(j1)) j1 = add(j1, -1);
  const off = [[y(h[0]), y(h[1]), 'Høstferie'], [j0, j1, 'Juleferie'], [y(v[0]), y(v[1]), 'Vinterferie'], [y(PALM_MONDAY), y(f.p), 'Påskeferie']];
  for (const e of f.e ? f.e.split(',') : []) { const q = y(e); if (!weekday(q)) throw Error(name + ': elevfri dag i helg ' + q); off.push([q, q, 'Elevfri dag']); }
  off.sort((a, b) => a[0] < b[0] ? -1 : 1);
  const start = y(f.s), end = y(f.l);
  for (const q of [start, end, y(f.x), y(f.n), ...off.flatMap(o => [o[0], o[1]])]) if (!weekday(q)) throw Error(name + ': dato i helg ' + q);
  const hol = new Set(Object.values(HOLIDAYS).flat());
  let n = 0;
  for (let q = start; q <= end; q = add(q, 1)) if (weekday(q) && !hol.has(q) && !off.some(o => o[0] <= q && q <= o[1])) n++;
  if (n !== +f.t) throw Error(`${name}: ${n} skoledager, ventet ${f.t}`);
  return {name, fylke: region, src: src.startsWith('FOR-') ? 'https://lovdata.no/dokument/LTII/forskrift/' + src.slice(4) : src,
    note: note || (f.fylke ? 'Kommunen følger skoleruta til fylkeskommunen. Skolen kan ha andre planleggingsdager, så sjekk skolens egen rute.' : undefined), years: [{start, end, off}]};
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const {out, open} = parse(fs.readFileSync(path.join(DIR, '2026-27.txt'), 'utf8'));
  const res = {}, bad = [];
  for (const m of out) try { const k = keyOf(m.name); if (res[k]) throw Error(m.name + ': finnes to ganger'); res[k] = build(m); } catch (e) { bad.push(e.message); }
  if (bad.length) { console.error(bad.join('\n')); process.exitCode = 1; }
  console.log(Object.keys(res).length + ' ruter. Mangler: ' + open.join(', '));
  if (!bad.length && !process.argv.includes('--sjekk')) fs.writeFileSync(path.join(DIR, '../../public/skolerute.js'),
`// Skoleruta (ferie og fridager for elevene i grunnskolen) per kommune. LAGES AUTOMATISK av scripts/skoleruter/bygg.mjs – endre i tekstfila der.
// Kilder: kommunenes forskrifter i Norsk Lovtidend (Lovdata, NLOD 2.0) og kommunenes egne sider.
// off: [fra, til, navn] – begge datoer er med. Skolene kan ha egne planleggingsdager i tillegg.
window.SOGNI_SKOLERUTE = {
${Object.entries(res).sort((a, b) => a[0] < b[0] ? -1 : 1).map(([k, v]) => k + ':' + JSON.stringify(v)).join(',\n')}
};
`);
}
