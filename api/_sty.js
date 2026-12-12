// Story Clean: web menyimpan media + pengaturan lalu membuat KODE (STY-XXXXXX); bot mengolahnya dengan ffmpeg.
// Lewat router /api/upload (?sty=new | get | peek | sweep).
const crypto = require('crypto');
const R = require('./_redis');
const rate = require('./_rate');
const bot = require('./_bot');
const progress = require('./_progress');
const { guard, clientIp, accessOk } = require('./_http');
const { okUrl } = require('./_stc');

const ALPHA = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const TTL = 10 * 60; // kode dan file video dihapus 10 menit setelah kode dibuat
const CODE_RE = /^STY-[2-9A-HJKMNP-Z]{6}$/;
const mem = new Map();
const num = (v, lo, hi, d) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
const pick = (v, list) => (list.includes(v) ? v : list[0]);

function clean(b) {
  const parts = b && Array.isArray(b.parts) ? b.parts.map(String) : null; // video diunggah per bagian 4 MB, disambung oleh bot
  if (parts && (!parts.length || parts.length > 60 || !parts.every(okUrl))) return { error: 'Berkas tidak valid. Unggah ulang.' };
  if (!parts && (!b || !okUrl(b.url))) return { error: 'Berkas tidak valid. Unggah ulang.' };
  return { data: {
    ...(parts ? { parts } : {}),
    url: parts ? parts[0] : String(b.url), kind: b.kind === 'image' ? 'image' : 'video',
    format: pick(b.format, ['blur', 'crop', 'asli', 'hd']), level: pick(b.level, ['sedang', 'ringan', 'kuat']),
    start: num(b.start, 0, 86400, 0), dur: num(b.dur, 1, 86400, 30), part: pick(Number(b.part), [60, 30])
  } };
}

const memDel = new Map(); // url -> waktu hapus (bila Redis belum diatur)
async function removeFile(url) {
  const u = new URL(url);
  if (!u.pathname.startsWith('/uploads/')) return;
  await require('@vercel/blob').del(url);
}
// Jadwalkan penghapusan file (Story Clean dan Stiker Suara: file hilang 10 menit setelah kode dibuat).
async function schedule(urls, at) {
  for (const u of urls) {
    if (!u) continue;
    if (R.configured()) await R.run([['ZADD', 'kh:del', at, u]]);
    else memDel.set(u, at);
  }
}
// Hapus file yang sudah lewat waktunya. Yang gagal dihapus tetap di daftar dan dicoba lagi.
async function sweep() {
  let due;
  if (R.configured()) [due] = await R.run([['ZRANGEBYSCORE', 'kh:del', 0, Date.now(), 'LIMIT', 0, 20]]);
  else due = [...memDel].filter(([, at]) => at <= Date.now()).map(([u]) => u);
  let n = 0;
  for (const url of due || []) {
    try {
      await removeFile(url);
      if (R.configured()) await R.run([['ZREM', 'kh:del', url]]); else memDel.delete(url);
      n++;
    } catch (e) { console.error('[sty] hapus', e && e.message); }
  }
  return n;
}

module.exports = async (req, res) => {
  if (!guard(req, res)) return;
  res.setHeader('Cache-Control', 'no-store');
  const fail = (c, error) => res.status(c).json({ ok: false, error });
  const mode = String(req.query.sty || ''), ip = clientIp(req);
  if (mode === 'sweep') { // dipanggil bot tiap menit (dan cron harian); hanya menghapus yang sudah lewat 10 menit
    if (await rate.limited('sty-sweep', ip, 10, 60)) return fail(429, 'Terlalu banyak permintaan.');
    if ((req.headers || {})['x-bot-key'] !== undefined && bot.botKeyOk(req)) await bot.touch(); // denyut bot hanya dihitung bila membawa kunci yang benar
    return res.status(200).json({ ok: true, deleted: await sweep().catch(() => 0) });
  }
  await sweep().catch((e) => console.error('[sty] sweep', e && e.message));
  if (mode === 'get' || mode === 'peek') { // dipanggil bot. peek = cek tanpa memakai kode (untuk antrean); get = ambil dan hapus (sekali pakai)
    if (req.method !== 'GET') return fail(405, 'Metode tidak diizinkan.');
    if (!bot.botKeyOk(req)) return fail(401, 'Kunci bot salah.');
    if (await rate.limited('sty-get', ip, 60, 60)) return fail(429, 'Terlalu banyak permintaan.');
    await bot.touch();
    const code = String(req.query.code || '').trim().toUpperCase();
    if (!CODE_RE.test(code)) return fail(400, 'Format kode salah. Contoh: STY-8K4M2P');
    let json;
    if (R.configured()) [json] = await R.run([['GET', 'kh:sty:' + code]]);
    else { const e = mem.get(code); json = e && e.exp > Date.now() ? e.json : null; }
    if (!json) return fail(404, 'Kode tidak ditemukan atau sudah kedaluwarsa.');
    if (mode === 'peek') return res.status(200).json({ ok: true, code });
    // Sekali pakai: hanya satu pemanggil yang menang (DEL mengembalikan 1 untuk yang pertama saja)
    let won;
    if (R.configured()) [won] = await R.run([['DEL', 'kh:sty:' + code]]);
    else won = mem.delete(code) ? 1 : 0;
    if (!won) return fail(404, 'Kode sudah dipakai.');
    await progress.update(code, 'processing');
    return res.status(200).json({ ok: true, code, ...JSON.parse(json) });
  }
  if (mode !== 'new') return fail(400, 'Perintah tidak dikenal.');
  if (req.method !== 'POST') return fail(405, 'Metode tidak diizinkan.');
  if (!accessOk(req)) return fail(401, 'Kode akses salah atau belum diisi.');
  if (await rate.limited('sty-new', ip, 15, 3600)) return fail(429, 'Terlalu banyak permintaan. Coba lagi nanti.');
  const c = clean(req.body && typeof req.body === 'object' ? req.body : {});
  if (c.error) return fail(400, c.error);
  const code = 'STY-' + Array.from(crypto.randomBytes(6), (x) => ALPHA[x % ALPHA.length]).join('');
  if (R.configured()) await R.run([['SET', 'kh:sty:' + code, JSON.stringify(c.data), 'EX', TTL]]);
  else mem.set(code, { json: JSON.stringify(c.data), exp: Date.now() + TTL * 1000 });
  await schedule(c.data.parts || [c.data.url], Date.now() + TTL * 1000);
  await progress.init(code, TTL);
  return res.status(200).json({ ok: true, code, ttl: TTL });
};
module.exports.CODE_RE = CODE_RE;
module.exports.clean = clean;
module.exports.sweep = sweep;
module.exports.schedule = schedule;
