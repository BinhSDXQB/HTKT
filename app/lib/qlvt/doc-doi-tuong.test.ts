// QV-09 (Codex #3): docDoiTuong có trần byte, đếm khi đọc luồng (chặn cả body chunked không có Content-Length).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { docDoiTuong, GIOI_HAN_JSON_BYTES } from './doc-doi-tuong.ts'

const yc = (body: BodyInit, headers: Record<string, string> = {}) =>
  new Request('http://x.local/api/qlvt/thu', { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body, duplex: 'half' } as RequestInit)

/** Luồng không khai Content-Length, phát `n` byte theo từng mẩu. */
function luong(n: number, manh = 64 * 1024, dau = '{"a":"') {
  let da = 0
  return new ReadableStream<Uint8Array>({
    pull(c) {
      if (da === 0) { c.enqueue(new TextEncoder().encode(dau)); da = dau.length; return }
      if (da >= n) { c.close(); return }
      const k = Math.min(manh, n - da)
      c.enqueue(new Uint8Array(k).fill(0x61)); da += k
    },
  })
}

test('docDoiTuong: đối tượng nhỏ đọc được; mảng, null, JSON hỏng → null', async () => {
  assert.deepEqual(await docDoiTuong(yc('{"thaoTac":"lop"}')), { thaoTac: 'lop' })
  assert.equal(await docDoiTuong(yc('[1,2]')), null)
  assert.equal(await docDoiTuong(yc('null')), null)
  assert.equal(await docDoiTuong(yc('{hỏng')), null)
})

test('docDoiTuong: trần mặc định 3 MiB', () => assert.equal(GIOI_HAN_JSON_BYTES, 3 * 1024 * 1024))

test('docDoiTuong: Content-Length khai vượt trần → null, không đọc body', async () => {
  let doc = false
  // highWaterMark 0: luồng không tự kéo trước khi có người đọc.
  const s = new ReadableStream<Uint8Array>({ pull(c) { doc = true; c.close() } }, { highWaterMark: 0 })
  assert.equal(await docDoiTuong(yc(s, { 'content-length': String(GIOI_HAN_JSON_BYTES + 1) })), null)
  assert.equal(doc, false)
})

test('docDoiTuong: body chunked vượt trần → null, dừng đọc ngay khi vượt', async () => {
  assert.equal(await docDoiTuong(yc(luong(GIOI_HAN_JSON_BYTES + 10))), null)
  // trần nhỏ để thử nhanh: 100 byte
  assert.equal(await docDoiTuong(yc(luong(200, 16)), 100), null)
})

test('docDoiTuong: body chunked đúng bằng trần vẫn đọc được', async () => {
  const s = '{"a":"' + 'x'.repeat(100 - 8) + '"}'
  assert.equal(Buffer.byteLength(s), 100)
  assert.deepEqual(await docDoiTuong(yc(new Blob([s]).stream()), 100), { a: 'x'.repeat(92) })
})
