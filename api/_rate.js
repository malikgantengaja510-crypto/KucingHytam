// Pembatas laju sederhana: maks `max` permintaan per `windowSec` detik untuk satu `id`.
const R = require('./_redis');
const mem = new Map();

async function limited(name, id, max, windowSec) {
  const key = `kh:rate:${name}:${id}`;
  try {
    if (R.configured()) {
      const [n] = await R.run([['INCR', key]]);
      if (n === 1) await R.run([['EXPIRE', key, windowSec]]);
      return n > max;
    }
  } catch (e) { return false; } // Redis bermasalah: jangan blokir pengguna
  const now = Date.now();
  const e = mem.get(key);
  if (!e || e.exp <= now) { mem.set(key, { n: 1, exp: now + windowSec * 1000 }); return false; }
  e.n++;
  return e.n > max;
}
const reset = () => mem.clear();

module.exports = { limited, reset };
