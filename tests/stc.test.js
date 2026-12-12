const test = require('node:test'), assert = require('node:assert');
const { call, store, reset, V, A } = require('./helpers');
const up = require('../api/upload');
const { CODE_RE, clean } = require('../api/_stc');
const body = (o = {}) => ({ visual: { url: V, kind: 'video', start: 2, dur: 8 }, audio: null, params: { shape: 'bulat', zoom: 1.5, px: 0.4, py: 0.5, volume: 1 }, ...o });

test('stc new: kode STC-XXXXXX, bisa diambil bot sekali saja', async () => {
  reset();
  const n = await call(up, { query: { stc: 'new' }, body: body() });
  assert.equal(n.body.ok, true, JSON.stringify(n.body));
  assert.match(n.body.code, CODE_RE);
  assert.equal(n.body.ttl, 600);
  const g = await call(up, { method: 'GET', query: { stc: 'get', code: n.body.code.toLowerCase() } });
  assert.equal(g.body.ok, true, JSON.stringify(g.body));
  assert.equal(g.body.visual.url, V);
  assert.equal(g.body.params.shape, 'bulat');
  assert.equal(g.body.visual.dur, 8);
  assert.equal(g.body.pack, 'KucingHytam');
  const again = await call(up, { method: 'GET', query: { stc: 'get', code: n.body.code } });
  assert.equal(again.status, 404);
});

test('stc new: foto wajib punya audio, host asing ditolak', async () => {
  reset();
  assert.equal((await call(up, { query: { stc: 'new' }, body: body({ visual: { url: V, kind: 'image' } }) })).status, 400);
  assert.equal((await call(up, { query: { stc: 'new' }, body: body({ audio: { url: 'https://evil.example/a.mp3', start: 0, dur: 5 } }) })).status, 400);
  assert.equal((await call(up, { query: { stc: 'new' }, body: body({ visual: { url: 'http://evil.example/v.mp4', kind: 'video' } }) })).status, 400);
  assert.equal((await call(up, { query: { stc: 'new' }, body: body({ visual: { url: 'https://x.public.blob.vercel-storage.com/lain/v.mp4', kind: 'video' } }) })).status, 400);
});

test('stc clean: angka dibatasi', () => {
  const r = clean({ visual: { url: V, kind: 'video', start: -5, dur: 999 }, audio: { url: A, start: 0, dur: 999 }, params: { shape: 'aneh', zoom: 99, px: 5, py: -1, volume: 99 }, pack: '<b>Uji</b>' });
  assert.equal(r.data.visual.dur, 25);
  assert.equal(r.data.visual.start, 0);
  assert.equal(r.data.audio.dur, 60);
  assert.equal(r.data.params.shape, 'persegi');
  assert.equal(r.data.params.zoom, 4);
  assert.equal(r.data.params.px, 1);
  assert.equal(r.data.params.py, 0);
  assert.equal(r.data.params.volume, 5);
  assert.ok(!/[<>\/]/.test(r.data.pack));
});

test('stc get: format salah 400, tak ada 404, kunci bot dipaksa bila STC_BOT_KEY diisi', async () => {
  reset();
  assert.equal((await call(up, { method: 'GET', query: { stc: 'get', code: 'abc' } })).status, 400);
  assert.equal((await call(up, { method: 'GET', query: { stc: 'get', code: 'STC-AAAAAA' } })).status, 404);
  process.env.STC_BOT_KEY = 'rahasia';
  try {
    const n = await call(up, { query: { stc: 'new' }, body: body() });
    assert.equal((await call(up, { method: 'GET', query: { stc: 'get', code: n.body.code } })).status, 401);
    assert.equal((await call(up, { method: 'GET', query: { stc: 'get', code: n.body.code }, headers: { 'x-bot-key': 'rahasia' } })).body.ok, true);
  } finally { delete process.env.STC_BOT_KEY; }
});

test('stc new: file dijadwalkan dihapus 10 menit setelah kode dibuat', async () => {
  reset();
  await call(up, { query: { stc: 'new' }, body: body({ audio: { url: A, start: 0, dur: 5 } }) });
  const sty = require('../api/_sty');
  assert.equal(await sty.sweep(), 0, 'belum waktunya');
  const real = Date.now; Date.now = () => real() + 11 * 60 * 1000;
  try { assert.equal(await sty.sweep(), 2); } finally { Date.now = real; }
  assert.deepEqual(store.dels.sort(), [A, V].sort());
});
