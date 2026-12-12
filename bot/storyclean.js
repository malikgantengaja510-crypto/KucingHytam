import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { title, box, ok, bad, queued, bar, mbText } from '../src/ui.js'

const pluginConfig = {
    name: 'storyclean',
    alias: ['sty', 'storyhd', 'sc'],
    category: 'tools',
    description: 'Proses video/foto dari web Story Clean (KucingHytam) jadi HD untuk status WhatsApp',
    usage: '.sty <kode STY-XXXXXX>',
    example: '.sty STY-8K4M2P',
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    isAdmin: false,
    isBotAdmin: false,
    cooldown: 5,
    energi: 0,
    isEnabled: true
}

const run = promisify(execFile)
// Env: STORY_PRESET, STORY_THREADS, STORY_SEND (video/doc/small), STORY_TMP_DIR
const PRESET = process.env.STORY_PRESET || 'superfast'
const THREADS = process.env.STORY_THREADS || '0'
const SEND = process.env.STORY_SEND || 'video'
const SEND_DOC = SEND === 'doc'
// JANGAN pakai folder 'tmp'/'temp': ichigo-temp-cleaner menghapusnya di tengah proses.
const TMP_BASE = process.env.STORY_TMP_DIR || path.join(process.cwd(), 'data', 'story-work')
const ffTail = (e, n = 3) => String(e?.stderr || e?.message || '').split('\n').map(x => x.trim()).filter(Boolean).slice(-n).join(' | ')
const freeMB = async (dir) => { try { const st = await fs.statfs(dir); return Math.floor((st.bavail * st.bsize) / 1048576) } catch { return null } }

// Kirim video tanpa kompres ulang library: enkripsi + upload file asli, lalu relayMessage. Matikan dengan STORY_RAW=0.
export async function sendRawVideo(sock, chat, m, buf, { caption, file, dir, seconds, deps, mentions } = {}) {
    const B = deps || await import('ichigo')
    const enc = await B.encryptedStream(buf, 'video', { logger: sock.logger })
    const tmpThumb = path.join(dir, 'thumb.jpg')
    let jpegThumbnail, width, height, thumbErr = ''
    try {
        const { stdout } = await run('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height:stream_side_data=rotation', '-of', 'json', file])
        const st = (JSON.parse(stdout).streams || [])[0] || {}
        width = st.width; height = st.height
        const rot = Math.abs(Number((st.side_data_list || [])[0]?.rotation || 0))
        if (rot === 90 || rot === 270) [width, height] = [height, width]
    } catch (e) { thumbErr = 'ffprobe: ' + ffTail(e, 1) }
    for (const ss of ['0.5', '0']) {
        try {
            await run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-ss', ss, '-i', file, '-frames:v', '1', '-vf', 'scale=96:-2,format=yuvj420p', '-q:v', '8', '-strict', 'unofficial', tmpThumb], { timeout: 60000 })
            jpegThumbnail = await fs.readFile(tmpThumb)
            if (jpegThumbnail?.length > 500) break
            jpegThumbnail = undefined
        } catch (e) { thumbErr = 'ffmpeg: ' + ffTail(e, 1) }
    }
    if (!jpegThumbnail) {
        try {
            await fs.rm(tmpThumb, { force: true }).catch(() => {})
            await run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', file, '-frames:v', '1', '-vf', 'scale=96:-2', '-q:v', '8', '-pix_fmt', 'yuvj420p', '-f', 'image2', '-c:v', 'mjpeg', tmpThumb], { timeout: 60000 })
            const t = await fs.readFile(tmpThumb)
            if (t?.length > 500) jpegThumbnail = t
        } catch (e) { thumbErr += ' | cadangan: ' + ffTail(e, 1) }
    }
    if (jpegThumbnail) thumbErr = ''
    try {
        // Dukung library baru (encFilePath) dan lama (encWriteStream / bodyPath)
        let src = enc.encFilePath || enc.encWriteStream
        if (Buffer.isBuffer(src)) src = (await import('node:stream')).Readable.from(src)
        if (!src && enc.bodyPath) src = (await import('node:fs')).createReadStream(enc.bodyPath)
        if (!src) throw new Error('encryptedStream tidak mengembalikan data (kunci: ' + Object.keys(enc).join(',') + ')')
        const up = await sock.waUploadToServer(src, { fileEncSha256B64: enc.fileEncSha256.toString('base64'), mediaType: 'video', timeoutMs: 600000 })
        const videoMessage = {
            url: up.mediaUrl, directPath: up.directPath, mediaKey: enc.mediaKey,
            fileEncSha256: enc.fileEncSha256, fileSha256: enc.fileSha256,
            fileLength: buf.length,
            mimetype: 'video/mp4', caption, seconds: Math.max(1, Math.round(seconds || 0)),
            // width/height tidak dikirim (default) supaya tombol unduh menampilkan ukuran MB, bukan "HD"
            ...(process.env.STORY_RAW_DIM === '1' && width ? { width, height } : {}), ...(jpegThumbnail ? { jpegThumbnail } : {}),
            mediaKeyTimestamp: Math.floor(Date.now() / 1000),
            ...(mentions?.length ? { contextInfo: { mentionedJid: mentions } } : {})
        }
        const full = B.generateWAMessageFromContent(chat, { videoMessage }, { userJid: sock.user?.id, quoted: m })
        await sock.relayMessage(chat, full.message, { messageId: full.key.id })
        full._raw = { thumb: !!jpegThumbnail, thumbKB: jpegThumbnail ? (jpegThumbnail.length / 1024).toFixed(1) : 0, thumbErr, width, height }
        return full
    } finally {
        if (enc.encFilePath) await fs.rm(enc.encFilePath, { force: true }).catch(() => {})
        if (enc.bodyPath) await fs.rm(enc.bodyPath, { force: true }).catch(() => {})
        if (enc.originalFilePath) await fs.rm(enc.originalFilePath, { force: true }).catch(() => {})
        await fs.rm(tmpThumb, { force: true }).catch(() => {})
    }
}

// Alamat website KucingHytam. Atur lewat env KUCING_SITE (contoh: https://kucinghytam.biz.id), tanpa garis miring di akhir.
const BASE = String(process.env.KUCING_SITE || 'https://kucinghytam.biz.id').replace(/\/+$/, '')
const CODE_RE = /\bSTY-[2-9A-HJKMNP-Z]{6}\b/i
const LV = { ringan: [1.03, 1.05, 0.4], sedang: [1.07, 1.12, 0.8], kuat: [1.12, 1.2, 1.2] }
// Mode KUALITAS ASLI (default): video TIDAK dikompres ulang dan ukuran MB hasil dijaga sama dengan file asli.
//  - H.264 8-bit (HP Android, WhatsApp, TikTok, dll.): stream disalin apa adanya (-c copy), isi frame identik, ukuran sama.
//  - HDR (iPhone HLG / Dolby Vision): juga disalin supaya warna tidak rusak.
//  - Codec lain (HEVC SDR, VP9, WebM, 10-bit): di-encode ke H.264 dengan resolusi + fps asli dan bitrate video SAMA dengan asli
//    (2-pass supaya MB hasil mendekati file asli). Audio disalin kalau formatnya cocok untuk MP4.
// Mati: STORY_ORIGINAL=0 (kembali ke mode lama: filter + scale + bitrate bebas). Simpan HEVC apa adanya: STORY_KEEP_HEVC=1.
// STORY_2PASS=0 = 1 pass (lebih cepat, ukuran kurang presisi). STORY_BITRATE_X=1.2 = bitrate video 20% lebih tinggi dari asli (untuk HEVC -> H.264).
const ORIGINAL = process.env.STORY_ORIGINAL !== '0'
const KEEP_HEVC = process.env.STORY_KEEP_HEVC === '1'
const TWO_PASS = process.env.STORY_2PASS !== '0'
const BITRATE_X = Math.min(3, Math.max(0.5, Number(process.env.STORY_BITRATE_X) || 1))
// Hanya AAC yang aman diputar WhatsApp di dalam MP4 (AC3/E-AC3/MP3 sering gagal: "file video bermasalah"), selain itu di-encode ke AAC.
const AUDIO_COPY = new Set(['aac'])
const HDR_TRC = new Set(['smpte2084', 'arib-std-b67'])
const TONEMAP = 'zscale=t=linear:npl=1000,format=gbrpf32le,zscale=p=bt709,tonemap=tonemap=hable:desat=0,zscale=t=bt709:m=bt709:r=tv,format=yuv420p'
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x))

