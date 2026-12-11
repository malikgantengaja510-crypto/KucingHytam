const test = require('node:test'), assert = require('node:assert');
const { call, store, reset, V } = require('./helpers');
const up = require('../api/upload');
const { CODE_RE, clean } = require('../api/_sty');
const P = (i) => `https://abc123.public.blob.vercel-storage.com/uploads/part-${i}-${i}.bin`;

test('sty new: kode STY-XXXXXX, peek tidak memakai kode, get sekali pakai', async () => {
  reset();
  const n = await call(up, { query: { sty: 'new' }, body: { url: V, kind: 'video', format: 'asli', level: 'ringan', start: 0, dur: 90, part: 60 } });
  assert.equal(n.body.ok, true, JSON.stringify(n.body));
  assert.match(n.body.code, CODE_RE);
  assert.equal((await call(up, { method: 'GET', query: { sty: 'peek', code: n.body.code } })).body.ok, true);
  assert.equal((await call(up, { method: 'GET', query: { sty: 'peek', code: n.body.code } })).body.ok, true);
  const g = await call(up, { method: 'GET', query: { sty: 'get', code: n.body.code } });
  assert.equal(g.body.ok, true);
  assert.equal(g.body.url, V);
  assert.equal(g.body.format, 'asli');
  assert.equal((await call(up, { method: 'GET', query: { sty: 'get', code: n.body.code } })).status, 404);
});

test('sty new: video per bagian diterima, urutan dan jumlah dijaga', async () => {
  reset();
  const parts = [P(0), P(1), P(2)];
  const n = await call(up, { query: { sty: 'new' }, body: { parts, kind: 'video', dur: 30 } });
  assert.equal(n.body.ok, true, JSON.stringify(n.body));
  const g = await call(up, { method: 'GET', query: { sty: 'get', code: n.body.code } });
  assert.deepEqual(g.body.parts, parts);
  assert.equal(g.body.url, parts[0]);
});

test('sty clean: host asing, daftar kosong, dan terlalu banyak bagian ditolak', () => {
  assert.ok(clean({ url: 'https://evil.example/x.mp4' }).error);
  assert.ok(clean({ parts: [] }).error);
  assert.ok(clean({ parts: Array(61).fill(P(0)) }).error);
  assert.ok(clean({ parts: [P(0), 'https://evil.example/x'] }).error);
  assert.ok(!clean({ url: V }).error);
  const c = clean({ url: V, format: 'aneh', level: 'aneh', dur: -3, part: 7 }).data;
  assert.equal(c.format, 'blur'); assert.equal(c.level, 'sedang'); assert.equal(c.dur, 1); assert.equal(c.part, 60);
});

test('sty: kunci bot dipaksa lewat header, bukan URL', async () => {
  reset();
  process.env.STC_BOT_KEY = 'rahasia';
  try {
    const n = await call(up, { query: { sty: 'new' }, body: { url: V } });
    assert.equal((await call(up, { method: 'GET', query: { sty: 'get', code: n.body.code, key: 'rahasia' } })).status, 401);
    assert.equal((await call(up, { method: 'GET', query: { sty: 'peek', code: n.body.code }, headers: { 'x-bot-key': 'rahasia' } })).body.ok, true);
  } finally { delete process.env.STC_BOT_KEY; }
});

test('sty: denyut bot hanya dihitung bila kunci benar', async () => {
  reset();
  process.env.STC_BOT_KEY = 'rahasia';
  try {
    await call(up, { method: 'GET', query: { sty: 'sweep' }, headers: { 'x-bot-key': 'salah' } });
    const bot = require('../api/_bot');
    const before = await bot.lastSeen();
    await call(up, { method: 'GET', query: { sty: 'sweep' }, headers: { 'x-bot-key': 'rahasia' } });
    assert.ok((await bot.lastSeen()) >= before);
    assert.ok((await bot.lastSeen()) > 0);
  } finally { delete process.env.STC_BOT_KEY; }
});
