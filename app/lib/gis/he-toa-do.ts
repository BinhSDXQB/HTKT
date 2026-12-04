// Chuyển hệ tọa độ bản vẽ nhập vào bản đồ (WGS84 / Web Mercator / VN-2000 TM-3) → WGS84 (kinh độ, vĩ độ).
// Rà soát 24/11/2026 (Codex phản biện việc Gemini làm 29/6/2026):
//   - Bản cũ chỉ chiếu ngược TM trên ellipsoid WGS84, KHÔNG chuyển datum VN-2000 → WGS84 → lệch khoảng 225 m.
//   - Tỉnh Quảng Trị mới gồm địa bàn Quảng Bình cũ: VN-2000 KTT 106°00' (Quảng Bình) và 106°15' (Quảng Trị cũ);
//     dùng nhầm KTT lệch khoảng 26 km → phải chọn đúng, KHÔNG tự đoán hệ tọa độ dạng mét.
// Tham số datum: 7 tham số của QĐ 05/2007/QĐ-BTNMT (ΔX0 -191,90441429; ΔY0 -39,30318279; ΔZ0 -111,45032835 m; góc xoay
// X -0,00928836", Y 0,01975479", Z -0,00427372"; k = 1,000000252906278) — QĐ KHÔNG ghi chiều và công thức; chiều
// VN-2000 → WGS84, quy ước Coordinate Frame lấy theo EPSG:6960 (cùng bộ số). Múi 3°, k0 = 0,9999 và kinh tuyến trục
// từng tỉnh cũ: TT 973/2001/TT-TCĐC Phụ lục mục II.1.c Bảng 4 (Quảng Bình 106°00', Quảng Trị 106°15').
// KTT CỦA TỈNH QUẢNG TRỊ MỚI (sau 01/7/2025) — phụ thuộc LOẠI BẢN ĐỒ (tra và kiểm chứng 24/11/2026):
//   - Bản đồ hành chính cấp tỉnh: 106°00' — TT 24/2025/TT-BNNMT Điều 13 k16, Phụ lục (thay Phụ lục B QCVN 80:2024/BTNMT),
//     dòng 22 "Quảng Trị 106°00'" (đọc qua luatvietnam.vn).
//   - Bản đồ địa chính: Phụ lục 01 TT 26/2024/TT-BTNMT sửa theo k5 Điều 18 TT 23/2025/TT-BNNMT, dòng 24 "Quảng Trị" có HAI
//     giá trị 106°00' và 106°15' — VERIFIED trên ảnh trang 46 Văn bản hợp nhất 34/VBHN-BNNMT (08/8/2025, có chữ ký số).
//     Khoản 3 Điều 27 (bổ sung bởi TT 23/2025): bản đồ địa chính, trích đo lập trước sáp nhập "Giữ nguyên kinh tuyến trục"
//     → dữ liệu cũ: Quảng Bình cũ 106°00', Quảng Trị cũ 106°15' (TT 973/2001 Bảng 4; TT 26/2024 bản gốc). Văn bản KHÔNG quy
//     định cách chọn giữa hai giá trị cho lần đo mới → theo hồ sơ kỹ thuật từng dự án; hệ thống luôn tính CẢ HAI.
// Kiểm chứng phép tính 24/11/2026: so proj4js (bản đóng gói trong Bando_QT, towgs84 biểu diễn Coordinate Frame) chênh ≤ 0,7 mm
// trên 6 điểm × 2 KTT trong lần chạy đó — đây là độ khớp giữa hai cách cài đặt, KHÔNG phải độ chính xác tọa độ thực địa.
// EPSG:6960 công bố độ chính xác phép biến đổi 1,0 m trong phạm vi áp dụng (đất liền); quy ước Coordinate Frame là GIẢ ĐỊNH
// theo EPSG (QĐ 05/2007 không ghi) — hiểu theo Position Vector sẽ lệch ~0,7 m. Cần đối chiếu điểm khống chế địa phương.
// Helmert tính với độ cao ellipsoid h = 0 (dữ liệu không có độ cao): Gemini phản biện 25/11/2026, Claude tính lại —
// h = 100 / 500 / 1.500 m làm lệch mặt bằng ~0,4 / 1,8 / 5,3 cm (vùng núi phía tây). Nhỏ so với 1,0 m của bộ tham số.

