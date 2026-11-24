import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sangWgs84, nguocTm, datumVn2000SangWgs84, nhanDangHeToaDo, chuyenHinhHoc, trongKhungTinh, toaDoDau } from './he-toa-do'

const R = 6371000
const khoangCachM = ([lo1, la1]: [number, number], [lo2, la2]: [number, number]) => {
  const r = Math.PI / 180
  return R * Math.hypot((la2 - la1) * r, (lo2 - lo1) * r * Math.cos(la1 * r))
}

// Phép thuận TM độc lập (Snyder) để kiểm vòng: (vĩ độ, kinh độ) → (x, y).
function thuanTm(latDo: number, lonDo: number, ktt: number, k0 = 0.9999): [number, number] {
  const a = 6378137, f = 1 / 298.257223563, e2 = 2 * f - f * f, ep2 = e2 / (1 - e2)
  const lat = latDo * Math.PI / 180, dl = (lonDo - ktt) * Math.PI / 180
  const n = a / Math.sqrt(1 - e2 * Math.sin(lat) ** 2), t = Math.tan(lat) ** 2, c = ep2 * Math.cos(lat) ** 2, A = dl * Math.cos(lat)
  const m = a * ((1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256) * lat - (3 * e2 / 8 + 3 * e2 ** 2 / 32 + 45 * e2 ** 3 / 1024) * Math.sin(2 * lat)
    + (15 * e2 ** 2 / 256 + 45 * e2 ** 3 / 1024) * Math.sin(4 * lat) - (35 * e2 ** 3 / 3072) * Math.sin(6 * lat))
  const x = 500000 + k0 * n * (A + (1 - t + c) * A ** 3 / 6 + (5 - 18 * t + t * t + 72 * c - 58 * ep2) * A ** 5 / 120)
  const y = k0 * (m + n * Math.tan(lat) * (A * A / 2 + (5 - t + 9 * c + 4 * c * c) * A ** 4 / 24 + (61 - 58 * t + t * t + 600 * c - 330 * ep2) * A ** 6 / 720))
  return [x, y]
}

test('VN-2000: chiếu ngược TM khớp phép thuận độc lập (sai số < 1 cm)', () => {
  for (const [lat, lon, ktt] of [[16.8165, 107.1, 106.25], [17.4689, 106.6, 106.0], [16.75, 106.5, 106.25]] as const) {
    const [x, y] = thuanTm(lat, lon, ktt)
    const [la, lo] = nguocTm(x, y, ktt)
    assert.ok(khoangCachM([lon, lat], [lo * 180 / Math.PI, la * 180 / Math.PI]) < 0.01)
  }
})

test('VN-2000 → WGS84: có chuyển datum (lệch ~225 m so với chỉ chiếu ngược), khớp tính độc lập', () => {
  const [x, y] = [500000, 1937000]
  const [la0, lo0] = nguocTm(x, y, 106.0)
  const chiChieu: [number, number] = [lo0 * 180 / Math.PI, la0 * 180 / Math.PI]
  const kq = sangWgs84(x, y, 'VN2000_QUANGBINH_TM3')
  const d = khoangCachM(chiChieu, kq)
  assert.ok(d > 200 && d < 250, `lệch datum ${d}`)
  // Tính độc lập bằng Python 24/11/2026 (quy ước Position Vector, khác Coordinate Frame < 1 m): 17,513008 / 106,001836
  assert.ok(khoangCachM(kq, [106.001836, 17.513008]) < 2)
  const [la, lo] = datumVn2000SangWgs84(la0, lo0)
  assert.ok(Math.abs(la * 180 / Math.PI - kq[1]) < 1e-12 && Math.abs(lo * 180 / Math.PI - kq[0]) < 1e-12)
})

test('VN-2000: chọn nhầm KTT 106°15\' thay 106°00\' lệch hàng chục km — hai hệ là hai lựa chọn riêng', () => {
  const a = sangWgs84(500000, 1937000, 'VN2000_QUANGBINH_TM3')
  const b = sangWgs84(500000, 1937000, 'VN2000_QUANGTRI_TM3')
  assert.ok(khoangCachM(a, b) > 20000)
  assert.ok(trongKhungTinh(a) && trongKhungTinh(b))
})

test('Web Mercator và WGS84', () => {
  const [lng, lat] = sangWgs84(11896836.8, 1922000, 'EPSG:3857')
  assert.ok(Math.abs(lng - 106.869) < 0.01 && lat > 16.9 && lat < 17.1)
  assert.deepEqual(sangWgs84(107.1, 16.8, 'EPSG:4326'), [107.1, 16.8])
})

test('Nhận dạng: chỉ khẳng định WGS84 khi là số độ; tọa độ mét không khai báo → phải chọn (null)', () => {
  assert.equal(nhanDangHeToaDo([107.1, 16.8]), 'EPSG:4326')
  assert.equal(nhanDangHeToaDo([568000, 1863000]), null)
  assert.equal(nhanDangHeToaDo([11896836, 1922000]), null)
  assert.equal(nhanDangHeToaDo([11896836, 1922000], 'EPSG:3857'), 'EPSG:3857')
  assert.equal(nhanDangHeToaDo([568000, 1863000], 'urn:ogc:def:crs:OGC:1.3:CRS84'), null) // khai báo WGS84 nhưng số là mét → không tin
  assert.equal(nhanDangHeToaDo(null), null)
})

test('Chuyển hình học lồng nhau và lấy tọa độ đầu', () => {
  const g = { type: 'Polygon', coordinates: [[[107.1, 16.8], [107.2, 16.8], [107.2, 16.9], [107.1, 16.8]]] }
  assert.deepEqual(chuyenHinhHoc(g, 'EPSG:4326'), g)
  assert.deepEqual(toaDoDau({ type: 'GeometryCollection', geometries: [{ type: 'Point', coordinates: [1, 2] }] }), [1, 2])
  assert.equal(toaDoDau(null), null)
})