// Antrean banyak pengguna: WORKERS = berapa kode boleh jalan bersamaan (unduh, salin, dan kirim berjalan paralel),
// ENCODERS = batas ffmpeg encode bersamaan (berat di CPU, jadi dibuat 1 supaya server kecil tidak tersengal).
const WORKERS = clamp(Math.round(Number(process.env.STORY_WORKERS) || 2), 1, 6)
const ENCODERS = clamp(Math.round(Number(process.env.STORY_ENCODERS) || 1), 1, 4)
function makeSem(n) {
    let free = n
    const waiting = []
    const next = () => { while (free > 0 && waiting.length) { free--; waiting.shift()() } }
    return {
        busy: () => free <= 0,
        take: () => new Promise(res => {
            waiting.push(() => { let done = false; res(() => { if (done) return; done = true; free++; next() }) })
            next()
        })
    }
}
const encSem = makeSem(ENCODERS)

// Periksa berkas hasil sebelum dikirim: harus H.264 8-bit (+ AAC bila ada audio) dan bisa didekode penuh tanpa galat.
// Bila gagal, proses lanjut ke cara berikutnya (encode ulang) daripada mengirim video yang tidak bisa diputar di WhatsApp.
function checkStreams(info) {
    const st = Array.isArray(info?.streams) ? info.streams : []
    const v = st.find(x => x.codec_type === 'video' && !x.disposition?.attached_pic)
    const a = st.find(x => x.codec_type === 'audio')
    if (!v) return 'tidak ada stream video'
    if (v.codec_name !== 'h264' && !(KEEP_HEVC && v.codec_name === 'hevc' && /^yuv420p$/.test(String(v.pix_fmt || '')))) return `codec video ${v.codec_name} tidak aman untuk WhatsApp`
    if (!/^yuvj?420p$/.test(String(v.pix_fmt || ''))) return `pix_fmt ${v.pix_fmt} tidak aman untuk WhatsApp`
    if (a && a.codec_name !== 'aac') return `codec audio ${a.codec_name} tidak aman untuk WhatsApp`
    return ''
}
async function verifyOut(file, { lenient = false, dur = 0 } = {}) {
    const { stdout } = await run('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', file], { maxBuffer: 10 * 1024 * 1024 })
    const info = JSON.parse(stdout)
    const bad = checkStreams(info)
    if (bad) throw new Error('hasil tidak aman: ' + bad)
    if (lenient) {
        // Video disalin apa adanya: peringatan kecil saat dekode (umum pada rekaman HP) bukan alasan membuang kualitas asli.
        const d = parseFloat(info.format?.duration) || 0
        if (dur > 0 && d < dur * 0.9) throw new Error(`durasi hasil ${d.toFixed(1)} dtk, seharusnya ${dur.toFixed(1)} dtk`)
        return
    }
    const { stderr } = await run('ffmpeg', ['-hide_banner', '-v', 'error', '-xerror', '-i', file, '-f', 'null', '-'], { timeout: 180000, maxBuffer: 10 * 1024 * 1024 })
    if (String(stderr || '').trim()) throw new Error('hasil tidak bisa didekode: ' + String(stderr).trim().split('\n')[0].slice(0, 120))
}

// Rencana murni (tanpa I/O, bisa dites): info = JSON dari `ffprobe -show_streams -show_format`, srcBytes = ukuran file asli.
function planOriginal(info, srcBytes, opts = {}) {
    const streams = Array.isArray(info?.streams) ? info.streams : []
    const v = streams.find(x => x.codec_type === 'video' && !x.disposition?.attached_pic)
    if (!v) return null
    const a = streams.find(x => x.codec_type === 'audio')
    const fmt = info.format || {}
    const dur = parseFloat(fmt.duration) || parseFloat(v.duration) || 0
    const kb = (x) => Math.round((parseFloat(x) || 0) / 1000)
    const aKbps = a ? kb(a.bit_rate) : 0
    const totalKbps = kb(fmt.bit_rate) || (dur > 0 ? Math.round(srcBytes * 8 / 1000 / dur) : 0)
    const vKbps = kb(v.bit_rate) || (totalKbps ? Math.max(300, totalKbps - (a ? (aKbps || 128) : 0)) : 6000)
    const codec = String(v.codec_name || '')
    const sdr8 = /^yuvj?420p$/.test(String(v.pix_fmt || ''))
    const hdr = HDR_TRC.has(String(v.color_transfer || ''))
    // Salin tanpa encode HANYA bila hasilnya pasti bisa diputar WhatsApp: H.264 8-bit (atau HEVC 8-bit bila STORY_KEEP_HEVC=1).
    // HDR (iPhone HLG, HEVC 10-bit) TIDAK disalin lagi: banyak HP Android menolaknya ("Video ini tidak tersedia karena file video bermasalah"), jadi di-encode H.264 8-bit.
    const videoCopy = !hdr && ((codec === 'h264' && sdr8) || ((opts.keepHevc ?? KEEP_HEVC) && codec === 'hevc' && sdr8))
    const boost = opts.boost ?? BITRATE_X
    // Rekaman HP sering disimpan miring (mis. 1280x720 + rotasi 90). ffmpeg memutarnya otomatis, jadi ukuran yang dipakai harus ukuran TAMPIL.
    const rot = Math.abs(Number(v.tags?.rotate) || Number((v.side_data_list || []).find(x => x && x.rotation !== undefined)?.rotation) || 0) % 180
    const [pw, ph] = rot === 90 ? [v.height, v.width] : [v.width, v.height]
    return {
        codec, w: pw, h: ph, dur, hasAudio: !!a, achan: Number(a?.channels) || 0, hdr, videoCopy, tone: hdr ? 'zscale' : '',
        audioCopy: !a || AUDIO_COPY.has(String(a.codec_name || '')),
        vb: clamp(Math.round(vKbps * boost), 500, 60000),
        ab: clamp(aKbps || 160, 128, 256)
    }
}

