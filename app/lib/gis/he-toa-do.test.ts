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
import { wgs84SangVn2000, kttTheoMaXa, lapChiMucRanhGioi, timXa, vn2000TaiViTri, chonHeVn2000TheoViTri, MA_XA_QUANG_BINH_CU, MA_XA_QUANG_TRI_CU, demDinhNgoaiTinh } from './he-toa-do'

const CHI_MUC = lapChiMucRanhGioi(JSON.parse(readFileSync(new URL('../../public/data/admin-boundaries.geojson', import.meta.url), 'utf8')))

test('WGS84 → VN-2000 → WGS84 khép kín (< 1 cm), X là hướng Bắc, Y hướng Đông có cộng 500 km', () => {
  for (const [lng, lat, ktt] of [[107.0770, 16.8028, 106.25], [106.6370, 17.4571, 106], [105.9588, 17.8583, 106]] as const) {
    const v = wgs84SangVn2000(lng, lat, ktt)
    assert.ok(v.x > 1_800_000 && v.x < 2_000_000 && v.y > 400_000 && v.y < 600_000, JSON.stringify(v))
    const ve = sangWgs84(v.y, v.x, ktt === 106 ? 'VN2000_QUANGBINH_TM3' : 'VN2000_QUANGTRI_TM3')
    assert.ok(khoangCachM([lng, lat], ve) < 0.01)
  }
})

test('KTT theo mã xã: danh sách TƯỜNG MINH 41 + 37 = 78 mã khớp ranh giới; mã lạ (kể cả nằm giữa hai dải) → null', () => {
  assert.equal(MA_XA_QUANG_BINH_CU.length + MA_XA_QUANG_TRI_CU.length, 78)
  assert.deepEqual([...CHI_MUC.map((m) => m.ma)].sort(), [...MA_XA_QUANG_BINH_CU, ...MA_XA_QUANG_TRI_CU].sort())
  assert.equal(kttTheoMaXa('19318'), 106)
  assert.equal(kttTheoMaXa(18859), 106)
  assert.equal(kttTheoMaXa('19333'), 106.25)
  assert.equal(kttTheoMaXa('19742'), 106.25)
  assert.equal(kttTheoMaXa('19320'), null) // không có trong danh sách
  assert.equal(kttTheoMaXa('abc'), null)
  assert.equal(kttTheoMaXa(null), null)
})

test('Tra xã trên ranh giới thật (78 xã): luôn đủ hai cặp X/Y; KTT địa chính cũ theo tỉnh cũ của xã (k3 Điều 27 TT 26/2024 sđ TT 23/2025)', () => {
  assert.equal(CHI_MUC.length, 78)
  assert.equal(timXa(CHI_MUC, 107.077049, 16.802806)?.ten, 'Phường Đông Hà')
  const dh = vn2000TaiViTri(CHI_MUC, 107.077049, 16.802806)
  assert.equal(dh?.kttDiaChinhCu, 106.25)
  assert.equal(dh?.k106.ktt, 106)
  assert.equal(dh?.k10615.ktt, 106.25)
  const dho = vn2000TaiViTri(CHI_MUC, 106.637038, 17.457128) // Phường Đồng Hới
  assert.equal(dho?.kttDiaChinhCu, 106)
  assert.ok(dho && Math.abs(dho.k106.y - dho.k10615.y) > 20000)
  assert.equal(vn2000TaiViTri(CHI_MUC, 108.2, 16.05), null) // Đà Nẵng — ngoài tỉnh
})

