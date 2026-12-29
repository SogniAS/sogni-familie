// Tester utsendingen av varsler uten nett: node scripts/test-varsler.mjs
import assert from 'node:assert/strict';
import varsler, { osloClock, digestNow } from '../server/varsler.mjs';
import notify from '../server/notify.mjs';
const K = 'a'.repeat(64), env = { SUPABASE_URL: 'https://x.test', SUPABASE_SERVICE_ROLE_KEY: 'k', VAPID_PRIVATE_KEY: 'p' };
const sub = (family_id, id, owner_user, mid, o = {}) => ({ family_id, id, owner_user, private: true, type: 'note', data: { type: 'note', kind: 'push', mid, sub: { endpoint: id }, remind: true, morning: true, ...o } });
function db(items) {
  const log = new Map(), d = { log, items, sent: [], status: 201, members: [{ family_id: 'F', id: 'm1', name: 'Kari' }] };
  d.rest = async (m, p, body, prefer = '') => {
    const q = decodeURIComponent(p);
    if (p.startsWith('cron_key')) return [{ key: K }];
    if (p.startsWith('members')) return d.members;
    if (p.startsWith('push_log')) {
      if (m === 'DELETE') { log.delete(q.split('key=eq.')[1]); return null; }
      if (m === 'POST') { const ny = body.filter(b => prefer.includes('merge') || !log.has(b.key)); ny.forEach(b => log.set(b.key, b.at || 1)); return ny; }
      const pre = q.match(/key=like\.([^*]*)\*/)[1]; return [...log.keys()].filter(k => k.startsWith(pre)).map(key => ({ key }));
    }
    if (m === 'DELETE') { const id = q.split('&id=eq.')[1]; d.items = d.items.filter(x => x.id !== id); return null; }
    if (q.includes('kind=eq.push')) return d.items.filter(x => x.data.kind === 'push');
    if (q.includes('type=eq.event')) return d.items.filter(x => x.type === 'event' && x.data.remind);
    return d.items;
  };
  d.send = async (s, msg) => { if (d.status < 300) d.sent.push([s.endpoint, msg.title, msg.body]); return d.status; };
  d.run = async (iso, h = K) => { d.sent = []; const r = await varsler(new Request('https://a.test', { method: 'POST', headers: { 'x-sogni-cron': h } }), env, { rest: d.rest, send: d.send, now: Date.parse(iso) }); return r.status === 200 ? r.json() : r.status; };
  return d;
}
const ev = (id, o, x = {}) => ({ family_id: 'F', id, type: 'event', private: false, owner_user: 'u1', data: { type: 'event', text: id, date: '2027-01-12', time: '17:30', who: 'alle', remind: 30, ...o }, ...x });

// Klokka: vintertid, sommertid og søndag
assert.deepEqual(osloClock(Date.parse('2027-01-12T06:00Z')), { day: '2027-01-12', hour: 7, sunday: false });
assert.equal(digestNow(osloClock(Date.parse('2027-07-04T05:00Z'))), 'morning');
assert.equal(digestNow(osloClock(Date.parse('2027-07-04T16:00Z'))), 'sunday');
assert.equal(digestNow(osloClock(Date.parse('2027-07-05T16:00Z'))), null);

// Påminnelse: kommer til riktig tid, på begge telefonene, og bare én gang
let d = db([sub('F', 'push-a', 'u1', 'm1'), sub('F', 'push-b', 'u1', 'm1'), sub('F', 'push-av', 'u2', 'm2', { remind: false }), ev('Fotball'), ev('Hemmelig', {}, { private: true, owner_user: 'u9' })]);
assert.equal(await d.run('2027-01-12T15:50Z', 'b'.repeat(64)), 401); assert.equal(await d.run('2027-01-12T15:50Z', ''), 401);
assert.equal((await d.run('2027-01-12T15:50Z')).remind, 0);
assert.equal((await d.run('2027-01-12T16:00Z')).remind, 2); assert.deepEqual(d.sent.map(s => s[0]), ['push-a', 'push-b']); assert.equal(d.sent[0][2], 'Om 30 min');
assert.equal((await d.run('2027-01-12T16:05Z')).remind, 0);
// Flyttes avtalen, kommer det en ny
d.items.find(x => x.id === 'Fotball').data.time = '18:30'; assert.equal((await d.run('2027-01-12T17:00Z')).remind, 2);

// Midlertidig feil prøves igjen. Er telefonen borte, slettes den.
d = db([sub('F', 'push-a', 'u1', 'm1'), ev('Fotball')]); d.status = 500; assert.equal((await d.run('2027-01-12T16:00Z')).remind, 0);
d.status = 201; assert.equal((await d.run('2027-01-12T16:05Z')).remind, 1);
d = db([sub('F', 'push-a', 'u1', 'm1'), ev('Fotball')]); d.status = 410; await d.run('2027-01-12T16:00Z'); assert.equal(d.items.length, 1);

// God morgen: én gang, 8 telefoner per runde, resten i neste runde
d = db([...Array(11)].map((_, i) => sub('F', 'push-' + i, 'u1', 'm1')).concat(ev('Fotball'), { family_id: 'F', id: 'din', type: 'dinner', data: { type: 'dinner', date: '2027-01-12', recipe: 0 } }));
assert.equal((await d.run('2027-01-12T05:55Z')).digest, 0);
assert.equal((await d.run('2027-01-12T06:00Z')).digest, 8); assert.match(d.sent[0][2], /17:30 Fotball\n🍽️ Middag: Lapskaus/);
assert.equal((await d.run('2027-01-12T06:05Z')).digest, 3); assert.equal((await d.run('2027-01-12T06:10Z')).digest, 0);
// Rare data stopper ikke de andre
d = db([sub('F', 'push-a', 'u1', 'm1'), sub('G', 'push-g', 'u2', 'm2'), ev('Fotball'), { ...ev('Rar', { date: 5, repeat: 'weekly' }), family_id: 'G' }]);
assert.equal((await d.run('2027-01-12T06:00Z')).digest, 1); assert.ok(d.log.has('tick'));

// Prøvevarsel: bare til seg selv, og ikke for ofte
const test = (tok, rows) => notify(new Request('https://a.test', { method: 'POST', headers: tok ? { authorization: 'Bearer ' + tok } : {}, body: JSON.stringify({ kind: 'test', id: 'push-a' }) }), env,
  { fetch: async () => tok === 'ok' ? Response.json({ id: 'u1' }) : new Response('', { status: 401 }), rest: async (m, p) => { assert.match(p, /owner_user=eq\.u1/); return rows; }, send: async () => 201 });
assert.equal((await test('', [])).status, 401); assert.equal((await test('nei', [])).status, 401);
assert.equal((await (await test('ok', [sub('F', 'push-a', 'u1', 'm1')])).json()).sent, 1); assert.equal((await test('ok', [])).status, 429);
console.log('OK: alle varseltestene gikk bra');
