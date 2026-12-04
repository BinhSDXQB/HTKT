import { test } from 'node:test'
import assert from 'node:assert/strict'
import { laDieuHuongTrinhDuyet, dieuHuongNeuTrinhDuyet } from './api-dieu-huong'

const yeuCau = (h: Record<string, string>) => new Request('https://qlhtkt.htkt.com.vn/api/cchn/x/van-ban?loai=bo-sung', { headers: h })
const json = (status: number) => Response.json({ error: 'x' }, { status })

test('nhận diện điều hướng trình duyệt: Sec-Fetch-Mode ưu tiên, thiếu thì xem Accept', () => {
  assert.equal(laDieuHuongTrinhDuyet(new Headers({ 'sec-fetch-mode': 'navigate' })), true)
  assert.equal(laDieuHuongTrinhDuyet(new Headers({ 'sec-fetch-mode': 'cors', accept: 'text/html' })), false) // fetch dù Accept HTML
  assert.equal(laDieuHuongTrinhDuyet(new Headers({ 'sec-fetch-mode': 'same-origin' })), false)
  assert.equal(laDieuHuongTrinhDuyet(new Headers({ accept: 'text/html,application/xhtml+xml' })), true)
  assert.equal(laDieuHuongTrinhDuyet(new Headers({ accept: 'application/json' })), false)
  assert.equal(laDieuHuongTrinhDuyet(new Headers()), false)
})

test('mở liên kết khi hết phiên → /login; thiếu quyền → /forbidden; fetch giữ JSON; mã khác giữ nguyên', () => {
  const nav = { 'sec-fetch-mode': 'navigate' }
  const r401 = dieuHuongNeuTrinhDuyet(yeuCau(nav), json(401))
  assert.equal(r401.status, 303)
  assert.equal(new URL(r401.headers.get('location')!).pathname, '/login')
  assert.equal(new URL(dieuHuongNeuTrinhDuyet(yeuCau(nav), json(403)).headers.get('location')!).pathname, '/forbidden')
  assert.equal(dieuHuongNeuTrinhDuyet(yeuCau(nav), json(500)).status, 500)
  assert.equal(dieuHuongNeuTrinhDuyet(yeuCau({ 'sec-fetch-mode': 'cors' }), json(401)).status, 401)
})
