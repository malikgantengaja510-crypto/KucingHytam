// Penghitung pengunjung. Disimpan di Redis; tanpa Redis jatuh ke memori (cukup untuk uji lokal).
// Yang disimpan hanya angka: total kunjungan, pengunjung unik (HyperLogLog dari hash IP+UA, tanpa IP mentah), dan kunjungan hari ini.
const crypto = require('crypto');
const R = require('./_redis');

const K = { total: 'kh:v:total', uniq: 'kh:v:uniq', day: (d) => 'kh:v:d:' + d };
const mem = { total: 0, uniq: new Set(), days: {} };
const BOT_RE = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|curl|wget|python|axios|headless|lighthouse/i;

// Tanggal menurut WIB (UTC+7) supaya "hari ini" sesuai pembaca di Indonesia.
const today = () => new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
const isBot = (req) => BOT_RE.test(String((req.headers || {})['user-agent'] || ''));
const who = (ip, ua) => crypto.createHash('sha256').update(`${ip}|${ua}|${process.env.VISIT_SALT || 'kh'}`).digest('hex').slice(0, 24);

const shape = (total, unique, day) => ({ enabled: true, total: Number(total) || 0, unique: Number(unique) || 0, today: Number(day) || 0 });

async function read() {
  const d = today();
  try {
    if (R.configured()) {
      const [t, u, n] = await R.run([['GET', K.total], ['PFCOUNT', K.uniq], ['GET', K.day(d)]]);
      return shape(t, u, n);
    }
  } catch (e) { return { enabled: false }; }
  return shape(mem.total, mem.uniq.size, mem.days[d]);
}

async function hit(req, ip) {
  if (isBot(req)) return read();
  const d = today(), id = who(ip, String((req.headers || {})['user-agent'] || ''));
  try {
    if (R.configured()) {
      const r = await R.run([['INCR', K.total], ['PFADD', K.uniq, id], ['PFCOUNT', K.uniq], ['INCR', K.day(d)], ['EXPIRE', K.day(d), 3 * 86400]]);
      return shape(r[0], r[2], r[3]);
    }
  } catch (e) { return { enabled: false }; }
  mem.total++; mem.uniq.add(id); mem.days[d] = (mem.days[d] || 0) + 1;
  return shape(mem.total, mem.uniq.size, mem.days[d]);
}

const reset = () => { mem.total = 0; mem.uniq.clear(); mem.days = {}; };
module.exports = { read, hit, reset };
