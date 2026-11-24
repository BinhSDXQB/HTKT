// Chuyển hệ tọa độ bản vẽ nhập vào bản đồ (WGS84 / Web Mercator / VN-2000 TM-3) → WGS84 (kinh độ, vĩ độ).
// Rà soát 24/11/2026 (Codex phản biện việc Gemini làm 29/6/2026):
//   - Bản cũ chỉ chiếu ngược TM trên ellipsoid WGS84, KHÔNG chuyển datum VN-2000 → WGS84 → lệch khoảng 225 m.
//   - Tỉnh Quảng Trị mới gồm địa bàn Quảng Bình cũ: VN-2000 KTT 106°00' (Quảng Bình) và 106°15' (Quảng Trị cũ);
//     dùng nhầm KTT lệch khoảng 26 km → phải chọn đúng, KHÔNG tự đoán hệ tọa độ dạng mét.
// Tham số datum: EPSG:6960 "VN-2000 to WGS 84 (2)", phương pháp Coordinate Frame rotation, chiều VN-2000 → WGS84
// (tx,ty,tz m; rx,ry,rz giây; ds ppm). EPSG ghi phạm vi "academic research, not officially adopted" → kết quả
// cần đối chiếu điểm khống chế trước khi dùng cho hồ sơ pháp lý.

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
