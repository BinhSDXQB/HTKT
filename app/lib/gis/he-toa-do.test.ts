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

// ── Chiều ngược WGS84 → VN-2000, KTT theo địa bàn tỉnh cũ (TT 973/2001 Bảng 4; QĐ 05/2007/QĐ-BTNMT) ──
import { readFileSync } from 'node:fs'
import { wgs84SangVn2000, kttTheoMaXa, lapChiMucRanhGioi, timXa, vn2000TaiViTri, chonHeVn2000TheoViTri } from './he-toa-do'

const CHI_MUC = lapChiMucRanhGioi(JSON.parse(readFileSync(new URL('../../public/data/admin-boundaries.geojson', import.meta.url), 'utf8')))

test('WGS84 → VN-2000 → WGS84 khép kín (< 1 cm), X là hướng Bắc, Y hướng Đông có cộng 500 km', () => {
  for (const [lng, lat, ktt] of [[107.0770, 16.8028, 106.25], [106.6370, 17.4571, 106], [105.9588, 17.8583, 106]] as const) {
    const v = wgs84SangVn2000(lng, lat, ktt)
    assert.ok(v.x > 1_800_000 && v.x < 2_000_000 && v.y > 400_000 && v.y < 600_000, JSON.stringify(v))
    const ve = sangWgs84(v.y, v.x, ktt === 106 ? 'VN2000_QUANGBINH_TM3' : 'VN2000_QUANGTRI_TM3')
    assert.ok(khoangCachM([lng, lat], ve) < 0.01)
  }
})

test('KTT theo mã xã: Quảng Bình cũ 106°00\' (≤ 19318), Quảng Trị cũ 106°15\' (từ 19333); mã lạ → null', () => {
  assert.equal(kttTheoMaXa('19318'), 106)
  assert.equal(kttTheoMaXa(18859), 106)
  assert.equal(kttTheoMaXa('19333'), 106.25)
  assert.equal(kttTheoMaXa('19742'), 106.25)
  assert.equal(kttTheoMaXa('abc'), null)
  assert.equal(kttTheoMaXa(null), null)
})

test('Tra xã theo vị trí trên ranh giới thật (78 xã) và tự chọn KTT', () => {
  assert.equal(CHI_MUC.length, 78)
  assert.equal(timXa(CHI_MUC, 107.077049, 16.802806)?.ten, 'Phường Đông Hà')
  assert.equal(vn2000TaiViTri(CHI_MUC, 107.077049, 16.802806)?.ktt, 106.25)
  assert.equal(vn2000TaiViTri(CHI_MUC, 106.637038, 17.457128)?.ktt, 106) // Phường Đồng Hới
  assert.equal(vn2000TaiViTri(CHI_MUC, 108.2, 16.05), null) // Đà Nẵng — ngoài tỉnh
})

test('Nhập VN-2000 chưa rõ KTT: chọn đúng KTT theo tỉnh cũ của điểm', () => {
  const dh = wgs84SangVn2000(107.077049, 16.802806, 106.25) // Đông Hà, bản vẽ dùng KTT 106°15'
  assert.equal(chonHeVn2000TheoViTri(CHI_MUC, dh.y, dh.x), 'VN2000_QUANGTRI_TM3')
  const dho = wgs84SangVn2000(106.637038, 17.457128, 106) // Đồng Hới, KTT 106°00'
  assert.equal(chonHeVn2000TheoViTri(CHI_MUC, dho.y, dho.x), 'VN2000_QUANGBINH_TM3')
  assert.equal(chonHeVn2000TheoViTri(CHI_MUC, 100, 100), null)
})

// ── Codex phản biện VN-2000 (24/11/2026): nhận dạng từ nhiều điểm, điểm gốc 0,0, trường hợp mâu thuẫn ──
import { xacDinhHeTuMau, layMauToaDo, lyDoKhongDoi } from './he-toa-do'

test('Nhận dạng nhiều điểm: bỏ gốc 0,0; độ → WGS84; mét cùng một tỉnh cũ → đúng KTT; trải hai tỉnh cũ → bắt chọn', () => {
  const dh1 = wgs84SangVn2000(107.077049, 16.802806, 106.25), dh2 = wgs84SangVn2000(107.10317, 16.802729, 106.25)
  const g = (pts: number[][]) => [{ type: 'LineString', coordinates: pts }]
  // Gốc (0,0) của DXF đứng đầu không làm bản vẽ bị nhận là WGS84 (#5)
  const mau = layMauToaDo(g([[0, 0], [dh1.y, dh1.x], [dh2.y, dh2.x]]))
  assert.equal(mau.length, 2)
  assert.equal(xacDinhHeTuMau(CHI_MUC, mau).he, 'VN2000_QUANGTRI_TM3')
  assert.equal(xacDinhHeTuMau(CHI_MUC, layMauToaDo(g([[107.07, 16.8], [107.1, 16.81]]))).he, 'EPSG:4326')
  // Lẫn độ và mét
  assert.equal(xacDinhHeTuMau(CHI_MUC, [[107.07, 16.8], [dh1.y, dh1.x]]).he, null)
  // Một điểm Quảng Trị cũ (KTT 106°15') + một điểm Quảng Bình cũ (KTT 106°00') trong cùng bản vẽ → không đoán (#1)
  const dho = wgs84SangVn2000(106.637038, 17.457128, 106)
  const tron = xacDinhHeTuMau(CHI_MUC, [[dh1.y, dh1.x], [dho.y, dho.x]])
  assert.equal(tron.he, null)
  assert.match(tron.lyDo ?? '', /không cùng nằm/)
  // Chưa nạp ranh giới → không đoán
  assert.equal(xacDinhHeTuMau(null, [[dh1.y, dh1.x]]).he, null)
  // Khai báo Web Mercator được tôn trọng
  assert.equal(xacDinhHeTuMau(CHI_MUC, [[11896836, 1922000]], 'EPSG:3857').he, 'EPSG:3857')
})

test('Lý do không đổi được: trong khung tỉnh nhưng không thuộc xã nào ≠ ngoài tỉnh (#6)', () => {
  assert.match(lyDoKhongDoi(107.5, 17.0), /Không xác định được xã/) // biển trong khung tỉnh
  assert.equal(lyDoKhongDoi(108.2, 16.05), 'Ngoài địa bàn tỉnh')
})

import { vn2000CaHaiKtt, tinhCuCuaMa } from './he-toa-do'

test('Cả hai KTT: luôn trả hai cặp X/Y; KTT áp dụng và tên tỉnh cũ theo xã tại điểm', () => {
  const dh = vn2000CaHaiKtt(CHI_MUC, 107.077049, 16.802806)
  assert.equal(dh.ds.length, 2)
  assert.deepEqual(dh.ds.map((d) => d.ktt), [106.25, 106])
  assert.equal(dh.apDung, 106.25)
  assert.equal(dh.tinhCu, 'Quảng Trị cũ')
  assert.ok(Math.abs(dh.ds[0].y - dh.ds[1].y) > 20000) // hai KTT lệch nhau hàng chục km theo hướng Đông
  const dho = vn2000CaHaiKtt(CHI_MUC, 106.637038, 17.457128)
  assert.equal(dho.apDung, 106)
  assert.equal(dho.tinhCu, 'Quảng Bình cũ')
  const bien = vn2000CaHaiKtt(CHI_MUC, 107.5, 17.0)
  assert.equal(bien.apDung, null)
  assert.equal(bien.ds.length, 2)
  assert.equal(tinhCuCuaMa('19742')?.ten, 'Quảng Trị cũ')
  assert.equal(tinhCuCuaMa('x'), null)
})
