import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import crypto from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'

// Plugin bot WhatsApp: Stiker Suara (kode STC-XXXXXX dari website KucingHytam).
// Alur: ambil data kode dari website -> unduh video/foto + audio -> ffmpeg -> kirim stiker, lalu suaranya (pesan suara).
// Catatan: stiker WhatsApp tidak bisa memuat suara di dalam berkasnya, jadi suara dikirim sebagai pesan suara tepat setelah stiker.
const pluginConfig = {
    name: 'stikersuara',
    alias: ['stc', 'stikersuara', 'stikerbersuara'],
    category: 'tools',
    description: 'Buat stiker bersuara dari kode website KucingHytam (Stiker Suara)',
    usage: '.stc <kode STC-XXXXXX>',
    example: '.stc STC-8K4M2P',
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
// Env: KUCING_SITE, STC_BOT_KEY, STC_TMP_DIR, STC_MAX_ANIM (detik animasi stiker, default 10), STC_MAX_QUEUE
const BASE = String(process.env.KUCING_SITE || 'https://kucinghytam.vercel.app').replace(/\/+$/, '')
// JANGAN pakai folder 'tmp'/'temp': pembersih temp bot menghapusnya di tengah proses.
const TMP_BASE = process.env.STC_TMP_DIR || path.join(process.cwd(), 'data', 'stc-work')
const MAX_ANIM = Math.min(25, Math.max(2, Number(process.env.STC_MAX_ANIM) || 10))
const MAX_QUEUE = Math.max(1, Number(process.env.STC_MAX_QUEUE) || 8)
const CODE_RE = /\bSTC-[2-9A-HJKMNP-Z]{6}\b/i
const SIZE = 512
const ANIM_LIMIT = 500 * 1024
const STATIC_LIMIT = 100 * 1024
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, Number(x) || 0))
const botKey = () => ({ 'x-bot-key': process.env.STC_BOT_KEY || '' })

// Lapor status kode ke web (untuk tampilan langsung di halaman). Gagal melapor tidak mengganggu proses.
const report = (code, s, extra = {}) => {
    try {
        fetch(`${BASE}/api/upload?a=progress`, { method: 'POST', headers: { ...botKey(), 'content-type': 'application/json' }, body: JSON.stringify({ code, s, ...extra }), signal: AbortSignal.timeout(10000) }).catch(() => {})
    } catch {}
}
const ffTail = (e, n = 3) => String(e?.stderr || e?.message || '').split('\n').map(x => x.trim()).filter(Boolean).slice(-n).join(' | ')

// ===== Bagian murni (bisa dites tanpa ffmpeg) =====

// Filter gambar: potong sesuai zoom/posisi dari web, skala ke 512x512, lalu bentuk (persegi/membulat/bulat/ubah).
export function visualFilter(params = {}, fps = 15) {
    const z = clamp(params.zoom || 1, 1, 4)
    const px = clamp(params.px ?? 0.5, 0, 1), py = clamp(params.py ?? 0.5, 0, 1)
    const shape = ['persegi', 'ubah', 'rounded', 'bulat'].includes(params.shape) ? params.shape : 'persegi'
    const f = []
    if (fps) f.push(`fps=${fps}`)
    if (shape === 'ubah') {
        f.push(`scale=${SIZE}:${SIZE}:force_original_aspect_ratio=decrease:flags=lanczos`, 'format=rgba', `pad=${SIZE}:${SIZE}:(ow-iw)/2:(oh-ih)/2:color=0x00000000`)
        return f.join(',')
    }
    f.push(`crop=w='min(iw,ih)/${z}':h='min(iw,ih)/${z}':x='max(0,min(iw-ow,${px}*iw-ow/2))':y='max(0,min(ih-oh,${py}*ih-oh/2))'`, `scale=${SIZE}:${SIZE}:flags=lanczos`)
    if (shape === 'rounded' || shape === 'bulat') {
        const R = shape === 'bulat' ? SIZE / 2 : Math.round(SIZE * 0.18), c = SIZE / 2
        f.push('format=rgba', `geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='if(lte(hypot(max(0,abs(X-${c})-${c - R}),max(0,abs(Y-${c})-${c - R})),${R}),255,0)'`)
    }
    return f.join(',')
}

