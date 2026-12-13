# KucingHytam (website + sistem)

Website dua alat: **Story Clean** (video/foto HD siap status) dan **Stiker Suara** (stiker dari video/GIF/foto plus suaranya).
Alurnya: **browser unggah file → server membuat KODE → kode dikirim ke bot WhatsApp → bot mengambil kode lewat API, mengolah dengan ffmpeg, dan membalas hasilnya.**
Tampilan "mata kucing di kegelapan": hitam pekat datar, garis tipis, satu aksen merah mata kucing, tanpa gradasi dan tanpa bayangan. Ada tombol ganti tema terang/gelap. Huruf: Bricolage Grotesque (judul) dan Plus Jakarta Sans (isi).

## Isi proyek

```
public/            situs statis (index.html, 404.html, css/app.css, js/*.js, config.js, cat.svg, logo.svg)
                   metadata: og-image.png, apple-touch-icon.png, icon-*.png, site.webmanifest, robots.txt, sitemap.xml
api/upload.js      satu-satunya fungsi serverless (router unggahan, token, status, ?sty=, ?stc=)
api/_sty.js        Story Clean: kode STY-XXXXXX, jadwal hapus file 10 menit
api/_stc.js        Stiker Suara: kode STC-XXXXXX, validasi pengaturan potong/zoom/bentuk
api/_redis.js      klien Upstash Redis (REST, tanpa paket tambahan)
api/_rate.js       pembatas laju per IP
api/_http.js       penjaga satu-asal, kode akses opsional, pembaca body
api/_bot.js        kunci bot + denyut bot (lampu "online" di web)
bot/storyclean.js  plugin bot: .sty / kode STY-XXXXXX (dari zip kamu, alamat diganti ke situs ini)
bot/stikersuara.js plugin bot alternatif (mandiri). Bot KucingHytam yang sudah ada memakai plugins/sticker/stc.js
tests/             29 tes (node --test)
vercel.json  package.json  .env.example
```

## Pasang di Vercel

1. Unggah isi zip ini ke repo GitHub (file langsung di root repo), lalu **Import** di Vercel. Framework: *Other*. Tidak perlu build command.
2. Di tab **Storage**, buat **Blob** dan hubungkan ke proyek (mengisi `BLOB_READ_WRITE_TOKEN` otomatis).
3. Buat **Upstash Redis** dari Marketplace dan hubungkan (mengisi `UPSTASH_REDIS_REST_URL` dan `UPSTASH_REDIS_REST_TOKEN`).
4. Tambah env `STC_BOT_KEY` = kata sandi acak panjang (nilai yang sama dipasang di server bot). Opsional: `ACCESS_CODE` bila ingin membatasi pembuatan kode.
5. Deploy. Status situs dan denyut bot terlihat lewat lampu di beranda, dan lewat `GET /api/upload?a=status`.

Tanpa Redis, kode hanya disimpan di memori satu instance dan akan hilang/tidak terbaca antar-instance. Itu cukup untuk uji lokal saja.

## Beranda

Beranda (`pages['/']` di `public/js/app.js`, gaya di akhir `public/css/app.css`) sengaja singkat: hero (sepasang mata kucing yang pupilnya mengikuti kursor atau jari, judul, dua tombol alat, status bot), tiga langkah cara kerja, pembanding kualitas Story Clean (ilustrasi SVG, bukan hasil asli), demo bentuk Stiker Suara, tiga pertanyaan singkat, lalu ajakan penutup dengan tombol Bagikan, Komunitas, dan Traktir jajan. Log pembaruan ada di halaman Tentang. Semua ilustrasi dari SVG/CSS tanpa gambar tambahan. Naikkan `?v=` di `index.html` setiap mengubah CSS/JS agar cache browser diperbarui.

## Domain dan SEO

Alamat `https://kucinghytam.biz.id` dipakai di `public/index.html` (canonical, og:url, og:image, twitter:image), `public/robots.txt`, dan `public/sitemap.xml`. **Ganti** bila domainnya berubah. Pratinjau link di WhatsApp/Facebook memakai `public/og-image.png` (1200x630) dan baru terbaca bila alamat gambarnya bisa dibuka publik.