test('Nhập VN-2000 chưa rõ KTT: chỉ nhận khi đúng một KTT cho vị trí hợp lý; cả hai hợp lý thì bắt chọn', () => {
  // Đồng Hới theo 106°00': nếu hiểu là 106°15' thì lệch ra biển → chỉ 106°00' hợp lý
  const dho = wgs84SangVn2000(106.637038, 17.457128, 106)
  assert.equal(chonHeVn2000TheoViTri(CHI_MUC, dho.y, dho.x), 'VN2000_QUANGBINH_TM3')
  // Lao Bảo (tây Quảng Trị cũ) theo 106°15': hiểu là 106°00' thì lệch sang Lào → chỉ 106°15' hợp lý
  const lb = wgs84SangVn2000(106.626356, 16.640225, 106.25)
  assert.equal(chonHeVn2000TheoViTri(CHI_MUC, lb.y, lb.x), 'VN2000_QUANGTRI_TM3')
  // Đông Hà theo 106°15': hiểu là 106°00' vẫn rơi trong tỉnh → mơ hồ, bắt chọn
  const dh = wgs84SangVn2000(107.077049, 16.802806, 106.25)
  assert.equal(chonHeVn2000TheoViTri(CHI_MUC, dh.y, dh.x), null)
  assert.match(xacDinhHeTuMau(CHI_MUC, [[dh.y, dh.x]]).lyDo ?? '', /cả hai KTT/)
  assert.equal(chonHeVn2000TheoViTri(CHI_MUC, 100, 100), null)
})

// ── Codex phản biện VN-2000 (24/11/2026): nhận dạng từ nhiều điểm, điểm gốc 0,0, trường hợp mâu thuẫn ──
import { xacDinhHeTuMau, layMauToaDo, lyDoKhongDoi } from './he-toa-do'

test('Nhận dạng nhiều điểm: bỏ gốc 0,0; độ → WGS84; lẫn độ và mét → bắt chọn; khai báo Mercator được tôn trọng', () => {
  const dho1 = wgs84SangVn2000(106.637038, 17.457128, 106), dho2 = wgs84SangVn2000(106.6, 17.48, 106)
  const g = (pts: number[][]) => [{ type: 'LineString', coordinates: pts }]
  // Gốc (0,0) của DXF đứng đầu không làm bản vẽ bị nhận là WGS84 (#5)
  const mau = layMauToaDo(g([[0, 0], [dho1.y, dho1.x], [dho2.y, dho2.x]]))
  assert.equal(mau.length, 2)
  assert.equal(xacDinhHeTuMau(CHI_MUC, mau).he, 'VN2000_QUANGBINH_TM3')
  assert.equal(xacDinhHeTuMau(CHI_MUC, layMauToaDo(g([[107.07, 16.8], [107.1, 16.81]]))).he, 'EPSG:4326')
  assert.equal(xacDinhHeTuMau(CHI_MUC, [[107.07, 16.8], [dho1.y, dho1.x]]).he, null)
  // Một điểm Lao Bảo theo 106°15' + một điểm Đồng Hới theo 106°00' trong cùng bản vẽ → không KTT nào hợp lý cho tất cả
  const lb = wgs84SangVn2000(106.626356, 16.640225, 106.25)
  const tron = xacDinhHeTuMau(CHI_MUC, [[lb.y, lb.x], [dho1.y, dho1.x]])
  assert.equal(tron.he, null)
  assert.match(tron.lyDo ?? '', /không nằm trọn/)
  assert.equal(xacDinhHeTuMau(null, [[dho1.y, dho1.x]]).he, null)
  assert.equal(xacDinhHeTuMau(CHI_MUC, [[11896836, 1922000]], 'EPSG:3857').he, 'EPSG:3857')
})

test('Lý do không đổi được: trong khung tỉnh nhưng không thuộc xã nào ≠ ngoài tỉnh (#6)', () => {
  assert.match(lyDoKhongDoi(107.5, 17.0), /Không xác định được xã/) // biển trong khung tỉnh
  assert.equal(lyDoKhongDoi(108.2, 16.05), 'Ngoài địa bàn tỉnh')
})

import { vn2000CaHaiKtt, tinhCuCuaMa } from './he-toa-do'