// Tulis nama pack dan pembuat ke dalam WebP (chunk EXIF yang dibaca WhatsApp). Mengembalikan Buffer WebP baru.
export function addExif(webp, pack, author) {
    if (!Buffer.isBuffer(webp) || webp.length < 20 || webp.toString('latin1', 0, 4) !== 'RIFF' || webp.toString('latin1', 8, 12) !== 'WEBP') throw new Error('bukan berkas WebP')
    const json = Buffer.from(JSON.stringify({
        'sticker-pack-id': 'kucinghytam.' + crypto.randomBytes(6).toString('hex'),
        'sticker-pack-name': String(pack || 'KucingHytam'), 'sticker-pack-publisher': String(author || 'KucingHytam Bot'), emojis: ['🐈‍⬛']
    }), 'utf8')
    const head = Buffer.from([0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00, 0x01, 0x00, 0x41, 0x57, 0x07, 0x00, 0x00, 0x00, 0x00, 0x00, 0x16, 0x00, 0x00, 0x00])
    const exif = Buffer.concat([head, json])
    exif.writeUIntLE(json.length, 14, 4)

    const chunks = []
    for (let o = 12; o + 8 <= webp.length;) {
        const id = webp.toString('latin1', o, o + 4), size = webp.readUInt32LE(o + 4)
        chunks.push({ id, data: webp.subarray(o + 8, o + 8 + size) })
        o += 8 + size + (size & 1)
    }
    if (!chunks.length) throw new Error('WebP kosong')
    if (chunks[0].id === 'VP8X') {
        const d = Buffer.from(chunks[0].data)
        d[0] |= 0x08
        chunks[0] = { id: 'VP8X', data: d }
    } else {
        const img = chunks.find(c => c.id === 'VP8 ' || c.id === 'VP8L')
        if (!img) throw new Error('WebP tidak dikenal')
        let w, h, alpha = chunks.some(c => c.id === 'ALPH')
        if (img.id === 'VP8 ') { w = img.data.readUInt16LE(6) & 0x3fff; h = img.data.readUInt16LE(8) & 0x3fff } else {
            const b = img.data.readUInt32LE(1); w = (b & 0x3fff) + 1; h = ((b >>> 14) & 0x3fff) + 1; alpha = alpha || ((b >>> 28) & 1) === 1
        }
        const d = Buffer.alloc(10)
        d[0] = 0x08 | (alpha ? 0x10 : 0)
        d.writeUIntLE(w - 1, 4, 3); d.writeUIntLE(h - 1, 7, 3)
        chunks.unshift({ id: 'VP8X', data: d })
    }
    chunks.push({ id: 'EXIF', data: exif })
    const parts = [Buffer.from('WEBP', 'latin1')]
    for (const c of chunks) {
        const hd = Buffer.alloc(8); hd.write(c.id, 0, 'latin1'); hd.writeUInt32LE(c.data.length, 4)
        parts.push(hd, c.data); if (c.data.length & 1) parts.push(Buffer.alloc(1))
    }
    const body = Buffer.concat(parts)
    const riff = Buffer.alloc(8); riff.write('RIFF', 0, 'latin1'); riff.writeUInt32LE(body.length, 4)
    return Buffer.concat([riff, body])
}

// ===== Pengolahan =====
async function hasAudio(file) {
    try {
        const { stdout } = await run('ffprobe', ['-v', 'error', '-select_streams', 'a', '-show_entries', 'stream=codec_type', '-of', 'csv=p=0', file])
        return /audio/.test(stdout)
    } catch { return false }
}

async function makeSticker(src, j, dir) {
    const out = path.join(dir, 'st.webp')
    const isImg = j.visual.kind === 'image'
    const anim = Math.min(j.visual.dur, MAX_ANIM)
    const tries = isImg ? [{ q: 80 }, { q: 60 }, { q: 40 }] : [{ q: 60, fps: 15 }, { q: 45, fps: 12 }, { q: 35, fps: 10 }, { q: 25, fps: 8 }]
    let last = null
    for (const t of tries) {
        const args = ['-hide_banner', '-loglevel', 'error', '-y']
        if (!isImg) args.push('-ss', String(j.visual.start), '-t', String(anim))
        args.push('-i', src, '-vf', visualFilter(j.params, isImg ? 0 : t.fps), '-an')
        if (isImg) args.push('-frames:v', '1'); else args.push('-loop', '0')
        args.push('-c:v', 'libwebp', '-q:v', String(t.q), '-compression_level', '6', out)
        await run('ffmpeg', args, { timeout: 180000, maxBuffer: 10 * 1024 * 1024 })
        last = await fs.readFile(out)
        if (last.length <= (isImg ? STATIC_LIMIT : ANIM_LIMIT)) return last
    }
    return last // paling kecil yang bisa dicapai
}

async function makeVoice(visualFile, audioFile, j, dir) {
    const out = path.join(dir, 'voice.ogg')
    const vol = clamp(j.params?.volume || 1, 0.1, 5)
    let args
    if (j.audio && audioFile) args = ['-ss', String(j.audio.start), '-t', String(j.audio.dur), '-i', audioFile]
    else if (j.visual.kind === 'video' && await hasAudio(visualFile)) args = ['-ss', String(j.visual.start), '-t', String(j.visual.dur), '-i', visualFile]
    else return null
    await run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args, '-vn', '-af', `volume=${vol}`, '-ac', '1', '-ar', '48000', '-c:a', 'libopus', '-b:a', '48k', '-f', 'ogg', out], { timeout: 180000 })
    const buf = await fs.readFile(out)
    return buf.length > 1000 ? buf : null
}

