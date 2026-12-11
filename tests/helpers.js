// Pembantu tes: req/res palsu + stub @vercel/blob supaya tes jalan tanpa node_modules dan tanpa jaringan.
const Module = require('module');
const origLoad = Module._load;
const store = { puts: [], dels: [] };
Module._load = function (req, ...a) {
  if (req === '@vercel/blob') return {
    put: async (pathname, body, o) => { store.puts.push({ pathname, size: body.length, contentType: o.contentType }); return { url: 'https://abc123.public.blob.vercel-storage.com/' + pathname }; },
    del: async (u) => { store.dels.push(u); }
  };
  if (req === '@vercel/blob/client') return { generateClientTokenFromReadWriteToken: async (o) => 'tok_' + o.pathname };
  return origLoad.call(this, req, ...a);
};
process.env.BLOB_READ_WRITE_TOKEN = 'test';
for (const k of ['UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN', 'KV_REST_API_URL', 'KV_REST_API_TOKEN', 'STC_BOT_KEY', 'ACCESS_CODE']) delete process.env[k];

function call(handler, { method = 'POST', query = {}, body, headers = {}, buf, stream } = {}) {
  return new Promise((resolve, reject) => {
    const base = { method, query, headers: { host: 'site.test', ...headers } };
    // stream: isi body dikirim sebagai aliran (seperti di Vercel saat bodyParser dimatikan)
    const req = stream ? Object.assign(require('stream').Readable.from(stream), base) : { ...base, body: buf !== undefined ? buf : body };
    const res = { code: 200, h: {}, setHeader(k, v) { this.h[k] = v; }, status(c) { this.code = c; return this; }, json(b) { resolve({ status: this.code, body: b, headers: this.h }); return this; }, end() { resolve({ status: this.code, body: null, headers: this.h }); } };
    Promise.resolve(handler(req, res)).catch(reject);
  });
}
const reset = () => { store.puts.length = 0; store.dels.length = 0; require('../api/_rate').reset(); };
const V = 'https://abc123.public.blob.vercel-storage.com/uploads/video-1.mp4';
const A = 'https://abc123.public.blob.vercel-storage.com/uploads/audio-1.mp3';
module.exports = { call, store, reset, V, A };
