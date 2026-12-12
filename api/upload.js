// Satu-satunya fungsi serverless. Router:
//   POST /api/upload                    -> unggah satu berkas kecil (<= 4,3 MB), jenis dicek dari isi berkas
//   POST /api/upload?part=1&i=0&n=5     -> unggah satu bagian 4 MB (video besar Story Clean, disambung bot)
//   POST /api/upload?a=token            -> token unggah langsung ke Vercel Blob (video/audio besar Stiker Suara)
//   GET  /api/upload?a=status           -> status server dan denyut bot (untuk lampu "online" di web)
//   GET  /api/upload?a=progress&code=.. -> status satu kode (web); POST ?a=progress -> bot melaporkan status
//   POST /api/upload?a=visit            -> catat satu kunjungan (sekali per sesi) dan kembalikan angkanya
//   GET  /api/upload?a=visits           -> baca jumlah pengunjung tanpa menambah
//   ?sty=new|get|peek|claim|sweep      -> Story Clean (lihat _sty.js)
//   ?stc=new|get                        -> Stiker Suara (lihat _stc.js)
const crypto = require('crypto');
const rate = require('./_rate');
const R = require('./_redis');
const bot = require('./_bot');
const progress = require('./_progress');
const visits = require('./_visits');
const { guard, clientIp, accessOk, readBody, readJson } = require('./_http');

const SMALL_MAX = Math.floor(4.3 * 1024 * 1024); // batas body fungsi Vercel ~4,5 MB
const BIG_MAX = 100 * 1024 * 1024;
const rid = () => crypto.randomBytes(9).toString('hex');

const EXT = {
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif',
  'video/mp4': 'mp4', 'video/quicktime': 'mov', 'video/webm': 'webm',
  'audio/mpeg': 'mp3', 'audio/mp4': 'm4a', 'audio/wav': 'wav', 'audio/ogg': 'ogg', 'audio/aac': 'aac'
};
// Jenis berkas dibaca dari isinya, bukan dari klaim pengunggah.
function sniff(b) {
  if (!Buffer.isBuffer(b) || b.length < 12) return null;
  const s = (a, z) => b.toString('latin1', a, z);
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b[0] === 0x89 && s(1, 4) === 'PNG') return 'image/png';
  if (s(0, 4) === 'GIF8') return 'image/gif';
  if (s(0, 4) === 'RIFF' && s(8, 12) === 'WEBP') return 'image/webp';
  if (s(0, 4) === 'RIFF' && s(8, 12) === 'WAVE') return 'audio/wav';
  if (s(0, 4) === 'OggS') return 'audio/ogg';
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return 'video/webm';
  if (s(4, 8) === 'ftyp') { const brand = s(8, 12); return brand === 'qt  ' ? 'video/quicktime' : /^M4[AB] $/.test(brand) ? 'audio/mp4' : 'video/mp4'; }
  if (s(0, 3) === 'ID3') return 'audio/mpeg';
  if (b[0] === 0xff && (b[1] & 0xe0) === 0xe0) return (b[1] & 0xf6) === 0xf0 ? 'audio/aac' : 'audio/mpeg';
  return null;
}

async function putBlob(pathname, body, contentType) {
  const { put } = require('@vercel/blob');
  return put(pathname, body, { access: 'public', addRandomSuffix: false, contentType, token: process.env.BLOB_READ_WRITE_TOKEN });
}

