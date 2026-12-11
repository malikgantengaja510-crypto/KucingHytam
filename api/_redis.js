// Klien Upstash Redis lewat REST (tanpa paket tambahan). Mendukung nama env Upstash dan Vercel KV.
const url = () => String(process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || '').replace(/\/+$/, '');
const token = () => process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || '';

const configured = () => !!(url() && token());

// run([['SET','k','v','EX',60], ['GET','k']]) -> [hasil1, hasil2]
async function run(commands) {
  if (!configured()) throw new Error('Redis belum diatur');
  const r = await fetch(url() + '/pipeline', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token(), 'Content-Type': 'application/json' },
    body: JSON.stringify(commands),
    signal: AbortSignal.timeout(8000)
  });
  const j = await r.json().catch(() => null);
  if (!r.ok || !Array.isArray(j)) throw new Error('Redis gagal (' + r.status + ')');
  return j.map((x) => {
    if (x && x.error) throw new Error('Redis: ' + x.error);
    return x ? x.result : null;
  });
}

module.exports = { configured, run };
