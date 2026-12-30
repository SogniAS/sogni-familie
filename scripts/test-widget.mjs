// Tester dataene til kalenderen på hjemskjermen: node scripts/test-widget.mjs   (--navn lager server/oppskriftsnavn.mjs på nytt)
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
globalThis.window = {}; new Function('window', readFileSync(new URL('../public/recipes.js', import.meta.url), 'utf8'))(window);
const navn = window.SOGNI_RECIPES.map(r => r.n), fil = new URL('../server/oppskriftsnavn.mjs', import.meta.url);
if (process.argv.includes('--navn')) writeFileSync(fil, '// Navnene på SOGNI-oppskriftene, i samme rekkefølge som public/recipes.js. Lages på nytt med: node scripts/test-widget.mjs --navn\nexport default ' + JSON.stringify(navn, null, 1) + ';\n');
const { default: widget, buildWidget, holidays } = await import('../server/widget.mjs');
assert.deepEqual((await import('../server/oppskriftsnavn.mjs')).default, navn, 'oppskriftsnavn.mjs er ikke lik recipes.js');
assert.equal(holidays(2027)['2027-03-28'], 'Første påskedag');
const mem = [{ id: 'm1', name: 'Kari', color: '#c4857d', user_id: 'u1' }, { id: 'm2', name: 'Jonas', color: '#8c9a7b', user_id: null }];
const E = (id, d, p) => ({ id, private: !!p, owner_user: p ? 'u1' : null, data: { type: 'event', ...d } });
const rows = [E('a', { text: 'Tannlege', date: '2027-01-12', time: '09:15', who: 'm2' }), E('b', { text: 'Turn', date: '2027-01-07', repeat: 'weekly', who: 'alle', skip: ['2027-01-14'], cx: ['2027-01-21'] }),
  E('c', { text: 'Hemmelig', date: '2027-01-12', owner: 'm1', who: 'm1' }, 1), E('opt-c', { text: 'Opptatt', busy: true, date: '2027-01-12', owner: 'm1', who: 'm1' }),
  { ...E('d', { text: 'Annens', date: '2027-01-12' }, 1), owner_user: 'u2' }, E('x', { text: 'Avlyst', date: '2027-01-12', cancelled: true }),
  { id: 'din', private: false, data: { type: 'dinner', date: '2027-01-12', recipe: 0 } }, { id: 'd2', private: false, data: { type: 'dinner', date: '2027-01-13', fr: 'r1' } },
  { id: 'n', private: false, data: { type: 'note', kind: 'bday', text: 'Ida', md: '01-16' } }];
const link = priv => ({ family_id: 'f', owner_user: 'u1', data: { mid: 'm1', priv } });
const b = p => buildWidget(rows, mem, [{ id: 'r1', data: { n: 'Mors suppe' } }], 'Berg', link(p), '2027-01-12').days;
let d = b(false);
assert.deepEqual(d['2027-01-12'].e.map(x => x.n), ['Tannlege', 'Opptatt']); assert.deepEqual(d['2027-01-12'].e[0], { n: 'Tannlege', t: '09:15', w: 'Jonas', c: '#8c9a7b' });
assert.equal(d['2027-01-12'].d, 'Lapskaus'); assert.equal(d['2027-01-13'].d, 'Mors suppe'); assert.equal(d['2027-01-16'].e[0].n, '🎂 Ida');
assert.ok(d['2027-01-07'].e && !d['2027-01-14'] && !d['2027-01-21'] && d['2027-01-28'].e); assert.equal(d['2027-01-01'].h, 'Første nyttårsdag');
assert.deepEqual(b(true)['2027-01-12'].e.map(x => x.n), ['Tannlege', 'Hemmelig']);
// Selve endepunktet
const T = 'a'.repeat(32), env = { SUPABASE_URL: 'https://x', SUPABASE_SERVICE_ROLE_KEY: 'k' }, req = t => new Request('https://x/api/widget', { headers: t ? { authorization: 'Bearer ' + t } : {} });
const rest = m => async p => p.startsWith('families') ? [{ name: 'Berg' }] : p.startsWith('members') ? m : p.startsWith('recipes') ? [] : p.includes('widget') ? (p.endsWith(T) ? [link(false)] : []) : p.includes('bday') ? [] : rows;
const kall = async (t, m = mem) => widget(req(t), env, { rest: rest(m), today: '2027-01-12' });
assert.equal((await kall()).status, 401); assert.equal((await kall("x'or 1=1")).status, 401); assert.equal((await kall('b'.repeat(32))).status, 404);
assert.equal((await kall(T, [mem[1]])).status, 404, 'fjernet medlem skal ikke se noe'); assert.equal((await kall(T)).status, 200);
console.log('OK: widget-data');