Situs memakai router hash (`#/tentang`, dst.), jadi mesin pencari hanya mengindeks beranda. Itu sebabnya sitemap hanya berisi satu alamat.

## Ubah pengaturan situs

Semua di `public/config.js`: nomor bot (tombol "Kirim kode ke bot WhatsApp" membuka chat dengan kode sudah terisi), tautan grup (opsional, bila diisi tombol membuka grup), tautan komunitas, kontak pemilik, dan awalan perintah.

## Pasang plugin bot

1. Untuk bot KucingHytam: ganti `plugins/tools/storyclean.js` (dari `bot/storyclean.js`) dan `plugins/sticker/stc.js` (versi yang sudah dipatch, lihat paket patch bot). `bot/stikersuara.js` hanya untuk bot lain yang belum punya plugin stiker suara. Server bot butuh **ffmpeg + ffprobe**.
2. Env di server bot:
   - `KUCING_SITE` = alamat situs, mis. `https://kucinghytam.biz.id` (tanpa garis miring di akhir)
   - `STC_BOT_KEY` = sama persis dengan di Vercel
   - Opsional Stiker Suara: `STC_MAX_ANIM` (detik animasi stiker, bawaan 10), `STC_MAX_QUEUE`, `STC_TMP_DIR`
3. Agar kode tanpa awalan (cukup kirim `STY-8K4M2P` / `STC-8K4M2P`) dikenali, panggil dari `handler.js` bot, sama seperti pola `handleStyCode` yang sudah ada:
   `await handleStyCode(m, sock)` dan `await handleStcCode(m, sock)` (diekspor dari masing-masing plugin).
4. Bot memanggil `?sty=sweep` tiap menit; itulah yang membuat lampu di web jadi hijau.

## Status langsung

Setelah kode dibuat, halaman memeriksa `?a=progress` tiap 3 detik (berhenti saat tab disembunyikan atau status akhir). Server menandai `waiting` saat kode dibuat dan `processing` saat bot mengambil kode; plugin bot melaporkan antrean (`queued` + urutan), tahap, `done`, dan `failed` lewat `POST ?a=progress`. **Plugin bot harus diperbarui** (`plugins/tools/storyclean.js` dan `plugins/sticker/stc.js`) agar antrean dan status selesai muncul di web. Tanpa itu web tetap jalan, hanya menampilkan "menunggu" lalu "diproses". Lampu status bot di beranda diperbarui tiap 10 detik.

## Catatan penting

- **Suara stiker**: plugin `stc.js` di bot memakai pustaka saudio2, jadi bot mengirim satu stiker yang membawa suaranya. Animasi stiker dibatasi sekitar 8 detik dan ukurannya dijaga di bawah ±500 KB. (`bot/stikersuara.js` yang mandiri mengirim stiker lalu pesan suara, dan animasinya 10 detik.)
- Kode berlaku 10 menit, sekali pakai. File unggahan dihapus 10 menit setelah kode dibuat (jadwal di Redis, dibersihkan oleh bot tiap menit dan cron harian `vercel.json`).
- Batas: video 100 MB (Story Clean), media Stiker Suara 50 MB, audio maks 5 menit, 15 kode per jam per IP.
- Tidak ada login/akun. Perlindungan: batas laju per IP, pengecekan jenis berkas dari isinya, hanya alamat Blob milik sendiri yang diterima, kunci bot lewat header.
- Dibanding sumber `malik-tools-v682`: modul `_auth`, `_store` (login, blokir akun) dan Supabase tidak dibawa; penyimpanan memakai Vercel Blob saja.

## API

Semua lewat `/api/upload`:

| Permintaan | Fungsi |
| --- | --- |
| `POST /api/upload` | Unggah berkas kecil (maks 4,3 MB), jenis dicek dari isi berkas |
| `POST ?part=1&i=0&n=5` | Unggah satu bagian video besar (Story Clean) |
| `POST ?a=token` | Token unggah langsung ke Vercel Blob (maks 100 MB) |
| `POST ?sty=new` / `?stc=new` | Buat kode Story Clean / Stiker Suara |
| `GET ?sty=get&code=…` / `?stc=get&code=…` | Bot mengambil data kode (sekali pakai); header `x-bot-key` wajib bila `STC_BOT_KEY` diisi |
| `GET ?sty=peek&code=…` | Cek kode tanpa memakainya |
| `GET ?sty=sweep` | Hapus file yang sudah lewat 10 menit |
| `GET ?a=status` | Status server dan denyut bot |
| `GET ?a=progress&code=…` | Status satu kode untuk web: `waiting`, `queued` (dengan `pos`), `processing` (dengan `stage`), `done`, `failed`, `expired` |
| `POST ?a=progress` | Bot melaporkan status: `{ code, s, pos?, stage? }`, header `x-bot-key` wajib bila `STC_BOT_KEY` diisi |

## Uji

```
npm test
```
Tes mencakup API (unggahan, kode, kunci bot, rate limit, jadwal hapus) dan fungsi murni bot (filter stiker, penulisan pack ke WebP). Yang belum bisa diuji dari sini: unggahan ke Vercel Blob sungguhan, pengiriman WhatsApp, dan tampilan di browser sungguhan.

## Penghitung pengunjung

Footer menampilkan jumlah pengunjung unik, total kunjungan, dan kunjungan hari ini (WIB). Dicatat sekali per sesi browser lewat `POST /api/upload?a=visit`, dibaca lewat `GET /api/upload?a=visits`. Data disimpan di Upstash Redis (tanpa Redis, angka hanya hidup di memori dan akan reset). Yang disimpan hanya angka dan hash HyperLogLog, bukan IP. Bot dan crawler tidak dihitung. Env opsional: `VISIT_SALT`.

## Bagian iseng
- Beranda: tombol **Elus kucingnya** (hitungan disimpan di browser, kunci `kh-pet`), pupil mata menyipit, balasan acak, dan kalimat khusus di elusan ke 1, 10, 25, 50, dan kelipatan 100. Daftar kalimat ada di `after()` halaman `/` di `public/js/app.js`.
- Ketuk logo 5 kali cepat: hujan cakar (mati otomatis bila perangkat memilih kurangi animasi).
- Footer: satu kalimat acak (`Q` di `app.js`). Halaman 404 dibuat jenaka. Teks salin dan status kode ikut dibuat lucu.
- Story Clean: kalimat jenaka bergantian tiap 3,5 detik saat menunggu (`KH.WAIT` dan `KH.rot` di `core.js`).

## Story Clean: perubahan terbaru
- Pratinjau layar status 9:16 (bingkai ponsel) yang langsung berubah mengikuti pilihan Ukuran asli / Blur / Potong. Berjalan di browser, file belum diunggah.
- Seret dan lepas file ke kotak unggah (desktop), plus durasi video tampil di kartu info.
- Kode STY yang masih berlaku disimpan di browser (`kh.sty`, maks 3). Muncul lagi di halaman bila tab tertutup, dengan tombol Salin dan WhatsApp. Otomatis hilang bila kedaluwarsa atau sudah diambil bot (dicek lewat `?a=progress`).
- Perbaikan: unggah foto sebelumnya selalu gagal karena fungsi `prepare()` tidak ada. Kini foto besar atau HEIC dikecilkan jadi JPEG di browser.
- Pilihan tampilan: ukuran asli, penuh 9:16 (blur), penuh 9:16 (potong). Pilihan terakhir diingat di browser.
- `?sty=claim` (bot): menahan kode dan file selama antre, maks `STY_QUEUE_GRACE_MIN` menit sejak dibuat. Setelah bot mengambil kode, file dihapus paling lama 10 menit kemudian.
- Status antre di web menampilkan urutan dan perkiraan waktu.
- Batas laju bisa diatur: `RATE_STY_NEW`, `RATE_PART`.