export type HeToaDo = 'EPSG:4326' | 'EPSG:3857' | 'VN2000_QUANGTRI_TM3' | 'VN2000_QUANGBINH_TM3'

export const HE_TOA_DO_NHAP: { value: HeToaDo; label: string; ktt?: number }[] = [
  { value: 'EPSG:4326', label: 'WGS84 (kinh độ, vĩ độ) / EPSG:4326' },
  { value: 'EPSG:3857', label: 'Web Mercator / EPSG:3857' },
  // Khoá giữ nguyên để tương thích. Tỉnh Quảng Trị (mới) dùng cả hai KTT cho bản đồ địa chính (TT 23/2025).
  { value: 'VN2000_QUANGBINH_TM3', label: "VN-2000 TM-3, KTT 106°00' (bản đồ hành chính tỉnh; địa chính — dữ liệu Quảng Bình cũ)", ktt: 106.0 },
  { value: 'VN2000_QUANGTRI_TM3', label: "VN-2000 TM-3, KTT 106°15' (địa chính — dữ liệu Quảng Trị cũ)", ktt: 106.25 },
]

const A = 6378137
const F = 1 / 298.257223563
const E2 = 2 * F - F * F
const toDeg = (r: number) => (r * 180) / Math.PI
const toRad = (d: number) => (d * Math.PI) / 180

export const THAM_SO_VN2000_WGS84 = { tx: -191.90441429, ty: -39.30318279, tz: -111.45032835, rx: -0.00928836, ry: 0.01975479, rz: -0.00427372, dsPpm: 0.252906278 }

/** Chiếu ngược Transverse Mercator (ellipsoid WGS84 — VN-2000 dùng cùng ellipsoid) → [vĩ độ, kinh độ] radian. */
export function nguocTm(x: number, y: number, kttDo: number, k0 = 0.9999, x0 = 500000, y0 = 0): [number, number] {
  const ep2 = E2 / (1 - E2)
  const m = (y - y0) / k0
  const mu = m / (A * (1 - E2 / 4 - (3 * E2 * E2) / 64 - (5 * E2 ** 3) / 256))
  const e1 = (1 - Math.sqrt(1 - E2)) / (1 + Math.sqrt(1 - E2))
  const fp = mu + (3 * e1 / 2 - 27 * e1 ** 3 / 32) * Math.sin(2 * mu) + (21 * e1 ** 2 / 16 - 55 * e1 ** 4 / 32) * Math.sin(4 * mu)
    + (151 * e1 ** 3 / 96) * Math.sin(6 * mu) + (1097 * e1 ** 4 / 512) * Math.sin(8 * mu)
  const s = Math.sin(fp), c = Math.cos(fp), t = Math.tan(fp)
  const c1 = ep2 * c * c, t1 = t * t
  const n1 = A / Math.sqrt(1 - E2 * s * s)
  const r1 = (A * (1 - E2)) / (1 - E2 * s * s) ** 1.5
  const d = (x - x0) / (n1 * k0)
  const lat = fp - ((n1 * t) / r1) * (d ** 2 / 2 - (5 + 3 * t1 + 10 * c1 - 4 * c1 ** 2 - 9 * ep2) * d ** 4 / 24
    + (61 + 90 * t1 + 298 * c1 + 45 * t1 ** 2 - 252 * ep2 - 3 * c1 ** 2) * d ** 6 / 720)
  const lon = toRad(kttDo) + (d - (1 + 2 * t1 + c1) * d ** 3 / 6 + (5 - 2 * c1 + 28 * t1 - 3 * c1 ** 2 + 8 * ep2 + 24 * t1 ** 2) * d ** 5 / 120) / c
  return [lat, lon]
}

function sangEcef(lat: number, lon: number, h = 0): [number, number, number] {
  const n = A / Math.sqrt(1 - E2 * Math.sin(lat) ** 2)
  return [(n + h) * Math.cos(lat) * Math.cos(lon), (n + h) * Math.cos(lat) * Math.sin(lon), (n * (1 - E2) + h) * Math.sin(lat)]
}