test('Cả hai KTT: luôn trả hai cặp X/Y (106°00\' trước) + KTT địa chính cũ của khu vực; biển → không có KTT cũ', () => {
  const dh = vn2000CaHaiKtt(CHI_MUC, 107.077049, 16.802806)
  assert.deepEqual(dh.ds.map((d) => d.ktt), [106, 106.25])
  assert.equal(dh.kttDiaChinhCu, 106.25)
  assert.equal(dh.tinhCu, 'Quảng Trị cũ')
  const dho = vn2000CaHaiKtt(CHI_MUC, 106.637038, 17.457128)
  assert.equal(dho.kttDiaChinhCu, 106)
  assert.equal(dho.tinhCu, 'Quảng Bình cũ')
  const bien = vn2000CaHaiKtt(CHI_MUC, 107.5, 17.0)
  assert.equal(bien.kttDiaChinhCu, null)
  assert.equal(bien.ds.length, 2)
  assert.equal(tinhCuCuaMa('19742')?.ten, 'Quảng Trị cũ')
  assert.equal(tinhCuCuaMa('x'), null)
})

// ── Đối chiếu thư viện độc lập proj4js (bản đóng gói trong dự án Bando_QT) — chạy khi có tệp ──
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
const PROJ4_JS = 'C:/Troly/Bando_QT/assets/vendor/proj4.js'

test('Khớp proj4js (EPSG:6960, Coordinate Frame) ≤ 5 mm trên 6 điểm × 2 KTT; khác quy ước Position Vector ~0,7 m', { skip: !existsSync(PROJ4_JS) && 'không có proj4.js' }, () => {
  const proj4 = createRequire(import.meta.url)(PROJ4_JS)
  const T = '-191.90441429,-39.30318279,-111.45032835'
  // towgs84 của PROJ là Position Vector → biểu diễn Coordinate Frame bằng cách đảo dấu 3 góc xoay
  const cf = (k: number) => `+proj=tmerc +lat_0=0 +lon_0=${k} +k=0.9999 +x_0=500000 +y_0=0 +ellps=WGS84 +towgs84=${T},0.00928836,-0.01975479,0.00427372,0.252906278 +units=m +no_defs`
  const pv = (k: number) => `+proj=tmerc +lat_0=0 +lon_0=${k} +k=0.9999 +x_0=500000 +y_0=0 +ellps=WGS84 +towgs84=${T},-0.00928836,0.01975479,-0.00427372,0.252906278 +units=m +no_defs`
  const diem: [number, number][] = [[107.077049, 16.802806], [106.637038, 17.457128], [105.723681, 17.814171], [107.340201, 16.748498], [107.339999, 17.158349], [106.698455, 16.511767]]
  for (const k of [106, 106.25]) for (const [lng, lat] of diem) {
    const v = wgs84SangVn2000(lng, lat, k)
    const [e, n] = proj4('EPSG:4326', cf(k), [lng, lat])
    assert.ok(Math.hypot(v.y - e, v.x - n) < 0.005, `lệch ${Math.hypot(v.y - e, v.x - n)} m tại ${lng},${lat} KTT ${k}`)
    const [e2, n2] = proj4('EPSG:4326', pv(k), [lng, lat])
    const d = Math.hypot(v.y - e2, v.x - n2)
    assert.ok(d > 0.5 && d < 0.9, `PV lệch ${d}`)
  }
})

test('Nhận dạng tự động chỉ là GỢI Ý (tuDoan) và kiểm MỌI đỉnh ngoài tỉnh, không chỉ đỉnh đầu', () => {
  const dho1 = wgs84SangVn2000(106.637038, 17.457128, 106)
  const kq = xacDinhHeTuMau(CHI_MUC, [[dho1.y, dho1.x]])
  assert.equal(kq.he, 'VN2000_QUANGBINH_TM3')
  assert.equal(kq.tuDoan, true)
  assert.equal(kq.soDiem, 1)
  assert.equal(xacDinhHeTuMau(CHI_MUC, [[107.07, 16.8]]).tuDoan, undefined) // WGS84 dạng độ: không phải đoán KTT
  // Đỉnh thứ 3 (không phải đỉnh đầu) nằm ngoài tỉnh vẫn bị đếm
  const d = demDinhNgoaiTinh([{ type: 'LineString', coordinates: [[107.07, 16.8], [107.1, 16.81], [108.2, 16.05]] }])
  assert.deepEqual(d, { tong: 3, ngoai: 1 })
})
