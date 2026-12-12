// Stiker Suara: web menyimpan bahan stiker (video/foto + audio + pengaturan potong) dan membuat KODE (STC-XXXXXX).
// Kode dikirim ke bot WhatsApp; bot membaca kode lewat GET ?stc=get, mengolah dengan ffmpeg, lalu mengirim stiker bersuara.
// Lewat router /api/upload (?stc=new | ?stc=get) supaya hanya ada satu fungsi serverless.
const crypto = require('crypto');
const R = require('./_redis');
const rate = require('./_rate');
const bot = require('./_bot');
const progress = require('./_progress');
const { guard, clientIp, accessOk } = require('./_http');

const ALPHA = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'; // tanpa 0 O 1 I L supaya mudah dibaca
const TTL = 10 * 60; // kode berlaku 10 menit dan SEKALI PAKAI; file ikut dihapus 10 menit setelah kode dibuat
const CODE_RE = /^STC-[2-9A-HJKMNP-Z]{6}$/;
const MAX_VISUAL_SEC = 25, MAX_AUDIO_SEC = 60;
const SHAPES = ['persegi', 'ubah', 'rounded', 'bulat'];
const mem = new Map(); // cadangan bila Redis belum diatur (uji lokal)

const num = (v, lo, hi, d) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
const newCode = () => 'STC-' + Array.from(crypto.randomBytes(6), (b) => ALPHA[b % ALPHA.length]).join('');

// Hanya alamat file hasil unggahan ke Vercel Blob milik kita sendiri yang diterima.
function okUrl(u) {
  try {
    const x = new URL(String(u));
    return x.protocol === 'https:' && /\.public\.blob\.vercel-storage\.com$/i.test(x.hostname) && x.pathname.startsWith('/uploads/');
  } catch (e) { return false; }
}
function clean(b) {
  const v = b && b.visual, a = b && b.audio, p = (b && b.params) || {};
  if (!v || !okUrl(v.url)) return { error: 'Berkas video/foto tidak valid. Unggah ulang.' };
  const kind = v.kind === 'image' ? 'image' : 'video';
  if (a && !okUrl(a.url)) return { error: 'Berkas audio tidak valid. Unggah ulang.' };
  const out = {
    visual: { url: String(v.url), kind, start: num(v.start, 0, 3600, 0), dur: num(v.dur, 0.5, MAX_VISUAL_SEC, MAX_VISUAL_SEC) },
    audio: a ? { url: String(a.url), start: num(a.start, 0, 3600 * 3, 0), dur: num(a.dur, 0.5, MAX_AUDIO_SEC, 5) } : null,
    params: {
      shape: SHAPES.includes(p.shape) ? p.shape : 'persegi',
      zoom: num(p.zoom, 1, 4, 1), px: num(p.px, 0, 1, 0.5), py: num(p.py, 0, 1, 0.5), // px/py = posisi tengah potongan (0 sampai 1)
      volume: num(p.volume, 0.1, 5, 1)
    },
    pack: String((b && b.pack) || '').replace(/[^\w .-]/g, '').slice(0, 30) || 'KucingHytam',
    author: String((b && b.author) || '').replace(/[^\w .-]/g, '').slice(0, 30) || 'KucingHytam Bot'
  };
  if (kind === 'image' && !out.audio) return { error: 'Foto butuh audio (MP3).' };
  return { data: out };
}
async function save(code, data) {
  const json = JSON.stringify(data);
  if (R.configured()) { await R.run([['SET', 'kh:stc:' + code, json, 'EX', TTL]]); return; }
  mem.set(code, { json, exp: Date.now() + TTL * 1000 });
}
// Ambil kode dan langsung hanguskan (sekali pakai): hanya satu pemanggil yang menang (DEL mengembalikan 1 untuk yang pertama saja).
async function take(code) {
  if (R.configured()) {
    const [v] = await R.run([['GET', 'kh:stc:' + code]]);
    if (!v) return { none: true };
    const [won] = await R.run([['DEL', 'kh:stc:' + code]]);
    return won ? { data: JSON.parse(v) } : { used: true };
  }
  const e = mem.get(code);
  if (!e || e.exp <= Date.now()) return { none: true };
  return mem.delete(code) ? { data: JSON.parse(e.json) } : { used: true };
}
// File video/foto dan audio dihapus saat kode kedaluwarsa (10 menit), memakai jadwal yang sama dengan Story Clean.
async function expire(d) {
  const sty = require('./_sty');
  await sty.schedule([d.visual.url, d.audio && d.audio.url], Date.now() + TTL * 1000).catch((e) => console.error('[stc] jadwal hapus', e && e.message));
  sty.sweep().catch(() => {});
}

module.exports = async (req, res) => {
  if (!guard(req, res)) return;
  res.setHeader('Cache-Control', 'no-store');
  const fail = (c, error) => res.status(c).json({ ok: false, error });
  const mode = String(req.query.stc || '');
  const ip = clientIp(req);

  if (mode === 'get') { // dipanggil bot WhatsApp (server ke server)
    if (req.method !== 'GET') return fail(405, 'Metode tidak diizinkan.');
    if (!bot.botKeyOk(req)) return fail(401, 'Kunci bot salah.');
    if (await rate.limited('stc-get', ip, 60, 60)) return fail(429, 'Terlalu banyak permintaan.');
    await bot.touch();
    const code = String(req.query.code || '').trim().toUpperCase();
    if (!CODE_RE.test(code)) return fail(400, 'Format kode salah. Contoh: STC-8K4M2P');
    require('./_sty').sweep().catch((e) => console.error('[stc] sweep', e && e.message));
    const got = await take(code);
    if (got.none) return fail(404, 'Kode tidak ditemukan atau sudah kedaluwarsa.');
    if (got.used) return fail(404, 'Kode sudah dipakai.');
    await progress.update(code, 'processing');
    return res.status(200).json({ ok: true, code, ...got.data });
  }

  if (mode === 'new') { // dari browser pengguna
    if (req.method !== 'POST') return fail(405, 'Metode tidak diizinkan.');
    if (!accessOk(req)) return fail(401, 'Kode akses salah atau belum diisi.');
    if (await rate.limited('stc-new', ip, 15, 3600)) return fail(429, 'Terlalu banyak stiker dibuat. Coba lagi nanti.');
    const c = clean(req.body && typeof req.body === 'object' ? req.body : {});
    if (c.error) return fail(400, c.error);
    for (let i = 0; i < 5; i++) {
      const code = newCode();
      if (R.configured()) {
        const [ok] = await R.run([['SET', 'kh:stc:' + code, JSON.stringify(c.data), 'EX', TTL, 'NX']]);
        if (ok === 'OK') { await expire(c.data); await progress.init(code, TTL); return res.status(200).json({ ok: true, code, ttl: TTL }); }
      } else if (!mem.has(code)) { await save(code, c.data); await expire(c.data); await progress.init(code, TTL); return res.status(200).json({ ok: true, code, ttl: TTL }); }
    }
    return fail(500, 'Gagal membuat kode. Coba lagi.');
  }
  return fail(400, 'Perintah tidak dikenal.');
};
module.exports.CODE_RE = CODE_RE;
module.exports.clean = clean;
module.exports.okUrl = okUrl;
