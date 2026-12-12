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

// ===== Perkembangan: pas layar 9:16, perpanjangan saat antre (claim), ETA, batas laju =====
const proc = require('../api/_progress');

test('sty clean: fit diterima (none/blur/crop), nilai aneh jadi none', () => {
  assert.equal(clean({ url: V, fit: 'blur' }).data.fit, 'blur');
  assert.equal(clean({ url: V, fit: 'crop' }).data.fit, 'crop');
  assert.equal(clean({ url: V, fit: 'aneh' }).data.fit, 'none');
  assert.equal(clean({ url: V }).data.fit, 'none');
});

test('sty claim: bot ditolak tanpa kunci, kode salah ditolak, meta dikembalikan tanpa alamat file', async () => {
  reset();
  process.env.STC_BOT_KEY = 'rahasia';
  try {
    const n = await call(up, { query: { sty: 'new' }, body: { url: V, kind: 'video', format: 'hd', fit: 'blur', dur: 40 } });
    assert.equal((await call(up, { method: 'GET', query: { sty: 'claim', code: n.body.code } })).status, 401);
    const h = { 'x-bot-key': 'rahasia' };
    assert.equal((await call(up, { method: 'GET', query: { sty: 'claim', code: 'STY-BAD' }, headers: h })).status, 400);
    assert.equal((await call(up, { method: 'GET', query: { sty: 'claim', code: 'STY-AAAAAA' }, headers: h })).status, 404);
    const c = await call(up, { method: 'GET', query: { sty: 'claim', code: n.body.code }, headers: h });
    assert.equal(c.body.ok, true, JSON.stringify(c.body));
    assert.deepEqual(c.body.meta, { kind: 'video', format: 'hd', fit: 'blur', dur: 40, parts: 1 });
    assert.ok(!JSON.stringify(c.body).includes(V)); // alamat file tidak bocor lewat claim
    // claim tidak memakai kode: get tetap berhasil, lalu sekali pakai
    const g = await call(up, { method: 'GET', query: { sty: 'get', code: n.body.code }, headers: h });
    assert.equal(g.body.ok, true);
    assert.equal(g.body.fit, 'blur');
    assert.equal((await call(up, { method: 'GET', query: { sty: 'get', code: n.body.code }, headers: h })).status, 404);
  } finally { delete process.env.STC_BOT_KEY; }
});

test('sty claim: kode yang sudah 12 menit tetap hidup bila di-claim, dan tidak pernah lewat batas maksimal', async () => {
  reset();
  process.env.STC_BOT_KEY = 'rahasia';
  const realNow = Date.now;
  try {
    const h = { 'x-bot-key': 'rahasia' };
    const t0 = realNow.call(Date);
    const n = await call(up, { query: { sty: 'new' }, body: { url: V, kind: 'video', format: 'asli' } });
    Date.now = () => t0 + 9 * 60 * 1000; // menit ke-9: claim memperpanjang
    assert.equal((await call(up, { method: 'GET', query: { sty: 'claim', code: n.body.code }, headers: h })).body.ok, true);
    Date.now = () => t0 + 12 * 60 * 1000; // lewat 10 menit bawaan, tapi sudah di-claim
    assert.equal((await call(up, { method: 'GET', query: { sty: 'peek', code: n.body.code }, headers: h })).body.ok, true);
    // file ikut ditahan: sweep pada menit ke-12 tidak menghapusnya
    await call(up, { method: 'GET', query: { sty: 'sweep' } });
    assert.ok(!store.dels.includes(V));
    // lewat batas maksimal (30 menit sejak dibuat): kode dan file sudah tidak ditahan lagi
    Date.now = () => t0 + 31 * 60 * 1000;
    assert.equal((await call(up, { method: 'GET', query: { sty: 'peek', code: n.body.code }, headers: h })).status, 404);
    await call(up, { method: 'GET', query: { sty: 'sweep' } });
    assert.ok(store.dels.includes(V));
  } finally { Date.now = realNow; delete process.env.STC_BOT_KEY; }
});

test('sty claim: tanpa claim, kode tetap kedaluwarsa tepat 10 menit seperti semula', async () => {
  reset();
  process.env.STC_BOT_KEY = 'rahasia';
  const realNow = Date.now;
  try {
    const t0 = realNow.call(Date);
    const n = await call(up, { query: { sty: 'new' }, body: { url: V, kind: 'video' } });
    Date.now = () => t0 + 11 * 60 * 1000;
    assert.equal((await call(up, { method: 'GET', query: { sty: 'peek', code: n.body.code }, headers: { 'x-bot-key': 'rahasia' } })).status, 404);
  } finally { Date.now = realNow; delete process.env.STC_BOT_KEY; }
});

test('sty get: setelah bot mengambil kode, file dijadwalkan hapus paling lama 10 menit lagi', async () => {
  reset();
  process.env.STC_BOT_KEY = 'rahasia';
  const realNow = Date.now;
  try {
    const h = { 'x-bot-key': 'rahasia' };
    const t0 = realNow.call(Date);
    const n = await call(up, { query: { sty: 'new' }, body: { url: V, kind: 'video' } });
    Date.now = () => t0 + 5 * 60 * 1000;
    await call(up, { method: 'GET', query: { sty: 'claim', code: n.body.code }, headers: h }); // jadwal hapus jadi menit ke-30
    await call(up, { method: 'GET', query: { sty: 'get', code: n.body.code }, headers: h });  // diambil di menit ke-5: hapus paling lambat menit ke-15
    Date.now = () => t0 + 16 * 60 * 1000;
    await call(up, { method: 'GET', query: { sty: 'sweep' } });
    assert.ok(store.dels.includes(V));
  } finally { Date.now = realNow; delete process.env.STC_BOT_KEY; }
});

test('progres: eta dari bot tampil di web hanya untuk status antre dan dibatasi wajar', async () => {
  proc.reset();
  const code = 'STY-ABCDEF';
  await proc.init(code, 600);
  await proc.update(code, 'queued', { pos: 3, eta: 125.4 });
  assert.deepEqual(await proc.view(code), { s: 'queued', pos: 3, eta: 125, stage: null });
  await proc.update(code, 'queued', { pos: 2, eta: -5 });   // tidak valid: eta dibuang
  assert.equal((await proc.view(code)).eta, null);
  await proc.update(code, 'queued', { pos: 2, eta: 999999 }); // tidak masuk akal: dibuang
  assert.equal((await proc.view(code)).eta, null);
  await proc.update(code, 'processing', { stage: 'encode', eta: 30 });
  assert.equal((await proc.view(code)).eta, null); // sedang diproses: tidak ada eta
});

test('batas laju: RATE_STY_NEW dan RATE_PART bisa diatur lewat env', async () => {
  reset();
  process.env.RATE_STY_NEW = '2';
  try {
    for (let i = 0; i < 2; i++) assert.equal((await call(up, { query: { sty: 'new' }, body: { url: V } })).status, 200);
    assert.equal((await call(up, { query: { sty: 'new' }, body: { url: V } })).status, 429);
  } finally { delete process.env.RATE_STY_NEW; reset(); }
  // bawaan longgar: 20 kode berturut-turut dari satu IP (mis. banyak HP seluler berbagi satu IP) masih lolos
  for (let i = 0; i < 20; i++) assert.equal((await call(up, { query: { sty: 'new' }, body: { url: V } })).status, 200, 'kode ke-' + (i + 1));
});
