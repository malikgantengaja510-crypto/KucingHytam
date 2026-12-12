// Progres kode: web menampilkan status "menunggu / antre / diproses / selesai" secara langsung.
// Bot menulis lewat POST ?a=progress (kunci bot), web membaca lewat GET ?a=progress&code=... (kode jadi kuncinya).
const R = require('./_redis');

const TTL = 30 * 60; // catatan progres disimpan 30 menit
const CODE_RE = /^ST[YC]-[2-9A-HJKMNP-Z]{6}$/;
const STATES = ['waiting', 'queued', 'processing', 'done', 'failed'];
const STAGES = ['unduh', 'baca', 'encode', 'proses', 'kirim'];
const FINAL = ['done', 'failed'];
const mem = new Map();

async function read(code) {
  try {
    let raw;
    if (R.configured()) [raw] = await R.run([['GET', 'kh:pg:' + code]]);
    else { const e = mem.get(code); raw = e && e.exp > Date.now() ? e.v : null; }
    return raw ? JSON.parse(raw) : null;
  } catch (e) { return null; }
}
async function write(code, o) {
  const v = JSON.stringify({ ...o, t: Date.now() });
  try {
    if (R.configured()) await R.run([['SET', 'kh:pg:' + code, v, 'EX', TTL]]);
    else mem.set(code, { v, exp: Date.now() + TTL * 1000 });
  } catch (e) { console.error('[progress]', e && e.message); }
}

// Dipanggil saat kode dibuat.
const init = (code, ttlSec) => write(code, { s: 'waiting', exp: Date.now() + ttlSec * 1000 });

// Dipanggil bot (atau server saat bot mengambil kode). Status akhir tidak ditimpa lagi.
async function update(code, s, extra = {}) {
  if (!CODE_RE.test(code) || !STATES.includes(s)) return false;
  const cur = await read(code);
  if (cur && FINAL.includes(cur.s)) return false;
  if (cur && cur.s === 'processing' && (s === 'queued' || s === 'waiting')) return false; // laporan antre yang telat tidak menurunkan status
  const pos = Number(extra.pos);
  await write(code, {
    s,
    ...(s === 'queued' && Number.isInteger(pos) && pos > 0 && pos < 1000 ? { pos } : {}),
    ...(s === 'queued' && Number.isFinite(Number(extra.eta)) && Number(extra.eta) >= 0 && Number(extra.eta) < 86400 ? { eta: Math.round(Number(extra.eta)) } : {}), // perkiraan tunggu (detik) dari bot
    ...(s === 'processing' && STAGES.includes(extra.stage) ? { stage: extra.stage } : {})
  });
  return true;
}

// Bentuk yang dilihat web.
async function view(code) {
  const p = await read(code);
  if (!p) return { s: 'expired' };
  if (p.s === 'waiting' && p.exp && p.exp <= Date.now()) return { s: 'expired' };
  return { s: p.s, pos: p.pos || null, eta: p.eta || null, stage: p.stage || null };
}
const reset = () => mem.clear();

module.exports = { CODE_RE, STATES, init, update, view, reset };
