/* Pembantu bersama. Fungsi di sini dipakai oleh upload.js dan tools.js (kode tool memanggilnya sebagai fungsi global). */
window.KH = window.KH || {};
const CFG = Object.assign({ name: 'KucingHytam', botNumber: '', groupUrl: '', communityUrl: '#', contactUrl: '#', prefix: '.' }, window.KH_CONFIG || {});

const $ = (r, s) => r.querySelector(s);
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const mb = (n) => (n / 1048576).toFixed(n >= 10485760 ? 1 : 2).replace('.', ',') + ' MB';
const IC = {
  up: 'M12 16V4m0 0l-4 4m4-4l4 4M5 20h14',
  home: 'M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10',
  film: 'M4 5h16v14H4zM8 5v14M16 5v14M4 9h4M4 15h4M16 9h4M16 15h4',
  wave: 'M3 12h2M7 7v10M11 4v16M15 8v8M19 10v4M21 12h0',
  book: 'M12 6c-2-1.3-5-1.8-8-1.5V18c3-.3 6 .2 8 1.5 2-1.3 5-1.8 8-1.5V4.5c-3-.3-6 .2-8 1.5zM12 6v13.5',
  bot: 'M12 3v3M7 8h10a3 3 0 013 3v6a3 3 0 01-3 3H7a3 3 0 01-3-3v-6a3 3 0 013-3zM9 13h.01M15 13h.01M9 17h6',
  users: 'M8 11a3 3 0 100-6 3 3 0 000 6zM2 20c0-3.3 2.7-6 6-6s6 2.7 6 6M16 5.3a3 3 0 010 5.4M18 14.3c2.3.6 4 2.7 4 5.7',
  menu: 'M4 7h16M4 12h16M4 17h16',
  info: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 11v5M12 8h.01',
  help: 'M12 21a9 9 0 100-18 9 9 0 000 18zM9.5 9.5a2.5 2.5 0 114 2c-.8.6-1.5 1-1.5 2M12 17h.01',
  shield: 'M12 3l8 3v6c0 4.5-3.2 8-8 9-4.8-1-8-4.5-8-9V6z',
  file: 'M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8zM14 3v5h5M9 13h6M9 17h6',
  heart: 'M12 20.5s-8-4.9-8-11A4.5 4.5 0 0112 7a4.5 4.5 0 018 2.5c0 6.1-8 11-8 11z',
  chat: 'M21 12a8 8 0 01-11.6 7.1L4 20l1-4.4A8 8 0 1121 12z',
  check: 'M5 12.5l4.5 4.5L19 7',
  share: 'M12 3v12m0-12L8 7m4-4l4 4M5 12v7a2 2 0 002 2h10a2 2 0 002-2v-7',
  play: 'M8 5.5v13l11-6.5z'
};
const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const mkBad = (el, t) => { el.className = 'msg bad'; el.textContent = t; };

// Cegah tab tertutup tanpa sengaja saat unggahan berjalan.
let _ups = 0;
const _bu = (e) => { e.preventDefault(); e.returnValue = ''; };
function guardUp() { if (!_ups++) addEventListener('beforeunload', _bu); }
function relUp() { if (_ups > 0 && !--_ups) removeEventListener('beforeunload', _bu); }

// Kalimat jenaka selama menunggu. KH.rot menggantinya tiap 3,5 detik di sebuah elemen; berhenti lewat clearInterval(KH._rt).
KH.WAIT = ['Kucing lagi ngasah cakar...', 'Mengusir tikus dari server...', 'Menjernihkan video, kumisnya ikut bergetar...', 'Kucingnya peregangan dulu, sebentar.', 'Mengejar piksel yang kabur...', 'Menunggu kucing bangun dari tidur siang.'];
KH.rot = (el, base, lines) => { clearInterval(KH._rt); let i = Math.floor(Math.random() * lines.length); const f = () => { el.textContent = base + ' ' + lines[i++ % lines.length]; }; f(); KH._rt = setInterval(f, 3500); };

