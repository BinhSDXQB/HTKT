// Chuyển hệ tọa độ bản vẽ nhập vào bản đồ (WGS84 / Web Mercator / VN-2000 TM-3) → WGS84 (kinh độ, vĩ độ).
// Rà soát 24/11/2026 (Codex phản biện việc Gemini làm 29/6/2026):
//   - Bản cũ chỉ chiếu ngược TM trên ellipsoid WGS84, KHÔNG chuyển datum VN-2000 → WGS84 → lệch khoảng 225 m.
//   - Tỉnh Quảng Trị mới gồm địa bàn Quảng Bình cũ: VN-2000 KTT 106°00' (Quảng Bình) và 106°15' (Quảng Trị cũ);
//     dùng nhầm KTT lệch khoảng 26 km → phải chọn đúng, KHÔNG tự đoán hệ tọa độ dạng mét.
// Tham số datum: 7 tham số của QĐ 05/2007/QĐ-BTNMT (ΔX0 -191,90441429; ΔY0 -39,30318279; ΔZ0 -111,45032835 m; góc xoay
// X -0,00928836", Y 0,01975479", Z -0,00427372"; k = 1,000000252906278) — QĐ KHÔNG ghi chiều và công thức; chiều
// VN-2000 → WGS84, quy ước Coordinate Frame lấy theo EPSG:6960 (cùng bộ số). Múi 3°, k0 = 0,9999 và kinh tuyến trục
// từng tỉnh: TT 973/2001/TT-TCĐC Phụ lục mục II.1.c Bảng 4 (Quảng Bình 106°00', Quảng Trị 106°15'). TT 973 không quy định
// cho tỉnh hợp nhất → hệ thống chọn KTT theo địa bàn tỉnh CŨ của xã (quyết định 24/11/2026, chờ Sở xác nhận).

export type HeToaDo = 'EPSG:4326' | 'EPSG:3857' | 'VN2000_QUANGTRI_TM3' | 'VN2000_QUANGBINH_TM3'