async function grab(u) {
    for (let t = 1; t <= 3; t++) {
        try {
            const r = await fetch(new URL(u, BASE).href, { signal: AbortSignal.timeout(90000) })
            if (!r.ok) throw new Error('unduh gagal (' + r.status + ')')
            const ct = String(r.headers.get('content-type') || '').toLowerCase()
            if (/text\/html|application\/json|text\/plain/.test(ct)) throw new Error('berkas bukan media (' + ct + ')')
            return Buffer.from(await r.arrayBuffer())
        } catch (e) {
            if (t === 3) throw e
            await new Promise(res => setTimeout(res, 1500))
        }
    }
}

// Antrean sederhana: satu proses ffmpeg dalam satu waktu.
const queue = []
let running = false
async function pump() {
    if (running) return
    running = true
    try { while (queue.length) { const job = queue.shift(); queue.forEach((j, i) => report(j.code, 'queued', { pos: i + 2 })); try { await job() } catch (e) { console.error('[stikersuara]', e) } } } finally { running = false }
}

async function processJob(m, sock, code) {
    const chat = m.chat || m.jid
    let dir
    let ok = false
    try {
        try { await m.react('⏳') } catch {}
        const r = await fetch(`${BASE}/api/upload?stc=get&code=${code}`, { headers: botKey(), signal: AbortSignal.timeout(30000) })
        const j = await r.json().catch(() => null)
        if (!j?.ok) { try { await m.react('❌') } catch {} ; return m.reply(`❌ *GAGAL*\n\n> ${j?.error || 'Kode tidak bisa dibaca.'}`) }
        await fs.mkdir(TMP_BASE, { recursive: true })
        dir = await fs.mkdtemp(path.join(TMP_BASE, 'stc-'))
        const vfile = path.join(dir, 'visual'), afile = j.audio ? path.join(dir, 'audio') : null
        const [vb, ab] = await Promise.all([grab(j.visual.url), j.audio ? grab(j.audio.url) : null])
        await fs.writeFile(vfile, vb)
        if (ab) await fs.writeFile(afile, ab)

        report(code, 'processing', { stage: 'proses' })
        const webp = addExif(await makeSticker(vfile, j, dir), j.pack, j.author)
        const voice = await makeVoice(vfile, afile, j, dir).catch(e => { console.error('[stikersuara] suara gagal:', ffTail(e)); return null })
        report(code, 'processing', { stage: 'kirim' })
        await sock.sendMessage(chat, { sticker: webp }, { quoted: m })
        if (voice) await sock.sendMessage(chat, { audio: voice, mimetype: 'audio/ogg; codecs=opus', ptt: true }, { quoted: m })
        else if (j.audio || j.visual.kind === 'video') await m.reply('ℹ️ Stiker terkirim tanpa suara (video tidak punya suara atau audio gagal dibaca).')
        ok = true
        try { await m.react('✅') } catch {}
    } catch (err) {
        console.error('[stikersuara]', err)
        try { await m.react('❌') } catch {}
        const full = /ENOSPC|no space left/i.test(String(err?.message || err?.stderr || ''))
        await m.reply(full ? '❌ *PENYIMPANAN SERVER PENUH*\n\n> Kosongkan storage server bot, lalu kirim kode lagi.' : '❌ *GAGAL MEMPROSES*\n\n> Buat kode baru di web lalu coba lagi.')
    } finally {
        report(code, ok ? 'done' : 'failed')
        if (dir) await fs.rm(dir, { recursive: true, force: true }).catch(() => {})
    }
}

async function enqueue(m, sock, code) {
    if (queue.length >= MAX_QUEUE) return m.reply(`⏳ *ANTREAN PENUH*\n\n> Sudah ada ${queue.length} stiker menunggu. Coba lagi sebentar lagi.`)
    const pos = queue.length + (running ? 1 : 0)
    if (pos > 0) { try { await m.reply(`📥 Masuk antrean nomor *${pos}*. Stikermu diproses sebentar lagi.`) } catch {} }
    report(code, 'queued', { pos: pos + 1 })
    queue.push(Object.assign(() => processJob(m, sock, code), { code }))
    pump()
}

async function handler(m, { sock }, forcedCode) {
    const p = m.prefix || '.'
    const cmd = m.command || 'stc'
    const text = [(m.args || []).join(' '), m.quoted?.text, m.quoted?.body].filter(Boolean).join(' ')
    const code = (forcedCode || CODE_RE.exec(text)?.[0] || '').toUpperCase() || undefined
    if (!code) {
        return m.reply(
            `✦ *STIKER SUARA* ✦\n` +
            `> Stiker dari video, GIF, atau foto, lengkap dengan suaranya.\n\n` +
            `╭─「 *CARA PAKAI* 」\n` +
            `│ ◦ Buka ${BASE.replace(/^https?:\/\//, '')}/#/stiker-suara\n` +
            `│ ◦ Pilih media, atur, lalu buat kode\n` +
            `│ ◦ Kirim \`${p}${cmd} STC-XXXXXX\` di sini\n` +
            `╰───────────────`
        )
    }
    return enqueue(m, sock, code)
}

// Dipanggil dari handler.js untuk pesan tanpa prefix berisi kode STC-XXXXXX
const recent = new Map()
async function handleStcCode(m, sock) {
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

export { pluginConfig as config, handler, handleStcCode }
