/* Cangkang situs: tema, menu samping, router hash, halaman. */
(function () {
  const root = document.documentElement, view = document.getElementById('view');
  const drawer = document.getElementById('drawer'), scrim = document.getElementById('scrim'), openBtn = document.getElementById('mn');
  const P = CFG.prefix;

  /* ---------- tema ---------- */
  const tc = () => { const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = root.dataset.theme === 'light' ? '#f7f7f8' : '#09090b'; };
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
    ['/', 'Beranda', IC.home], ['/story-clean', 'Story Clean', IC.film], ['/stiker-suara', 'Stiker Suara', IC.wave],
    ['/docs', 'Docs', IC.book], ['/bot', 'Bot', IC.bot]
  ];
  document.getElementById('nav').innerHTML = navItems.map(([h, t, i]) => `<a href="#${h}" data-r="${h}">${svg(i)}<span>${t}</span></a>`).join('');
  document.getElementById('navx').innerHTML = `<a href="${esc(CFG.communityUrl)}" target="_blank" rel="noopener noreferrer">${svg(IC.users)}<span>Komunitas</span></a><a href="${esc(CFG.contactUrl)}" target="_blank" rel="noopener noreferrer">${svg(IC.chat)}<span>Hubungi pemilik</span></a>`;

  /* ---------- status server dan bot ---------- */
  const ST = { data: null, fail: false };
  async function loadStatus() {
    try { const r = await fetch('/api/upload?a=status', { cache: 'no-store' }); const j = await r.json(); ST.data = j && j.ok ? j : null; ST.fail = !ST.data; }
    catch (e) { ST.data = null; ST.fail = true; }
    paintStatus();
  }
  function pillState() {
    if (ST.fail) return ['off', 'server tidak terjangkau'];
    if (!ST.data) return ['', 'memeriksa status...'];
    if (ST.data.botOnline) return ['on', CFG.name.toLowerCase() + ' online'];
    return ['half', 'web online, bot belum terdeteksi'];
  }
  function paintStatus() {
    const [s, t] = pillState();
    document.querySelectorAll('[data-pill]').forEach((p) => { p.dataset.s = s; p.querySelector('span:last-child').textContent = t; });
    const k = document.getElementById('botkv');
    if (k && ST.data) {
      const d = ST.data, row = (a, b, v) => `<div><span>${a}</span><b data-v="${v}">${b}</b></div>`;
      k.innerHTML = row('Bot WhatsApp', d.botOnline ? 'Online' : d.botAgo === null ? 'Belum pernah terdeteksi' : 'Terakhir terlihat ' + (d.botAgo >= 60 ? Math.round(d.botAgo / 60) + ' menit' : d.botAgo + ' detik') + ' lalu', d.botOnline ? 'ok' : 'mid')
        + row('Penyimpanan file (Blob)', d.storage ? 'Terhubung' : 'Belum diatur', d.storage ? 'ok' : 'no')
        + row('Database kode (Redis)', d.redis ? 'Terhubung' : 'Belum diatur (kode hanya di memori)', d.redis ? 'ok' : 'mid')
        + row('Kode akses unggahan', d.accessCode ? 'Aktif' : 'Terbuka', 'ok');
    } else if (k && ST.fail) k.innerHTML = '<div><span>Server</span><b data-v="no">Tidak terjangkau</b></div>';
  }
  const pill = () => `<div class="pill" data-pill data-s=""><span class="dot"></span><span>memeriksa status...</span></div>`;

  /* ---------- halaman ---------- */
  const faq = [
    ['Apakah gratis?', 'Ya. Tidak ada biaya per pemakaian dan tidak perlu akun.'],
    ['Berapa lama kode berlaku?', 'Sepuluh menit, dan hanya bisa dipakai sekali. Setelah itu file yang kamu unggah ikut dihapus dari server.'],
    ['Apakah video saya dikompres?', 'Story Clean menjaga kualitas dan ukuran file sedekat mungkin dengan aslinya. Bila format aslinya tidak aman untuk WhatsApp, bot mengubahnya ke H.264 dengan bitrate yang sama.'],
    ['Kenapa harus lewat bot?', 'Pengolahan memakai ffmpeg di server bot, lalu hasilnya dikirim langsung ke chat WhatsApp kamu supaya bisa dijadikan status atau dikirim ke teman.']
  ];
  const pages = {
    '/': {
      title: 'Beranda',
      html: () => `<section class="hero">${pill()}
<h1>Status HD dan Stiker Bersuara, Tanpa Ribet.</h1>
<p class="lead">Unggah file dari browser, ambil kodenya, lalu kirim ke bot <b>${esc(CFG.name)}</b> di WhatsApp. Hasilnya dibalas bot langsung di chat.</p>
<div class="cta"><a class="b w" href="#/story-clean">Mulai Sekarang</a><a class="b" href="${esc(CFG.communityUrl)}" target="_blank" rel="noopener noreferrer">${svg(IC.users)}Bergabung Komunitas</a></div></section>
<section class="sec"><h2>Dua alat, satu bot</h2><div class="cards">
<a class="card" href="#/story-clean"><h3>Story Clean</h3><p>Video atau foto jadi siap status tanpa turun kualitas.</p><ul><li>Video sampai 100 MB, tanpa batas durasi</li><li>Ukuran dan kualitas dijaga seperti aslinya</li><li>Unggahan bisa disambung bila sinyal putus</li></ul><span class="go">Buka Story Clean</span></a>
<a class="card" href="#/stiker-suara"><h3>Stiker Suara</h3><p>Stiker dari video, GIF, atau foto, lengkap dengan suaranya.</p><ul><li>Bentuk persegi, membulat, atau bulat</li><li>Potong video sampai 25 detik dan atur zoom</li><li>Suara dari video atau file MP3</li></ul><span class="go">Buka Stiker Suara</span></a></div></section>
<section class="sec"><h2>Cara kerja</h2><ol class="steps"><li><div><b>Unggah di web</b><span>Pilih file dan atur hasilnya di halaman alat.</span></div></li><li><div><b>Ambil kode</b><span>Web memberi kode seperti STY-8K4M2P atau STC-8K4M2P.</span></div></li><li><div><b>Kirim ke bot</b><span>Ketuk tombol WhatsApp, kode sudah terisi. Bot membalas dengan hasilnya.</span></div></li></ol></section>
<section class="sec"><h2>Pertanyaan umum</h2>${faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</section>`
    },
    '/docs': {
      title: 'Docs',
      html: () => `<div class="pg doc"><h1>Docs</h1><p class="lead">Panduan pemakaian dan ringkasan API untuk yang ingin menyambungkan bot sendiri.</p>
<h2>Story Clean</h2><ol><li>Buka halaman Story Clean, pilih video (maks 100 MB) atau foto (maks 50 MB).</li><li>Tekan Lanjutkan. Video diunggah per bagian 4 MB, jadi unggahan yang terputus bisa disambung.</li><li>Salin kode <code>STY-XXXXXX</code> atau ketuk tombol WhatsApp.</li><li>Kirim kode ke bot, atau pakai perintah <code>${P}sty STY-XXXXXX</code>. Cek antrean dengan <code>${P}sty antrean</code>.</li></ol>
<h2>Stiker Suara</h2><ol><li>Pilih video, GIF, atau foto (maks 50 MB).</li><li>Atur zoom, bentuk, dan geser gambar. Untuk video, pilih bagian yang dipotong (maks 25 detik).</li><li>Pilih suara: suara asli video, atau tambah audio MP3, M4A, atau WAV. Foto dan GIF wajib memakai audio.</li><li>Tekan Buat stiker suara, lalu kirim kode <code>STC-XXXXXX</code> ke bot. Bot membalas dengan stiker, lalu suaranya sebagai pesan suara.</li></ol>
<h2>Aturan</h2><ul><li>Kode berlaku 10 menit dan sekali pakai.</li><li>File yang diunggah dihapus otomatis 10 menit setelah kode dibuat.</li><li>Pembatasan: 15 kode per jam per alamat IP untuk tiap alat.</li></ul>
<h2>API</h2><p>Semua lewat satu alamat: <code>/api/upload</code>.</p><div class="tblw"><table class="tbl"><thead><tr><th>Permintaan</th><th>Fungsi</th></tr></thead><tbody>
<tr><td><code>POST /api/upload</code></td><td>Unggah berkas kecil (maks 4,3 MB). Jenis dicek dari isi berkas.</td></tr>
<tr><td><code>POST ?part=1&amp;i=0&amp;n=5</code></td><td>Unggah satu bagian video besar (Story Clean).</td></tr>
<tr><td><code>POST ?a=token</code></td><td>Token unggah langsung ke Vercel Blob (maks 100 MB).</td></tr>
<tr><td><code>POST ?sty=new</code> / <code>?stc=new</code></td><td>Buat kode Story Clean / Stiker Suara.</td></tr>
<tr><td><code>GET ?sty=get&amp;code=…</code> / <code>?stc=get&amp;code=…</code></td><td>Bot mengambil data kode (sekali pakai). Header <code>x-bot-key</code> wajib bila STC_BOT_KEY diisi.</td></tr>
<tr><td><code>GET ?sty=peek&amp;code=…</code></td><td>Cek kode tanpa memakainya (untuk antrean).</td></tr>
<tr><td><code>GET ?sty=sweep</code></td><td>Hapus file yang sudah lewat 10 menit.</td></tr>
<tr><td><code>GET ?a=status</code></td><td>Status server dan denyut bot.</td></tr></tbody></table></div>
<h3>Balasan ?stc=get</h3><pre>{ "ok": true, "code": "STC-8K4M2P",
  "visual": { "url": "…", "kind": "video", "start": 2, "dur": 8 },
  "audio":  { "url": "…", "start": 0, "dur": 8 } | null,
  "params": { "shape": "bulat", "zoom": 1.5, "px": 0.4, "py": 0.5, "volume": 1 },
  "pack": "KucingHytam", "author": "KucingHytam Bot" }</pre></div>`
    },
    '/bot': {
      title: 'Bot',
      html: () => `<div class="pg doc"><h1>Bot</h1><p class="lead">Status layanan dan cara memakai bot ${esc(CFG.name)} di WhatsApp.</p>
<div class="kv" id="botkv"></div>
<div class="cta" style="margin-top:22px"><a class="b w sm" target="_blank" rel="noopener noreferrer" href="https://wa.me/${esc(String(CFG.botNumber).replace(/\D/g, ''))}">Buka chat bot</a></div>
<h2>Perintah</h2><div class="tblw"><table class="tbl"><thead><tr><th>Kirim</th><th>Hasil</th></tr></thead><tbody>
<tr><td><code>STY-XXXXXX</code> atau <code>${P}sty STY-XXXXXX</code></td><td>Video atau foto Story Clean, siap jadi status.</td></tr>
<tr><td><code>${P}sty antrean</code></td><td>Lihat jumlah proses yang sedang berjalan dan menunggu.</td></tr>
<tr><td><code>STC-XXXXXX</code> atau <code>${P}stc STC-XXXXXX</code></td><td>Stiker bersuara dari Stiker Suara.</td></tr></tbody></table></div>
<p>Kode boleh dikirim lewat chat pribadi ke bot atau di grup tempat bot berada. Kode yang sudah dipakai atau lewat 10 menit akan ditolak.</p></div>`,
      after: () => paintStatus()
    }
  };

  function toolPage(id) {
    const t = KH.tools.find((x) => x.id === id);
    return { title: t.name, html: () => `<div class="pg"><h1>${esc(t.name)}</h1><p class="lead">${esc(t.desc)}</p><div class="tool" id="tool">${t.html()}</div></div>`, after: () => t.init(document.getElementById('tool')) };
  }
  KH.tools.forEach((t) => { pages['/' + t.id] = toolPage(t.id); });

  /* ---------- router ---------- */
  function route() {
    clearInterval(KH._tt);
    let p = (location.hash || '#/').slice(1) || '/';
    if (p.length > 1) p = p.replace(/\/+$/, '');
    const pg = pages[p] || pages['/'];
    if (!pages[p]) history.replaceState(null, '', '#/');
    view.innerHTML = typeof pg.html === 'function' ? pg.html() : pg.html;
    document.title = (pg.title === 'Beranda' ? CFG.name : pg.title + ' | ' + CFG.name);
    const cur = pages[p] ? p : '/';
    document.querySelectorAll('#nav a').forEach((a) => (a.dataset.r === cur ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
    if (drawer.classList.contains('on')) menu(false);
    scrollTo(0, 0);
    if (pg.after) pg.after();
    paintStatus();
    view.focus({ preventScroll: true });
  }
  addEventListener('hashchange', route);
  route();
  loadStatus();
  setInterval(loadStatus, 60000);
})();
