import { test } from 'node:test'
import assert from 'node:assert/strict'
import { lapChiMucTuyen, xetGiaoHanhLang } from './hanh-lang'

// Tim tuyến dọc vĩ độ 16,8°, từ 107,00° đến 107,10° kinh Đông (~10,6 km)
const LAT = 16.8
const tuyen = lapChiMucTuyen([{ type: 'LineString', coordinates: [[107.0, LAT], [107.1, LAT]] }])
const doBac = (m: number) => m / (6371000 * Math.PI / 180) // mét → độ vĩ
const vuong = (lng: number, lat: number, canhDo: number) => ({
  type: 'Polygon',
  coordinates: [[[lng, lat], [lng + canhDo, lat], [lng + canhDo, lat + canhDo], [lng, lat + canhDo], [lng, lat]]],
})

test('Khu TĐC cách tim tuyến 40 m: hành lang 60 m không giao, 100 m giao; khoảng cách ≈ 40 m', () => {
  const tdc = vuong(107.05, LAT + doBac(40), 0.002)
  const k60 = xetGiaoHanhLang(tdc, tuyen, 60)
  assert.deepEqual(k60, { giao: false, khoangCachM: null }) // xa hơn phạm vi lọc (30 m + 1 m)
  const k100 = xetGiaoHanhLang(tdc, tuyen, 100)
  assert.equal(k100.giao, true)
  assert.ok(k100.khoangCachM !== null && Math.abs(k100.khoangCachM - 40) < 0.5, String(k100.khoangCachM))
})

test('Tuyến cắt ngang khu TĐC (không có đỉnh tuyến bên trong) → khoảng cách 0', () => {
  const tdc = vuong(107.05, LAT - 0.001, 0.002)
  assert.deepEqual(xetGiaoHanhLang(tdc, tuyen, 10), { giao: true, khoangCachM: 0 })
})

test('Khu TĐC bao trọn một đoạn tuyến ngắn → giao (đỉnh tuyến nằm trong)', () => {
  const ngan = lapChiMucTuyen([{ type: 'LineString', coordinates: [[107.051, LAT], [107.052, LAT]] }])
  assert.deepEqual(xetGiaoHanhLang(vuong(107.05, LAT - 0.001, 0.003), ngan, 10), { giao: true, khoangCachM: 0 })
})

test('Tuyến chạy trong LỖ của khu TĐC (đa giác có lỗ) → không tính là nằm trong; đo tới mép lỗ', () => {
  const ngan = lapChiMucTuyen([{ type: 'LineString', coordinates: [[107.0505, LAT], [107.0515, LAT]] }])
  const lo = doBac(200) // lỗ cạnh ~ ±200 m quanh tuyến
  const tdc = {
    type: 'Polygon',
    coordinates: [
      [[107.04, LAT - 0.01], [107.06, LAT - 0.01], [107.06, LAT + 0.01], [107.04, LAT + 0.01], [107.04, LAT - 0.01]],
      [[107.045, LAT - lo], [107.055, LAT - lo], [107.055, LAT + lo], [107.045, LAT + lo], [107.045, LAT - lo]],
    ],
  }
  const kq = xetGiaoHanhLang(tdc, ngan, 100)
  assert.equal(kq.giao, false)
  assert.ok(kq.khoangCachM !== null && Math.abs(kq.khoangCachM - 200) < 1, String(kq.khoangCachM))
  assert.equal(xetGiaoHanhLang(tdc, ngan, 420).giao, true)
})

test('Khu TĐC dạng điểm và MultiPolygon; khu ở xa → không giao, khoảng cách null (ngoài phạm vi lọc)', () => {
  assert.equal(xetGiaoHanhLang({ type: 'Point', coordinates: [107.02, LAT + doBac(25)] }, tuyen, 60).giao, true)
  assert.equal(xetGiaoHanhLang({ type: 'Point', coordinates: [107.02, LAT + doBac(35)] }, tuyen, 60).giao, false)
  const mp = { type: 'MultiPolygon', coordinates: [vuong(107.2, 17, 0.001).coordinates, vuong(107.03, LAT + doBac(20), 0.001).coordinates] }
  assert.equal(xetGiaoHanhLang(mp, tuyen, 60).giao, true)
  assert.deepEqual(xetGiaoHanhLang(vuong(107.5, 17.5, 0.01), tuyen, 60), { giao: false, khoangCachM: null })
  assert.deepEqual(xetGiaoHanhLang(null, tuyen, 60), { giao: false, khoangCachM: null })
})

test('Vượt quá đầu tuyến: đo tới điểm cuối, không kéo dài tuyến', () => {
  const tdc = { type: 'Point', coordinates: [107.1 + 50 / (6371000 * Math.PI / 180 * Math.cos(LAT * Math.PI / 180)), LAT] }
  const kq = xetGiaoHanhLang(tdc, tuyen, 200)
  assert.equal(kq.giao, true)
  assert.ok(kq.khoangCachM !== null && Math.abs(kq.khoangCachM - 50) < 0.5, String(kq.khoangCachM))
})

test('Nhận GeoJSON Feature (bóc .geometry) cho cả khu TĐC và tim tuyến', () => {
  const tdc = { type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [107.05, LAT + doBac(10)] } }
  assert.equal(xetGiaoHanhLang(tdc, tuyen, 60).giao, true)
  const tuyenF = lapChiMucTuyen([{ type: 'Feature', geometry: { type: 'LineString', coordinates: [[107.0, LAT], [107.1, LAT]] } }])
  assert.equal(tuyenF.doan.length, 1)
})