// Hitung mundur masa berlaku kode.
function ttlTick(el, ttl, suf) {
  clearInterval(KH._tt);
  const end = Date.now() + ttl * 1000;
  const f = () => {
    const s = Math.max(0, Math.round((end - Date.now()) / 1000));
    if (!s) { el.textContent = 'Kode sudah kedaluwarsa. Buat kode baru.'; clearInterval(KH._tt); return; }
    el.textContent = 'Berlaku ' + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') + (suf || '');
  };
  f();
  KH._tt = setInterval(f, 1000);
}
// Pantau status kode secara langsung (polling 3 detik, berhenti saat tab disembunyikan atau status akhir).
const PG_TXT = { load: 'Memeriksa status kode', waiting: 'Menunggu kode dikirim ke bot. Kucingnya sudah siap', queued: 'Masuk antrean, kucing lain masih makan', processing: 'Sedang diproses, kucingnya lagi kerja', done: 'Selesai! Cek chat WhatsApp kamu.', failed: 'Gagal diproses. Buat kode baru.', expired: 'Kode sudah kedaluwarsa. Buat kode baru.' };
const PG_STG = { unduh: 'mengunduh file', baca: 'membaca file', encode: 'menjernihkan video', proses: 'membuat stiker', kirim: 'mengirim hasil' };
function watchCode(el, code, ttlEl) {
  clearInterval(KH._pt);
  if (!el) return;
  el.hidden = false;
  const dot = '<i></i><span></span>';
  if (!el.firstChild) el.innerHTML = dot;
  const paint = (j) => {
    let t = PG_TXT[j.s] || PG_TXT.waiting;
    if (j.s === 'queued' && j.pos) t += ', urutan ' + j.pos + (j.eta ? ', perkiraan ' + (j.eta < 60 ? 'kurang dari 1 menit' : Math.round(j.eta / 60) + ' menit') : '');
    if (j.s === 'processing' && PG_STG[j.stage]) t += ': ' + PG_STG[j.stage];
    el.dataset.s = j.s;
    el.querySelector('span').textContent = t;
    if (j.s !== 'waiting' && j.s !== 'load' && ttlEl) { clearInterval(KH._tt); ttlEl.textContent = ''; } // kode sudah dipakai, hitung mundur tidak relevan
  };
  const tick = async () => {
    if (document.hidden) return;
    try {
      const r = await fetch('/api/upload?a=progress&code=' + encodeURIComponent(code), { cache: 'no-store' });
      const j = await r.json();
      if (!j || !j.ok) { if (el.dataset.s === 'load') paint({ s: 'waiting' }); return; }
      paint(j);
      if (j.s === 'done' || j.s === 'failed' || j.s === 'expired') clearInterval(KH._pt);
    } catch (e) { if (el.dataset.s === 'load') paint({ s: 'waiting' }); /* sisanya dicoba lagi di putaran berikut */ }
  };
  paint({ s: 'load' });
  tick();
  KH._pt = setInterval(tick, 3000);
}
async function copy(text, el) {
  let ok = false;
  try { await navigator.clipboard.writeText(text); ok = true; } catch (e) {
    try { const t = document.createElement('textarea'); t.value = text; t.style.position = 'fixed'; t.style.opacity = '0'; document.body.appendChild(t); t.select(); ok = document.execCommand('copy'); t.remove(); } catch (x) { /* abaikan */ }
  }
  if (!el) return ok;
  const old = el.textContent;
  const yes = ['Tersalin', 'Tersalin, meong!', 'Tersalin. Jangan dimakan.', 'Tersalin, tinggal tempel'];
  el.textContent = ok ? yes[Math.floor(Math.random() * yes.length)] : 'Salin manual: ' + text;
  setTimeout(() => { el.textContent = old; }, 1800);
  return ok;
}
// Tautan WhatsApp untuk mengirim kode: grup (bila diatur) atau chat langsung ke bot dengan kode sudah terisi.
function waLink(code) {
  if (CFG.groupUrl) return CFG.groupUrl;
  return 'https://wa.me/' + String(CFG.botNumber).replace(/\D/g, '') + '?text=' + encodeURIComponent(code);
}
