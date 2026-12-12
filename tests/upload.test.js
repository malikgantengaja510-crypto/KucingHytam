const test = require('node:test'), assert = require('node:assert');
const { call, store, reset } = require('./helpers');
const up = require('../api/upload');

const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64)]);
const mp4 = Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from('ftypisom'), Buffer.alloc(64)]);
const m4a = Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from('ftypM4A '), Buffer.alloc(64)]);

test('sniff: jenis dibaca dari isi berkas', () => {
  assert.equal(up.sniff(png), 'image/png');
  assert.equal(up.sniff(mp4), 'video/mp4');
  assert.equal(up.sniff(m4a), 'audio/mp4');
  assert.equal(up.sniff(Buffer.from('ID3' + 'x'.repeat(30))), 'audio/mpeg');
  assert.equal(up.sniff(Buffer.from('<?php echo 1; ?>' + ' '.repeat(30))), null);
});

test('unggah kecil: gambar diterima, skrip palsu ditolak 415', async () => {
  reset();
  const ok = await call(up, { buf: png });
  assert.equal(ok.status, 200, JSON.stringify(ok.body));
  assert.match(ok.body.url, /\.public\.blob\.vercel-storage\.com\/uploads\/image-[0-9a-f]+\.png$/);
  assert.equal(store.puts[0].contentType, 'image/png');
  const bad = await call(up, { buf: Buffer.from('<script>alert(1)</script>'.repeat(3)) });
  assert.equal(bad.status, 415);
});

test('unggah: GET ditolak, berkas kosong ditolak, terlalu besar 413', async () => {
  reset();
  assert.equal((await call(up, { method: 'GET' })).status, 405);
  assert.equal((await call(up, { buf: Buffer.alloc(0) })).status, 400);
  assert.equal((await call(up, { buf: Buffer.alloc(5 * 1024 * 1024, 1) })).status, 413);
});

test('bagian video: nomor tidak valid ditolak, bagian pertama harus video/gambar', async () => {
  reset();
  assert.equal((await call(up, { query: { part: '1', i: '5', n: '3' }, buf: mp4 })).status, 400);
  assert.equal((await call(up, { query: { part: '1', i: '0', n: '2' }, buf: Buffer.from('bukan media sama sekali, hanya teks') })).status, 415);
  const ok = await call(up, { query: { part: '1', i: '0', n: '2' }, buf: mp4 });
  assert.equal(ok.status, 200);
  assert.match(ok.body.url, /uploads\/part-[0-9a-f]+-0\.bin$/);
  const second = await call(up, { query: { part: '1', i: '1', n: '2' }, buf: Buffer.alloc(100, 7) });
  assert.equal(second.status, 200);
});

test('token: jenis dan ukuran dicek', async () => {
  reset();
  const ok = await call(up, { query: { a: 'token' }, body: { type: 'video/mp4', size: 50e6 } });
  assert.equal(ok.status, 200, JSON.stringify(ok.body));
  assert.equal(ok.body.provider, 'blob');
  assert.match(ok.body.pathname, /^uploads\/video-[0-9a-f]+\.mp4$/);
  assert.equal((await call(up, { query: { a: 'token' }, body: { type: 'application/x-msdownload', size: 10 } })).status, 415);
  assert.equal((await call(up, { query: { a: 'token' }, body: { type: 'video/mp4', size: 200e6 } })).status, 413);
});

test('kode akses: bila ACCESS_CODE diisi, unggahan tanpa kode ditolak', async () => {
  reset();
  process.env.ACCESS_CODE = 'meong';
  try {
    assert.equal((await call(up, { buf: png })).status, 401);
    assert.equal((await call(up, { buf: png, headers: { 'x-access-code': 'salah' } })).status, 401);
    assert.equal((await call(up, { buf: png, headers: { 'x-access-code': 'meong' } })).status, 200);
  } finally { delete process.env.ACCESS_CODE; }
});

test('satu asal: POST dari situs lain ditolak 403', async () => {
  reset();
  assert.equal((await call(up, { buf: png, headers: { origin: 'https://evil.example' } })).status, 403);
  assert.equal((await call(up, { buf: png, headers: { origin: 'https://site.test' } })).status, 200);
});

test('status: server online, bot belum terdeteksi sampai bot memanggil', async () => {
  reset();
  const s1 = await call(up, { method: 'GET', query: { a: 'status' } });
  assert.equal(s1.body.ok, true);
  assert.equal(s1.body.storage, true);
  assert.equal(s1.body.botOnline, false);
  await call(up, { method: 'GET', query: { sty: 'sweep' }, headers: { 'x-bot-key': '' } });
  const s2 = await call(up, { method: 'GET', query: { a: 'status' } });
  assert.equal(s2.body.botOnline, true);
});

test('rate limit: unggahan berlebih ditolak 429', async () => {
  reset();
  let last;
  for (let i = 0; i < 121; i++) last = await call(up, { buf: png });
  assert.equal(last.status, 429);
});

test('body aliran: dibaca utuh, JSON diurai, dan batas ukuran dijaga', async () => {
  reset();
  const ok = await call(up, { stream: [png.subarray(0, 30), png.subarray(30)] });
  assert.equal(ok.status, 200, JSON.stringify(ok.body));
  assert.equal(store.puts[0].size, png.length);
  const big = await call(up, { stream: [Buffer.alloc(3 * 1024 * 1024, 1), Buffer.alloc(3 * 1024 * 1024, 1)] });
  assert.equal(big.status, 413);
  const tok = await call(up, { query: { a: 'token' }, stream: [Buffer.from('{"type":"audio/mpeg",'), Buffer.from('"size":1000}')] });
  assert.equal(tok.status, 200, JSON.stringify(tok.body));
});
