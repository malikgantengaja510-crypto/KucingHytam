const test = require('node:test'), assert = require('node:assert');
const { call, reset } = require('./helpers');
const up = require('../api/upload');
const visits = require('../api/_visits');
const UA = { 'user-agent': 'Mozilla/5.0 (Linux; Android 14) Chrome/120', 'x-forwarded-for': '1.1.1.1' };

test('pengunjung: kunjungan dihitung, unik tidak ganda untuk orang yang sama', async () => {
  reset(); visits.reset();
  const a = await call(up, { query: { a: 'visit' }, headers: UA });
  assert.equal(a.body.ok, true); assert.equal(a.body.total, 1); assert.equal(a.body.unique, 1); assert.equal(a.body.today, 1);
  const b = await call(up, { query: { a: 'visit' }, headers: UA });
  assert.equal(b.body.total, 2); assert.equal(b.body.unique, 1);
  const c = await call(up, { query: { a: 'visit' }, headers: { ...UA, 'x-forwarded-for': '2.2.2.2' } });
  assert.equal(c.body.total, 3); assert.equal(c.body.unique, 2);
});

test('pengunjung: GET hanya membaca, bot tidak dihitung', async () => {
  reset(); visits.reset();
  await call(up, { query: { a: 'visit' }, headers: UA });
  const r = await call(up, { method: 'GET', query: { a: 'visits' } });
  assert.equal(r.body.total, 1);
  await call(up, { query: { a: 'visit' }, headers: { 'user-agent': 'Googlebot/2.1', 'x-forwarded-for': '3.3.3.3' } });
  assert.equal((await call(up, { method: 'GET', query: { a: 'visits' } })).body.total, 1);
});

test('pengunjung: metode salah ditolak, asal lain ditolak', async () => {
  reset(); visits.reset();
  assert.equal((await call(up, { method: 'GET', query: { a: 'visit' } })).status, 405);
  assert.equal((await call(up, { query: { a: 'visit' }, headers: { ...UA, origin: 'https://evil.test' } })).status, 403);
});
