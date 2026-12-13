/* Cangkang situs: tema, menu samping, router hash, halaman. */
(function () {
  const root = document.documentElement, view = document.getElementById('view');
  const drawer = document.getElementById('drawer'), scrim = document.getElementById('scrim'), openBtn = document.getElementById('mn');
  const P = CFG.prefix;

  /* ---------- tema ---------- */
  const tc = () => { const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = root.dataset.theme === 'light' ? '#f5f1e8' : '#0d0d0e'; };
  tc();
  document.getElementById('th').onclick = () => {
    const n = root.dataset.theme === 'light' ? 'dark' : 'light';
    root.dataset.theme = n; tc();
    try { localStorage.setItem('kh-theme', n); } catch (e) { /* abaikan */ }
  };

  /* ---------- menu samping ---------- */
  function menu(on) {
    drawer.classList.toggle('on', on); scrim.classList.toggle('on', on);
    drawer.setAttribute('aria-hidden', on ? 'false' : 'true'); openBtn.setAttribute('aria-expanded', on ? 'true' : 'false');
    view.inert = on; document.body.style.overflow = on ? 'hidden' : '';
    if (on) document.getElementById('mc').focus(); else if (document.activeElement && drawer.contains(document.activeElement)) openBtn.focus();
  }
  openBtn.onclick = () => menu(true);
  document.getElementById('mc').onclick = () => menu(false);
  scrim.onclick = () => menu(false);
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && drawer.classList.contains('on')) menu(false); });
  const navItems = [
    ['/', 'Beranda', IC.home], ['/story-clean', 'Story Clean', IC.film], ['/stiker-suara', 'Stiker Suara', IC.wave]
  ];
  const infoItems = [
    ['/tentang', 'Tentang', IC.info], ...(CFG.qrisImage ? [['/dukung', 'Dukung', IC.heart]] : []), ['/bantuan', 'Bantuan', IC.help], ['/privasi', 'Privasi', IC.shield], ['/syarat', 'Syarat', IC.file]
  ];
  const link = ([h, t, i]) => `<a href="#${h}" data-r="${h}">${svg(i)}<span>${t}</span></a>`;
  document.getElementById('nav').innerHTML = navItems.map(link).join('');
  document.getElementById('navi').innerHTML = infoItems.map(link).join('');
  // footer berkolom: judul grup + daftar tautan
  const ftg = (t, items) => `<div class="ft-g"><h3>${t}</h3>${items.join('')}</div>`;
  const fa = ([h, t]) => `<a href="#${h}">${t}</a>`;
  document.getElementById('fc').innerHTML = ftg('Menu', [['/', 'Beranda'], ['/story-clean', 'Story Clean'], ['/stiker-suara', 'Stiker Suara'], ...(CFG.qrisImage ? [['/dukung', 'Dukung']] : [])].map(fa)) + ftg('Informasi', infoItems.filter(([h]) => h !== '/dukung').map(([h, t]) => [h, t]).map(fa)) + ftg('Komunitas', [`<a href="${esc(CFG.communityUrl)}" target="_blank" rel="noopener noreferrer">Saluran WhatsApp</a>`]);
  const tabItems = [['/', 'Beranda', IC.home], ['/story-clean', 'Story', IC.film], ['/stiker-suara', 'Stiker', IC.wave], ...(CFG.qrisImage ? [['/dukung', 'Dukung', IC.heart]] : [])];
  document.getElementById('tabs').style.setProperty('--n', tabItems.length);
  document.getElementById('tabs').innerHTML = tabItems.map(link).join('');
  document.getElementById('navx').innerHTML = `<a href="${esc(CFG.communityUrl)}" target="_blank" rel="noopener noreferrer">${svg(IC.users)}<span>Komunitas</span></a>`;

  /* ---------- hal-hal iseng: toast, hujan cakar (ketuk logo 5x), kalimat footer ---------- */
  const toast = (t) => {
    let e = document.getElementById('toast');
    if (!e) { e = document.createElement('div'); e.id = 'toast'; e.setAttribute('role', 'status'); document.body.appendChild(e); }
    e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 2800);
  };
  const rain = () => {
    toast('Hujan cakar! Kamu menemukan rahasia kucing.');
    if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
    for (let i = 0; i < 22; i++) {
      const p = document.createElement('i'); p.className = 'paw'; p.textContent = '🐾';
      p.style.cssText = 'left:' + (Math.random() * 100).toFixed(1) + 'vw;animation-delay:' + (Math.random() * 1.2).toFixed(2) + 's;font-size:' + (18 + Math.floor(Math.random() * 18)) + 'px';
      document.body.appendChild(p); setTimeout(() => p.remove(), 4400);
    }
  };
  let bt = 0, bts = 0;
  document.querySelector('.bar .brand').addEventListener('click', () => { const now = Date.now(); bt = now - bts > 1500 ? 1 : bt + 1; bts = now; if (bt >= 5) { bt = 0; rain(); } });
  const fq = document.getElementById('fq');
  if (fq) { const Q = ['Tidak ada kucing yang dirugikan dalam pembuatan situs ini.', 'Kucing ini tidak mengintip file kamu. Dia cuma duduk di atasnya.', 'Kalau bot lama membalas, mungkin dia lagi tidur siang.', 'Ketuk logo 5 kali. Cuma saran.', 'Meong adalah bahasa resmi situs ini.']; fq.textContent = Q[Math.floor(Math.random() * Q.length)]; }

  /* ---------- status server dan bot ---------- */
  const ST = { data: null, fail: false };
  async function loadStatus() {
    try { const r = await fetch('/api/upload?a=status', { cache: 'no-store' }); const j = await r.json(); ST.data = j && j.ok ? j : null; ST.fail = !ST.data; }
    catch (e) { ST.data = null; ST.fail = true; }
    paintStatus();
  }
  function pillState() {
    if (ST.fail) return ['off', 'Server tidak terjangkau'];
    if (!ST.data) return ['', 'Memeriksa status...'];
    if (ST.data.botOnline) return ['on', 'Bot online'];
    return ['half', 'Bot belum terdeteksi'];
  }
  function paintStatus() {
    const [s, t] = pillState();
    document.querySelectorAll('[data-pill]').forEach((p) => { p.dataset.s = s; p.querySelector('span:last-child').textContent = t; });
    const put = (k, v) => document.querySelectorAll('[data-st="' + k + '"]').forEach((e) => { e.textContent = v; });
    const d = ST.data, ago = d ? d.botAgo : null;
    put('bot', ST.fail ? 'Offline' : !d ? '...' : d.botOnline ? 'Online' : 'Belum aktif');
    put('ago', ST.fail ? '-' : !d ? '...' : ago === null || ago === undefined ? 'Belum terdeteksi' : ago < 60 ? ago + ' detik lalu' : Math.floor(ago / 60) + ' menit lalu');
    document.querySelectorAll('[data-st-dot]').forEach((e) => { e.dataset.s = s; });
  }
  const pill = () => `<div class="pill" data-pill data-s=""><span class="dot"></span><span>Memeriksa status...</span></div>`;

  /* ---------- jumlah pengunjung (dihitung sekali per sesi) ---------- */
  async function loadVisits() {
    const el = document.getElementById('fv'); if (!el) return;
    let first = true;
    try { first = !sessionStorage.getItem('kh-v'); } catch (e) { /* abaikan */ }
    try {
      const r = await fetch(first ? '/api/upload?a=visit' : '/api/upload?a=visits', { method: first ? 'POST' : 'GET', cache: 'no-store' });
      const j = await r.json();
      if (!j || !j.ok || j.enabled === false) return;
      const f = (n) => Number(n).toLocaleString('id-ID');
      el.innerHTML = `<b>${f(j.unique)}</b> pengunjung &middot; <b>${f(j.total)}</b> kunjungan &middot; <b>${f(j.today)}</b> hari ini`;
      el.hidden = false;
      document.querySelectorAll('[data-st="vis"]').forEach((e) => { e.textContent = f(j.unique); });
      document.querySelectorAll('[data-st="today"]').forEach((e) => { e.textContent = f(j.today); });
      if (first) { try { sessionStorage.setItem('kh-v', '1'); } catch (e) { /* abaikan */ } }
    } catch (e) { /* sembunyikan saja bila gagal */ }
  }

  /* ---------- halaman ---------- */
  const faq = [
    ['Apakah gratis?', 'Ya. Tidak ada biaya per pemakaian dan tidak perlu akun.'],
    ['Berapa lama kode berlaku?', 'Sepuluh menit, dan hanya bisa dipakai sekali. Setelah itu file yang kamu unggah ikut dihapus dari server.'],
    ['Apakah video saya dikompres?', 'Story Clean menjaga kualitas dan ukuran file sedekat mungkin dengan aslinya. Bila format aslinya tidak aman untuk WhatsApp, bot mengubahnya ke H.264 dengan bitrate yang sama.'],
    ['Kenapa harus lewat bot?', 'Pengolahan memakai ffmpeg di server bot, lalu hasilnya dikirim langsung ke chat WhatsApp kamu supaya bisa dijadikan status atau dikirim ke teman.'],
    ['Kode tidak dikenali bot?', 'Pastikan kode lengkap (awalan STY- atau STC- lalu 6 karakter), belum lewat 10 menit, dan belum pernah dipakai. Bila ragu, buat kode baru.'],
    ['Bot tidak membalas?', 'Lihat lampu status di beranda. Bila bot belum terdeteksi online, tunggu beberapa menit lalu kirim ulang kodenya selama masih berlaku.'],
    ['Berapa batas ukuran file?', 'Story Clean: video sampai 100 MB, foto sampai 50 MB. Stiker Suara: media sampai 50 MB, audio maksimal 5 menit, potongan video maksimal 25 detik.'],
    ['Unggahan terputus di tengah jalan?', 'Video besar diunggah per bagian 4 MB, jadi unggahan yang terputus bisa disambung. Ulangi dari halaman alatnya.'],
    ['Muncul pesan pembatasan?', 'Setiap alat dibatasi 15 kode per jam untuk tiap alamat IP. Coba lagi beberapa saat kemudian.'],
    ['Berapa lama stiker bersuara?', 'Bot mengirim satu stiker yang membawa suaranya. Animasi stikernya dibatasi sekitar 8 detik dan kualitasnya diturunkan sedikit bila ukurannya terlalu besar.']
  ];
  const updates = [
    ['13 Desember 2026', ['Beranda dirampingkan: lebih singkat dan langsung ke inti.', 'Tampilan baru: hitam pekat dengan satu aksen merah mata kucing.', 'Mata kucing di beranda mengikuti jarimu.', 'Geser untuk membandingkan status biasa dengan Story Clean.', 'Coba bentuk stiker langsung dari beranda.', 'Story Clean: pratinjau layar status 9:16 yang mengikuti pilihan tampilan.', 'Story Clean: seret file ke kotak unggah, dan durasi video ditampilkan.', 'Story Clean: kode yang masih berlaku tersimpan, jadi tidak hilang bila halaman tertutup.', 'Tombol Elus kucingnya di beranda. Ada hadiahnya di elusan ke-100.', 'Kalimat iseng saat menunggu, dan satu rahasia di logo.']],
    ['11 Desember 2026', ['Halaman baru: Dukung, berisi QRIS buat traktir jajan si pembuat.', 'Tombol Dukung di beranda dan menu.', 'Tampilan baru: gelap, minimalis, dan lebih rapi.', 'Bilah bawah di HP kini melayang.', 'Tombol menu dipindah ke bilah atas.', 'Halaman baru: Tentang, Bantuan, Privasi, dan Syarat.', 'Status kode kini tampil langsung: menunggu, antre, diproses, sampai selesai.', 'Lampu status bot diperbarui tiap 10 detik.']]
  ];
  // Gaya bagian Dukung dibawa bersama halamannya supaya selalu tampil, walau app.css di cache masih versi lama.
  const SUP_CSS = `<style>
.sup{display:flex;flex-direction:column;gap:16px;padding:22px;border:var(--bw) solid var(--edge);border-radius:14px;background:var(--bg2)}
.sup h2{font-size:1.3rem;font-weight:600}
.sup p{margin:8px 0 0;color:var(--mut);max-width:52ch}
@media(min-width:720px){.sup{flex-direction:row;align-items:center;justify-content:space-between}}
.qc{position:relative;width:100%;max-width:380px;margin:60px auto 0;padding:0 20px 18px;border:var(--bw) solid var(--edge);border-radius:24px;background:var(--bg2);text-align:center;display:grid;justify-items:center;gap:16px}
.qc-cat i{display:block;width:76px;height:76px;margin-top:-38px;border-radius:50%;background:var(--bg) url(/cat-dark.svg) no-repeat center/62%;border:var(--bw) solid var(--edge)}:root[data-theme=light] .qc-cat i{background-image:url(/cat.svg)}
.qc-top{display:grid;gap:4px}
.qc-k{font:700 1.35rem/1 var(--serif);letter-spacing:.22em;text-indent:.22em;color:var(--ac)}
.qc-s{font-size:.72rem;letter-spacing:.16em;text-transform:uppercase;color:var(--mut)}
.qc-box{position:relative;width:100%;max-width:280px;padding:12px}
.qc-box .c{position:absolute;width:26px;height:26px;border:3px solid var(--ac);pointer-events:none}
.qc-box .tl{top:0;left:0;border-right:0;border-bottom:0;border-top-left-radius:12px}
.qc-box .tr{top:0;right:0;border-left:0;border-bottom:0;border-top-right-radius:12px}
.qc-box .bl{bottom:0;left:0;border-right:0;border-top:0;border-bottom-left-radius:12px}
.qc-box .br{bottom:0;right:0;border-left:0;border-top:0;border-bottom-right-radius:12px}
.qc-img{position:relative;overflow:hidden;border-radius:10px;background:#fff;line-height:0}
.qc-img img{width:100%;height:auto;display:block}
.qc-scan{position:absolute;left:0;right:0;top:0;height:2px;background:linear-gradient(90deg,transparent,var(--ac),transparent);opacity:.8;animation:qscan 3.4s ease-in-out infinite}
@keyframes qscan{0%,100%{top:0;opacity:0}12%,88%{opacity:.85}50%{top:calc(100% - 2px)}}
@media(prefers-reduced-motion:reduce){.qc-scan{display:none}}
.qc-n{display:grid;gap:8px;justify-items:center}
.qc-n b{font:600 1.1rem/1.2 var(--serif)}
.qc-n span{padding:4px 12px;border:var(--bw) solid var(--edge);border-radius:999px;background:var(--bg3);color:var(--mut);font-size:.78rem;letter-spacing:.06em}
.qc-st{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;width:100%;margin:0;padding:0;list-style:none}
.qc-st li{display:grid;gap:6px;justify-items:center;font-size:.8rem;line-height:1.3;color:var(--mut)}
.qc-st i{display:grid;place-items:center;width:24px;height:24px;border-radius:50%;border:var(--bw) solid var(--ac);color:var(--ac);font:600 .78rem/1 var(--serif);font-style:normal}
.qc-a{display:grid;grid-template-columns:1fr 1fr;gap:10px;width:100%}
.qc-a .b{padding:12px 8px;font-size:.95rem}
.qc-c{width:100%;padding-top:14px;border-top:var(--bw) solid var(--line);font-size:.85rem;color:var(--mut);text-decoration:none}
.qc-c:hover{color:var(--fg);text-decoration:underline}
</style>`;
  // Ilustrasi kota malam (SVG), dipakai di ponsel contoh dan pembanding kualitas.
  const scene = (id) => {
    const bl = [[10, 30, 70], [42, 26, 96], [70, 30, 58], [102, 34, 110], [138, 26, 76], [166, 34, 90], [202, 28, 64], [232, 34, 102], [268, 30, 74]];
    let w = '';
    bl.forEach(([x, bw, h], i) => {
      const y = 170 - h;
      w += `<rect x="${x}" y="${y}" width="${bw}" height="${h}" fill="#0d0d0e"/>`;
      for (let yy = y + 7; yy < 164; yy += 9) for (let xx = x + 4; xx < x + bw - 4; xx += 7) if ((xx * 7 + yy * 13 + i * 5) % 5 > 1) w += `<rect x="${xx}" y="${yy}" width="3" height="4" fill="#ef4444"/>`;
    });
    return `<svg class="scn" viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="320" height="200" fill="#ef4444"/><circle cx="256" cy="46" r="18" fill="#ffe0e0"/>${w}<rect y="170" width="320" height="30" fill="#0d0d0e"/></svg>`;
  };
  const pages = {
    '/': {
      title: 'Beranda',
      html: () => `<section class="hero">
<div class="eyes" id="eyes" aria-hidden="true"><svg viewBox="0 0 320 190"><defs><linearGradient id="chg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#202027"/><stop offset="1" stop-color="#0e0e11"/></linearGradient><linearGradient id="chr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6b6b78"/><stop offset=".5" stop-color="#2a2a31"/><stop offset="1" stop-color="#2a2a31" stop-opacity="0"/></linearGradient><linearGradient id="cie" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a1c22"/><stop offset="1" stop-color="#1c1014"/></linearGradient><radialGradient id="cgl"><stop offset="0" stop-color="#ef4444" stop-opacity=".55"/><stop offset="1" stop-color="#ef4444" stop-opacity="0"/></radialGradient><radialGradient id="cir" cx=".5" cy=".4" r=".7"><stop offset="0" stop-color="#ff8a70"/><stop offset=".55" stop-color="#ef4444"/><stop offset="1" stop-color="#8f1d1d"/></radialGradient><clipPath id="ecl"><ellipse cx="108" cy="104" rx="31" ry="21" transform="rotate(-9 108 104)"/></clipPath><clipPath id="ecr"><ellipse cx="212" cy="104" rx="31" ry="21" transform="rotate(9 212 104)"/></clipPath></defs><path class="hd" d="M14 190V86Q14 62 25 46L40 9Q43 0 52 5L108 45Q160 33 212 45L268 5Q277 0 280 9L295 46Q306 62 306 86V190Z" fill="url(#chg)" stroke="url(#chr)" stroke-width="1.6" stroke-linejoin="round"/><path d="M40 54L49 21L90 46Q62 47 40 54Z M280 54L271 21L230 46Q258 47 280 54Z" fill="url(#cie)"/><path d="M118 142L38 130M116 152L34 158M202 142L282 130M204 152L286 158" stroke="#42424c" stroke-width="1.6" stroke-linecap="round" fill="none"/><g class="ex"><ellipse cx="108" cy="104" rx="52" ry="40" fill="url(#cgl)" class="gl"/><ellipse class="ir" cx="108" cy="104" rx="31" ry="21" transform="rotate(-9 108 104)" fill="url(#cir)"/><g clip-path="url(#ecl)"><ellipse class="pu" cx="108" cy="104" rx="5.5" ry="21" fill="#07070a"/></g><circle cx="97" cy="97" r="3.4" fill="#fff" opacity=".85"/><circle cx="117" cy="110" r="1.6" fill="#fff" opacity=".5"/></g><g class="ex"><ellipse cx="212" cy="104" rx="52" ry="40" fill="url(#cgl)" class="gl"/><ellipse class="ir" cx="212" cy="104" rx="31" ry="21" transform="rotate(9 212 104)" fill="url(#cir)"/><g clip-path="url(#ecr)"><ellipse class="pu" cx="212" cy="104" rx="5.5" ry="21" fill="#07070a"/></g><circle cx="201" cy="97" r="3.4" fill="#fff" opacity=".85"/><circle cx="221" cy="110" r="1.6" fill="#fff" opacity=".5"/></g><path d="M151 136Q160 131 169 136Q165 146 160 148Q155 146 151 136Z" fill="#4a2e35"/><path d="M160 148Q160 159 148 161M160 148Q160 159 172 161" stroke="#3c3c46" stroke-width="2" stroke-linecap="round" fill="none"/></svg></div>
<h1><span>Status tetap jernih.</span> <span>Stiker bisa bersuara.</span></h1>
<p class="lead">Unggah di web, kirim kodenya ke bot WhatsApp <b>${esc(CFG.name)}</b>, dan hasilnya dibalas langsung di chat.</p>
<div class="cta"><a class="b w" href="#/story-clean">Coba Story Clean</a><a class="b" href="#/stiker-suara">Coba Stiker Suara</a></div>
<div class="pet-row"><button type="button" class="pet" id="pet">🐾 Elus kucingnya <b id="petn">0</b></button><p class="bub" id="bub" aria-live="polite">Dia pura-pura tidak peduli.</p></div>
<div class="hero-foot">${pill()}</div></section>
<section class="sec-h" id="stats"><h2>Statistik layanan</h2><p>Gambaran singkat layanan secara langsung.</p>
<div class="stg"><div class="stc"><i class="stc-i">${svg(IC.bot)}</i><div><b data-st="bot">Memeriksa</b><span>Status bot</span></div></div><div class="stc"><i class="stc-i">${svg(IC.users)}</i><div><b data-st="vis">-</b><span>Pengunjung unik</span></div></div><div class="stc"><i class="stc-i">${svg(IC.chat)}</i><div><b data-st="today">-</b><span>Kunjungan hari ini</span></div></div><div class="stc"><i class="stc-i">${svg(IC.up)}</i><div><b >100 MB</b><span>Batas video</span></div></div></div></section>
<section class="sec-h" id="langkah"><h2>Tiga langkah, status langsung jernih</h2><p>Dari unggah di web sampai hasilnya dibalas di chat WhatsApp.</p>
<ol class="stp"><li><span class="stp-n">1</span><b>Unggah di web</b><p>Pilih file dan atur hasilnya di halaman alat.</p><a class="chip" href="#/story-clean">Story Clean</a></li><li><span class="stp-n">2</span><b>Ambil kodenya</b><p>Kode muncul setelah unggahan selesai, dan berlaku untuk satu hasil.</p><code class="chip">STY-8K4M2P</code></li><li><span class="stp-n">3</span><b>Kirim ke bot</b><p>Ketuk tombol WhatsApp, kirim kodenya, hasil dibalas langsung di chat.</p><span class="chip">WhatsApp</span></li></ol></section>
<section class="sec-h" id="alat"><h2>Alat yang tersedia</h2><p>Dua alat gratis, tanpa akun, langsung dari browser.</p></section>
<section class="feat"><div class="tx"><h2>Status yang tidak pecah di WhatsApp</h2>
<p>Video yang diunggah langsung ke status sering jadi buram. Story Clean mengirim ulang videomu lewat bot dengan kualitas yang dijaga sedekat mungkin dengan aslinya.</p>
<p class="meta">Video sampai 100 MB, foto sampai 50 MB.</p>
<a class="b w" href="#/story-clean">Buka Story Clean</a></div>
<div class="demo"><div class="cmp" id="cmp"><div class="sharp">${scene('a')}</div><div class="soft">${scene('b')}</div><i class="cmp-h"></i><span class="cmp-t l">Status biasa</span><span class="cmp-t r">Story Clean</span><input type="range" min="0" max="100" value="50" aria-label="Geser untuk membandingkan status biasa dengan Story Clean"></div>
<p class="demo-cap">Ilustrasi efek buram saat video dikompres. Geser untuk membandingkan.</p></div></section>
<section class="feat rev"><div class="tx"><h2>Stiker yang ada suaranya</h2>
<p>Ubah video, GIF, atau foto jadi stiker, lalu tambahkan suara dari videonya atau dari file audio. Bot mengirim satu stiker yang membawa suaranya.</p>
<p class="meta">Potong video sampai 25 detik. Suara dari MP3, M4A, atau WAV.</p>
<a class="b w" href="#/stiker-suara">Buka Stiker Suara</a></div>
<div class="demo"><div class="stk"><div class="stk-pv" id="spv" data-s="rd"><img src="/cat-dark.svg" alt="Contoh stiker kucing hitam"></div>
<div class="seg" id="sseg" role="group" aria-label="Bentuk stiker"><button type="button" data-s="sq" aria-pressed="false">Persegi</button><button type="button" data-s="rd" aria-pressed="true">Membulat</button><button type="button" data-s="ci" aria-pressed="false">Bulat</button></div>
<div class="stk-snd"><div class="wv" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>Suara ikut terkirim bersama stiker</div></div></div></section>
<section class="sec-h" id="info"><h2>Informasi layanan</h2><p>Status bot dan batas pemakaian yang berlaku.</p>
<div class="kvt"><div><span>Status bot</span><b><i class="dot" data-st-dot data-s=""></i><em data-st="bot">...</em></b></div><div><span>Terakhir aktif</span><b data-st="ago">...</b></div><div><span>Video</span><b>sampai 100 MB</b></div><div><span>Foto</span><b>sampai 50 MB</b></div><div><span>Stiker</span><b>sampai 25 detik</b></div><div><span>Suara stiker</span><b>MP3, M4A, WAV</b></div></div></section>
<section class="sec-h faq2" id="faq"><h2>Pertanyaan yang sering diajukan</h2><p>Belum menemukan jawabannya? Lihat halaman bantuan.</p>
<div class="fqs">${[faq[0], faq[1], faq[6]].map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}<a class="more" href="#/bantuan">Lihat semua bantuan</a></div></section>
<section class="fin"><img src="/logo.svg" alt="" width="60" height="60"><h2>Coba sekarang, tanpa daftar</h2><p>Pilih file, ambil kode, kirim ke bot. Selesai di chat WhatsApp kamu.</p>
<div class="cta"><a class="b w" href="#/story-clean">Coba Story Clean</a><a class="b" href="#/stiker-suara">Coba Stiker Suara</a></div>
<div class="fin-sub"><button type="button" class="sh" id="shr">${svg(IC.share)}<span>Bagikan ke teman</span></button><a href="${esc(CFG.communityUrl)}" target="_blank" rel="noopener noreferrer">${svg(IC.users)}Komunitas</a>${CFG.qrisImage ? `<a href="#/dukung">${svg(IC.heart)}Traktir jajan</a>` : ''}</div></section>`,
      after: () => {
        const ey = document.getElementById('eyes');
        if (ey) {
          const pu = ey.querySelectorAll('.pu');
          const mv = (e) => {
            if (document.getElementById('eyes') !== ey) { removeEventListener('pointermove', mv); return; }
            const r = ey.getBoundingClientRect();
            const cx = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (innerWidth / 2)));
            const cy = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / (innerHeight / 2)));
            pu.forEach((p) => { p.style.transform = 'translate(' + (cx * 15).toFixed(1) + 'px,' + (cy * 8).toFixed(1) + 'px)'; });
          };
          addEventListener('pointermove', mv, { passive: true });
        }
        const pb = document.getElementById('pet');
        if (pb) {
          const bub = document.getElementById('bub'), pn = document.getElementById('petn');
          let n = 0; try { n = +localStorage.getItem('kh-pet') || 0; } catch (e) { /* abaikan */ }
          const fm = (x) => Number(x).toLocaleString('id-ID');
          pn.textContent = fm(n);
          const L = ['Purr...', 'Meong.', 'Di belakang telinga. Ya, di situ.', 'Kumisnya geli.', 'Jangan berhenti.', 'Ekornya goyang, tapi dia bilang tidak.', 'Hmm, enak.', 'Satu matanya terbuka. Mengawasimu.'];
          const S = { 1: 'Dia menoleh. Kamu lulus.', 10: '10 elusan. Kamu resmi dipercaya.', 25: 'Dia mulai menguleni lenganmu.', 50: '50 elusan. Dia minta jatah makan.', 100: '100! Kamu sekarang pelayan resmi kucing hitam.' };
          pb.onclick = () => {
            n++; try { localStorage.setItem('kh-pet', String(n)); } catch (e) { /* abaikan */ }
            pn.textContent = fm(n);
            bub.textContent = (n % 100 === 0 ? S[100] : S[n]) || L[Math.floor(Math.random() * L.length)];
            ey.classList.remove('purr'); void ey.offsetWidth; ey.classList.add('purr');
          };
        }
        const cmp = document.getElementById('cmp');
        if (cmp) { const r = cmp.querySelector('input'); r.oninput = () => cmp.style.setProperty('--p', r.value); }
        const sp = document.getElementById('spv'), sg = document.getElementById('sseg');
        if (sp && sg) sg.onclick = (e) => {
          const bt = e.target.closest('button[data-s]'); if (!bt) return;
          sp.dataset.s = bt.dataset.s;
          sg.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === bt ? 'true' : 'false'));
        };
        const sh = document.getElementById('shr');
        if (sh) sh.onclick = async () => {
          const d = { title: CFG.name, text: 'Status WhatsApp tetap jernih dan stiker bisa bersuara, gratis lewat ' + CFG.name + '.', url: location.origin + '/' };
          const t = sh.querySelector('span');
          try {
            if (navigator.share) await navigator.share(d);
            else { await navigator.clipboard.writeText(d.url); t.textContent = 'Link tersalin'; setTimeout(() => { t.textContent = 'Bagikan ke teman'; }, 1800); }
          } catch (e) { /* dibatalkan */ }
        };
      }
    },
    '/dukung': {
      title: 'Dukung',
      html: () => `${SUP_CSS}<div class="pg"><h1>Dukung ${esc(CFG.name)}</h1><p class="lead">Semua alat di sini gratis dan tanpa iklan. Kalau terasa berguna, traktir jajan si pembuat lewat QRIS. Setiap dukungan, sekecil apa pun, jadi alasan buat terus menambah fitur baru.</p>
<div class="qc"><div class="qc-cat"><i role="img" aria-label="Logo KucingHytam"></i></div>
<div class="qc-top"><span class="qc-k">QRIS</span><span class="qc-s">Satu QRIS untuk semua</span></div>
<div class="qc-box"><i class="c tl"></i><i class="c tr"></i><i class="c bl"></i><i class="c br"></i>
<div class="qc-img"><img src="${esc(CFG.qrisImage)}" alt="Kode QRIS ${esc(CFG.qrisName)}" width="400" height="400" decoding="async" style="max-width:100%;height:auto"><span class="qc-scan"></span></div></div>
<div class="qc-n"><b>${esc(CFG.qrisName)}</b><span>NMID ${esc(CFG.qrisNmid)}</span></div>
<ol class="qc-st"><li><i>1</i>Buka bank atau e-wallet</li><li><i>2</i>Scan, isi nominal</li><li><i>3</i>Bayar, makasih!</li></ol>
<div class="qc-a"><a class="b w" href="${esc(CFG.qrisImage)}" download="qris-${esc(CFG.name.toLowerCase())}.png">Simpan QRIS</a><button type="button" class="b" id="cpn">Salin NMID</button></div></div></div>`,
      after: () => {
        const bt = document.getElementById('cpn'); if (!bt) return;
        bt.onclick = async () => {
          try { await navigator.clipboard.writeText(CFG.qrisNmid); bt.textContent = 'Tersalin'; } catch (e) { bt.textContent = CFG.qrisNmid; }
          setTimeout(() => { bt.textContent = 'Salin NMID'; }, 1800);
        };
      }
    },
    '/tentang': {
      title: 'Tentang',
      html: () => `<div class="pg doc"><h1>Tentang</h1><p class="lead">${esc(CFG.name)} adalah situs pendamping bot WhatsApp untuk membuat status HD dan stiker bersuara.</p>
<h2>Apa yang ada di sini</h2><p>Dua alat: <b>Story Clean</b> untuk video atau foto siap status tanpa turun kualitas, dan <b>Stiker Suara</b> untuk membuat stiker dari video, GIF, atau foto lengkap dengan suaranya.</p>
<h2>Cara kerjanya</h2><p>Kamu mengunggah file di web, lalu web memberi sebuah kode. Kirim kode itu ke bot ${esc(CFG.name)} di WhatsApp, dan bot membalas hasilnya langsung di chat.</p>
<h2>Prinsip</h2><ul><li>Gratis dan tanpa akun.</li><li>File yang diunggah dihapus otomatis: 10 menit setelah kode dibuat, atau paling lama 10 menit setelah bot mengambilnya bila kamu sedang antre (maksimal 30 menit sejak kode dibuat).</li><li>Kualitas dan ukuran file dijaga sedekat mungkin dengan aslinya.</li></ul>
<h2>Komunitas</h2><p>Kabar terbaru ada di <a href="${esc(CFG.communityUrl)}" target="_blank" rel="noopener noreferrer">saluran WhatsApp</a>.</p>
<h2>Pembaruan</h2>${updates.map(([d, l], n) => `<details${n ? '' : ' open'}><summary>${esc(d)}</summary><ul class="log">${l.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></details>`).join('')}</div>`
    },
    '/bantuan': {
      title: 'Bantuan',
      html: () => `<div class="pg doc"><h1>Bantuan</h1><p class="lead">Cara pakai dan jawaban untuk hal yang paling sering ditanyakan.</p>
<h2>Story Clean</h2><ol><li>Buka halaman Story Clean, pilih video (maks 100 MB) atau foto (maks 50 MB).</li><li>Tekan Lanjutkan, lalu tunggu unggahan selesai.</li><li>Salin kode <code>STY-XXXXXX</code> atau ketuk tombol WhatsApp.</li><li>Kirim kode ke bot, atau pakai perintah <code>${P}sty STY-XXXXXX</code>. Cek antrean dengan <code>${P}sty antrean</code>.</li></ol>
<h2>Stiker Suara</h2><ol><li>Pilih video, GIF, atau foto (maks 50 MB).</li><li>Atur zoom, bentuk, dan geser gambar. Untuk video, pilih bagian yang dipotong (maks 25 detik).</li><li>Pilih suara: suara asli video, atau tambah audio MP3, M4A, atau WAV. Foto dan GIF wajib memakai audio.</li><li>Tekan Buat stiker suara, lalu kirim kode <code>STC-XXXXXX</code> ke bot.</li></ol>
<h2>Pertanyaan yang sering muncul</h2>${faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div>`
    },
    '/privasi': {
      title: 'Privasi',
      html: () => `<div class="pg doc"><h1>Privasi</h1><p class="lead">Ringkasan apa yang diproses saat kamu memakai ${esc(CFG.name)}. Diperbarui 11 Desember 2026.</p>
<h2>Data yang diproses</h2><ul><li>File yang kamu unggah (video, foto, GIF, audio) beserta pengaturan potong, zoom, dan bentuk.</li><li>Kode yang dibuat untuk file itu.</li><li>Alamat IP, hanya untuk membatasi 15 kode per jam per alat.</li><li>Nomor WhatsApp pengirim kode, yang terlihat oleh bot agar hasilnya bisa dibalas ke chat kamu.</li></ul>
<h2>Penyimpanan dan penghapusan</h2><p>File disimpan sementara di penyimpanan Vercel Blob, dan data kode di Upstash Redis. Kode berlaku 10 menit dan hanya bisa dipakai sekali. Bila bot sedang antre, kode dan file ditahan sampai gilirannya tiba (maksimal 30 menit sejak kode dibuat), lalu file dihapus paling lama 10 menit setelah bot mengambilnya.</p>
<h2>Di browser kamu</h2><p>Situs hanya menyimpan pilihan tema terang atau gelap di penyimpanan lokal browser. Tidak ada akun, dan situs ini tidak memuat skrip analitik atau iklan.</p>
<h2>Pihak ketiga</h2><ul><li>Font dimuat dari Google Fonts, jadi Google dapat melihat alamat IP kamu saat halaman dibuka.</li><li>Penyedia hosting dapat mencatat log teknis standar server.</li><li>Pengiriman hasil memakai WhatsApp, yang punya kebijakan privasinya sendiri.</li></ul>
<h2>Perubahan</h2><p>Bila ada perubahan penting pada halaman ini, tanggal pembaruan di atas ikut diubah.</p></div>`
    },
    '/syarat': {
      title: 'Syarat',
      html: () => `<div class="pg doc"><h1>Syarat</h1><p class="lead">Ketentuan memakai ${esc(CFG.name)}. Dengan memakai situs dan bot ini, kamu setuju dengan syarat berikut. Diperbarui 11 Desember 2026.</p>
<h2>Pemakaian</h2><p>Layanan gratis dan disediakan apa adanya. Kamu bertanggung jawab atas file yang kamu unggah dan cara kamu memakai hasilnya.</p>
<h2>Konten</h2><ul><li>Unggah hanya file milikmu, atau file yang kamu berhak memakainya.</li><li>Dilarang mengunggah konten ilegal, konten seksual yang melibatkan anak, atau konten yang melanggar hak orang lain.</li><li>Dilarang menyalahgunakan layanan, misalnya membanjiri kode atau mencoba menembus pembatasan.</li></ul>
<h2>Batasan layanan</h2><ul><li>Kode berlaku 10 menit, sekali pakai, dan file dihapus otomatis setelahnya.</li><li>Ada batas ukuran file dan batas jumlah kode per jam per alamat IP untuk tiap alat.</li><li>Bot atau situs bisa sewaktu-waktu tidak tersedia, dan kami tidak menjamin hasil selalu berhasil atau tersedia terus-menerus.</li></ul>
<h2>Hak kami</h2><p>Kami dapat membatasi atau menghentikan akses bila ada penyalahgunaan, serta mengubah layanan dan syarat ini sewaktu-waktu. Tanggal pembaruan di atas menunjukkan versi terbaru.</p></div>`
    }
  };

  function toolPage(id) {
    const t = KH.tools.find((x) => x.id === id);
    return { title: t.name, html: () => `<div class="pg" data-t="${esc(t.id)}"><h1>${esc(t.name)}</h1><p class="lead">${esc(t.desc)}</p><div class="tool" id="tool">${t.html()}</div></div>`, after: () => t.init(document.getElementById('tool')) };
  }
  KH.tools.forEach((t) => { pages['/' + t.id] = toolPage(t.id); });

  /* ---------- router ---------- */
  function route() {
    clearInterval(KH._tt); clearInterval(KH._pt); clearInterval(KH._rt);
    let p = (location.hash || '#/').slice(1) || '/';
    if (p.length > 1) p = p.replace(/\/+$/, '');
    const pg = pages[p] || pages['/'];
    if (!pages[p]) history.replaceState(null, '', '#/');
    view.innerHTML = typeof pg.html === 'function' ? pg.html() : pg.html;
    document.title = (pg.title === 'Beranda' ? CFG.name : pg.title + ' | ' + CFG.name);
    const cur = pages[p] ? p : '/';
    document.querySelectorAll('.ft-g a').forEach((a) => (a.getAttribute('href') === '#' + cur ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
    document.querySelectorAll('#tabs a').forEach((a) => (a.dataset.r === cur ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
    document.querySelectorAll('#nav a, #navi a').forEach((a) => (a.dataset.r === cur ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
    if (drawer.classList.contains('on')) menu(false);
    scrollTo(0, 0);
    if (pg.after) pg.after();
    paintStatus();
    view.focus({ preventScroll: true });
  }
  addEventListener('hashchange', route);
  route();
  loadStatus();
  loadVisits();
  // Status bot diperbarui tiap 10 detik selama tab terlihat, dan langsung saat tab dibuka lagi.
  setInterval(() => { if (!document.hidden) loadStatus(); }, 10000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) loadStatus(); });
})();
