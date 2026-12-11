# KucingHytam (website + sistem)

Website dua alat: **Story Clean** (video/foto HD siap status) dan **Stiker Suara** (stiker dari video/GIF/foto plus suaranya).
Alurnya: **browser unggah file → server membuat KODE → kode dikirim ke bot WhatsApp → bot mengambil kode lewat API, mengolah dengan ffmpeg, dan membalas hasilnya.**
Tampilan bergaya neobrutalism modern (garis tebal, bayangan keras, warna aksen per alat) dengan tombol ganti tema terang/gelap.

## Isi proyek

```
public/            situs statis (index.html, css/app.css, js/*.js, config.js, cat.svg, logo.svg)
api/upload.js      satu-satunya fungsi serverless (router unggahan, token, status, ?sty=, ?stc=)
api/_sty.js        Story Clean: kode STY-XXXXXX, jadwal hapus file 10 menit
api/_stc.js        Stiker Suara: kode STC-XXXXXX, validasi pengaturan potong/zoom/bentuk
api/_redis.js      klien Upstash Redis (REST, tanpa paket tambahan)
api/_rate.js       pembatas laju per IP
api/_http.js       penjaga satu-asal, kode akses opsional, pembaca body
api/_bot.js        kunci bot + denyut bot (lampu "online" di web)
bot/storyclean.js  plugin bot: .sty / kode STY-XXXXXX (dari zip kamu, alamat diganti ke situs ini)
bot/stikersuara.js plugin bot: .stc / kode STC-XXXXXX (baru; ffmpeg -> stiker WebP + pesan suara)
tests/             25 tes (node --test)
vercel.json  package.json  .env.example
```

## Pasang di Vercel

1. Unggah isi zip ini ke repo GitHub (file langsung di root repo), lalu **Import** di Vercel. Framework: *Other*. Tidak perlu build command.
2. Di tab **Storage**, buat **Blob** dan hubungkan ke proyek (mengisi `BLOB_READ_WRITE_TOKEN` otomatis).
3. Buat **Upstash Redis** dari Marketplace dan hubungkan (mengisi `UPSTASH_REDIS_REST_URL` dan `UPSTASH_REDIS_REST_TOKEN`).
4. Tambah env `STC_BOT_KEY` = kata sandi acak panjang (nilai yang sama dipasang di server bot). Opsional: `ACCESS_CODE` bila ingin membatasi pembuatan kode.
5. Deploy. Status situs dan denyut bot terlihat lewat lampu di beranda, dan lewat `GET /api/upload?a=status`.

Tanpa Redis, kode hanya disimpan di memori satu instance dan akan hilang/tidak terbaca antar-instance. Itu cukup untuk uji lokal saja.

## Ubah pengaturan situs

Semua di `public/config.js`: nomor bot (tombol "Kirim kode ke bot WhatsApp" membuka chat dengan kode sudah terisi), tautan grup (opsional, bila diisi tombol membuka grup), tautan komunitas, kontak pemilik, dan awalan perintah.

## Pasang plugin bot

1. Salin `bot/storyclean.js` dan `bot/stikersuara.js` ke folder plugin bot (format sama dengan plugin Ichigo/OURIN kamu). Server bot butuh **ffmpeg + ffprobe**.
2. Env di server bot:
   - `KUCING_SITE` = alamat situs, mis. `https://kucinghytam.vercel.app` (tanpa garis miring di akhir)
   - `STC_BOT_KEY` = sama persis dengan di Vercel
   - Opsional Stiker Suara: `STC_MAX_ANIM` (detik animasi stiker, bawaan 10), `STC_MAX_QUEUE`, `STC_TMP_DIR`
3. Agar kode tanpa awalan (cukup kirim `STY-8K4M2P` / `STC-8K4M2P`) dikenali, panggil dari `handler.js` bot, sama seperti pola `handleStyCode` yang sudah ada:
   `await handleStyCode(m, sock)` dan `await handleStcCode(m, sock)` (diekspor dari masing-masing plugin).
4. Bot memanggil `?sty=sweep` tiap menit; itulah yang membuat lampu di web jadi hijau.

## Catatan penting

- **Suara stiker**: stiker WhatsApp tidak bisa memuat suara di dalam berkasnya. Bot mengirim stiker, lalu suaranya sebagai pesan suara (opus) tepat sesudahnya. Animasi stiker dibatasi 10 detik (ukuran stiker WhatsApp maks ±500 KB); suara tetap memakai durasi penuh potongan.
- Kode berlaku 10 menit, sekali pakai. File unggahan dihapus 10 menit setelah kode dibuat (jadwal di Redis, dibersihkan oleh bot tiap menit dan cron harian `vercel.json`).
- Batas: video 100 MB (Story Clean), media Stiker Suara 50 MB, audio maks 5 menit, 15 kode per jam per IP.
- Tidak ada login/akun. Perlindungan: batas laju per IP, pengecekan jenis berkas dari isinya, hanya alamat Blob milik sendiri yang diterima, kunci bot lewat header.
- Dibanding sumber `malik-tools-v682`: modul `_auth`, `_store` (login, blokir akun) dan Supabase tidak dibawa; penyimpanan memakai Vercel Blob saja.

## Uji

```
npm test
```
Tes mencakup API (unggahan, kode, kunci bot, rate limit, jadwal hapus) dan fungsi murni bot (filter stiker, penulisan pack ke WebP). Yang belum bisa diuji dari sini: unggahan ke Vercel Blob sungguhan, pengiriman WhatsApp, dan tampilan di browser sungguhan.