function tuEcef(x: number, y: number, z: number): [number, number] {
  const lon = Math.atan2(y, x)
  const p = Math.hypot(x, y)
  let lat = Math.atan2(z, p * (1 - E2))
  for (let i = 0; i < 8; i++) {
    const n = A / Math.sqrt(1 - E2 * Math.sin(lat) ** 2)
    const h = p / Math.cos(lat) - n
    lat = Math.atan2(z, p * (1 - (E2 * n) / (n + h)))
  }
  return [lat, lon]
}

/** Datum VN-2000 → WGS84, Helmert 7 tham số, quy ước Coordinate Frame (EPSG:9607/6960). */
export function datumVn2000SangWgs84(lat: number, lon: number): [number, number] {
  const { tx, ty, tz, rx, ry, rz, dsPpm } = THAM_SO_VN2000_WGS84
  const giay = Math.PI / 180 / 3600
  const [X, Y, Z] = sangEcef(lat, lon)
  const ax = rx * giay, ay = ry * giay, az = rz * giay
  const s = 1 + dsPpm * 1e-6
  // Coordinate Frame: ma trận quay ngược dấu so với Position Vector.
  const X2 = tx + s * (X + az * Y - ay * Z)
  const Y2 = ty + s * (-az * X + Y + ax * Z)
  const Z2 = tz + s * (ay * X - ax * Y + Z)
  return tuEcef(X2, Y2, Z2)
}

/** Một cặp tọa độ bản vẽ (x = Đông/kinh độ, y = Bắc/vĩ độ) → [kinh độ, vĩ độ] WGS84. */
export function sangWgs84(x: number, y: number, he: HeToaDo): [number, number] {
  if (he === 'EPSG:4326') return [x, y]
  if (he === 'EPSG:3857') return [toDeg(x / A), toDeg(2 * Math.atan(Math.exp(y / A)) - Math.PI / 2)]
  const ktt = HE_TOA_DO_NHAP.find((h) => h.value === he)?.ktt
  if (ktt == null) throw new Error(`Hệ tọa độ không hỗ trợ: ${he}`)
  const [lat0, lon0] = nguocTm(x, y, ktt)
  const [lat, lon] = datumVn2000SangWgs84(lat0, lon0)
  return [toDeg(lon), toDeg(lat)]
}

/**
 * Nhận dạng hệ tọa độ từ tọa độ đầu tiên: chỉ khẳng định WGS84 khi số nằm trong miền độ. Tọa độ dạng mét có thể là
 * Web Mercator hoặc VN-2000 với hai KTT khác nhau → trả null, người dùng PHẢI chọn (Codex phản biện #1).
 */
export function nhanDangHeToaDo(toaDo: [number, number] | null, khaiBao?: string | null): HeToaDo | null {
  const kb = (khaiBao || '').toUpperCase()
  if (/4326|WGS ?84|CRS84/.test(kb)) {
    if (!toaDo || (Math.abs(toaDo[0]) <= 180 && Math.abs(toaDo[1]) <= 90)) return 'EPSG:4326'
  }
  if (/3857|900913|WEB ?MERCATOR/.test(kb)) return 'EPSG:3857'
  if (!toaDo) return null
  const [x, y] = toaDo
  if (Math.abs(x) <= 180 && Math.abs(y) <= 90) return 'EPSG:4326'
  return null
}

/** Khung bao địa bàn tỉnh Quảng Trị (mới) mở rộng ~0,3°: kiểm tra kết quả chuyển đổi có rơi vào tỉnh không. */
export const KHUNG_QUANG_TRI = { minLng: 105.3, maxLng: 107.7, minLat: 16.0, maxLat: 18.4 }
export const trongKhungTinh = ([lng, lat]: [number, number]) =>
  lng >= KHUNG_QUANG_TRI.minLng && lng <= KHUNG_QUANG_TRI.maxLng && lat >= KHUNG_QUANG_TRI.minLat && lat <= KHUNG_QUANG_TRI.maxLat