// ===== Mode HD: hilangkan blok kompresi, naikkan ke 1080, pertajam tepi (unsharp + CAS), bitrate tinggi (CRF) =====
// Detail yang memang tidak ada di video asli tidak bisa dimunculkan; HD membuat video terkompres (WhatsApp/TikTok) tampil jauh lebih tajam dan bersih.
// Uji: energi tepi video 540p -> 1080p naik ~39% dibanding upscale biasa (filter HD lama hanya ~8%).
const HD_CRF = Number(process.env.STORY_HD_CRF) || 16
const HD_PRESET = process.env.STORY_HD_PRESET || 'veryfast'
const HD_HAS = { pp: false, cas: false }
;(async () => {
    try {
        const { stdout } = await run('ffmpeg', ['-hide_banner', '-filters'], { timeout: 15000, maxBuffer: 5 * 1024 * 1024 })
        HD_HAS.pp = /^\s*\S+\s+pp\s/m.test(stdout)
        HD_HAS.cas = /^\s*\S+\s+cas\s/m.test(stdout)
    } catch {}
})()
const even = (n) => Math.max(2, Math.round(n / 2) * 2)
// Filter "pas layar status" 9:16. pre/post = daftar filter sebelum/sesudah. Hasilnya { vf } (satu rantai) atau { complex } (keluaran berlabel [v]).
//  crop = isi penuh lalu potong tepi; blur = video utuh di tengah, latar versi blur dari gambar yang sama (blur dihitung di ukuran kecil supaya cepat).
//  nearPortrait = sumber sudah hampir 9:16: cukup di-scale (tanpa latar blur).
function fitGraph(fit, W, H, pre = [], post = [], nearPortrait = false, fmt = 'yuv420p') {
    const P = pre.length ? pre.join(',') + ',' : ''
    const T = post.length ? ',' + post.join(',') : ''
    if (fit === 'crop' || nearPortrait) return { vf: `${P}scale=${W}:${H}:force_original_aspect_ratio=increase:flags=lanczos,crop=${W}:${H},setsar=1${T},format=${fmt}` }
    const bw = even(W / 6), bh = even(H / 6)
    return { complex: `[0:v:0]${P}split=2[a][b];[a]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},scale=${bw}:${bh},boxblur=4:2,scale=${W}:${H},eq=brightness=-0.08[bg];[b]scale=${W}:${H}:force_original_aspect_ratio=decrease:flags=lanczos[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2,setsar=1${T},format=${fmt}[v]` }
}
// Rantai filter video untuk satu rencana: tone-map HDR -> (HD: deblock + denoise) -> (pas layar | naik ke 1080) -> (HD: pertajam).
function videoGraph(plan) {
    const pre = []
    if (plan.tone === 'zscale') pre.push(TONEMAP)
    else if (plan.tone === 'plain') pre.push('format=yuv420p')
    const post = []
    if (plan.hd) {
        if (HD_HAS.pp) pre.push('pp=ha/va/dr') // buang blok (deblock) + cincin di sekitar tepi
        pre.push('hqdn3d=2:1.5:4:4')
        post.push('unsharp=7:7:1.3:5:5:0.5')
        if (HD_HAS.cas) post.push('cas=0.7')
    }
    if (plan.fit) return fitGraph(plan.fit, plan.fitW || 1080, plan.fitH || 1920, pre, post, !!plan.nearPortrait)
    const f = [...pre]
    if (plan.hd) {
        const w = Number(plan.w) || 0, h = Number(plan.h) || 0, short = Math.min(w, h)
        if (short >= 240 && short < 1080) f.push(w <= h ? 'scale=1080:-2:flags=lanczos+accurate_rnd' : 'scale=-2:1080:flags=lanczos+accurate_rnd') // sisi pendek jadi 1080
    }
    f.push(...post)
    return { vf: f.join(',') }
}
// Terapkan pilihan pas layar ke rencana (murni, bisa dites). Lebar tampil sumber >= 1000 -> kanvas 1080x1920, kalau lebih sempit -> 720x1280
// (video tegak 720x1280 tidak dinaikkan sia-sia; video mendatar 1280x720 atau 1920x1080 mengisi lebar 1080).
function applyFit(plan, fit) {
    const big = (Number(plan.w) || 0) >= 1000
    const W = big ? 1080 : 720, H = big ? 1920 : 1280
    const ar = plan.w && plan.h ? plan.w / plan.h : 0
    Object.assign(plan, { fit, fitW: W, fitH: H, nearPortrait: Math.abs(ar - 9 / 16) < 0.02, videoCopy: false })
    if (!plan.hd) plan.vb = clamp(Math.max(plan.vb || 0, W >= 1080 ? 5000 : 3000), 500, 16000)
    return plan
}

// Argumen ffmpeg untuk satu rencana. pass: 0 = satu kali jalan, 1/2 = pass 1 (tanpa keluaran) / pass 2.
function argsOriginal(plan, src, out, o = {}) {
    const { start = 0, len = 0, trim = false, pass = 0, log = '', preset = PRESET, threads = THREADS } = o
    const a = ['-hide_banner', '-loglevel', 'error', '-y']
    if (trim) a.push('-ss', String(start), '-t', String(len))
    a.push('-i', src)
    const g = plan.videoCopy ? null : videoGraph(plan)
    if (g?.complex) a.push('-filter_complex', g.complex, '-map', '[v]')
    else a.push('-map', '0:v:0')
    if (plan.hasAudio && plan.afix !== 'mute') a.push('-map', '0:a:0') // hanya video + audio utama: track data/timecode .mov membuat muxer MP4 gagal
    if (plan.videoCopy) a.push('-c:v', 'copy', ...(plan.codec === 'hevc' ? ['-tag:v', 'hvc1'] : []))
    else {
        // HDR -> SDR: tone-map bila filter zscale ada ('zscale'), kalau tidak cukup ubah ke 8-bit dan beri tanda warna bt709 ('plain')
        if (g.vf) a.push('-vf', g.vf)
        if (plan.tone) a.push('-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709')
        if (plan.hd) a.push('-c:v', 'libx264', '-preset', preset, '-threads', String(threads), '-profile:v', 'high', '-pix_fmt', 'yuv420p',
            '-crf', String(HD_CRF), '-maxrate', `${plan.hdMax}k`, '-bufsize', `${plan.hdMax * 2}k`)
        else a.push('-c:v', 'libx264', '-preset', preset, '-threads', String(threads), '-profile:v', 'high', '-pix_fmt', 'yuv420p',
            '-b:v', `${plan.vb}k`, '-maxrate', `${Math.round(plan.vb * 1.15)}k`, '-bufsize', `${plan.vb * 2}k`)
        if (pass) a.push('-pass', String(pass), '-passlogfile', log)
    }
    if (pass === 1) return [...a, '-an', '-f', 'null', '-']
    // Audio 2 channel dengan layout aneh (mis. 'LFE+LFE2') bikin auto_aresample gagal (-22). channelmap per indeks channel melewati layout itu (sudah diuji pada file dengan layout LFE+LFE2).
    if (plan.hasAudio && plan.afix !== 'mute' && !plan.audioCopy && plan.achan === 2) a.push('-af', 'channelmap=map=0|1:channel_layout=stereo')
    if (plan.hasAudio && plan.afix === 'mute') a.push('-an')
    else if (plan.hasAudio) a.push(...(plan.audioCopy ? ['-c:a', 'copy'] : ['-c:a', 'aac', '-b:a', `${plan.ab}k`]))
    return [...a, '-movflags', '+faststart', out]
}
// Foto: bawaan = naik ke minimal 1080 lebar + pertajam ringan. hd = denoise + lanczos + pertajam lebih kuat. fit = isi penuh 1080x1920 (blur/crop).
function argsImage(o, src, out) {
    const { fit = '', hd = false, sh = 0.6, fitW = 1080, fitH = 1920 } = o
    const a = ['-hide_banner', '-loglevel', 'error', '-y', '-i', src, '-frames:v', '1']
    const pre = [], post = []
    if (hd) { pre.push('hqdn3d=1.5:1.5:0:0'); post.push('unsharp=5:5:0.9:5:5:0.4'); if (HD_HAS.cas) post.push('cas=0.6') }
    else post.push(`unsharp=5:5:${Math.max(0.6, sh)}`)
    if (fit) {
        const g = fitGraph(fit, fitW, fitH, pre, post, false, 'yuvj420p')
        if (g.complex) a.push('-filter_complex', g.complex, '-map', '[v]')
        else a.push('-vf', g.vf)
    } else a.push('-vf', [...pre, `scale='max(iw,1080)':-2:flags=${hd ? 'lanczos' : 'bicubic'}`, ...post].join(','))
    return [...a, '-q:v', '2', out]
}
const DEBUG = process.env.STORY_DEBUG === '1'
// Antrean: video diproses satu per satu
const MAX_QUEUE = Math.max(1, Number(process.env.STORY_QUEUE_MAX) || 10)
const PER_USER = Math.max(1, Number(process.env.STORY_QUEUE_PER_USER) || 2)
const queue = []
const active = new Set() // semua kode yang sedang antre atau diproses (mencegah dobel)
const running = new Map() // kode -> biaya, hanya yang sedang diproses
// Perkiraan waktu tunggu: tiap kode punya "biaya" (foto kecil, video salin = 1, HD / pas layar = berat). Detik per satuan biaya dipelajari dari kode yang sudah selesai.
let unitSec = 30
const costOf = (meta) => !meta ? 1 : meta.kind === 'image' ? 0.3 : (meta.format === 'hd' || (meta.fit && meta.fit !== 'none')) ? 3 : 1
const learn = (sec, cost) => { unitSec = clamp(unitSec * 0.7 + (sec / Math.max(0.2, cost)) * 0.3, 3, 600) }
function estimateWait(queueCosts, runningCosts, unit, workers) {
    const ahead = queueCosts.reduce((t, c) => t + c, 0)
    const going = runningCosts.reduce((t, c) => t + c * 0.5, 0) // yang sedang jalan dianggap separuh jalan
    return Math.max(0, Math.round(((ahead + going) * unit) / Math.max(1, workers)))
}
const waitText = (sec) => sec < 60 ? 'kurang dari 1 menit' : `± ${Math.round(sec / 60)} menit`

