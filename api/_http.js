// Pembantu HTTP: IP klien, penjaga satu-asal, kode akses opsional, pembaca body.
const crypto = require('crypto');

function clientIp(req) {
  const h = req.headers || {};
  const f = String(h['x-forwarded-for'] || '').split(',')[0].trim();
  return f || String(h['x-real-ip'] || '') || (req.socket && req.socket.remoteAddress) || 'unknown';
}

// GET (dipakai bot, server ke server) selalu lolos. Metode lain dari browser harus satu asal.
function guard(req, res) {
  if (req.method === 'GET' || req.method === 'HEAD') return true;
  if (req.method === 'OPTIONS') { res.status(204).end(); return false; }
  const origin = String((req.headers || {}).origin || '');
  if (origin) {
    let host = '';
    try { host = new URL(origin).host; } catch (e) { /* asal rusak */ }
    if (host !== String(req.headers.host || '')) { res.status(403).json({ ok: false, error: 'Asal permintaan tidak diizinkan.' }); return false; }
  }
  return true;
}

// ACCESS_CODE kosong = terbuka. Bila diisi, header x-access-code harus sama.
function accessOk(req) {
  const need = String(process.env.ACCESS_CODE || '');
  if (!need) return true;
  const got = String((req.headers || {})['x-access-code'] || '');
  const a = Buffer.from(got), b = Buffer.from(need);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// Body mentah. Bila platform sudah mengurai (Buffer/objek), pakai itu; kalau belum, baca stream dengan batas ukuran.
async function readBody(req, limit) {
  if (Buffer.isBuffer(req.body)) { if (req.body.length > limit) throw Object.assign(new Error('Berkas terlalu besar.'), { status: 413 }); return req.body; }
  if (req.body !== undefined && req.body !== null && typeof req.body !== 'string') return req.body;
  if (typeof req.body === 'string') return Buffer.from(req.body);
  const chunks = [];
  let n = 0;
  for await (const c of req) {
    n += c.length;
    if (n > limit) throw Object.assign(new Error('Berkas terlalu besar.'), { status: 413 });
    chunks.push(c);
  }
  return Buffer.concat(chunks);
}

async function readJson(req, limit = 64 * 1024) {
  const b = await readBody(req, limit);
  if (Buffer.isBuffer(b)) { try { return b.length ? JSON.parse(b.toString('utf8')) : {}; } catch (e) { return {}; } }
  return b && typeof b === 'object' ? b : {};
}

module.exports = { clientIp, guard, accessOk, readBody, readJson };
