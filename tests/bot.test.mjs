import test from 'node:test'
import assert from 'node:assert'
import { visualFilter, addExif } from '../bot/stikersuara.js'

const riff = (chunks) => {
  const body = Buffer.concat([Buffer.from('WEBP'), ...chunks.map(([id, d]) => { const h = Buffer.alloc(8); h.write(id, 0); h.writeUInt32LE(d.length, 4); return Buffer.concat([h, d, d.length & 1 ? Buffer.alloc(1) : Buffer.alloc(0)]) })])
  const h = Buffer.alloc(8); h.write('RIFF', 0); h.writeUInt32LE(body.length, 4)
  return Buffer.concat([h, body])
}
const vp8 = (w, h) => { const d = Buffer.alloc(20); d.writeUInt16LE(w, 6); d.writeUInt16LE(h, 8); return d }

test('visualFilter: potong sesuai zoom dan posisi, bentuk menambah alpha', () => {
  const sq = visualFilter({ shape: 'persegi', zoom: 2, px: 0.25, py: 0.75 }, 15)
  assert.match(sq, /^fps=15,crop=w='min\(iw,ih\)\/2'/)
  assert.match(sq, /0\.25\*iw/); assert.match(sq, /0\.75\*ih/)
  assert.doesNotMatch(sq, /geq/)
  assert.match(visualFilter({ shape: 'bulat' }, 0), /geq=.*,256\),255,0\)/)
  assert.match(visualFilter({ shape: 'rounded' }, 0), /geq/)
  assert.match(visualFilter({ shape: 'ubah' }, 0), /pad=512:512/)
  assert.doesNotMatch(visualFilter({}, 0), /^fps/)
})

test('visualFilter: nilai liar dibatasi', () => {
  assert.match(visualFilter({ zoom: 99, px: 9, py: -4, shape: 'aneh' }, 10), /\/4'/)
  assert.doesNotMatch(visualFilter({ zoom: 99, px: 9, py: -4 }, 10), /9\*iw|-4\*ih/)
})

test('addExif: VP8 sederhana dibungkus VP8X dengan ukuran kanvas benar', () => {
  const out = addExif(riff([['VP8 ', vp8(512, 512)]]), 'Pack', 'Penulis')
  assert.equal(out.toString('latin1', 12, 16), 'VP8X')
  assert.equal(out[20] & 0x08, 0x08)
  assert.equal(out.readUIntLE(24, 3) + 1, 512); assert.equal(out.readUIntLE(27, 3) + 1, 512)
  assert.equal(out.readUInt32LE(4), out.length - 8)
  assert.ok(out.includes(Buffer.from('"sticker-pack-name":"Pack"')))
  assert.ok(out.includes(Buffer.from('"sticker-pack-publisher":"Penulis"')))
})

test('addExif: VP8X yang sudah ada tinggal diberi bendera EXIF', () => {
  const x = Buffer.alloc(10); x[0] = 0x12; x.writeUIntLE(511, 4, 3); x.writeUIntLE(511, 7, 3)
  const out = addExif(riff([['VP8X', x], ['VP8 ', vp8(512, 512)]]), 'P', 'A')
  assert.equal(out[20], 0x12 | 0x08)
  assert.ok(out.includes(Buffer.from('EXIF')))
  assert.equal(out.readUInt32LE(4), out.length - 8)
})

test('addExif: bukan WebP ditolak', () => {
  assert.throws(() => addExif(Buffer.from('bukan webp sama sekali, hanya teks'), 'a', 'b'))
})