// Bersihkan folder sementara sisa restart/crash
;(async () => {
    try {
        for (const tmp of [TMP_BASE, path.join(process.cwd(), 'tmp'), os.tmpdir()]) for (const name of await fs.readdir(tmp).catch(() => [])) {
            if (!/^(sty|stc)-/.test(name)) continue
            const full = path.join(tmp, name)
            const st = await fs.stat(full).catch(() => null)
            if (st && Date.now() - st.mtimeMs > 30 * 60000) await fs.rm(full, { recursive: true, force: true }).catch(() => {})
        }
    } catch {}
})()

// Minta server menghapus file yang sudah lewat 10 menit
if (!globalThis.__stySweep) globalThis.__stySweep = setInterval(() => { fetch(`${BASE}/api/upload?sty=sweep`, { headers: botKey(), signal: AbortSignal.timeout(20000) }).catch(() => {}) }, 60000).unref()

// Hapus otomatis pesan setelah STORY_DELETE_MIN menit (default 10, 0 = mati)
const DEL_MS = Math.max(0, Number(process.env.STORY_DELETE_MIN ?? 10) || 0) * 60000
const DEL_FILE = path.join(process.cwd(), 'data', 'story-del.json')
let pendingDel = []
let delResumed = false
let curSock = null
const savePending = () => fs.mkdir(path.dirname(DEL_FILE), { recursive: true }).then(() => fs.writeFile(DEL_FILE, JSON.stringify(pendingDel))).catch(() => {})
const keyOf = (chat, res) => {
    if (!res) return null
    if (res.__key) return res.__key
    if (typeof res === 'string') return { remoteJid: chat, fromMe: true, id: res }
    const k = res.key || res.message?.key
    return k?.id ? { remoteJid: k.remoteJid || chat, fromMe: true, id: k.id } : null
}
const armDel = (item, wait = Math.max(0, item.at - Date.now())) => {
    const t = setTimeout(async () => {
        let ok = false
        try { await (curSock || {}).sendMessage?.(item.chat, { delete: item.key }); ok = true } catch {}
        // Koneksi sedang putus: coba lagi tiap 30 dtk (maks 10x) supaya pesan tidak tertinggal.
        if (!ok && (item.tries = (item.tries || 0) + 1) < 10) return armDel(item, 30000)
        pendingDel = pendingDel.filter(p => p !== item)
        savePending()
    }, wait)
    t.unref?.()
}
function scheduleDelete(sock, chat, results) {
    if (sock) curSock = sock
    if (!DEL_MS) return
    const at = Date.now() + DEL_MS
    for (const r of [].concat(results)) {
        const key = keyOf(chat, r)
        if (!key) continue
        const item = { chat, key, at }
        pendingDel.push(item)
        armDel(item)
    }
    savePending()
}
async function resumeDelete(sock) {
    if (sock) curSock = sock
    if (delResumed || !DEL_MS) return
    delResumed = true
    try { for (const it of JSON.parse(await fs.readFile(DEL_FILE, 'utf8'))) { pendingDel.push(it); armDel(it) } } catch {}
}

const botKey = () => ({ 'x-bot-key': process.env.STC_BOT_KEY || '' })

// Lapor status kode ke web (untuk tampilan langsung di halaman). Gagal melapor tidak mengganggu proses.
const report = (code, s, extra = {}) => {
    try {
        fetch(`${BASE}/api/upload?a=progress`, { method: 'POST', headers: { ...botKey(), 'content-type': 'application/json' }, body: JSON.stringify({ code, s, ...extra }), signal: AbortSignal.timeout(10000) }).catch(() => {})
    } catch {}
}

// Cek kode tanpa memakainya + minta server menahan kode dan file selama antre (?sty=claim). Server lama tanpa claim dianggap OK.
async function claim(code) {
    try {
        const r = await fetch(`${BASE}/api/upload?sty=claim&code=${code}`, { headers: botKey(), signal: AbortSignal.timeout(20000) })
        const j = await r.json().catch(() => null)
        if (j?.ok) return { ok: true, meta: j.meta || null }
        if (/tidak dikenal/i.test(String(j?.error || ''))) return { ok: true, meta: null }
        return { ok: false, error: j?.error || 'Kode tidak bisa dibaca.' }
    } catch { return { ok: true, meta: null } }
}