/** Chuyển toàn bộ hình học GeoJSON (kể cả GeometryCollection). */
export function chuyenHinhHoc<G extends { type: string }>(g: G, he: HeToaDo): G {
  const doi = (c: unknown): unknown => {
    if (!Array.isArray(c)) return c
    if (typeof c[0] === 'number' && typeof c[1] === 'number') return sangWgs84(c[0], c[1], he)
    return c.map(doi)
  }
  const any = g as unknown as { type: string; coordinates?: unknown; geometries?: { type: string }[] }
  if (any.type === 'GeometryCollection') return { ...g, geometries: (any.geometries || []).map((x) => chuyenHinhHoc(x, he)) }
  return { ...g, coordinates: doi(any.coordinates) }
}

/** Tọa độ đầu tiên của một hình học GeoJSON. */
export function toaDoDau(g: unknown): [number, number] | null {
  const any = g as { type?: string; coordinates?: unknown; geometries?: unknown[] } | null
  if (!any) return null
  if (any.type === 'GeometryCollection') {
    for (const x of any.geometries || []) { const c = toaDoDau(x); if (c) return c }
    return null
  }
  let c: unknown = any.coordinates
  while (Array.isArray(c) && Array.isArray(c[0])) c = c[0]
  return Array.isArray(c) && typeof c[0] === 'number' && typeof c[1] === 'number' ? [c[0], c[1]] : null
}

// ─────────── Chiều ngược: WGS84 → VN-2000 (hiển thị, xuất dữ liệu) ───────────

/** Chiếu thuận Transverse Mercator (Snyder) → [Đông (E), Bắc (N)] mét. */
export function thuanTm(lat: number, lon: number, kttDo: number, k0 = 0.9999, x0 = 500000): [number, number] {
  const ep2 = E2 / (1 - E2)
  const dl = lon - toRad(kttDo)
  const n = A / Math.sqrt(1 - E2 * Math.sin(lat) ** 2)
  const t = Math.tan(lat) ** 2
  const c = ep2 * Math.cos(lat) ** 2
  const a = dl * Math.cos(lat)
  const m = A * ((1 - E2 / 4 - 3 * E2 ** 2 / 64 - 5 * E2 ** 3 / 256) * lat - (3 * E2 / 8 + 3 * E2 ** 2 / 32 + 45 * E2 ** 3 / 1024) * Math.sin(2 * lat)
    + (15 * E2 ** 2 / 256 + 45 * E2 ** 3 / 1024) * Math.sin(4 * lat) - (35 * E2 ** 3 / 3072) * Math.sin(6 * lat))
  const e = x0 + k0 * n * (a + (1 - t + c) * a ** 3 / 6 + (5 - 18 * t + t * t + 72 * c - 58 * ep2) * a ** 5 / 120)
  const no = k0 * (m + n * Math.tan(lat) * (a * a / 2 + (5 - t + 9 * c + 4 * c * c) * a ** 4 / 24 + (61 - 58 * t + t * t + 600 * c - 330 * ep2) * a ** 6 / 720))
  return [e, no]
}

/** Datum WGS84 → VN-2000 (2D, độ cao lấy 0): nghịch đảo phép `datumVn2000SangWgs84` ở trên bằng lặp (sai số < 1 mm). */
export function datumWgs84SangVn2000(lat: number, lon: number): [number, number] {
  let [la, lo] = [lat, lon]
  for (let i = 0; i < 4; i++) {
    const [la2, lo2] = datumVn2000SangWgs84(la, lo)
    la -= la2 - lat
    lo -= lo2 - lon
  }
  return [la, lo]
}

/** Tọa độ VN-2000 theo quy ước trắc địa Việt Nam: X = hướng Bắc, Y = hướng Đông (đã cộng 500 km). */
export type ToaDoVn2000 = { x: number; y: number; ktt: number }

export function wgs84SangVn2000(lng: number, lat: number, kttDo: number): ToaDoVn2000 {
  const [la, lo] = datumWgs84SangVn2000(toRad(lat), toRad(lng))
  const [e, n] = thuanTm(la, lo, kttDo)
  return { x: n, y: e, ktt: kttDo }
}

