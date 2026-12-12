/* Cangkang situs: tema, menu samping, router hash, halaman. */
(function () {
  const root = document.documentElement, view = document.getElementById('view');
  const drawer = document.getElementById('drawer'), scrim = document.getElementById('scrim'), openBtn = document.getElementById('mn');
  const P = CFG.prefix;

  /* ---------- tema ---------- */
  const tc = () => { const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = root.dataset.theme === 'light' ? '#f7f7f8' : '#0a0a0b'; };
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
  document.getElementById('fl').innerHTML = infoItems.filter(([h]) => h !== '/dukung').map(([h, t]) => `<a href="#${h}">${t}</a>`).join('');
  const tabItems = [['/', 'Beranda', IC.home], ['/story-clean', 'Story', IC.film], ['/stiker-suara', 'Stiker', IC.wave], ...(CFG.qrisImage ? [['/dukung', 'Dukung', IC.heart]] : [])];
  document.getElementById('tabs').style.setProperty('--n', tabItems.length);
  document.getElementById('tabs').innerHTML = tabItems.map(link).join('');
  document.getElementById('fa').innerHTML = `<a class="b" href="${esc(CFG.communityUrl)}" target="_blank" rel="noopener noreferrer">${svg(IC.users)}Komunitas</a>` + (CFG.qrisImage ? `<a class="b w" href="#/dukung">${svg(IC.heart)}Dukung</a>` : '');
  document.getElementById('navx').innerHTML = `<a href="${esc(CFG.communityUrl)}" target="_blank" rel="noopener noreferrer">${svg(IC.users)}<span>Komunitas</span></a>`;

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
    ['13 Desember 2026', ['Beranda dirombak: contoh chat bot langsung di bagian atas.', 'Geser untuk membandingkan status biasa dengan Story Clean.', 'Coba bentuk stiker langsung dari beranda.', 'Tombol Bagikan ke teman.']],
    ['11 Desember 2026', ['Halaman baru: Dukung, berisi QRIS buat traktir jajan si pembuat.', 'Tombol Dukung di beranda dan menu.', 'Tampilan baru: gelap, minimalis, dan lebih rapi.', 'Bilah bawah di HP kini melayang.', 'Tombol menu dipindah ke bilah atas.', 'Halaman baru: Tentang, Bantuan, Privasi, dan Syarat.', 'Status kode kini tampil langsung: menunggu, antre, diproses, sampai selesai.', 'Lampu status bot diperbarui tiap 10 detik.']]
  ];
  // Gaya bagian Dukung dibawa bersama halamannya supaya selalu tampil, walau app.css di cache masih versi lama.
  const SUP_CSS = `<style>
.sup{display:flex;flex-direction:column;gap:16px;padding:22px;border:var(--bw) solid var(--edge);border-radius:14px;background:var(--bg2)}
.sup h2{font-size:1.3rem;font-weight:600}
.sup p{margin:8px 0 0;color:var(--mut);max-width:52ch}
@media(min-width:720px){.sup{flex-direction:row;align-items:center;justify-content:space-between}}
.qc{position:relative;width:100%;max-width:380px;margin:60px auto 0;padding:0 20px 18px;border:var(--bw) solid var(--edge);border-radius:24px;background:radial-gradient(120% 70% at 50% 0%,rgba(251,191,36,.13),transparent 62%),var(--bg2);text-align:center;display:grid;justify-items:center;gap:16px}
:root[data-theme=light] .qc{background:radial-gradient(120% 70% at 50% 0%,rgba(183,121,31,.14),transparent 62%),var(--bg2)}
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
.qc-img{position:relative;overflow:hidden;border-radius:10px;background:#fff;line-height:0;box-shadow:0 10px 36px rgba(251,191,36,.14)}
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
      w += `<rect x="${x}" y="${y}" width="${bw}" height="${h}" fill="#0d0d12"/>`;
      for (let yy = y + 7; yy < 164; yy += 9) for (let xx = x + 4; xx < x + bw - 4; xx += 7) if ((xx * 7 + yy * 13 + i * 5) % 5 > 1) w += `<rect x="${xx}" y="${yy}" width="3" height="4" fill="#fbbf24" opacity=".85"/>`;
    });
    let st = ''; for (let i = 0; i < 26; i++) st += `<circle cx="${(i * 47) % 318 + 2}" cy="${(i * 29) % 70 + 6}" r="${i % 4 ? .7 : 1.1}" fill="#fff" opacity=".7"/>`;
    return `<svg class="scn" viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="sk${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0e0b22"/><stop offset=".65" stop-color="#3b1d4a"/><stop offset="1" stop-color="#c2570c"/></linearGradient></defs><rect width="320" height="200" fill="url(#sk${id})"/>${st}<circle cx="262" cy="42" r="14" fill="#fde68a"/>${w}<rect y="170" width="320" height="30" fill="#07070a"/></svg>`;
  };
  const pages = {
    '/': {
      title: 'Beranda',
      html: () => `<section class="hero"><div class="hero-tx">${pill()}
<h1>Status WhatsApp tetap jernih. Stikernya bisa bersuara.</h1>
<p class="lead">Unggah file di sini, ambil kodenya, lalu kirim ke bot <b>${esc(CFG.name)}</b> di WhatsApp. Hasilnya dibalas langsung di chat kamu.</p>
<div class="cta"><a class="b w" href="#/story-clean">Mulai Sekarang</a><a class="b" href="${esc(CFG.communityUrl)}" target="_blank" rel="noopener noreferrer">${svg(IC.users)}Bergabung Komunitas</a></div>
<ul class="facts"><li>${svg(IC.check)}Gratis</li><li>${svg(IC.check)}Tanpa akun</li><li>${svg(IC.check)}File dihapus otomatis</li></ul></div>
<div class="ph" aria-hidden="true"><img class="ph-cat" src="/cat-dark.svg" alt="" width="92" height="92">
<div class="ph-top"><img src="/logo.svg" alt="" width="34" height="34"><div><b>${esc(CFG.name)}</b><span>online</span></div></div>
<div class="ph-chat">
<div class="m me" style="--d:.5s">STY-8K4M2P</div>
<div class="m bot" style="--d:1.3s">Kode diterima. Video kamu sedang dijernihkan.</div>
<div class="m bot m-vid" style="--d:2.3s"><div class="th">${scene('h')}<span class="pl">${svg(IC.play)}</span></div><p>Siap jadi status. Kualitas dijaga.</p></div>
<div class="m me" style="--d:3.6s">STC-5N7Q2R</div>
<div class="m bot m-stk" style="--d:4.5s"><img src="/cat-dark.svg" alt=""><div><div class="wv"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div><span>Stiker bersuara</span></div></div>
</div></div></section>
<section class="feat"><div class="tx"><h2>Status yang tidak pecah di WhatsApp</h2>
<p>Video yang diunggah langsung ke status sering jadi buram. Story Clean mengirim ulang videomu lewat bot dengan kualitas dan ukuran yang dijaga sedekat mungkin dengan aslinya.</p>
<ul><li>${svg(IC.check)}Video sampai 100 MB, tanpa batas durasi</li><li>${svg(IC.check)}Pilih ukuran asli atau pas layar 9:16</li><li>${svg(IC.check)}Unggahan bisa disambung bila sinyal putus</li></ul>
<a class="b w" href="#/story-clean">Buka Story Clean</a></div>
<div class="demo"><div class="cmp" id="cmp"><div class="sharp">${scene('a')}</div><div class="soft">${scene('b')}</div><i class="cmp-h"></i><span class="cmp-t l">Status biasa</span><span class="cmp-t r">Story Clean</span><input type="range" min="0" max="100" value="50" aria-label="Geser untuk membandingkan status biasa dengan Story Clean"></div>
<p class="demo-cap">Ilustrasi efek buram saat video dikompres. Geser untuk membandingkan.</p></div></section>
<section class="feat rev"><div class="tx"><h2>Stiker dengan suara ikut terkirim</h2>
<p>Ubah video, GIF, atau foto jadi stiker, lalu tambahkan suara dari videonya atau dari file audio. Bot mengirim satu stiker yang membawa suaranya.</p>
<ul><li>${svg(IC.check)}Bentuk persegi, membulat, atau bulat</li><li>${svg(IC.check)}Potong video sampai 25 detik dan atur zoom</li><li>${svg(IC.check)}Suara dari video atau file MP3, M4A, WAV</li></ul>
<a class="b w" href="#/stiker-suara">Buka Stiker Suara</a></div>
<div class="demo"><div class="stk"><div class="stk-pv" id="spv" data-s="rd"><img src="/cat-dark.svg" alt="Contoh stiker kucing hitam"></div>
<div class="seg" id="sseg" role="group" aria-label="Bentuk stiker"><button type="button" data-s="sq" aria-pressed="false">Persegi</button><button type="button" data-s="rd" aria-pressed="true">Membulat</button><button type="button" data-s="ci" aria-pressed="false">Bulat</button></div>
<div class="stk-snd"><div class="wv" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>Suara ikut terkirim bersama stiker</div></div></div></section>
<section class="sec"><h2>Cara kerja</h2><ol class="steps"><li><div><b>Unggah di web</b><span>Pilih file dan atur hasilnya di halaman alat.</span></div></li><li><div><b>Ambil kode</b><span>Web memberi kode seperti <code>STY-8K4M2P</code> atau <code>STC-8K4M2P</code>.</span></div></li><li><div><b>Kirim ke bot</b><span>${CFG.groupUrl?'Ketuk tombol WhatsApp untuk masuk ke grup, tempel kodenya, lalu kirim. Bot membalas dengan hasilnya.':'Ketuk tombol WhatsApp, kode sudah terisi. Bot membalas dengan hasilnya.'}</span></div></li></ol></section>
<section class="sec"><h2>Aman dan tanpa ribet</h2><div class="trust">
<div><b>Gratis, tanpa akun</b><span>Tidak ada biaya per pemakaian, tidak ada iklan, tidak perlu daftar.</span></div>
<div><b>File dihapus otomatis</b><span>Kode berlaku 10 menit dan sekali pakai. File yang kamu unggah ikut dihapus.</span></div>
<div><b>Hasil langsung di chat</b><span>Bot membalas ke WhatsApp kamu, jadi bisa langsung dijadikan status atau dikirim ke teman.</span></div>
<div><b>Status bisa dicek</b><span>Lampu di atas menunjukkan apakah bot sedang online, dan status kode tampil langsung.</span></div></div></section>
<section class="sec"><h2>Pertanyaan singkat</h2>${faq.slice(0, 4).map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}<a class="more" href="#/bantuan">Lihat semua bantuan</a></section>
<section class="fin"><img src="/logo.svg" alt="" width="64" height="64"><h2>Coba sekarang, tidak perlu daftar</h2><p>Pilih file, ambil kode, kirim ke bot. Selesai di chat WhatsApp kamu.</p>
<div class="cta"><a class="b w" href="#/story-clean">Mulai Sekarang</a><a class="b" href="#/stiker-suara">Buat Stiker Suara</a></div>
<button type="button" class="sh" id="shr">${svg(IC.share)}<span>Bagikan ke teman</span></button></section>
${CFG.qrisImage ? `${SUP_CSS}<section class="sec"><div class="sup"><div><h2>Suka? Traktir jajan dong</h2><p>${esc(CFG.name)} gratis dan dirawat sendirian. Dukunganmu bikin update berikutnya makin semangat dibuat.</p></div><a class="b w" href="#/dukung">${svg(IC.heart)}Dukung via QRIS</a></div></section>` : ''}
<section class="sec"><h2>Diperbarui</h2>${updates.map(([d, l], n) => `<details${n ? '' : ' open'}><summary>${esc(d)}</summary><ul class="log">${l.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></details>`).join('')}</section>`,
      after: () => {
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
<h2>Komunitas</h2><p>Kabar terbaru ada di <a href="${esc(CFG.communityUrl)}" target="_blank" rel="noopener noreferrer">saluran WhatsApp</a>.</p></div>`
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
    clearInterval(KH._tt); clearInterval(KH._pt);
    let p = (location.hash || '#/').slice(1) || '/';
    if (p.length > 1) p = p.replace(/\/+$/, '');
    const pg = pages[p] || pages['/'];
    if (!pages[p]) history.replaceState(null, '', '#/');
    view.innerHTML = typeof pg.html === 'function' ? pg.html() : pg.html;
    document.title = (pg.title === 'Beranda' ? CFG.name : pg.title + ' | ' + CFG.name);
    const cur = pages[p] ? p : '/';
    document.querySelectorAll('#fl a').forEach((a) => (a.getAttribute('href') === '#' + cur ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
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