async function enqueue(m, sock, code) {
    const chat = m.chat || m.jid
    const sender = m.sender || chat
    resumeDelete(sock)
    if (active.has(code)) return m.reply(queued('KODE SUDAH MASUK', 'Kode itu sudah ada di antrean atau sedang diproses.'))
    if (queue.filter(j => j.sender === sender).length >= PER_USER) return m.reply(queued('ANTREANMU PENUH', `Maksimal *${PER_USER}* kode per orang dalam antrean.`, 'Tunggu salah satunya selesai.'))
    if (queue.length >= MAX_QUEUE) return m.reply(queued('ANTREAN PENUH', `Sudah ada *${queue.length}* kode menunggu.`, 'Kirim kodenya lagi sebentar lagi (kode berlaku 10 menit).'))
    const chk = await claim(code)
    if (!chk.ok) {
        try { await m.react('❌') } catch {}
        return m.reply(bad('GAGAL', chk.error))
    }
    if (active.has(code)) return
    active.add(code)
    const cost = costOf(chk.meta)
    const wait = estimateWait(queue.map(j => j.cost), [...running.values()], unitSec, WORKERS)
    queue.push({ m, sock, code, sender, cost })
    const pos = running.size >= WORKERS ? queue.length + 1 : 1
    report(code, 'queued', { pos, eta: pos > 1 ? wait : 0 })
    if (pos > 1) {
        try { await m.react('📥') } catch {}
        scheduleDelete(sock, chat, await m.reply(queued('MASUK ANTREAN', `Posisimu: *${pos}*`, `Perkiraan tunggu: *${waitText(wait)}*`, 'Bot memproses bergiliran. Hasil dikirim saat gilirannya tiba.')))
    }
    pump()
}

// Jalankan sampai WORKERS kode sekaligus. Tiap kode yang selesai langsung menarik kode berikutnya dari antrean.
function pump() {
    while (running.size < WORKERS && queue.length) {
        const job = queue.shift()
        running.set(job.code, job.cost)
        const t0 = Date.now()
        ;(async () => {
            try { await processJob(job.m, job.sock, job.code) }
            catch (e) { console.error('[storyclean] job', e) }
            finally {
                active.delete(job.code)
                running.delete(job.code)
                learn((Date.now() - t0) / 1000, job.cost)
                pump()
            }
        })()
    }
    queue.forEach((j, i) => report(j.code, 'queued', { pos: i + 2, eta: estimateWait(queue.slice(0, i).map(x => x.cost), [...running.values()], unitSec, WORKERS) }))
}

async function handler(m, { sock }, forcedCode) {
    const p = m.prefix || '.'
    const cmd = m.command || 'sty'
    if (!forcedCode && /^(antrean|queue|status)$/i.test(String((m.args || [])[0] || ''))) {
        return m.reply(queued('ANTREAN STORY CLEAN', `Sedang diproses: *${running.size}* dari *${WORKERS}* jalur`, `Menunggu: *${queue.length}* dari maks *${MAX_QUEUE}*`))
    }
    const text = [(m.args || []).join(' '), m.quoted?.text, m.quoted?.body].filter(Boolean).join(' ')
    const code = (forcedCode || CODE_RE.exec(text)?.[0] || '').toUpperCase() || undefined

    if (!code) {
        return m.reply(
            title('STORY CLEAN', 'Video atau foto jernih, siap jadi status.') + '\n\n' +
            box('CARA PAKAI', [
                `Buka ${BASE.replace(/^https?:\/\//, '')}/#/story-clean`,
                'Pilih file dan tampilannya, tekan Lanjutkan, lalu salin kodenya',
                `Kirim \`${p}${cmd} STY-XXXXXX\` di sini, atau kodenya saja`
            ], { numbered: true }) + '\n\n' +
            box('PILIHAN', ['*Asli*: tanpa kompres, kualitas dan ukuran dijaga', '*HD*: lebih tajam dan bersih', '*Penuh 9:16*: pas layar status (blur atau potong)', `Cek antrean: \`${p}${cmd} antrean\``]),
        )
    }
    return enqueue(m, sock, code)
}

// ===== Loading hidup =====
const STG = { unduh: ['📥', 'Mengunduh file', 5, 25, 6], baca: ['🔍', 'Membaca file', 25, 30, 3], encode: ['🎞', 'Menjernihkan video', 30, 90, 20], kirim: ['📤', 'Mengirim hasil', 90, 99, 10] }
const BAR = bar
function loadText(p, stage, tick, done, info, noun = 'video') {
    if (done) return `✅ *SELESAI*\n\n${BAR(100)} *100%*\n> ✨ Hasilnya sudah dikirim`
    const [ic, label] = STG[stage] || STG.unduh
    return `${['⏳', '⌛'][tick % 2]} *MEMPROSES ${noun.toUpperCase()}*\n\n${BAR(p)} *${p}%*\n> ${ic} ${label.replace('video', noun)}${'.'.repeat(tick % 4)}${info ? `\n> 📦 ${info}` : ''}`
}

// Kirim & edit langsung lewat relayMessage (tidak lewat m.reply / sendMessage)
async function sendText(sock, chat, m, text) {
    const B = await import('ichigo')
    const msg = B.generateWAMessageFromContent(chat, { extendedTextMessage: { text } }, { userJid: sock.user?.id, quoted: m })
    await sock.relayMessage(chat, msg.message, { messageId: msg.key.id })
    return msg
}
const editText = (sock, chat, key, text) => sock.relayMessage(chat, {
    protocolMessage: { key, type: 14, editedMessage: { extendedTextMessage: { text } }, timestampMs: Date.now() }
}, { additionalAttributes: { edit: '1' } })

function makeLoader(sock, chat, first, noun = 'video') {
    const key = keyOf(chat, first)
    if (!key) console.error('[storyclean] loader: key pesan tidak ketemu:', first)
    let stage = 'unduh', since = Date.now(), tau = STG.unduh[4], tick = 0, shown = 5, finished = false
    let fails = 0, info = '', frac = null
    let chain = Promise.resolve()
    const edit = (text, force = false) => {
        chain = chain.then(async () => {
            if (!key || (fails >= 5 && !force)) return
            let t
            try {
                await Promise.race([
                    editText(sock, chat, key, text),
                    new Promise((_, rej) => { t = setTimeout(() => rej(new Error('edit timeout')), 8000) })
                ])
                fails = 0
            } catch (e) {
                fails++
                console.error('[storyclean] loader edit gagal:', e?.message || e)
            } finally { clearTimeout(t) }
        })
        return chain
    }
    const pct = () => {
        const [, , lo, hi] = STG[stage]
        const p = frac !== null
            ? Math.round(lo + (hi - lo) * frac)
            : Math.round(lo + (hi - lo) * (1 - Math.exp(-((Date.now() - since) / 1000) / tau)))
        shown = Math.max(shown, Math.min(hi, p))
        return shown
    }
    const timer = setInterval(() => { if (finished) return; tick++; edit(loadText(pct(), stage, tick, false, info, noun)) }, 3000)
    timer.unref?.()
    return {
        set(name, durSec) { if (!STG[name] || finished) return; stage = name; since = Date.now(); frac = null; info = ''; tau = name === 'encode' ? Math.max(8, (durSec || 15) * 1.2) : STG[name][4] },
        prog(f, i) { frac = Math.max(0, Math.min(1, f)); info = i || '' },
        async done() { if (finished) return; finished = true; clearInterval(timer); await edit(loadText(100, stage, tick, true), true) },
        async stop() { if (finished) return; finished = true; clearInterval(timer); await edit('❌ *PROSES BERHENTI*\n\n> Lihat pesan di bawah.', true) }
    }
}