export const nhanKtt = (ktt: number) => (ktt === 106 ? "106°00'" : ktt === 106.25 ? "106°15'" : `${ktt}°`)

/** KTT bản đồ hành chính cấp tỉnh Quảng Trị: TT 24/2025/TT-BNNMT. */
export const KTT_BD_HANH_CHINH = 106
/** Hai KTT bản đồ địa chính của tỉnh Quảng Trị: Phụ lục 01 TT 26/2024 sửa theo TT 23/2025 (VBHN 34/VBHN-BNNMT). */
export const KTT_DIA_CHINH = [106, 106.25] as const

// Mã xã (Thống kê) theo tỉnh cũ — liệt kê tường minh từ 78 đơn vị trong admin-boundaries.geojson (đối chiếu tên ngày
// 24/11/2026: 18859 Đồng Thuận… 19318 Kim Ngân thuộc Quảng Bình cũ; 19333 Đông Hà… 19742 Cồn Cỏ thuộc Quảng Trị cũ).
export const MA_XA_QUANG_BINH_CU: readonly string[] = ['18859', '18871', '18880', '18901', '18904', '18919', '18922', '18943', '18949', '18952', '18958', '18985', '18991', '18997', '19009', '19021', '19030', '19033', '19051', '19057', '19066', '19075', '19093', '19111', '19126', '19138', '19141', '19147', '19159', '19198', '19204', '19207', '19225', '19237', '19246', '19249', '19255', '19288', '19291', '19309', '19318']
export const MA_XA_QUANG_TRI_CU: readonly string[] = ['19333', '19351', '19360', '19363', '19366', '19372', '19405', '19414', '19429', '19432', '19435', '19441', '19462', '19483', '19489', '19495', '19496', '19501', '19537', '19555', '19564', '19567', '19588', '19594', '19597', '19603', '19624', '19639', '19645', '19654', '19669', '19681', '19699', '19702', '19735', '19741', '19742']

/**
 * KTT bản đồ địa chính lập TRƯỚC 01/7/2025 của khu vực (giữ nguyên theo k3 Điều 27 TT 26/2024 sđ TT 23/2025): theo tỉnh cũ
 * của xã. Mã không có trong danh sách → null (chưa xác định, không tự phân loại).
 */
export function kttTheoMaXa(ma: string | number | null | undefined): number | null {
  const s = String(ma ?? '')
  if (MA_XA_QUANG_BINH_CU.includes(s)) return 106
  if (MA_XA_QUANG_TRI_CU.includes(s)) return 106.25
  return null
}

// ─────────── Tra xã theo vị trí (dùng chung trình duyệt + máy chủ) ───────────

type Vong = [number, number][]
export type MucRanhGioi = { ma: string; ten: string; bbox: [number, number, number, number]; daGiac: Vong[][] }

const trongVong = (lng: number, lat: number, v: Vong) => {
  let o = false
  for (let i = 0, j = v.length - 1; i < v.length; j = i++) {
    const [xi, yi] = v[i], [xj, yj] = v[j]
    if ((yi > lat) !== (yj > lat) && lng < ((xj - xi) * (lat - yi)) / (yj - yi || Number.EPSILON) + xi) o = !o
  }
  return o
}

/** Lập chỉ mục từ admin-boundaries.geojson (properties.code, fullName; Polygon/MultiPolygon). */
export function lapChiMucRanhGioi(fc: { features?: { properties?: Record<string, unknown>; geometry?: { type: string; coordinates: unknown } }[] }): MucRanhGioi[] {
  const out: MucRanhGioi[] = []
  for (const f of fc.features || []) {
    const g = f.geometry
    if (!g) continue
    const daGiac = (g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []) as Vong[][]
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
    for (const p of daGiac) for (const [x, y] of p[0] || []) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y) }
    out.push({ ma: String(f.properties?.code ?? ''), ten: String(f.properties?.fullName ?? f.properties?.name ?? ''), bbox: [minX, minY, maxX, maxY], daGiac })
  }
  return out
}