export const HE_TOA_DO_NHAP: { value: HeToaDo; label: string; ktt?: number }[] = [
  { value: 'EPSG:4326', label: 'WGS84 (kinh độ, vĩ độ) / EPSG:4326' },
  { value: 'EPSG:3857', label: 'Web Mercator / EPSG:3857' },
  { value: 'VN2000_QUANGTRI_TM3', label: "VN-2000 TM-3, KTT 106°15' (Quảng Trị cũ)", ktt: 106.25 },
  { value: 'VN2000_QUANGBINH_TM3', label: "VN-2000 TM-3, KTT 106°00' (Quảng Bình cũ)", ktt: 106.0 },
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

/**
 * KTT theo địa bàn tỉnh CŨ của xã/phường. Mã xã của Thống kê: Quảng Bình cũ ≤ 19318 (Kim Ngân, gốc huyện Lệ Thủy),
 * Quảng Trị cũ từ 19333 (Phường Đông Hà) đến 19742 (Đặc khu Cồn Cỏ) — đối chiếu 78 mã ngày 24/11/2026.
 */
export function kttTheoMaXa(ma: string | number | null | undefined): number | null {
  const n = Number(ma)
  if (!Number.isFinite(n) || n < 18000 || n > 20000) return null
  return n < 19330 ? 106 : 106.25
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

/** WGS84 → VN-2000 với KTT theo xã tại điểm đó; không tìm được xã → null (xem `lyDoKhongDoi`). */
export function vn2000TaiViTri(chiMuc: MucRanhGioi[], lng: number, lat: number): (ToaDoVn2000 & { xa: string }) | null {
  const xa = timXa(chiMuc, lng, lat)
  const ktt = kttTheoMaXa(xa?.ma)
  if (!xa || ktt == null) return null
  return { ...wgs84SangVn2000(lng, lat, ktt), xa: xa.ten }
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

/**
 * Xác định hệ tọa độ từ NHIỀU điểm (Codex phản biện VN-2000 #1, #5): tất cả là số độ → WGS84; tất cả là mét → thử
 * hai KTT, nhận KTT mà MỌI điểm đều rơi vào xã thuộc tỉnh cũ dùng KTT đó. Lẫn lộn / không KTT nào khớp hết → null.
 * Đây là GỢI Ý tự động — người dùng nên xác nhận khi bản vẽ không khai báo hệ tọa độ.
 */
export function xacDinhHeTuMau(chiMuc: MucRanhGioi[] | null, mau: [number, number][], khaiBao?: string | null): { he: HeToaDo | null; lyDo?: string } {
  if (!mau.length) return { he: null, lyDo: 'Không có tọa độ' }
  const laDo = (c: [number, number]) => Math.abs(c[0]) <= 180 && Math.abs(c[1]) <= 90
  const soDo = mau.filter(laDo).length
  if (soDo === mau.length) return { he: nhanDangHeToaDo(mau[0], khaiBao) ?? 'EPSG:4326' }
  if (soDo > 0) return { he: null, lyDo: 'Bản vẽ lẫn tọa độ dạng độ và dạng mét' }
  const kb = nhanDangHeToaDo(null, khaiBao)
  if (kb === 'EPSG:3857') return { he: kb }
  if (!chiMuc) return { he: null, lyDo: 'Chưa nạp được ranh giới xã để tự chọn KTT' }
  const hop = (['VN2000_QUANGTRI_TM3', 'VN2000_QUANGBINH_TM3'] as const).filter((he) => {
    const ktt = HE_TOA_DO_NHAP.find((h) => h.value === he)?.ktt
    return mau.every(([x, y]) => { const [lng, lat] = sangWgs84(x, y, he); return kttTheoMaXa(timXa(chiMuc, lng, lat)?.ma) === ktt })
  })
  if (hop.length === 1) return { he: hop[0] }
  return { he: null, lyDo: hop.length ? 'Cả hai KTT đều khớp' : 'Các điểm không cùng nằm trong địa bàn của một KTT (bản vẽ trải hai tỉnh cũ, hoặc không phải VN-2000)' }
}

/**
 * Nhập bản vẽ VN-2000 chưa rõ KTT: thử cả hai KTT, nhận KTT nào cho điểm rơi vào xã thuộc đúng tỉnh cũ dùng KTT đó.
 * Đúng một KTT phù hợp → trả hệ tương ứng; không hoặc cả hai → null (người dùng phải chọn).
 */
export function chonHeVn2000TheoViTri(chiMuc: MucRanhGioi[], x: number, y: number): HeToaDo | null {
  const hop = (['VN2000_QUANGTRI_TM3', 'VN2000_QUANGBINH_TM3'] as const).filter((he) => {
    const [lng, lat] = sangWgs84(x, y, he)
    return kttTheoMaXa(timXa(chiMuc, lng, lat)?.ma) === HE_TOA_DO_NHAP.find((h) => h.value === he)?.ktt
  })
  return hop.length === 1 ? hop[0] : null
}

// ─────────── Hiện cả hai KTT; địa bàn hai tỉnh cũ (người dùng yêu cầu 24/11/2026) ───────────

export const NGUONG_MA_QUANG_TRI_CU = 19330
export const TINH_CU = [
  { ten: 'Quảng Bình cũ', ktt: 106, mau: '#2563eb' },
  { ten: 'Quảng Trị cũ', ktt: 106.25, mau: '#dc2626' },
] as const

export const tinhCuCuaMa = (ma: string | number | null | undefined) => {
  const ktt = kttTheoMaXa(ma)
  return ktt == null ? null : TINH_CU.find((t) => t.ktt === ktt) ?? null
}

/** Tọa độ VN-2000 của một điểm theo CẢ HAI KTT (106°15' trước), kèm KTT áp dụng theo tỉnh cũ của xã tại điểm. */
export function vn2000CaHaiKtt(chiMuc: MucRanhGioi[], lng: number, lat: number): { apDung: number | null; xa: string | null; tinhCu: string | null; ds: ToaDoVn2000[] } {
  const xa = timXa(chiMuc, lng, lat)
  const tc = tinhCuCuaMa(xa?.ma)
  return { apDung: tc?.ktt ?? null, xa: xa?.ten ?? null, tinhCu: tc?.ten ?? null, ds: [106.25, 106].map((k) => wgs84SangVn2000(lng, lat, k)) }
}