// Tunggu giliran ffmpeg encode (maks ENCODERS bersamaan). Salin tanpa encode dan foto tidak perlu antre di sini.
async function takeEncoder(loader, dur) {
    if (encSem.busy()) loader.prog(0, 'menunggu giliran memproses')
    const release = await encSem.take()
    loader.set('encode', dur)
    return release
}

async function processJob(m, sock, code) {
    const chat = m.chat || m.jid
    let dir
    let loader = null
    let lastReact = ''
    const origReact = m.react
    if (typeof origReact === 'function') m.react = async (e) => { lastReact = e; return origReact.call(m, e) }
    const msgs = []
    const say = async (t) => { const r = await m.reply(t); msgs.push(r); return r }
    try {
        try { await m.react('⏳') } catch {}
        const r = await fetch(`${BASE}/api/upload?sty=get&code=${code}`, { headers: botKey(), signal: AbortSignal.timeout(30000) })
        const j = await r.json().catch(() => null)
        if (!j?.ok) {
            try { await m.react('❌') } catch {}
            return say(`❌ *GAGAL*\n\n> ${j?.error || 'Kode tidak bisa dibaca.'}`)
        }
        const noun = j.kind === 'image' ? 'foto' : 'video'
        const first = await sendText(sock, chat, m, loadText(5, 'unduh', 0, false, '', noun))
        msgs.push(first)
        loader = makeLoader(sock, chat, first, noun)
        { const setStage = loader.set; loader.set = (n, d) => { report(code, 'processing', { stage: n }); return setStage(n, d) } }

        await fs.mkdir(TMP_BASE, { recursive: true })
        const free = await freeMB(TMP_BASE)
        if (free !== null && free < 120) {
            try { await m.react('❌') } catch {}
            return say(`❌ *PENYIMPANAN SERVER PENUH*\n\n> Sisa ruang hanya *${free} MB* di \`${TMP_BASE}\`.\n> _Kosongkan storage server bot (butuh minimal ±150 MB), lalu kirim kode lagi._`)
        }
        dir = await fs.mkdtemp(path.join(TMP_BASE, 'sty-'))
        const src = path.join(dir, 'in')

        // Unduh paralel 4 bagian, ditulis berurutan; tiap bagian dicoba maks 3 kali
        let total_bytes = 0
        const urls = Array.isArray(j.parts) && j.parts.length ? j.parts : [j.url]
        if (!urls[0]) throw new Error('server tidak memberi alamat file (parts/url kosong)')
        const grab = async (u) => {
            for (let t = 1; t <= 3; t++) {
                try {
                    const file = await fetch(new URL(u, BASE).href, { headers: botKey(), signal: AbortSignal.timeout(60000) })
                    if (!file.ok) throw new Error('unduh gagal (' + file.status + ')')
                    const ct = String(file.headers.get('content-type') || '').toLowerCase()
                    if (/text\/html|application\/json|text\/plain/.test(ct)) throw new Error('bagian berkas bukan media (' + ct + ')')
                    return Buffer.from(await file.arrayBuffer())
                } catch (e) {
                    console.error(`[storyclean] unduh bagian gagal (percobaan ${t}/3):`, e?.message || e)
                    if (t === 3) throw e
                    await new Promise(res => setTimeout(res, 1500))
                }
            }
        }
        loader.prog(0, `0.0 MB (0/${urls.length} bagian)`)
        await fs.writeFile(src, '')
        for (let k = 0; k < urls.length; k += 4) {
            const bufs = await Promise.all(urls.slice(k, k + 4).map(grab))
            for (const b of bufs) { await fs.appendFile(src, b); total_bytes += b.length }
            const got = Math.min(urls.length, k + 4)
            loader.prog(got / urls.length, `${(total_bytes / 1048576).toFixed(1)} MB (${got}/${urls.length} bagian)`)
        }
        if (total_bytes < 1024) throw new Error('berkas kosong')
        loader.set('baca')

        try {
            await run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', src])
        } catch {
            try { await m.react('❌') } catch {}
            return say('❌ *GAGAL MEMPROSES VIDEO*\n\n> File tidak bisa dibaca (rusak atau terpotong saat diunggah).\n> _Buat kode baru di web lalu unggah ulang filenya._')
        }

        const [c, s, sh] = LV[j.level] || LV.sedang
        // Pas layar 9:16: dari web baru (j.fit), atau dari format lama 'blur'/'crop' (kini lewat jalur baru yang lebih tajam)
        const FITSEL = j.fit === 'blur' || j.fit === 'crop' ? j.fit : (ORIGINAL && (j.format === 'blur' || j.format === 'crop') ? j.format : '')
        const fx = `eq=contrast=${c}:saturation=${s},unsharp=5:5:${sh},fps=30,format=yuv420p`
        const vf = j.format === 'crop'
            ? `[0:v]scale=720:1280:force_original_aspect_ratio=increase:flags=bicubic,crop=720:1280,${fx}[v]`
            : j.format === 'blur'
                ? `[0:v]split[a][b];[a]scale=720:1280:force_original_aspect_ratio=increase,crop=720:1280,boxblur=20:2,eq=brightness=-0.1[bg];[b]scale=720:1280:force_original_aspect_ratio=decrease:flags=bicubic[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2,${fx}[v]`
                : `[0:v]scale='if(gt(iw,ih),min(1920,max(1280,iw)),-2)':'if(gt(iw,ih),-2,min(1920,max(1280,ih)))':flags=bicubic,${fx}[v]`

        let dur = j.dur
        let srcKbps = 0
        try {
            const { stdout } = await run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration,bit_rate', '-of', 'json', src])
            const f = JSON.parse(stdout).format || {}
            const d = parseFloat(f.duration)
            if (d > 0) dur = Math.min(dur, Math.max(1, d - j.start))
            srcKbps = Math.round((parseFloat(f.bit_rate) || 0) / 1000)
        } catch {}

        const who = String(m.sender || '').split('@')[0].split(':')[0]
        const mentions = m.sender ? [m.sender] : []
        const baseCap = (n, t) => `✦ *STORY CLEAN*${t > 1 ? ` (${n}/${t})` : ''} ✦${who ? `\n> 👤 @${who}` : ''}`

        loader.set('encode', dur)
        const dbg = []
        // Kirim satu hasil sebagai VIDEO tanpa kompres ulang (RAW), cadangan: video biasa, lalu dokumen mp4.
        const deliver = async (buf, cap, file, secs, fileName) => {
            const sendDoc = async () => msgs.push(await sock.sendMessage(chat, { document: buf, mimetype: 'video/mp4', fileName, caption: cap, mentions }, { quoted: m }))
            if (SEND_DOC) return sendDoc()
            try {
                let res = null
                if (process.env.STORY_RAW !== '0') {
                    try {
                        res = await sendRawVideo(sock, chat, m, buf, { caption: cap, file, dir, seconds: secs, mentions })
                        dbg.push(`cara kirim: RAW | thumbnail: ${res._raw?.thumb ? 'ada ' + res._raw.thumbKB + ' KB' : 'TIDAK ADA ' + (res._raw?.thumbErr || '')} | ukuran: ${res._raw?.width || '?'}x${res._raw?.height || '?'}`)
                    } catch (er) {
                        console.error('[storyclean] kirim RAW gagal, pakai cara biasa:', er?.message || er)
                        dbg.push(`kirim RAW gagal (${String(er?.message || er).slice(0, 80)}), pakai cara biasa`)
                    }
                }
                if (!res) res = await sock.sendMessage(chat, { video: buf, mimetype: 'video/mp4', caption: cap, mentions }, { quoted: m })
                msgs.push(res)
                const fl = res?.message?.videoMessage?.fileLength
                dbg.push(`dikirim sebagai video: fileLength ${fl != null ? (Number(String(fl)) / 1048576).toFixed(1) + ' MB' : 'tidak terbaca'} (file asli ${(buf.length / 1048576).toFixed(1)} MB)`)
                try {
                    const hash = res?.message?.videoMessage?.fileSha256
                    const mine = (await import('crypto')).createHash('sha256').update(buf).digest('base64')
                    const theirs = hash ? Buffer.from(hash).toString('base64') : null
                    dbg.push(`sha256 upload: ${theirs == null ? 'tidak terbaca' : theirs === mine ? 'SAMA dengan file asli' : 'BEDA dari file asli (dikompres ulang)'}`)
                } catch {}
            } catch (ev) {
                console.error('[storyclean] kirim video gagal, kirim dokumen:', ev?.message || ev)
                dbg.push('kirim video gagal, dikirim sebagai dokumen')
                await sendDoc()
            }
        }

        if (j.kind === 'image') {
            const out = path.join(dir, 'out.jpg')
            const imgHD = j.format === 'hd'
            let usedFit = FITSEL, usedHD = imgHD
            try {
                await run('ffmpeg', argsImage({ fit: FITSEL, hd: imgHD, sh }, src, out), { timeout: 120000 })
            } catch (e) {
                if (!FITSEL && !imgHD) throw e
                // Pas layar / HD gagal (mis. filter tidak ada): kirim hasil biasa daripada gagal total
                console.error('[storyclean] foto pas layar/HD gagal, pakai cara biasa:', ffTail(e, 3))
                usedFit = ''; usedHD = false
                await run('ffmpeg', argsImage({ sh }, src, out), { timeout: 120000 })
            }
            const imgCap = `${baseCap(1, 1)}\n${usedHD ? '\n✨ HD' : ''}${usedFit ? `\n📐 Pas layar 9:16 (${usedFit === 'crop' ? 'potong' : 'blur'})` : FITSEL ? '\n⚠️ Pas layar gagal, dikirim ukuran asli' : ''}`
            msgs.push(await sock.sendMessage(chat, { image: await fs.readFile(out), caption: imgCap, mentions }, { quoted: m }))
            await loader.done()
            try { await m.react('✅') } catch {}
            return
        }

        // ===== Mode kualitas asli: tanpa kompres, MB sama dengan file asli (sesuai catatan "Tanpa kompres" di website) =====
        if (ORIGINAL) {
            const HD = j.format === 'hd' && j.kind !== 'image'
            let plan = null
            try {
                const { stdout } = await run('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', src], { maxBuffer: 10 * 1024 * 1024 })
                plan = planOriginal(JSON.parse(stdout), total_bytes)
                if (plan && HD) {
                    const srcKb = Math.max(plan.vb, 1500)
                    Object.assign(plan, { hd: true, videoCopy: false, hdMax: clamp(Math.round(srcKb * 3.5), 8000, 16000) })
                }
                if (plan && FITSEL) applyFit(plan, FITSEL)
            } catch (e) { console.error('[storyclean] probe asli gagal, pakai mode biasa:', ffTail(e, 3)) }
            if (plan) {
                const start = Math.max(0, Number(j.start) || 0)
                const len = plan.dur > 0 ? Math.min(Number(j.dur) || plan.dur, Math.max(1, plan.dur - start)) : Number(j.dur) || 0
                const trim = start > 0.05 || (plan.dur > 0 && len < plan.dur - 0.75) // web mengirim durasi penuh: biasanya tidak dipotong
                const out = path.join(dir, 'orig.mp4'), log = path.join(dir, 'pass')
                const opt = { timeout: 900000, maxBuffer: 20 * 1024 * 1024 }
                const full = { ...plan, hd: false, videoCopy: false, audioCopy: false, tone: plan.hdr ? 'plain' : '', vb: clamp(Math.round(plan.vb * 1.4), 500, 60000) } // encode ulang selalu turun kualitas: beri bitrate 40% lebih tinggi
                const tries = [{ ...plan }, full, ...(plan.hasAudio ? [{ ...full, afix: 'mute' }] : []), { ...full, light: true }, ...(plan.hasAudio ? [{ ...full, light: true, afix: 'mute' }] : []),
                    ...(plan.fit ? [{ ...full, fit: '', fitFailed: true }] : [])] // cadangan terakhir: kirim ukuran asli daripada gagal total
                    .filter((t, i, arr) => arr.findIndex(u => JSON.stringify(u) === JSON.stringify(t)) === i)
                let done = null, lastErr = null
                for (const t of tries) {
                    let release = null
                    try {
                        release = t.videoCopy ? null : await takeEncoder(loader, dur)
                        await fs.rm(out, { force: true }).catch(() => {})
                        const base = { start, len, trim, log, ...(t.light ? { preset: 'ultrafast', threads: 1 } : t.hd ? { preset: HD_PRESET } : {}) }
                        const two = !t.videoCopy && !t.hd && !t.fit && TWO_PASS && !t.light
                        if (two) await run('ffmpeg', argsOriginal(t, src, out, { ...base, pass: 1 }), opt)
                        await run('ffmpeg', argsOriginal(t, src, out, { ...base, pass: two ? 2 : 0 }), opt)
                        await verifyOut(out, { lenient: !!t.videoCopy, dur: trim ? len : plan.dur })
                        done = t
                        dbg.push(`sumber: ${plan.codec} ${plan.w}x${plan.h}${plan.hdr ? ' HDR' : ''}, ${plan.dur.toFixed(0)} dtk | percobaan ke-${tries.indexOf(t) + 1}: video ${t.videoCopy ? 'DISALIN (kualitas asli)' : `di-encode ${t.vb}k${t.light ? ' (mode ringan)' : ''}`}, audio ${!plan.hasAudio ? 'tidak ada' : t.afix === 'mute' ? 'DIHAPUS' : t.audioCopy ? 'disalin' : 'di-encode'}`)
                        break
                    } catch (e) { lastErr = e; dbg.push(`percobaan ke-${tries.indexOf(t) + 1} gagal: ${ffTail(e, 2).slice(0, 200)}`); console.error('[storyclean] mode asli gagal, coba cara lain:', ffTail(e, 6)) }
                    finally { release?.() }
                }
                if (!done) throw new Error('mode asli gagal total: ' + ffTail(lastErr, 3))
                const buf = await fs.readFile(out)
                if (buf.length < 20000) return say('⚠️ *TIDAK ADA HASIL*\n\n> Video tidak bisa diambil.')
                const mb = (n) => (n / 1048576).toFixed(1).replace('.', ',')
                const same = done.videoCopy && !trim
                dbg.push(`mode asli: ${done.videoCopy ? 'salin tanpa encode ulang' : (done.hd ? `HD: encode H.264 CRF ${HD_CRF} (maks ${done.hdMax}k) + deblock/hqdn3d + unsharp${HD_HAS.cas ? ' + CAS' : ''}${Math.min(done.w, done.h) < 1080 ? ' + upscale 1080' : ''}` : `encode H.264 ${done.vb}k, ${TWO_PASS && !done.light ? '2-pass' : '1-pass'}`)}, audio ${done.hasAudio ? (done.audioCopy ? 'disalin' : `AAC ${done.ab}k`) : 'tidak ada'}, ${done.w}x${done.h}, asli ${mb(total_bytes)} MB -> hasil ${mb(buf.length)} MB`)
                loader.set('kirim')
                const fitTxt = done.fit ? `\n📐 Pas layar 9:16 (${done.fit === 'crop' ? 'potong' : 'blur'})` : done.fitFailed ? '\n⚠️ Pas layar gagal, dikirim ukuran asli' : ''
                const cap = `${baseCap(1, 1)}\n\n📦 ${same ? `${mb(buf.length)} MB · kualitas asli` : done.hd ? `${mb(buf.length)} MB · HD (asli ${mb(total_bytes)} MB)` : `${mb(buf.length)} MB (asli ${mb(total_bytes)} MB)`}${fitTxt}`
                await deliver(buf, cap, out, len, 'story-clean.mp4')
                await loader.done()
                if (DEBUG) { try { await say(`🛠 *DEBUG STORY CLEAN* (mode asli)\n\n> ${dbg.join('\n> ')}`) } catch {} }
                try { await m.react('✅') } catch {}
                return
            }
        }

        // Default 1 video utuh. STORY_SPLIT=1 untuk pecah per bagian, STORY_MAXMB untuk batas ukuran.
        const SPLIT = process.env.STORY_SPLIT === '1'
        const MAXMB = SPLIT ? 14.5 : SEND === 'small' ? 14.8 : (Number(process.env.STORY_MAXMB) || 0)
        const BUDGET_KBIT = MAXMB ? MAXMB * 8 * 1024 : Infinity
        const wantV = Math.max(4000, Math.min(60000, Math.round(srcKbps * 0.95) || 6000))
        const PART = SPLIT ? Math.max(10, Math.min(j.part || 30, 30, Math.floor(BUDGET_KBIT / (wantV + 160)))) : Math.max(1, dur)
        const total = Math.ceil(dur / PART)
        let sent = 0
        for (let i = 0; i < total; i++) {
            const len = Math.min(PART, dur - i * PART)
            const vb = Math.max(1200, Math.min(wantV, Math.floor(BUDGET_KBIT / Math.max(1, len)) - 160))
            const out = path.join(dir, `p${i}.mp4`)
            const enc = (preset, threads, afix) => ['-hide_banner', '-loglevel', 'error', '-y', '-ss', String(j.start + i * PART), '-t', String(len), '-i', src,
                '-filter_complex', vf, '-map', '[v]', '-map', '0:a?', '-c:v', 'libx264', '-preset', preset, '-threads', String(threads),
                '-profile:v', 'high', '-b:v', `${vb}k`, '-maxrate', `${Math.round(vb * 1.1)}k`, '-bufsize', `${vb * 2}k`,
                ...(afix ? ['-af', 'channelmap=map=0|1:channel_layout=stereo'] : []), '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', out]
            const opt = { timeout: 900000, maxBuffer: 20 * 1024 * 1024 }
            const releaseEnc = await takeEncoder(loader, dur)
            try {
                try {
                    await run('ffmpeg', enc(PRESET, THREADS), opt)
                } catch (e1) {
                    console.error('[storyclean] ffmpeg gagal, coba mode ringan:', ffTail(e1, 6))
                    await fs.rm(out, { force: true }).catch(() => {})
                    await run('ffmpeg', enc('ultrafast', 1, true), opt)
                }
            } finally { releaseEnc() }
            const buf = await fs.readFile(out)
            dbg.push(`bagian ${i + 1}: target ${vb}k, hasil ${(buf.length / 1048576).toFixed(1)} MB`)
            if (buf.length < 20000) break
            loader.set('kirim')
            const cap = baseCap(i + 1, total)
            await deliver(buf, cap, out, len, `story-clean${total > 1 ? '-' + (i + 1) : ''}.mp4`)
            sent++
            await fs.rm(out, { force: true }).catch(() => {})
        }
        if (!sent) return say('⚠️ *TIDAK ADA HASIL*\n\n> Tidak ada bagian video yang bisa diambil.')
        await loader.done()
        if (DEBUG) {
            try { await say(`🛠 *DEBUG STORY CLEAN* (v12-loader)\n\n> Diterima dari web: *${(total_bytes / 1048576).toFixed(1)} MB*\n> Durasi diproses: *${Math.round(dur)} dtk* (web minta ${j.dur} dtk, mulai ${j.start})\n> Bitrate asli: *${srcKbps} kbps* → target video: *${wantV} kbps*\n> Mode: *${j.format || '-'}* / level *${j.level || '-'}*\n> ${dbg.join('\n> ')}\n\n_Nyalakan/matikan: env STORY_DEBUG=1_`) } catch {}
        }
        try { await m.react('✅') } catch {}
    } catch (err) {
        console.error('[storyclean]', err)
        try { await m.react('❌') } catch {}
        if (/ENOSPC|no space left/i.test(String(err?.message || err?.stderr || ''))) {
            const fr = await freeMB(TMP_BASE)
            return say(`❌ *PENYIMPANAN SERVER PENUH*\n\n> Bot tidak bisa menyimpan file sementara${fr !== null ? ` (sisa ${fr} MB di \`${TMP_BASE}\`)` : ''}.\n> _Kosongkan storage server bot, lalu kirim kode lagi._`)
        }
        const detail = DEBUG ? ffTail(err, 3) : (/mode asli gagal total/.test(String(err?.message)) ? String(err.message).slice(0, 300) : '')
        return say('❌ *GAGAL MEMPROSES*\n\n> Buat kode baru di web lalu coba lagi.' + (detail ? `\n> _${detail.slice(0, 300)}_` : ''))
    } finally {
        report(code, lastReact === '✅' ? 'done' : 'failed')
        if (typeof origReact === 'function') m.react = origReact
        await loader?.stop()
        if (dir) await fs.rm(dir, { recursive: true, force: true }).catch(() => {})
        scheduleDelete(sock, chat, msgs)
        // Di grup, hapus juga pesan pengirim kode (bot harus admin)
        try {
            const uk = m.key?.id ? { remoteJid: m.key.remoteJid || chat, fromMe: false, id: m.key.id, ...(m.key.participant || m.sender ? { participant: m.key.participant || m.sender } : {}) } : null
            if (uk && chat.endsWith('@g.us')) scheduleDelete(sock, chat, [{ __key: uk }])
        } catch {}
    }
}

// Dipanggil dari handler.js untuk pesan tanpa prefix berisi kode STY-XXXXXX
const recent = new Map()
async function handleStyCode(m, sock) {
    if (!m?.body || m.fromMe || m.isBot || m.isNewsletter) return false
    const code = CODE_RE.exec(String(m.body))?.[0]?.toUpperCase()
    if (!code) return false
    const key = `${m.chat || m.jid}|${code}`
    const now = Date.now()
    for (const [k, t] of recent) if (now - t > 120000) recent.delete(k)
    if (recent.has(key)) return true
    recent.set(key, now)
    await handler(m, { sock }, code)
    return true
}

export { pluginConfig as config, handler, handleStyCode, resumeDelete, scheduleDelete, planOriginal, argsOriginal, checkStreams, applyFit, fitGraph, videoGraph, argsImage, estimateWait, costOf, makeSem }