export function timXa(chiMuc: MucRanhGioi[], lng: number, lat: number): MucRanhGioi | null {
  for (const m of chiMuc) {
    if (lng < m.bbox[0] || lng > m.bbox[2] || lat < m.bbox[1] || lat > m.bbox[3]) continue
    for (const p of m.daGiac) {
      if (p[0] && trongVong(lng, lat, p[0]) && !p.slice(1).some((lo) => trongVong(lng, lat, lo))) return m
    }
  }
  return null
}

/**
 * WGS84 → VN-2000 cho điểm thuộc một xã của tỉnh: tọa độ theo 106°00' và theo 106°15' (luôn đủ cả hai), kèm KTT bản đồ địa
 * chính cũ của khu vực. Không thuộc xã nào → null (xem `lyDoKhongDoi`).
 */
export function vn2000TaiViTri(chiMuc: MucRanhGioi[], lng: number, lat: number): { xa: string; kttDiaChinhCu: number; k106: ToaDoVn2000; k10615: ToaDoVn2000 } | null {
  const xa = timXa(chiMuc, lng, lat)
  const kttCu = kttTheoMaXa(xa?.ma)
  if (!xa || kttCu == null) return null
  return { xa: xa.ten, kttDiaChinhCu: kttCu, k106: wgs84SangVn2000(lng, lat, 106), k10615: wgs84SangVn2000(lng, lat, 106.25) }
}

/** Vì sao không đổi được: ngoài khung tỉnh, hay trong khung nhưng không rơi vào xã nào (biển, đảo, sát ranh giới). */
export const lyDoKhongDoi = (lng: number, lat: number) =>
  trongKhungTinh([lng, lat]) ? 'Không xác định được xã (biển, đảo hoặc sát ranh giới) — chọn KTT thủ công' : 'Ngoài địa bàn tỉnh'

/** Lấy tối đa `toiDa` đỉnh rải đều trên toàn bộ các hình học (bỏ qua gốc 0,0 thường gặp trong DXF). */
export function layMauToaDo(hinhHoc: unknown[], toiDa = 60): [number, number][] {
  const tatCa: [number, number][] = []
  const duyet = (c: unknown) => {
    if (!Array.isArray(c)) return
    if (typeof c[0] === 'number' && typeof c[1] === 'number') { if (c[0] !== 0 || c[1] !== 0) tatCa.push([c[0], c[1]]); return }
    for (const x of c) duyet(x)
  }
  for (const g of hinhHoc) {
    const any = g as { type?: string; coordinates?: unknown; geometries?: unknown[] } | null
    if (!any) continue
    if (any.type === 'GeometryCollection') { for (const x of any.geometries || []) duyet((x as { coordinates?: unknown }).coordinates) }
    else duyet(any.coordinates)
  }
  if (tatCa.length <= toiDa) return tatCa
  const buoc = tatCa.length / toiDa
  return Array.from({ length: toiDa }, (_, i) => tatCa[Math.floor(i * buoc)])
}

export type KetQuaNhanDang = { he: HeToaDo | null; lyDo?: string; soDiem: number; tuDoan?: boolean }

/**
 * Xác định hệ tọa độ từ NHIỀU điểm (Codex phản biện VN-2000 #1, #5; TT 24/2025 #2): tất cả là số độ → WGS84; tất cả là
 * mét → thử HAI KTT như nhau (tỉnh dùng cả hai): KTT hợp lý khi MỌI điểm mẫu rơi vào một xã của tỉnh. Đúng một → nhận
 * với `tuDoan: true` (GỢI Ý, người dùng kiểm lại); cả hai / không cái nào / lẫn lộn → null (bắt chọn tay).
 */
