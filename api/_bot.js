// Bot memanggil API ini tiap menit (sweep) dan tiap ambil kode. Jejaknya dipakai untuk lampu "online" di web.
const R = require('./_redis');
let memSeen = 0;

function botKeyOk(req) {
  const need = process.env.STC_BOT_KEY;
  if (!need) return true;
  return String((req.headers || {})['x-bot-key'] || '') === need; // kunci hanya lewat header (URL tercatat di log)
}
async function touch() {
  const now = Date.now();
  try { if (R.configured()) await R.run([['SET', 'kh:bot:seen', String(now), 'EX', 3600]]); else memSeen = now; } catch (e) { /* abaikan */ }
}
async function lastSeen() {
  try { if (R.configured()) { const [v] = await R.run([['GET', 'kh:bot:seen']]); return v ? Number(v) : 0; } } catch (e) { return 0; }
  return memSeen;
}
module.exports = { botKeyOk, touch, lastSeen };
