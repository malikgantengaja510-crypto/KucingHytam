const test = require('node:test'), assert = require('node:assert');
const { call, reset, V } = require('./helpers');
const up = require('../api/upload');
const progress = require('../api/_progress');
const get = (code) => call(up, { method: 'GET', query: { a: 'progress', code } });
const post = (b, headers) => call(up, { query: { a: 'progress' }, body: b, headers });

test('progres: waiting saat kode dibuat, processing saat bot mengambil', async () => {
  reset(); progress.reset();
  const n = await call(up, { query: { stc: 'new' }, body: { visual: { url: V, kind: 'video', start: 0, dur: 5 }, params: {} } });
  assert.equal(n.body.ok, true);
  assert.equal((await get(n.body.code)).body.s, 'waiting');
  await call(up, { method: 'GET', query: { stc: 'get', code: n.body.code } });
  assert.equal((await get(n.body.code)).body.s, 'processing');
});

test('progres: sty sama, bot melapor antre, tahap, selesai; status akhir tidak ditimpa', async () => {
  reset(); progress.reset();
  const n = await call(up, { query: { sty: 'new' }, body: { url: V, kind: 'video' } });
  const code = n.body.code;
  assert.equal((await get(code)).body.s, 'waiting');
  assert.equal((await post({ code, s: 'queued', pos: 3 })).status, 200);
  const q = (await get(code)).body;
  assert.equal(q.s, 'queued'); assert.equal(q.pos, 3);
  await call(up, { method: 'GET', query: { sty: 'get', code } });
  await post({ code, s: 'queued', pos: 1 }); // laporan telat tidak menurunkan status
  assert.equal((await get(code)).body.s, 'processing');
  await post({ code, s: 'processing', stage: 'encode' });
  assert.equal((await get(code)).body.stage, 'encode');
  await post({ code, s: 'done' });
  await post({ code, s: 'processing' });
  assert.equal((await get(code)).body.s, 'done');
});

test('progres: kode tak dikenal expired, format salah 400, laporan bot divalidasi', async () => {
  reset(); progress.reset();
  assert.equal((await get('STY-AAAAAA')).body.s, 'expired');
  assert.equal((await get('ngawur')).status, 400);
  assert.equal((await post({ code: 'STY-23456A', s: 'hack' })).status, 400);
  assert.equal((await post({ code: 'xx', s: 'done' })).status, 400);
});

test('progres: kunci bot wajib bila STC_BOT_KEY diisi', async () => {
  reset(); progress.reset();
  process.env.STC_BOT_KEY = 'rahasia';
  try {
    assert.equal((await post({ code: 'STY-23456A', s: 'done' })).status, 401);
    assert.equal((await post({ code: 'STY-23456A', s: 'done' }, { 'x-bot-key': 'rahasia' })).status, 200);
    assert.equal((await get('STY-23456A')).body.s, 'done');
  } finally { delete process.env.STC_BOT_KEY; }
});