export function xacDinhHeTuMau(chiMuc: MucRanhGioi[] | null, mau: [number, number][], khaiBao?: string | null): KetQuaNhanDang {
  const soDiem = mau.length
  if (!soDiem) return { he: null, lyDo: 'Không có tọa độ', soDiem }
  const laDo = (c: [number, number]) => Math.abs(c[0]) <= 180 && Math.abs(c[1]) <= 90
  const soDo = mau.filter(laDo).length
  if (soDo === soDiem) return { he: nhanDangHeToaDo(mau[0], khaiBao) ?? 'EPSG:4326', soDiem }
  if (soDo > 0) return { he: null, lyDo: 'Bản vẽ lẫn tọa độ dạng độ và dạng mét', soDiem }
  const kb = nhanDangHeToaDo(null, khaiBao)
  if (kb === 'EPSG:3857') return { he: kb, soDiem }
  if (!chiMuc) return { he: null, lyDo: 'Chưa nạp được ranh giới xã để thử KTT', soDiem }
  const hop = (['VN2000_QUANGBINH_TM3', 'VN2000_QUANGTRI_TM3'] as const).filter((he) =>
    mau.every(([x, y]) => { const [lng, lat] = sangWgs84(x, y, he); return kttTheoMaXa(timXa(chiMuc, lng, lat)?.ma) != null }))
  if (hop.length === 1) return { he: hop[0], soDiem, tuDoan: true }
  return { he: null, soDiem, lyDo: hop.length
    ? `cả hai KTT 106°00' và 106°15' đều cho vị trí trong tỉnh (thử ${soDiem} điểm) — tỉnh dùng cả hai KTT cho bản đồ địa chính, chọn theo thông tin hệ tọa độ ghi trên bản vẽ`
    : `các điểm không nằm trọn trong tỉnh với KTT nào (thử ${soDiem} điểm): bản vẽ không phải VN-2000 múi 3° của tỉnh, hoặc tọa độ ghi theo thứ tự (Bắc, Đông)` }
}

/** Một điểm VN-2000 chưa rõ KTT → hệ nếu chỉ một KTT cho vị trí trong tỉnh, ngược lại null. */
export function chonHeVn2000TheoViTri(chiMuc: MucRanhGioi[], x: number, y: number): HeToaDo | null {
  return xacDinhHeTuMau(chiMuc, [[x, y]]).he
}

/** Đếm số đỉnh (không phải chỉ đỉnh đầu) nằm ngoài khung tỉnh sau chuyển đổi (Codex phản biện TT 24/2025 #3). */
export function demDinhNgoaiTinh(hinhHoc: unknown[]): { tong: number; ngoai: number } {
  const ds = layMauToaDo(hinhHoc, Number.MAX_SAFE_INTEGER)
  return { tong: ds.length, ngoai: ds.filter((c) => !trongKhungTinh(c)).length }
}

// ─────────── Hiện cả hai KTT; địa bàn hai tỉnh cũ ───────────

// `ktt`: KTT bản đồ địa chính lập trước 01/7/2025 của khu vực (giữ nguyên theo k3 Điều 27 TT 26/2024 sđ TT 23/2025).
export const TINH_CU = [
  { ten: 'Quảng Bình cũ', ktt: 106, mau: '#2563eb', ma: MA_XA_QUANG_BINH_CU },
  { ten: 'Quảng Trị cũ', ktt: 106.25, mau: '#dc2626', ma: MA_XA_QUANG_TRI_CU },
] as const

export const tinhCuCuaMa = (ma: string | number | null | undefined) => {
  const ktt = kttTheoMaXa(ma)
  return ktt == null ? null : TINH_CU.find((t) => t.ktt === ktt) ?? null
}

/** Tọa độ VN-2000 theo CẢ HAI KTT (106°00' trước) + KTT bản đồ địa chính cũ của khu vực (nếu điểm thuộc một xã). */
export function vn2000CaHaiKtt(chiMuc: MucRanhGioi[], lng: number, lat: number): { kttDiaChinhCu: number | null; xa: string | null; tinhCu: string | null; ds: ToaDoVn2000[] } {
  const xa = timXa(chiMuc, lng, lat)
  const tc = tinhCuCuaMa(xa?.ma)
  return { kttDiaChinhCu: tc?.ktt ?? null, xa: xa?.ten ?? null, tinhCu: tc?.ten ?? null, ds: [106, 106.25].map((k) => wgs84SangVn2000(lng, lat, k)) }
}