module.exports = async (req, res) => {
  const q = req.query || {};
  req.query = q;
  if (!guard(req, res)) return;
  res.setHeader('Cache-Control', 'no-store');
  const fail = (c, error) => res.status(c).json({ ok: false, error });
  const ip = clientIp(req);

  try {
    if (q.a === 'status') {
      if (req.method !== 'GET') return fail(405, 'Metode tidak diizinkan.');
      const seen = await bot.lastSeen();
      const ago = seen ? Math.round((Date.now() - seen) / 1000) : null;
      res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=5');
      return res.status(200).json({ ok: true, storage: !!process.env.BLOB_READ_WRITE_TOKEN, redis: R.configured(), accessCode: !!process.env.ACCESS_CODE, botAgo: ago, botOnline: ago !== null && ago < 150 });
    }

    if (q.a === 'visit' || q.a === 'visits') {
      const count = q.a === 'visit';
      if (req.method !== (count ? 'POST' : 'GET')) return fail(405, 'Metode tidak diizinkan.');
      if (await rate.limited('visit', ip, 60, 3600)) return fail(429, 'Terlalu sering.');
      return res.status(200).json({ ok: true, ...(count ? await visits.hit(req, ip) : await visits.read()) });
    }

    if (q.a === 'progress') {
      if (req.method === 'GET') { // web: kode dipakai sebagai kunci baca
        if (await rate.limited('progress', ip, 120, 60)) return fail(429, 'Terlalu sering memeriksa. Coba lagi sebentar.');
        const code = String(q.code || '').trim().toUpperCase();
        if (!progress.CODE_RE.test(code)) return fail(400, 'Format kode salah.');
        return res.status(200).json({ ok: true, ...(await progress.view(code)) });
      }
      if (req.method !== 'POST') return fail(405, 'Metode tidak diizinkan.');
      if (!bot.botKeyOk(req)) return fail(401, 'Kunci bot salah.'); // bot melaporkan status kode
      if (await rate.limited('progress-bot', ip, 600, 60)) return fail(429, 'Terlalu banyak permintaan.');
      const b = await readJson(req);
      const code = String((b && b.code) || '').trim().toUpperCase();
      if (!progress.CODE_RE.test(code) || !progress.STATES.includes(b.s)) return fail(400, 'Data progres tidak valid.');
      await bot.touch();
      await progress.update(code, b.s, b);
      return res.status(200).json({ ok: true });
    }

    if (q.sty !== undefined || q.stc !== undefined) {
      if (req.method === 'POST') req.body = await readJson(req);
      return q.sty !== undefined ? require('./_sty')(req, res) : require('./_stc')(req, res);
    }

    // ---- unggahan ----
    if (req.method !== 'POST') return fail(405, 'Metode tidak diizinkan.');
    if (!accessOk(req)) return fail(401, 'Kode akses salah atau belum diisi.');
    if (!process.env.BLOB_READ_WRITE_TOKEN) return fail(500, 'Penyimpanan belum diatur (BLOB_READ_WRITE_TOKEN kosong).');

    if (q.a === 'token') {
      if (await rate.limited('token', ip, 40, 3600)) return fail(429, 'Terlalu banyak unggahan. Coba lagi nanti.');
      const b = await readJson(req);
      const type = String(b.type || '').toLowerCase(), size = Number(b.size);
      if (!EXT[type]) return fail(415, 'Jenis berkas tidak didukung.');
      if (!Number.isFinite(size) || size <= 0 || size > BIG_MAX) return fail(413, 'Ukuran berkas maksimal 100 MB.');
      const { generateClientTokenFromReadWriteToken } = require('@vercel/blob/client');
      const pathname = `uploads/${type.split('/')[0]}-${rid()}.${EXT[type]}`;
      const clientToken = await generateClientTokenFromReadWriteToken({
        token: process.env.BLOB_READ_WRITE_TOKEN, pathname, allowedContentTypes: [type],
        maximumSizeInBytes: BIG_MAX, addRandomSuffix: false, validUntil: Date.now() + 60 * 60 * 1000
      });
      return res.status(200).json({ ok: true, provider: 'blob', pathname, clientToken });
    }

    if (q.part !== undefined) {
      const i = Number(q.i), n = Number(q.n);
      if (!Number.isInteger(i) || !Number.isInteger(n) || n < 1 || n > 60 || i < 0 || i >= n) return fail(400, 'Nomor bagian tidak valid.');
      // 1 video 100 MB = 25 bagian. Banyak HP seluler berbagi satu IP, jadi batas ini dibuat longgar dan bisa diatur (RATE_PART per jam per IP).
      if (await rate.limited('part', ip, Math.max(50, Number(process.env.RATE_PART) || 1500), 3600)) return fail(429, 'Terlalu banyak unggahan. Coba lagi nanti.');
      const buf = await readBody(req, SMALL_MAX);
      if (!Buffer.isBuffer(buf) || !buf.length) return fail(400, 'Bagian kosong.');
      if (i === 0 && !sniff(buf)) return fail(415, 'Jenis berkas tidak didukung. Pakai MP4, MOV, atau WebM.');
      const out = await putBlob(`uploads/part-${rid()}-${i}.bin`, buf, 'application/octet-stream');
      return res.status(200).json({ ok: true, url: out.url });
    }

    if (await rate.limited('upload', ip, 120, 3600)) return fail(429, 'Terlalu banyak unggahan. Coba lagi nanti.');
    const buf = await readBody(req, SMALL_MAX);
    if (!Buffer.isBuffer(buf) || !buf.length) return fail(400, 'Berkas kosong.');
    const type = sniff(buf);
    if (!type) return fail(415, 'Jenis berkas tidak didukung.');
    const out = await putBlob(`uploads/${type.split('/')[0]}-${rid()}.${EXT[type]}`, buf, type);
    return res.status(200).json({ ok: true, url: out.url, type });
  } catch (e) {
    if (e && e.status === 413) return fail(413, 'Berkas terlalu besar untuk jalur ini.');
    console.error('[upload]', e && e.message);
    return fail(500, 'Server gagal memproses. Coba lagi.');
  }
};
module.exports.config = { api: { bodyParser: false } };
module.exports.sniff = sniff;
